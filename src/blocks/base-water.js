import * as THREE from 'three';
import { WORLD } from '../core/constants.js';
import { buildBase } from './base-water-base.js';
import { buildSea } from './base-water-sea.js';
import { buildUnderwater } from './base-water-underwater.js';
import { buildTetrapods } from './base-water-tetrapods.js';

// 区块 A：底座剖面、港湾水体、水下世界、消波块。
// 平面倒影通道在本区块 update 里、主渲染之前完成：镜像主相机 → 全局裁剪面只留水面以上
// → 隐藏 userData.noReflect 对象 → 渲染到自有 RT → 完整恢复渲染器状态。
export function createBaseWater(ctx) {
  const group = new THREE.Group();
  group.name = 'baseWater';

  const base = buildBase(ctx);
  const tetras = buildTetrapods(ctx);
  const sea = buildSea(ctx, { foamCircles: tetras.foamCircles });
  const under = buildUnderwater(ctx);

  group.add(sea.group, base.group, tetras.group, under.group);

  const renderer = ctx.renderer;
  const scene = ctx.scene;
  const camera = ctx.camera;
  const SEA_Y = WORLD.seaY;

  // 倒影 RT：缩放与像素类型跟随主代理的 ctx.quality（快速模式用 8 位 + 更低分辨率）
  const quality = ctx.quality || {};
  const reflScale = quality.reflectionScale ?? 0.62;
  const reflHalfFloat = quality.reflectionHalfFloat ?? true;
  const rt = new THREE.WebGLRenderTarget(1024, 640, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: reflHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  rt.texture.colorSpace = THREE.NoColorSpace;
  rt.texture.name = 'BaseWaterReflect';
  sea.surfaceMat.uniforms.tReflect.value = rt.texture;

  const mirrorCam = new THREE.PerspectiveCamera();
  const reflMatrix = sea.surfaceMat.uniforms.uReflMatrix.value;
  const biasMatrix = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(SEA_Y - 0.02));
  const camPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const reflTarget = new THREE.Vector3();
  const rotM = new THREE.Matrix4();
  const size = new THREE.Vector2();
  const hidden = [];
  let lastW = 0;
  let lastH = 0;
  let lastKey = '';

  function resizeRT() {
    renderer.getDrawingBufferSize(size);
    const aspect = size.x / Math.max(size.y, 1);
    const scale = reflScale;
    let w = Math.round(size.x * scale);
    let h = Math.round(size.y * scale);
    w = Math.max(192, Math.min(1536, w));
    // 保持宽高比与主相机一致（投影采样依赖）
    h = Math.max(96, Math.round(w / aspect));
    if (w > 1536) {
      w = 1536;
      h = Math.round(w / aspect);
    }
    if (w !== lastW || h !== lastH) {
      rt.setSize(w, h);
      lastW = w;
      lastH = h;
    }
  }

  function renderReflection(t) {
    camera.updateMatrixWorld();
    // 冻结/静止画面下复用上一帧倒影，避免重复渲染整场景
    const ce = camera.matrixWorld.elements;
    const pe = camera.projectionMatrix.elements;
    const key = `${t}|${ce[12].toFixed(3)},${ce[13].toFixed(3)},${ce[14].toFixed(3)}|${ce[0].toFixed(4)},${ce[1].toFixed(4)},${ce[2].toFixed(4)},${ce[4].toFixed(4)},${ce[5].toFixed(4)},${ce[6].toFixed(4)},${ce[8].toFixed(4)},${ce[9].toFixed(4)},${ce[10].toFixed(4)}|${pe[0].toFixed(4)},${pe[5].toFixed(4)}|${rt.width}x${rt.height}`;
    camPos.setFromMatrixPosition(camera.matrixWorld);
    // 相机在水下：不渲染平面倒影，水面 shader 走仰视分支
    if (camPos.y < SEA_Y + 0.02) {
      sea.surfaceMat.uniforms.uUnderwater.value = 1.0;
      lastKey = '';
      return;
    }
    sea.surfaceMat.uniforms.uUnderwater.value = 0.0;
    if (key === lastKey) return;
    lastKey = key;

    // 镜像相机：位置/视线/上方向关于 y=SEA_Y 反射
    const hgt = camPos.y - SEA_Y;
    mirrorCam.position.set(camPos.x, SEA_Y - hgt, camPos.z);
    rotM.extractRotation(camera.matrixWorld);
    lookTarget.set(0, 0, -1).applyMatrix4(rotM).add(camPos);
    reflTarget.set(lookTarget.x, 2 * SEA_Y - lookTarget.y, lookTarget.z);
    mirrorCam.up.set(0, 1, 0).applyMatrix4(rotM);
    mirrorCam.up.y = -mirrorCam.up.y;
    mirrorCam.fov = camera.fov;
    mirrorCam.near = camera.near;
    mirrorCam.far = camera.far;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.lookAt(reflTarget);
    mirrorCam.updateMatrixWorld(true);
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);

    reflMatrix.copy(biasMatrix).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);

    // 保存渲染器状态
    const prevRT = renderer.getRenderTarget();
    const prevPlanes = renderer.clippingPlanes;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevXr = renderer.xr.enabled;

    // 隐藏水面、水体剖面、水下组、光柱、泡沫及所有 noReflect 对象
    hidden.length = 0;
    scene.traverse((o) => {
      if (o.userData && o.userData.noReflect && o.visible) {
        o.visible = false;
        hidden.push(o);
      }
    });

    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, mirrorCam);

    // 恢复所有状态
    renderer.clippingPlanes = prevPlanes;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.xr.enabled = prevXr;
    renderer.setRenderTarget(prevRT || null);
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
    hidden.length = 0;
    renderer.setRenderTarget(null);
  }

  function update(t, dt, c) {
    base.update(t, dt);
    sea.update(t, dt);
    tetras.update(t, dt);
    under.update(t, dt, c || ctx);
    resizeRT();
    renderReflection(t);
  }

  return {
    group,
    update,
    reflection: { rt, camera: mirrorCam, clipPlane },
    parts: { base, sea, under, tetras },
  };
}
