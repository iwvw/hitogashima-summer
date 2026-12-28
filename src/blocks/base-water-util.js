import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothstep, rng, lerp, clamp, TAU } from '../core/utils.js';
import { WORLD, LAND } from '../core/constants.js';

export const SEA_Y = WORLD.seaY; // -1.8
export const SEABED_Y = WORLD.seabedY; // -16.2
export const LAND_BOTTOM = -19.8; // 陆地/海床实体底面，下面接深色底座收边（-23 ~ -19.8）

// sRGB 十六进制 → 线性 THREE.Color（ColorManagement 开启时自动转换，shader uniform 直接使用）
export function lin(hex) {
  return new THREE.Color(hex);
}

// ---------- 几何工具 ----------
export function quadGeo(pts, uvs) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([].concat(...pts), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([].concat(...uvs), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

// 朝上的水平四边形（法线 +y），点序从上方看为逆时针
export function groundGeo(x0, x1, z0, z1, y, uvFn) {
  const pts = [
    [x0, y, z0],
    [x0, y, z1],
    [x1, y, z1],
    [x1, y, z0],
  ];
  const uvs = uvFn
    ? pts.map((p) => uvFn(p[0], p[2]))
    : [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0],
      ];
  return quadGeo(pts, uvs);
}

// 朝 +z 的竖直墙面
export function wallZGeo(x0, x1, y0, y1, z, uvFn) {
  const pts = [
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
  ];
  const uvs = uvFn
    ? pts.map((p) => uvFn(p[0], p[1]))
    : [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
  return quadGeo(pts, uvs);
}

// 朝 +x 的竖直墙面
export function wallXGeo(x, z0, z1, y0, y1, uvFn) {
  const pts = [
    [x, y0, z1],
    [x, y0, z0],
    [x, y1, z0],
    [x, y1, z1],
  ];
  const uvs = uvFn
    ? pts.map((p) => uvFn(p[2], p[1]))
    : [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
  return quadGeo(pts, uvs);
}

// BoxGeometry 的 6 个面 UV 按世界尺寸缩放（贴图 repeat=1 时一格 = tile 世界单位）
export function scaleBoxUV(geo, w, h, d, tile = 4, tileV = tile) {
  const uv = geo.attributes.uv;
  const su = [d / tile, d / tile, w / tile, w / tile, w / tile, w / tile];
  const sv = [h / tileV, h / tileV, d / tile, d / tile, h / tileV, h / tileV];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if (i < uv.count) uv.setXY(i, uv.getX(i) * su[f], uv.getY(i) * sv[f]);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export function worldUVBox(w, h, d, tile = 4, tileV = tile) {
  return scaleBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d, tile, tileV);
}

// 已烘焙平移/旋转、可直接参与合并的盒子（底面定位）
export function boxGeoAt(w, h, d, x, yBase, z, tile = 4, tileV = tile, ry = 0) {
  const g = worldUVBox(w, h, d, tile, tileV);
  if (ry) g.rotateY(ry);
  g.translate(x, yBase + h / 2, z);
  return g;
}

export function mergeAll(geos) {
  const list = [];
  for (const g of geos) {
    if (!g) continue;
    list.push(g.index ? g.toNonIndexed() : g);
  }
  if (!list.length) return null;
  const merged = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  return merged;
}

// 带确定性顶点抖动的岩石（非索引，平面法线，硬朗动画感）
export function rockGeo(radius, seed = 1, detail = 1, opts = {}) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const jitter = opts.jitter ?? 0.32;
  const sx = opts.sx ?? 1;
  const sy = opts.sy ?? 1;
  const sz = opts.sz ?? 1;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1) * 43758.5453;
    const k = 1 + ((n - Math.floor(n)) - 0.5) * jitter;
    // 沿 y 方向轻微压扁/削平感
    pos.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- 海床高度（水域全 L 形共用） ----------
export function seabedHeight(x, z) {
  const base = SEABED_Y;
  // 起伏沙纹（斜向条带）
  const rp =
    0.13 * Math.sin((x * 0.82 + z * 0.42) * 0.9 + 1.1 * Math.sin(z * 0.31 + 0.4)) +
    0.055 * Math.sin(z * 1.15 - x * 0.35 + 1.3);
  // 近岸缓坡
  let dShore = 100;
  if (z > 8) {
    if (x < 32) dShore = Math.min(z - 8, x + 34);
    else dShore = 100;
  } else if (x > 32) {
    dShore = x - 32;
  }
  const shore = 0.32 * Math.exp(-Math.max(dShore, 0) / 3.2);
  // 礁石区小沙丘
  const dx = x + 28.6;
  const dz = z - 42.9;
  const mound = 0.52 * Math.exp(-(dx * dx + dz * dz) / (2 * 3.6 * 3.6));
  // 截面切边处收平到 -16.2，保证水体剖面与海床齐平
  const edge = Math.min(60 - x, 60 - z, z + 60);
  const k = smoothstep(0, 2.6, edge);
  return base + (rp + shore + mound) * k;
}

// 沙纹强度 0..1（给海床着色器做色块条带）
export function seabedRipple(x, z) {
  return 0.5 + 0.5 * Math.sin((x * 0.82 + z * 0.42) * 1.25 + 0.9 * Math.sin(z * 0.33));
}

// ---------- 带状叶片几何（海藻/海草共用，顶点着色器摆动） ----------
// blades: [{ base:[x,y,z], dir:[x,y,z], len, w, side:[x,y,z], bend:[x,y,z], phase, twist }]
export function buildBladesGeometry(blades, segs = 5) {
  const pos = [];
  const uv = [];
  const aH = [];
  const aPhase = [];
  const idx = [];
  let v = 0;
  for (const b of blades) {
    const [bx, by, bz] = b.base;
    const [dx, dy, dz] = b.dir;
    const [sx, sy, sz] = b.side;
    const [nx, ny, nz] = b.bend || [0, 0, 0];
    const len = b.len;
    const w = b.w;
    const phase = b.phase || 0;
    const twist = b.twist || 0;
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const curve = s * (1 - 0.12 * s);
      const wob = Math.sin(s * Math.PI * 1.2) * 0.12 * len;
      const cx = bx + dx * len * curve + nx * len * s * s + sx * wob * 0.5;
      const cy = by + dy * len * curve + ny * len * s * s + sy * wob * 0.5;
      const cz = bz + dz * len * curve + nz * len * s * s + sz * wob * 0.5;
      const hw = w * 0.5 * (1 - 0.86 * Math.pow(s, 1.4));
      const tw = twist * s;
      const cs = Math.cos(tw);
      const sn = Math.sin(tw);
      // 绕 dir 近似扭转侧向向量
      const ux = sx * cs - sz * sn;
      const uz = sz * cs + sx * sn;
      pos.push(cx - ux * hw, cy - sy * hw, cz - uz * hw, cx + ux * hw, cy + sy * hw, cz + uz * hw);
      uv.push(0, s, 1, s);
      aH.push(s, s);
      aPhase.push(phase, phase);
      if (i < segs) {
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
      v += 2;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aH', new THREE.Float32BufferAttribute(aH, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(aPhase, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 随水流轻摆的带状叶片材质（输出线性颜色，不参与描边与倒影）
export function makeSwayMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      cDeep: { value: lin(opts.deep ?? 0x0d4436) },
      cBright: { value: lin(opts.bright ?? 0x45b56c) },
      uAmp: { value: opts.amp ?? 0.34 },
      uSpeed: { value: opts.speed ?? 1.1 },
      uMixBase: { value: opts.mixBase ?? 0.12 },
    },
    vertexShader: /* glsl */ `
      attribute float aH;
      attribute float aPhase;
      uniform float uTime;
      uniform float uAmp;
      uniform float uSpeed;
      varying float vH;
      varying vec3 vN;
      varying float vPhase;
      varying vec3 vW;
      void main() {
        vec3 p = position;
        float s = aH;
        float sway = s * s;
        float w1 = sin(uTime * uSpeed + aPhase + s * 2.3);
        float w2 = sin(uTime * uSpeed * 0.57 + aPhase * 1.7 + s * 1.4 + 1.0);
        p.x += (w1 * 0.62 + w2 * 0.38) * sway * uAmp;
        p.z += cos(uTime * uSpeed * 0.83 + aPhase * 0.9 + s * 1.9) * sway * uAmp * 0.5;
        p.y += sin(uTime * uSpeed * 0.7 + aPhase + s) * sway * uAmp * 0.12;
        vH = aH;
        vPhase = aPhase;
        vW = p;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 cDeep;
      uniform vec3 cBright;
      uniform float uMixBase;
      varying float vH;
      varying vec3 vN;
      varying float vPhase;
      varying vec3 vW;
      void main() {
        vec3 L = normalize(vec3(-0.48, 0.76, 0.44));
        float ndl = abs(dot(normalize(vN), L));
        float shade = 0.55 + 0.45 * step(0.45, ndl);
        float t = smoothstep(0.0, 0.95, vH);
        float stripe = 0.5 + 0.5 * sin(vH * 9.0 + vPhase * 3.0);
        vec3 col = mix(cDeep, cBright, clamp(t * 0.85 + stripe * 0.15 + uMixBase, 0.0, 1.0));
        col *= shade;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// 确定性伪随机（几何摆件用）
export function makeRng(seed) {
  return rng(seed);
}

export { smoothstep, lerp, clamp, TAU, LAND };
