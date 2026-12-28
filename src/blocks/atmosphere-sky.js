// 天空穹顶与远处离岛：全程序化 ShaderMaterial，输出线性颜色（后期管线统一做 sRGB 转换）。
import * as THREE from 'three';
import { SUN } from '../core/constants.js';
import { rng, range, clamp, smoothstep } from '../core/utils.js';

export const SKY_RADIUS = 500;

// 指向太阳的单位向量（与主光方向一致：position - target）。
export function sunDirection() {
  return new THREE.Vector3(...SUN.position).sub(new THREE.Vector3(...SUN.target)).normalize();
}

const SKY_VS = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FS = /* glsl */ `
precision highp float;
uniform vec3 uSunDir;
uniform vec3 uDeep;
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uBand;
uniform vec3 uBelow;
uniform vec3 uHaze;
uniform vec3 uSunCore;
uniform vec3 uSunGlow;
varying vec3 vWorldPos;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 d = normalize(vWorldPos - cameraPosition);
  float h = d.y;

  // 画面中实际可见的天空大多在视平线以下（预设相机俯角大）。把“地平线亮带”放在 h≈-0.25，
  // 往上只用约 5° 就过渡到钴蓝，保证 hero/front 画面上半部是通透钴蓝；往下快速回到浅青蓝做海雾底。
  float x = h + 0.25;
  vec3 upper = mix(uHorizon, uMid, smoothstep(0.0, 0.05, x));
  upper = mix(upper, uZenith, smoothstep(0.025, 0.135, x));
  // 35° 以上再略深一层
  upper = mix(upper, uDeep, smoothstep(0.45, 0.85, x));

  vec3 lower = mix(uHorizon, uBand, smoothstep(0.0, 0.09, -x));
  lower = mix(lower, uBelow, smoothstep(0.11, 0.5, -x));

  vec3 col = mix(lower, upper, smoothstep(-0.02, 0.02, x));

  // 贴地平线的窄条海玻璃青亮带，托住远处离岛
  float hz = exp(-pow((h + 0.285) / 0.04, 2.0));
  col = mix(col, uHaze, hz * 0.24);

  // 太阳方向：收紧的暖白日光晕，避免整片天空发白
  float sd = max(dot(d, uSunDir), 0.0);
  float halo = pow(sd, 6.0) * 0.06
             + pow(sd, 28.0) * 0.13
             + pow(sd, 140.0) * 0.3
             + pow(sd, 1200.0) * 0.55;
  col += uSunGlow * halo;

  // 太阳盘（约 0.9 度半径，边缘柔化）
  float disc = smoothstep(0.99984, 0.99993, sd);
  col = mix(col, uSunCore, disc);

  // 极轻微的大尺度明暗起伏，避免渐变过于机械
  float n = vnoise(d.xz * 4.0 + d.y * 2.5) - 0.5;
  col *= 1.0 + n * 0.028;

  // 抖动防色带
  col += (hash12(gl_FragCoord.xy) - 0.5) * (1.5 / 255.0);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export function createSky(ctx) {
  const sunDir = sunDirection();
  const uniforms = {
    uSunDir: { value: sunDir },
    uDeep: { value: new THREE.Color('#0f47bd') },
    uZenith: { value: new THREE.Color('#1558cf') },
    uMid: { value: new THREE.Color('#2679e2') },
    uHorizon: { value: new THREE.Color('#7fd6fb') },
    uBand: { value: new THREE.Color('#b6e9ff') },
    uBelow: { value: new THREE.Color('#82d0f5') },
    uHaze: { value: new THREE.Color('#d2f1ff') },
    uSunCore: { value: new THREE.Color('#fffaf0') },
    uSunGlow: { value: new THREE.Color('#ffe7b8') },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'SkyDomeShader',
    uniforms,
    vertexShader: SKY_VS,
    fragmentShader: SKY_FS,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 64, 40), mat);
  mesh.name = 'skyDome';
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.noOutline = true;
  return { mesh, uniforms, sunDir, radius: SKY_RADIUS };
}

// ---------------------------------------------------------------------------
// 远处离岛：低多边形高度场 + 空气透视淡出
// ---------------------------------------------------------------------------

const ISLAND_VS = /* glsl */ `
attribute float aH;
varying vec3 vNormalW;
varying float vH;
void main() {
  vH = aH;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ISLAND_FS = /* glsl */ `
precision highp float;
uniform vec3 uTop;
uniform vec3 uBase;
uniform vec3 uHazeCol;
uniform vec3 uSunDir;
uniform float uOpacity;
varying vec3 vNormalW;
varying float vH;

void main() {
  vec3 N = normalize(vNormalW);
  float lit = dot(N, uSunDir) * 0.5 + 0.5;
  float k = smoothstep(0.2, 0.96, vH);
  vec3 col = mix(uBase, uTop, k);
  // 受光坡面略亮、背光坡面沉一点，保留低多边形的折面感
  col *= 0.92 + 0.14 * smoothstep(0.35, 0.85, lit) * smoothstep(0.25, 0.65, vH);
  // 下半部融进海雾，只留若隐若现的山脊线
  float fade = smoothstep(0.0, 0.62, vH);
  col = mix(uHazeCol, col, fade);
  float alpha = smoothstep(0.0, 0.5, vH) * uOpacity;
  gl_FragColor = vec4(col, alpha);
}
`;

function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function buildIslandGeometry(spec) {
  const seg = spec.seg || 26;
  const sx = spec.radius * (spec.aspectX || 1);
  const sz = spec.radius * (spec.aspectZ || 1);
  const n = seg + 1;
  const positions = new Float32Array(n * n * 3);
  const hs = new Float32Array(n * n);
  const seed = spec.seed || 1;
  const heights = [];
  let maxH = 0.0001;

  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const u = (ix / seg) * 2 - 1;
      const v = (iz / seg) * 2 - 1;
      // 轻微扭曲网格，避免规整的椭圆底边
      const wx = u + (vnoise2(u * 2.1 + seed * 3.1, v * 2.1 + seed) - 0.5) * 0.16;
      const wz = v + (vnoise2(u * 2.3 + seed * 1.7, v * 2.3 + seed * 5.3) - 0.5) * 0.16;
      const px = wx * sx;
      const pz = wz * sz;
      let h = 0;
      for (let k = 0; k < spec.peaks.length; k++) {
        const pk = spec.peaks[k];
        const dx = px - pk.x;
        const dz = pz - pk.z;
        const g = Math.exp(-(dx * dx + dz * dz) / (pk.r * pk.r) * 1.5);
        h = Math.max(h, pk.h * Math.pow(g, 1.15));
      }
      // 山脊细碎起伏
      const ridge = vnoise2(px * 0.11 + seed * 7.7, pz * 0.11 + seed * 2.3);
      h *= 0.84 + ridge * 0.34;
      // 边缘收束到 0
      const edge = 1 - smoothstep(0.7, 1.0, Math.max(Math.abs(wx), Math.abs(wz)));
      h *= edge;
      if (h > maxH) maxH = h;
      heights.push(h);
      const i = iz * n + ix;
      positions[i * 3] = px;
      positions[i * 3 + 1] = h * spec.height;
      positions[i * 3 + 2] = pz;
    }
  }

  const indices = [];
  for (let iz = 0; iz < seg; iz++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iz * n + ix;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      // 跳过完全贴着底面的四边形
      if (heights[a] + heights[b] + heights[c] + heights[d] < 1e-5) continue;
      indices.push(a, c, b, b, c, d);
    }
  }

  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo = geo.toNonIndexed();
  const pos = geo.attributes.position;
  const aH = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    aH[i] = clamp(pos.getY(i) / (maxH * spec.height), 0, 1);
  }
  geo.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// 远处离岛：体量小、位置远、颜色淡，只作为海平线外侧若隐若现的海岸线剪影。
// 3 座在主视角（hero）左后/右后露出，另外 3 座分布在右侧与正面，旋转视角也有远景。
const ISLAND_SPECS = [
  {
    name: 'islandBackLeftOuter',
    x: -242, z: -142, baseY: -6, radius: 36, aspectX: 1.38, aspectZ: 0.9, height: 13.5, seed: 11,
    peaks: [
      { x: -12, z: -1, h: 1.0, r: 12.5 },
      { x: 4, z: 2, h: 0.82, r: 10.5 },
      { x: 18, z: -3, h: 0.58, r: 8.5 },
      { x: -24, z: 4, h: 0.44, r: 7.5 },
    ],
    top: '#6d9cbe', base: '#97c3df', opacity: 0.86,
  },
  {
    name: 'islandBackLeftFar',
    x: -178, z: -238, baseY: -6, radius: 36, aspectX: 1.26, aspectZ: 0.95, height: 16.5, seed: 23,
    peaks: [
      { x: -9, z: 0, h: 1.0, r: 12 },
      { x: 6, z: -2, h: 0.85, r: 11 },
      { x: 19, z: 3, h: 0.54, r: 8.5 },
      { x: -21, z: 3, h: 0.46, r: 8 },
    ],
    top: '#80accb', base: '#a8d0e8', opacity: 0.72,
  },
  {
    name: 'islandBackRight',
    x: 42, z: -290, baseY: -6, radius: 34, aspectX: 1.32, aspectZ: 0.9, height: 12.5, seed: 37,
    peaks: [
      { x: -10, z: 0, h: 0.88, r: 11.5 },
      { x: 4, z: 3, h: 1.0, r: 10.5 },
      { x: 17, z: -2, h: 0.6, r: 8.5 },
    ],
    top: '#719fc0', base: '#9cc7e2', opacity: 0.8,
  },
  {
    name: 'islandRight',
    x: 228, z: 36, baseY: -6, radius: 38, aspectX: 1.1, aspectZ: 1.0, height: 15, seed: 51,
    peaks: [
      { x: 0, z: -6, h: 1.0, r: 13 },
      { x: -10, z: 8, h: 0.72, r: 11 },
      { x: 9, z: 10, h: 0.58, r: 9 },
    ],
    top: '#6c9bbc', base: '#96c2de', opacity: 0.84,
  },
  {
    name: 'islandFrontRight',
    x: 132, z: 288, baseY: -5, radius: 38, aspectX: 1.32, aspectZ: 0.9, height: 11.5, seed: 67,
    peaks: [
      { x: -16, z: 0, h: 0.66, r: 11 },
      { x: 1, z: 2, h: 1.0, r: 13 },
      { x: 18, z: -2, h: 0.58, r: 9 },
    ],
    top: '#76a3c4', base: '#a0cae4', opacity: 0.78,
  },
  {
    name: 'islandFrontLeft',
    x: 14, z: 308, baseY: -5, radius: 36, aspectX: 1.25, aspectZ: 0.9, height: 12, seed: 83,
    peaks: [
      { x: -10, z: 0, h: 1.0, r: 12 },
      { x: 6, z: 2, h: 0.7, r: 10 },
      { x: 20, z: -1, h: 0.5, r: 8 },
    ],
    top: '#7eabcb', base: '#a8d0e8', opacity: 0.7,
  },
];

export function createFarIslands(ctx) {
  const group = new THREE.Group();
  group.name = 'farIslands';
  const sunDir = sunDirection();
  const hazeCol = new THREE.Color('#b4dff6');
  const items = [];
  for (const spec of ISLAND_SPECS) {
    const geo = buildIslandGeometry(spec);
    const mat = new THREE.ShaderMaterial({
      name: `IslandShader:${spec.name}`,
      uniforms: {
        uTop: { value: new THREE.Color(spec.top) },
        uBase: { value: new THREE.Color(spec.base) },
        uHazeCol: { value: hazeCol },
        uSunDir: { value: sunDir },
        uOpacity: { value: spec.opacity },
      },
      vertexShader: ISLAND_VS,
      fragmentShader: ISLAND_FS,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = spec.name;
    mesh.position.set(spec.x, spec.baseY, spec.z);
    mesh.renderOrder = -50;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.noOutline = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    items.push({ spec, mesh, mat });
  }
  return { group, items };
}
