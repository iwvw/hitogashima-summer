// 积雨云（入道云）与点缀云：真实 3D 花椰菜状团块合并几何 + 自写着色器（阶梯 cel 色块 + 向阳白金边）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, range, clamp, TAU } from '../core/utils.js';
import { sunDirection } from './atmosphere-sky.js';

const CLOUD_VS = /* glsl */ `
attribute float aLift;
attribute float aTone;
attribute float aBias;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vLift;
varying float vTone;
varying float vBias;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  // 只做平移与等比缩放，法线用模型矩阵变换后归一化
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vLift = aLift;
  vTone = aTone;
  vBias = aBias;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CLOUD_FS = /* glsl */ `
precision highp float;
uniform vec3 uSunDir;
uniform vec3 uDeep;
uniform vec3 uShadow;
uniform vec3 uMid;
uniform vec3 uLit;
uniform vec3 uHi;
uniform vec3 uRim;
uniform vec3 uBase;
uniform float uRimAmt;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vLift;
varying float vTone;
varying float vBias;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);

  // vBias 近似云体自遮挡：靠太阳一侧的团块整体更亮，背光侧更早沉入阴影
  float ndlRaw = dot(N, L);
  // 大形受光：低处整片压暗成蓝灰，背光侧团块整体降档（vBias 为团块中心在太阳方向上的投影）
  float high = smoothstep(0.12, 0.6, vLift);
  // 降低单球法线占比、加强团块级大形受光，让明暗呈大块面色块而不是每个球各自渐变
  float ndl = ndlRaw * 0.74 + vTone * 0.05 + vBias * 1.1 - (1.0 - high) * 0.46;
  float ndv = max(dot(N, V), 0.0);

  // 四档 cel 色块：深蓝灰 -> 蓝灰 -> 淡蓝灰 -> 暖白 -> 纯白高光
  float b0 = smoothstep(-0.58, -0.52, ndl);
  float b1 = smoothstep(-0.32, -0.26, ndl);
  float b2 = smoothstep(0.11, 0.16, ndl);
  float b3 = smoothstep(0.66, 0.71, ndl);
  vec3 col = mix(uDeep, uShadow, b0);
  col = mix(col, uMid, b1);
  col = mix(col, uLit, b2);
  col = mix(col, uHi, b3);

  // 云底：低处团块沉入蓝灰阴影带
  float lift = smoothstep(0.0, 0.34, vLift);
  col = mix(uBase, col, 0.08 + 0.92 * lift);
  // 朝下的底面再压一层深蓝灰
  float under = smoothstep(0.25, -0.5, N.y);
  col = mix(col, uBase * 0.9, under * 0.42);

  // 朝向太阳一侧的轮廓：耀眼的白金镶边
  float fres = pow(1.0 - ndv, 2.5);
  float sunSide = smoothstep(-0.1, 0.45, ndlRaw);
  float rim = fres * smoothstep(0.05, 0.55, sunSide) * uRimAmt;
  col += uRim * rim * 0.68;
  col = mix(col, uRim, clamp(rim * 0.58, 0.0, 0.85));

  // 顶部受光滚边
  float crown = smoothstep(0.62, 0.95, N.y) * smoothstep(0.2, 0.7, ndlRaw);
  col = mix(col, uHi, crown * 0.32 * uRimAmt);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function makeCloudMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    name: 'CumulonimbusShader',
    uniforms: {
      uSunDir: { value: sunDir },
      uDeep: { value: new THREE.Color('#334d8f') },
      uShadow: { value: new THREE.Color('#5b7abb') },
      uMid: { value: new THREE.Color('#9db8e4') },
      uLit: { value: new THREE.Color('#fff2da') },
      uHi: { value: new THREE.Color('#fffdf7') },
      uRim: { value: new THREE.Color('#ffeec4') },
      uBase: { value: new THREE.Color('#385394') },
      uRimAmt: { value: 1.0 },
    },
    vertexShader: CLOUD_VS,
    fragmentShader: CLOUD_FS,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
    fog: false,
  });
}

// 单个团块：带低频谱扰动的有机球体，并写入 aLift / aTone / aBias
function makeBlobGeo(b, cloudH, bias = 0) {
  const geo = new THREE.SphereGeometry(1, 14, 9);
  const pos = geo.attributes.position;
  const n = pos.count;
  const sx = b.sx ?? 1;
  const sy = b.sy ?? 1;
  const sz = b.sz ?? 1;
  const s1 = b.seed * 0.731 + 1.3;
  const s2 = b.seed * 1.117 + 2.7;
  const s3 = b.seed * 0.313 + 0.4;
  const cosR = Math.cos(b.ry || 0);
  const sinR = Math.sin(b.ry || 0);
  const lift = new Float32Array(n);
  const tone = new Float32Array(n);
  const biasArr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x0 = pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    const w =
      1 +
      0.09 * Math.sin(x0 * 3.3 + s1) * Math.sin(y0 * 2.9 + s2) * Math.sin(z0 * 3.1 + s3) +
      0.045 * Math.sin(x0 * 5.1 + s2) * Math.sin(z0 * 4.7 + s1) +
      0.02 * Math.sin(y0 * 6.7 + s3);
    const x = x0 * b.r * sx * w;
    const y = y0 * b.r * sy * w;
    const z = z0 * b.r * sz * w;
    const rx = x * cosR - z * sinR;
    const rz = x * sinR + z * cosR;
    pos.setXYZ(i, rx + b.x, y + b.y, rz + b.z);
    lift[i] = clamp((y + b.y) / cloudH, 0, 1);
    tone[i] = b.tone ?? 0;
    biasArr[i] = bias;
  }
  geo.deleteAttribute('uv');
  geo.setAttribute('aLift', new THREE.BufferAttribute(lift, 1));
  geo.setAttribute('aTone', new THREE.BufferAttribute(tone, 1));
  geo.setAttribute('aBias', new THREE.BufferAttribute(biasArr, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// blobs 使用云体局部坐标；center 用于把漂移团块几何居中到自身重心，便于原地呼吸缩放。
function buildCloudGeometry(blobs, cloudH, center = null, biasCtx = null) {
  const cx = center ? center[0] : 0;
  const cy = center ? center[1] : 0;
  const cz = center ? center[2] : 0;
  const geos = blobs.map((b) => {
    let bias = 0;
    if (biasCtx) {
      const dx = b.x - biasCtx.c[0];
      const dy = b.y - biasCtx.c[1];
      const dz = b.z - biasCtx.c[2];
      const s = biasCtx.dir;
      bias = clamp(((dx * s.x + dy * s.y + dz * s.z) / biasCtx.radius) * 1.15, -1, 1);
    }
    return makeBlobGeo(b, cloudH, bias);
  });
  if (cx || cy || cz) geos.forEach((g) => g.translate(-cx, -cy, -cz));
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  return merged;
}

function cloudMesh(geo, mat, name) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.castShadow = false;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.userData.noOutline = true;
  return m;
}

// 花椰菜团：一个大团 + 若干贴在上半球的小凸起，打破光滑圆球轮廓
function makeCauli(rnd, list, cx, cy, cz, R, opt = {}) {
  const sx = opt.sx ?? 1;
  const sy = opt.sy ?? 0.95;
  const sz = opt.sz ?? 1;
  const n = opt.n ?? 3;
  const spread = opt.spread ?? 0.8;
  const mk = (x, y, z, r, ax, ay, az, ry) => ({
    x,
    y,
    z,
    r,
    sx: ax,
    sy: ay,
    sz: az,
    ry,
    seed: Math.floor(rnd() * 100000),
    tone: rnd() * 2 - 1,
  });
  list.push(mk(cx, cy, cz, R, sx, sy, sz, range(rnd, -0.25, 0.25)));
  const ang0 = opt.ang ?? rnd() * TAU;
  for (let i = 0; i < n; i++) {
    const ang = ang0 + (i / Math.max(1, n)) * TAU + range(rnd, -0.45, 0.45);
    const up = range(rnd, 0.18, 0.92);
    const hr = Math.sqrt(Math.max(0.05, 1 - up * up));
    const dx = Math.cos(ang) * hr;
    const dz = Math.sin(ang) * hr;
    const rs = R * range(rnd, 0.34, 0.5);
    const dist = R * spread - rs * 0.35;
    list.push(
      mk(
        cx + dx * dist * sx,
        cy + up * dist * sy + R * 0.04,
        cz + dz * dist * sz,
        rs,
        range(rnd, 0.84, 1.08),
        range(rnd, 0.8, 0.98),
        range(rnd, 0.84, 1.08),
        range(rnd, -0.5, 0.5)
      )
    );
  }
}

function centerOf(blobs) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const b of blobs) {
    const rx = b.r * (b.sx ?? 1);
    const ry = b.r * (b.sy ?? 1);
    const rz = b.r * (b.sz ?? 1);
    x0 = Math.min(x0, b.x - rx); x1 = Math.max(x1, b.x + rx);
    y0 = Math.min(y0, b.y - ry); y1 = Math.max(y1, b.y + ry);
    z0 = Math.min(z0, b.z - rz); z1 = Math.max(z1, b.z + rz);
  }
  return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
}

// ---------------------------------------------------------------------------
// 主体入道云：宽厚云底（y 0~18）+ 三座错落云塔（y 18~66）+ 向右伸展的砧状云冠（y 60~75）
// 局部高度约 75，世界 y 约 16~91；宽约 100~108
// ---------------------------------------------------------------------------

const MAIN = { x: -34, y: 15.5, z: -122, height: 78 };

function buildCumulonimbusBlobs() {
  const rnd = rng(72201);
  const staticBlobs = [];
  const drift1 = [];
  const drift2 = [];
  const drift3 = [];
  const add = (x, y, z, R, opt) => makeCauli(rnd, staticBlobs, x, y, z, R, opt);
  const d1 = (x, y, z, R, opt) => makeCauli(rnd, drift1, x, y, z, R, opt);
  const d2 = (x, y, z, R, opt) => makeCauli(rnd, drift2, x, y, z, R, opt);
  const d3 = (x, y, z, R, opt) => makeCauli(rnd, drift3, x, y, z, R, opt);
  const jit = (v, a) => v + range(rnd, -a, a);

  // ---- 1) 宽厚云底：压低的蓝灰阴影带（局部 y 6~16，x 约 -48~46）----
  for (let i = 0; i < 10; i++) {
    const x = -43 + i * 9.7 + range(rnd, -1.2, 1.2);
    const edge = Math.abs(x) / 52;
    const R = range(rnd, 10.2, 11.8) * (1 - 0.1 * edge * edge);
    add(x, range(rnd, 8.6, 10.4), range(rnd, -4.5, 4.5), R, { sy: 0.64, n: 1, spread: 0.82 });
  }
  // 底缘小鼓包：打散圆弧底边
  for (let i = 0; i < 9; i++) {
    const x = -42 + i * 10.4 + range(rnd, -1.8, 1.8);
    add(x, range(rnd, 6.2, 7.9), (i % 2 ? 1 : -1) * range(rnd, 5.0, 8.0), range(rnd, 4.2, 5.6), { sy: 0.7, n: 0 });
  }
  // 云底前后鼓包（厚度）
  for (let i = 0; i < 6; i++) {
    const x = -38 + i * 15 + range(rnd, -2, 2);
    add(x, range(rnd, 7.4, 9.2), (i % 2 ? 1 : -1) * range(rnd, 9, 11.5), range(rnd, 6.4, 7.8), { sy: 0.68, n: 1, spread: 0.8 });
  }
  // 云底上沿的蓬松过渡团
  for (let i = 0; i < 7; i++) {
    const x = -38 + i * 12.2 + range(rnd, -1.2, 1.2);
    add(x, range(rnd, 14.2, 15.8), range(rnd, -3.4, 3.4), range(rnd, 8.0, 9.0), { sy: 0.86, n: 1, spread: 0.84 });
  }
  add(-43, 13.5, 2, 7.2, { sy: 0.8, n: 1, spread: 0.82 });
  add(42, 13.2, -2, 7.4, { sy: 0.8, n: 1, spread: 0.82 });

  // ---- 2) 云塔：宽底收腰再向外炸开，正面有起伏的塔身（局部 y 20~62）----
  const towerRows = [
    { y: 21.5, xs: [-36, -27, -18, -9, 0, 9, 18, 27, 35], R: 9.0, sy: 0.9 },
    { y: 28.5, xs: [-27, -18, -9, 0, 9, 18, 26], R: 8.9, sy: 0.93 },
    { y: 36.0, xs: [-23, -14, -5, 4, 13, 21], R: 8.7, sy: 0.95 },
    { y: 43.5, xs: [-23, -14, -5, 4, 13, 22], R: 8.5, sy: 0.95 },
    { y: 50.5, xs: [-24, -15, -6, 3, 12, 21, 28], R: 8.4, sy: 0.93 },
    { y: 57.0, xs: [-27, -18, -9, 0, 9, 18, 27, 33], R: 8.4, sy: 0.88 },
  ];
  for (const row of towerRows) {
    row.xs.forEach((x, i) => {
      const z = ((i % 3) - 1) * 4.6;
      add(jit(x, 1.1), jit(row.y, 0.7), z + range(rnd, -1.6, 1.6), row.R * range(rnd, 0.94, 1.05), {
        sy: row.sy * range(rnd, 0.94, 1.04),
        sx: range(rnd, 0.95, 1.1),
        sz: range(rnd, 0.92, 1.08),
        n: 1,
        spread: 0.82,
      });
    });
  }
  // 背面与前面的支撑团，避免侧面看像薄板
  for (const [x, y, z, R] of [
    [-14, 30, -8, 7.4], [4, 32, 8.5, 7.2], [-10, 44, 8.5, 7.0], [8, 46, -8.5, 7.2],
    [-2, 55, -7.5, 7.0], [12, 54, 7.8, 6.8], [-20, 50, -5, 7.2], [18, 39, -6.5, 7.0],
  ]) {
    add(x, y, z, R, { sy: 0.94, n: 1, spread: 0.8 });
  }
  // 两侧肩塔，略低，形成不对称的群塔剪影
  for (const [x, y, z, R] of [
    [-35, 30, 2, 6.8], [-35, 37.5, -2, 6.4], [-33, 44.5, 2, 5.8], [-31, 50.5, -1, 5.2],
    [32, 27, -2, 6.8], [34, 34, 2, 6.2], [33, 41, -2, 5.6], [31, 47, 1, 5.0],
  ]) {
    add(jit(x, 1.0), jit(y, 0.6), z, R, { sy: range(rnd, 0.9, 1.02), sx: range(rnd, 0.88, 1.08), n: 1, spread: 0.82 });
  }

  // ---- 3) 三座向上隆起的塔冠，打破砧状云顶的平直轮廓 ----
  // 左塔（中等高度）
  for (const [x, y, z, R] of [[-29, 61, 2, 7.6], [-30.5, 65.8, 0, 6.2], [-27.5, 69.6, -1, 4.8]]) {
    add(jit(x, 0.9), jit(y, 0.5), z, R, { sy: 0.92, n: 2, spread: 0.8 });
  }
  // 中央主塔（最高，稍偏右）
  for (const [x, y, z, R] of [[-5, 63, 1.5, 8.6], [-2.5, 68, 0, 8.0], [0, 72, 1, 6.2], [1.5, 74.6, 0, 4.4]]) {
    add(jit(x, 0.9), jit(y, 0.45), z, R, { sy: 0.9, n: 2, spread: 0.8 });
  }
  // 右塔
  for (const [x, y, z, R] of [[22, 61, 0, 8.0], [25.5, 65.5, 1.5, 6.4], [28.5, 68.6, 0, 5.0]]) {
    add(jit(x, 0.9), jit(y, 0.5), z, R, { sy: 0.92, n: 2, spread: 0.8 });
  }

  // ---- 4) 砧状云冠：横向铺开、向右伸得更远，与三座塔冠咬合 ----
  const crownRows = [
    { y: 64.6, x0: -38, x1: 52, step: 7.5, R: 8.0, sy: 0.74, n: 1 },
    { y: 68.0, x0: -31, x1: 46, step: 7.7, R: 6.8, sy: 0.74, n: 2 },
  ];
  for (const row of crownRows) {
    const count = Math.round((row.x1 - row.x0) / row.step) + 1;
    for (let i = 0; i < count; i++) {
      const x = row.x0 + ((row.x1 - row.x0) * i) / (count - 1);
      const z = ((i % 3) - 1) * 5.0;
      add(jit(x, 1.0), jit(row.y, 0.5), z + range(rnd, -1.6, 1.6), row.R * range(rnd, 0.93, 1.06), {
        sy: row.sy * range(rnd, 0.94, 1.04),
        sx: range(rnd, 0.96, 1.08),
        sz: range(rnd, 0.94, 1.08),
        n: row.n,
        spread: 0.8,
      });
    }
  }
  // 云冠两翼垂落的砧舌：左短右长
  add(-43.5, 62.2, 0.5, 5.8, { sx: 1.22, sy: 0.52, n: 2, spread: 0.84 });
  add(-49.5, 60.2, 1, 3.6, { sx: 1.2, sy: 0.5, n: 0 });
  add(56.5, 63.6, 0.5, 6.2, { sx: 1.3, sy: 0.54, n: 2, spread: 0.84 });
  add(63.5, 62.2, -0.5, 4.8, { sx: 1.28, sy: 0.5, n: 1, spread: 0.8 });
  add(70.5, 60.4, 0.5, 3.4, { sx: 1.25, sy: 0.48, n: 0 });

  // ---- 表面小鼓包，丰富正面花椰菜质感 ----
  for (const [x, y, z, R] of [
    [20, 63, 8.8, 3.8], [-20, 60, 9.4, 3.8], [7, 55, 9.2, 4.0], [-20, 47, 8.8, 3.8],
    [15, 42, 9.2, 3.6], [-30, 52, 7.6, 3.4], [36, 55, 7.2, 3.6], [-9, 70, 7.6, 3.4],
    [-12, 34, 9.4, 3.8], [24, 34, 8.6, 3.4], [-28, 27, 8.8, 3.4], [10, 29, 8.8, 3.4],
    [-4, 61, 9.2, 3.4], [15, 72.5, 3.5, 3.4], [-13, 68, 3.2, 3.2], [34, 66, 5.5, 3.2],
  ]) {
    add(x, y, z, R, { sy: 0.88, n: 1, spread: 0.8 });
  }

  // ---- 独立漂移/呼吸的大团块 ----
  // 1) 右塔塔顶
  d1(28.5, 68.4, 0.8, 5.0, { sy: 0.94, n: 2, spread: 0.8, ang: 1.2 });
  d1(31, 71.4, 0.2, 3.6, { sy: 0.94, n: 1, spread: 0.8, ang: 2.4 });
  // 2) 云冠右翼顺风云絮
  d2(60, 63.4, 0.5, 4.6, { sx: 1.3, sy: 0.48, n: 2, spread: 0.84, ang: 0.4 });
  d2(67, 64.2, 1.0, 3.0, { sx: 1.3, sy: 0.44, n: 0 });
  // 3) 中央塔冠顶部
  d3(-8, 69.4, 0.4, 4.6, { sy: 0.74, n: 2, spread: 0.8, ang: 2.0 });
  d3(2.5, 75.4, 0.6, 4.4, { sy: 0.74, n: 2, spread: 0.8, ang: 1.0 });
  d3(10, 70.6, -0.8, 4.4, { sy: 0.76, n: 2, spread: 0.8, ang: 0.2 });

  return { staticBlobs, drifts: [drift1, drift2, drift3] };
}

// ---------------------------------------------------------------------------
// 远处点缀积云
// ---------------------------------------------------------------------------

function makeCumulusBlobs(W, H, seed) {
  const rnd = rng(seed);
  const blobs = [];
  const addB = (x, y, z, R, opt) => makeCauli(rnd, blobs, x, y, z, R, opt);
  // 底排：扁一些，形成水平云底
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const x = (t - 0.5) * W * 0.62 + range(rnd, -W * 0.03, W * 0.03);
    const R = H * range(rnd, 0.3, 0.36) * (1 - 0.18 * Math.abs(t - 0.5) * 2);
    addB(x, R * 0.72, range(rnd, -1, 1) * W * 0.05, R, { sy: 0.66, n: 2, spread: 0.82 });
  }
  // 顶部主鼓包
  for (let i = 0; i < 3; i++) {
    const t = i / 2;
    const R = H * range(rnd, 0.28, 0.36);
    const x = (t - 0.5) * W * 0.36 + range(rnd, -W * 0.04, W * 0.04);
    const y = Math.max(H * 0.92 - R - Math.abs(t - 0.5) * H * 0.22, R * 0.8);
    addB(x, y, range(rnd, -1, 1) * W * 0.04, R, { sy: 0.92, n: 2, spread: 0.8 });
  }
  return blobs;
}

// 5 朵小积云分布在四周（hero 左上、正前偏右、右侧、正面/背面），任何角度都有云可看。
const SCATTER = [
  { name: 'cumulusWest', x: -152, y: 14, z: -150, W: 46, H: 19, seed: 101, rotY: 0.35 },
  { name: 'cumulusEast', x: 112, y: 1, z: -190, W: 50, H: 20, seed: 202, rotY: -0.3 },
  { name: 'cumulusRight', x: 202, y: 2, z: 58, W: 60, H: 26, seed: 303, rotY: 0.95 },
  { name: 'cumulusFrontRight', x: 132, y: -2, z: 270, W: 60, H: 25, seed: 404, rotY: 2.9 },
  { name: 'cumulusFrontCenter', x: 44, y: -1, z: 296, W: 48, H: 24, seed: 505, rotY: 3.4 },
];

export function createClouds(ctx) {
  const sunDir = sunDirection();
  const mat = makeCloudMaterial(sunDir);
  const group = new THREE.Group();
  group.name = 'clouds';

  // ---- 主云 ----
  const mainGroup = new THREE.Group();
  mainGroup.name = 'cumulonimbus';
  mainGroup.position.set(MAIN.x, MAIN.y, MAIN.z);
  group.add(mainGroup);

  const { staticBlobs, drifts } = buildCumulonimbusBlobs();
  const mainBias = { c: [0, 38, 0], radius: 38, dir: sunDir };
  const mainGeo = buildCloudGeometry(staticBlobs, MAIN.height, null, mainBias);
  const mainMesh = cloudMesh(mainGeo, mat, 'cumulonimbusBody');
  mainGroup.add(mainMesh);

  // 漂移团块各自居中，围绕自身重心做平移 + 等比呼吸
  const driftMeshes = drifts.map((blobs, i) => {
    const c = centerOf(blobs);
    const geo = buildCloudGeometry(blobs, MAIN.height, c, mainBias);
    const m = cloudMesh(geo, mat, `cumulonimbusDrift${i + 1}`);
    m.position.set(c[0], c[1], c[2]);
    m.userData.base = c.slice();
    mainGroup.add(m);
    return m;
  });

  // ---- 点缀云 ----
  const scatter = [];
  for (const spec of SCATTER) {
    const blobs = makeCumulusBlobs(spec.W, spec.H, spec.seed);
    const ry = spec.rotY || 0;
    const localSun = new THREE.Vector3(
      sunDir.x * Math.cos(ry) - sunDir.z * Math.sin(ry),
      sunDir.y,
      sunDir.x * Math.sin(ry) + sunDir.z * Math.cos(ry)
    );
    const geo = buildCloudGeometry(blobs, spec.H, null, { c: [0, spec.H * 0.42, 0], radius: spec.W * 0.5, dir: localSun });
    const m = cloudMesh(geo, mat, spec.name);
    m.position.set(spec.x, spec.y, spec.z);
    m.rotation.y = spec.rotY || 0;
    m.userData.basePos = m.position.clone();
    m.userData.phase = scatter.length * 1.73 + spec.seed * 0.01;
    group.add(m);
    scatter.push({ mesh: m, spec });
  }

  function update(t) {
    // 三个漂移团块：极缓慢地左右浮动与呼吸，冻结时只取决于 t
    const d = driftMeshes;
    if (d.length >= 3) {
      d[0].position.set(d[0].userData.base[0] + Math.sin(t * 0.17 + 0.6) * 2.8, d[0].userData.base[1] + Math.sin(t * 0.21 + 1.1) * 0.8, d[0].userData.base[2]);
      d[0].scale.setScalar(1 + 0.035 * Math.sin(t * 0.23 + 0.3));
      d[1].position.set(d[1].userData.base[0] + Math.sin(t * 0.13 + 2.2) * 3.4, d[1].userData.base[1] + Math.sin(t * 0.19 + 0.4) * 0.6, d[1].userData.base[2]);
      d[1].scale.setScalar(1 + 0.04 * Math.sin(t * 0.16 + 2.0));
      d[2].position.set(d[2].userData.base[0] + Math.sin(t * 0.11 + 4.0) * 2.2, d[2].userData.base[1] + Math.sin(t * 0.15 + 1.7) * 0.9, d[2].userData.base[2]);
      d[2].scale.setScalar(1 + 0.045 * Math.sin(t * 0.18 + 1.2));
    }
    // 点缀云轻微漂移
    for (const { mesh } of scatter) {
      const ph = mesh.userData.phase;
      mesh.position.x = mesh.userData.basePos.x + Math.sin(t * 0.045 + ph) * 2.4;
      mesh.position.y = mesh.userData.basePos.y + Math.sin(t * 0.08 + ph * 1.3) * 0.5;
      mesh.scale.setScalar(1 + 0.018 * Math.sin(t * 0.06 + ph));
    }
  }

  return { group, update, material: mat, mainGroup, mainMesh, driftMeshes, scatter, MAIN };
}
