import * as THREE from 'three';

// 三渲二后期管线：
// 1) 主场景渲染到带 MSAA 的 HDR-ready 颜色缓冲；
// 2) 用覆盖材质渲染视空间法线 + 深度；
// 3) 全屏合成：深度/法线不连续处叠墨蓝细描边，再做轻度调色与暗角。
const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const COMPOSITE_FS = /* glsl */ `
precision highp float;
#include <packing>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tNormal;
uniform vec2 resolution;
uniform float cameraNear;
uniform float cameraFar;
uniform float thickness;
uniform vec3 inkColor;
uniform float outlineStrength;
uniform float saturation;
uniform float vignette;
varying vec2 vUv;

float viewDepthAt(vec2 uv) {
  float fragCoordZ = texture2D(tDepth, uv).x;
  float viewZ = perspectiveDepthToViewZ(fragCoordZ, cameraNear, cameraFar);
  return -viewZ;
}
vec3 normalAt(vec2 uv) {
  return normalize(texture2D(tNormal, uv).xyz * 2.0 - 1.0);
}

void main() {
  vec2 px = thickness / resolution;
  vec3 base = texture2D(tColor, vUv).rgb;
  float dC = viewDepthAt(vUv);
  vec3 nC = normalAt(vUv);
  float edge = 0.0;

  vec2 offsets[4];
  offsets[0] = vec2(px.x, 0.0);
  offsets[1] = vec2(0.0, px.y);
  offsets[2] = vec2(px.x * 0.72, px.y * 0.72);
  offsets[3] = vec2(-px.x * 0.72, px.y * 0.72);

  for (int i = 0; i < 4; i++) {
    vec2 uv2 = clamp(vUv + offsets[i], vec2(0.0005), vec2(0.9995));
    float d2 = viewDepthAt(uv2);
    vec3 n2 = normalAt(uv2);
    float dMin = min(dC, d2);
    float dMax = max(dC, d2);
    float depthEdge = smoothstep(0.012, 0.042, (dMax - dMin) / max(dMin, 1.0));
    float normalEdge = smoothstep(0.22, 0.55, 1.0 - clamp(dot(nC, n2), -1.0, 1.0));
    // 极远天空/云层不做描边，避免地平线出现脏线。
    float nearMask = 1.0 - smoothstep(380.0, 620.0, dMin);
    edge = max(edge, max(depthEdge, normalEdge) * nearMask);
  }

  vec3 col = base;
  // 饱和度与对比度轻推，让盛夏颜色更透亮。
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(luma), col, saturation);
  col = clamp(col, 0.0, 1.0);
  col = pow(col, vec3(0.965));

  vec3 ink = inkColor;
  col = mix(col, ink, edge * outlineStrength);

  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * vignette;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class PostPipeline {
  constructor(renderer, opts = {}) {
    this.renderer = renderer;
    this.enabled = true;
    this.outlineEnabled = true;
    this._outlineStrength = opts.outlineStrength ?? 0.82;
    this.normalScale = opts.normalScale ?? 1;
    this.msaaSamples = opts.samples ?? 4;
    this.width = 1;
    this.height = 1;
    this.pixelRatio = 1;

    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.width = size.x;
    this.height = size.y;

    this.colorRT = new THREE.WebGLRenderTarget(this.width, this.height, {
      samples: this.msaaSamples,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    this.colorRT.texture.colorSpace = THREE.NoColorSpace;
    this.colorRT.texture.name = 'PostColor';

    this.normalRT = new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(this.width * this.normalScale)),
      Math.max(1, Math.round(this.height * this.normalScale)),
      {
        samples: 0,
        type: THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
      }
    );
    this.normalRT.texture.colorSpace = THREE.NoColorSpace;
    this.normalRT.texture.name = 'PostNormal';

    this.colorRT.depthTexture = new THREE.DepthTexture(this.width, this.height);
    this.colorRT.depthTexture.type = THREE.UnsignedIntType;
    this.normalRT.depthTexture = new THREE.DepthTexture(
      Math.max(1, Math.round(this.width * this.normalScale)),
      Math.max(1, Math.round(this.height * this.normalScale))
    );
    this.normalRT.depthTexture.type = THREE.UnsignedIntType;

    this.normalMaterial = new THREE.MeshNormalMaterial();

    this.uniforms = {
      tColor: { value: this.colorRT.texture },
      tDepth: { value: this.colorRT.depthTexture },
      tNormal: { value: this.normalRT.texture },
      resolution: { value: new THREE.Vector2(this.width, this.height) },
      cameraNear: { value: 0.5 },
      cameraFar: { value: 900 },
      thickness: { value: Math.max(1.25, 1.35 * this.pixelRatio) },
      inkColor: { value: new THREE.Color(opts.ink || 0x14204a) },
      outlineStrength: { value: opts.outlineStrength ?? 0.82 },
      saturation: { value: opts.saturation ?? 1.07 },
      vignette: { value: opts.vignette ?? 0.13 },
    };

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: QUAD_VS,
        fragmentShader: COMPOSITE_FS,
        depthTest: false,
        depthWrite: false,
      })
    );
    this.quad.frustumCulled = false;
    this.postScene.add(this.quad);

    this._hidden = [];
  }

  setSize(cssWidth, cssHeight, pixelRatio) {
    this.pixelRatio = pixelRatio;
    this.width = Math.max(1, Math.floor(cssWidth * pixelRatio));
    this.height = Math.max(1, Math.floor(cssHeight * pixelRatio));
    this.colorRT.setSize(this.width, this.height);
    this.normalRT.setSize(
      Math.max(1, Math.round(this.width * this.normalScale)),
      Math.max(1, Math.round(this.height * this.normalScale))
    );
    this.uniforms.resolution.value.set(this.width, this.height);
    this.uniforms.thickness.value = Math.max(1.15, 1.3 * pixelRatio);
  }

  _hideForNormal(scene) {
    const hidden = this._hidden;
    hidden.length = 0;
    scene.traverse((o) => {
      if (!o.visible) return;
      if (o.isMesh || o.isInstancedMesh || o.isSprite || o.isPoints || o.isLine) {
        const mat = o.material;
        const skip =
          o.userData.noOutline ||
          o.isSprite ||
          o.isPoints ||
          o.isLine ||
          (mat && !Array.isArray(mat) && (mat.transparent || mat.depthWrite === false || mat.blending !== THREE.NormalBlending));
        if (skip) {
          o.visible = false;
          hidden.push(o);
        }
      }
    });
  }
  _restore() {
    const hidden = this._hidden;
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
    hidden.length = 0;
  }

  render(scene, camera) {
    const renderer = this.renderer;
    if (!this.enabled) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }

    // 颜色 + 深度
    renderer.info.reset();
    renderer.setRenderTarget(this.colorRT);
    renderer.clear();
    renderer.render(scene, camera);
    this.lastInfo = {
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    };
    // 法线 + 深度
    if (this.outlineEnabled) {
      const oldOverride = scene.overrideMaterial;
      const oldBackground = scene.background;
      const oldClear = renderer.getClearColor(new THREE.Color());
      const oldAlpha = renderer.getClearAlpha();
      this._hideForNormal(scene);
      scene.overrideMaterial = this.normalMaterial;
      scene.background = null;
      renderer.info.reset();
      renderer.setRenderTarget(this.normalRT);
      renderer.setClearColor(0x8080ff, 1);
      renderer.clear();
      renderer.render(scene, camera);
      scene.overrideMaterial = oldOverride;
      scene.background = oldBackground;
      renderer.setClearColor(oldClear, oldAlpha);
      this._restore();
    }

    // 合成到屏幕
    this.uniforms.cameraNear.value = camera.near;
    this.uniforms.cameraFar.value = camera.far;
    this.uniforms.outlineStrength.value = this.outlineEnabled ? this._outlineStrength : 0.0;
    renderer.info.reset();
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(this.postScene, this.postCamera);
  }
}
