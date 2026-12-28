// 盛夏离岛生活气息：T4 大树群、绣球花、爬墙藤蔓、水泥电线杆与电线、分类垃圾桶、风向袋与褪色三角旗。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, range, TAU, lerp, catenaryPoints, canvasTexture, JP_SANS } from '../core/utils.js';
import { textPlane, blobGeo } from './town-common.js';
import { STAIR_PLANTERS } from './town-stairs.js';

// ---------- 树木 ----------
const FOLIAGE_COLORS = ['#123b2a', '#1c5a3a', '#2f7d40', '#63ab49'];
// 相对树冠中心（单位 R）：[x, y, z, 半径系数, 色阶] —— 多团叠层 + 下层垂枝团，形成上凸下收的蓬松宽冠
const BLOB_LAYOUT = [
  [0.0, 0.0, 0.0, 0.62, 1],
  [-0.58, 0.06, 0.18, 0.54, 2],
  [0.56, 0.02, 0.2, 0.55, 1],
  [0.04, 0.1, -0.56, 0.55, 0],
  [-0.36, 0.44, 0.18, 0.48, 3],
  [0.38, 0.42, -0.12, 0.46, 3],
  [-0.24, -0.26, 0.46, 0.5, 1],
  [0.44, -0.22, -0.3, 0.5, 0],
  [-0.66, -0.12, -0.24, 0.45, 1],
  [0.14, -0.2, -0.6, 0.44, 0],
  [0.04, 0.58, 0.02, 0.42, 2],
  [-0.78, 0.14, 0.1, 0.38, 2],
  [0.76, -0.04, 0.0, 0.4, 1],
  [-0.2, -0.46, 0.0, 0.4, 0],
  [0.36, -0.4, 0.18, 0.36, 2],
  [-0.34, 0.14, -0.52, 0.42, 0],
  // 下层垂枝团与侧向小团：压低树冠下缘、打破圆球轮廓
  [-0.5, -0.62, 0.3, 0.36, 1],
  [0.5, -0.6, -0.24, 0.36, 0],
  [-0.12, -0.68, -0.46, 0.34, 0],
  [0.2, -0.7, 0.42, 0.32, 1],
  [0.8, 0.28, 0.3, 0.36, 2],
  [-0.72, 0.34, -0.28, 0.36, 3],
  [-0.86, -0.34, 0.32, 0.3, 1],
  [0.84, -0.34, -0.12, 0.3, 0],
];

function addTree(T, kit, spec) {
  const { x, y, z, h, R, seed } = spec;
  const r = rng(seed);
  const leanX = (r() - 0.5) * 0.8;
  const leanZ = (r() - 0.5) * 0.8;
  const cx = x + leanX, cz = z + leanZ;
  const baseR = 0.26 + h * 0.032;
  const forkH = h * (0.36 + r() * 0.05);
  // 树冠中心（相对树基高度）；下层垂枝团把树冠下缘压到约 h - 2.14R，避免细高「棒棒糖」轮廓
  const crownY = h - R * 1.12;
  const p0 = [x, y, z];
  const pMid = [x + leanX * 0.25 + (r() - 0.5) * 0.25, y + forkH * 0.55, z + leanZ * 0.25 + (r() - 0.5) * 0.25];
  const pFork = [x + leanX * 0.55, y + forkH, z + leanZ * 0.55];
  const pTop = [cx, y + crownY - R * 0.15, cz];
  // 主干：根部粗壮、向上收分，中段开始分叉
  kit.rod('trunk', p0, pMid, baseR * 1.15, { r2: baseR * 0.86, seg: 12 });
  kit.rod('trunk', pMid, pFork, baseR * 0.86, { r2: baseR * 0.66, seg: 10 });
  kit.rod('trunk', pFork, pTop, baseR * 0.66, { r2: baseR * 0.32, seg: 9 });
  // 根盘
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + r() * 0.5;
    const rr = baseR * (0.9 + r() * 0.3);
    const len = 0.9 + r() * 0.7;
    kit.rod('trunkDark', [x + Math.cos(a) * rr * 0.5, y + 0.85, z + Math.sin(a) * rr * 0.5], [x + Math.cos(a) * (rr + len), y - 0.04, z + Math.sin(a) * (rr + len)], 0.13, { r2: 0.03, seg: 6 });
  }
  // 主枝：从分叉处伸向树冠下层与四周，撑起宽冠幅
  const nb = 6;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + 0.35 + r() * 0.45;
    const br = R * (0.55 + r() * 0.28);
    const from = i < 4 ? pFork : pTop;
    const ty = y + crownY - R * (0.08 + r() * 0.3);
    const to = [cx + Math.cos(a) * br, ty, cz + Math.sin(a) * br];
    const mid = [(from[0] + to[0]) / 2 + Math.cos(a) * 0.35, (from[1] + to[1]) / 2 + 0.35, (from[2] + to[2]) / 2 + Math.sin(a) * 0.35];
    kit.rod('trunk', from, mid, baseR * 0.4, { r2: baseR * 0.24, seg: 8 });
    kit.rod('trunk', mid, to, baseR * 0.24, { r2: baseR * 0.08, seg: 6 });
  }
  // 上层小枝
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 1.1 + r() * 0.4;
    const to = [cx + Math.cos(a) * R * 0.48, y + crownY + R * 0.26, cz + Math.sin(a) * R * 0.48];
    kit.rod('trunk', pTop, to, baseR * 0.24, { r2: baseR * 0.06, seg: 6 });
  }
  // 树冠团块（顶点色，单独网格便于随风轻摆）
  const rot = r() * TAU;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const geos = [];
  for (let i = 0; i < BLOB_LAYOUT.length; i++) {
    const [ox, oy, oz, rf, ci] = BLOB_LAYOUT[i];
    const rx = ox * cr - oz * sr;
    const rz = ox * sr + oz * cr;
    const rad = R * rf * (0.9 + r() * 0.2);
    const g = blobGeo(rad, seed * 31 + i * 7, FOLIAGE_COLORS[ci], { detail: 1, sy: 0.82, jitter: rad * 0.26 });
    g.translate(leanX + rx * R, crownY + oy * R, leanZ + rz * R);
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, T.foliageVC);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'town:tree-crown';
  T.group.add(mesh);
  const sway = spec.sway ?? 1;
  const ph = r() * TAU;
  T.anim.push((t) => {
    mesh.rotation.z = Math.sin(t * 0.62 + ph) * 0.013 * sway + Math.sin(t * 1.13 + ph * 1.7) * 0.004 * sway;
    mesh.rotation.x = Math.sin(t * 0.47 + ph * 1.3) * 0.01 * sway;
    // 轻微呼吸式起伏
    mesh.scale.setScalar(1 + Math.sin(t * 0.5 + ph) * 0.007 * sway);
  });
}

export const TREES = [
  // ---- T4 神社两侧与后方的浓密树荫（高 11~15m，宽冠 2.3R，高低错落）----
  // 左侧树群：最近一棵退到鸟居左侧，不遮匾额与朱红鸟居
  { x: -19.6, z: -57.3, y: 19.5, h: 14.6, R: 5.0, seed: 301, sway: 1.05 },
  { x: -15.8, z: -59.6, y: 19.5, h: 11.6, R: 4.0, seed: 302, sway: 0.8 },
  { x: -25.4, z: -56.2, y: 19.5, h: 15.2, R: 5.3, seed: 303, sway: 1.0 },
  { x: -31.4, z: -58.6, y: 19.5, h: 12.8, R: 4.8, seed: 304, sway: 1.05 },
  { x: -37.4, z: -56.0, y: 19.5, h: 14.8, R: 5.1, seed: 305, sway: 0.95 },
  { x: -43.8, z: -58.2, y: 19.5, h: 12.2, R: 4.6, seed: 306, sway: 1.0 },
  { x: -49.8, z: -56.2, y: 19.5, h: 14.2, R: 4.9, seed: 307, sway: 0.95 },
  { x: -56.4, z: -57.8, y: 19.5, h: 12.6, R: 4.6, seed: 308, sway: 0.95 },
  // 右侧树群：最近一棵略靠右后，为鸟居留出完整轮廓
  { x: 4.4, z: -58.7, y: 19.5, h: 15.0, R: 5.2, seed: 309, sway: 1.05 },
  { x: 8.8, z: -55.9, y: 19.5, h: 11.0, R: 4.0, seed: 310, sway: 0.8 },
  { x: 13.2, z: -57.9, y: 19.5, h: 15.4, R: 5.4, seed: 311, sway: 1.05 },
  { x: 18.0, z: -55.4, y: 19.5, h: 12.0, R: 4.3, seed: 312, sway: 0.9 },
  { x: 22.8, z: -57.3, y: 19.5, h: 14.6, R: 5.0, seed: 313, sway: 1.0 },
  { x: 28.2, z: -55.6, y: 19.5, h: 11.4, R: 4.2, seed: 314, sway: 0.9 },
  { x: 31.0, z: -58.8, y: 19.5, h: 13.8, R: 4.6, seed: 315, sway: 0.95 },
  // 林下层小乔木（T4 前沿，遮住后排大树的树干下段，形成错落林缘）
  { x: -16.4, z: -54.6, y: 19.5, h: 7.4, R: 3.2, seed: 331, sway: 0.75 },
  { x: -26.0, z: -54.2, y: 19.5, h: 8.0, R: 3.5, seed: 332, sway: 0.75 },
  { x: -36.8, z: -54.0, y: 19.5, h: 7.2, R: 3.1, seed: 333, sway: 0.7 },
  { x: 7.2, z: -54.2, y: 19.5, h: 7.2, R: 3.2, seed: 334, sway: 0.75 },
  { x: 17.4, z: -53.9, y: 19.5, h: 7.8, R: 3.4, seed: 335, sway: 0.75 },
  { x: 26.0, z: -53.9, y: 19.5, h: 7.0, R: 3.0, seed: 336, sway: 0.7 },
  // ---- 左侧台地尽端树群（x < -52）----
  { x: -53.6, z: -29.2, y: 4.2, h: 9.2, R: 3.9, seed: 321, sway: 0.9 },
  { x: -57.2, z: -32.8, y: 4.2, h: 7.8, R: 3.2, seed: 322, sway: 0.8 },
  { x: -53.8, z: -38.2, y: 8.8, h: 9.8, R: 4.0, seed: 323, sway: 0.9 },
  { x: -57.4, z: -42.0, y: 8.8, h: 8.0, R: 3.3, seed: 324, sway: 0.8 },
  { x: -53.6, z: -46.8, y: 13.8, h: 10.0, R: 4.1, seed: 325, sway: 0.9 },
  { x: -57.4, z: -49.8, y: 13.8, h: 8.4, R: 3.4, seed: 326, sway: 0.8 },
  // ---- 右侧台地角落小树 ----
  { x: 30.8, z: -36.1, y: 8.8, h: 7.4, R: 2.9, seed: 327, sway: 0.85 },
  { x: 30.6, z: -50.9, y: 13.8, h: 7.6, R: 2.8, seed: 328, sway: 0.85 },
];

// ---------- 绣球花 ----------
const HYDRANGEA_SPOTS = [
  // 石阶平台石花坛
  { x: 8.72, y: 4.75, z: -26.1, s: 0.92, tone: 'blue' },
  { x: 0.35, y: 4.75, z: -26.05, s: 0.9, tone: 'purple' },
  { x: 7.45, y: 9.35, z: -36.15, s: 0.92, tone: 'mix' },
  { x: -2.5, y: 9.35, z: -36.15, s: 0.9, tone: 'blue' },
  { x: 4.45, y: 14.35, z: -45.55, s: 0.86, tone: 'purple' },
  // 梯脚与餐厅周边（T0）
  { x: 8.9, y: 0, z: -15.5, s: 1.0, tone: 'blue' },
  { x: 1.75, y: 0, z: -19.3, s: 0.95, tone: 'purple' },
  { x: 8.95, y: 0, z: -21.6, s: 0.85, tone: 'mix' },
  { x: 9.05, y: 0, z: -10.45, s: 0.85, tone: 'blue' },
  { x: 26.15, y: 0, z: -14.45, s: 1.0, tone: 'mix' },
  { x: 26.25, y: 0, z: -20.0, s: 0.9, tone: 'purple' },
  // 各层平台与民居间
  { x: -2.1, y: 4.2, z: -26.5, s: 0.88, tone: 'purple' },
  { x: 9.45, y: 8.8, z: -36.35, s: 0.85, tone: 'blue' },
  { x: 4.85, y: 13.8, z: -47.4, s: 0.92, tone: 'mix' },
  { x: -10.3, y: 13.8, z: -46.4, s: 0.9, tone: 'blue' },
  // 神社院外
  { x: -13.6, y: 19.5, z: -53.4, s: 0.92, tone: 'purple' },
  { x: -0.4, y: 19.5, z: -53.4, s: 0.9, tone: 'blue' },
  { x: -13.0, y: 19.5, z: -58.0, s: 0.85, tone: 'mix' },
  // 左侧台地石墙花坛（bed 顶面 y+0.4）
  { x: -38.65, y: 4.6, z: -25.9, s: 0.62, tone: 'blue' },
  { x: -36.95, y: 4.6, z: -25.9, s: 0.56, tone: 'mix' },
  { x: -51.6, y: 4.6, z: -25.9, s: 0.62, tone: 'purple' },
  { x: -43.0, y: 9.2, z: -35.85, s: 0.6, tone: 'mix' },
  { x: -41.35, y: 9.2, z: -35.85, s: 0.55, tone: 'blue' },
  { x: -52.4, y: 9.2, z: -36.45, s: 0.62, tone: 'purple' },
  { x: -52.6, y: 14.2, z: -45.45, s: 0.6, tone: 'mix' },
  { x: -53.35, y: 14.2, z: -45.45, s: 0.5, tone: 'blue' },
  { x: 9.6, y: 4.6, z: -27.8, s: 0.66, tone: 'blue' },
];

// 左侧台地与台阶旁的矮石墙花坛（石砌池壁 + 压顶 + 种植土，绣球花另由 HYDRANGEA_SPOTS 补上）
const FLOWER_BEDS = [
  { x: -37.8, y: 4.2, z: -25.9, w: 3.3, d: 1.0 },
  { x: -51.6, y: 4.2, z: -25.9, w: 2.9, d: 1.0 },
  { x: -42.15, y: 8.8, z: -35.85, w: 3.5, d: 1.0 },
  { x: -52.4, y: 8.8, z: -36.45, w: 2.8, d: 1.0 },
  { x: -52.6, y: 13.8, z: -45.45, w: 2.8, d: 1.0 },
  { x: 9.6, y: 4.2, z: -27.8, w: 2.0, d: 1.15 },
];

function addFlowerBed(kit, b, seed) {
  const r = rng(seed);
  const { x, y, z, w, d } = b;
  const h = 0.42;
  // 池壁与压顶
  kit.box('stoneWall', w, h, d, x, y + h / 2, z, { uv: [w / 1.25, h / 0.7] });
  kit.box('stoneLight', w + 0.12, 0.09, d + 0.12, x, y + h - 0.015, z);
  kit.box('stepDark', w - 0.26, 0.05, d - 0.26, x, y + h + 0.025, z);
  // 池壁竖向石缝与压顶分块
  const nSeg = Math.max(3, Math.round(w / 0.55));
  for (let i = 1; i < nSeg; i++) {
    const sx = x - w / 2 + (i * w) / nSeg;
    kit.box('stepMid', 0.06, h * 0.86, 0.04, sx, y + h * 0.46, z + d / 2 + 0.015);
    kit.box('stepMid', 0.05, 0.1, 0.16, sx, y + h - 0.005, z + d / 2 + 0.02);
  }
  kit.box('stepMid', w + 0.1, 0.05, 0.06, x, y + h * 0.52, z + d / 2 + 0.02);
  // 土壤上的低矮叶丛与小花
  for (let i = 0; i < 5; i++) {
    const lx = x + (r() - 0.5) * (w - 0.7);
    kit.ico(i % 2 ? 'leafMid' : 'leafBright', range(r, 0.13, 0.2), 0, lx, y + h + 0.08, z + (r() - 0.5) * (d - 0.4), { sy: 0.7, ry: r() * TAU });
  }
  for (let i = 0; i < 4; i++) {
    const fk = ['flowerYellow', 'flowerRed', 'hydraPink', 'flowerYellow'][i % 4];
    kit.ico(fk, 0.055, 0, x + (r() - 0.5) * (w - 0.5), y + h + 0.2 + r() * 0.06, z + (r() - 0.5) * (d - 0.35), { sy: 0.85 });
  }
  return h;
}
const TONE_SETS = {
  blue: ['hydraBlue', 'hydraBlue2', 'hydraBlue', 'hydraLilac'],
  purple: ['hydraPurple', 'hydraLilac', 'hydraPurple', 'hydraBlue'],
  mix: ['hydraBlue', 'hydraPurple', 'hydraLilac', 'hydraBlue2', 'hydraPink'],
};

function addHydrangea(kit, x, y, z, s, tone, seed) {
  const r = rng(seed);
  const cols = TONE_SETS[tone];
  // 叶丛底团
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + r() * 0.8;
    kit.ico(i % 2 ? 'leafDeep' : 'leafMid', range(r, 0.3, 0.42) * s, 0, x + Math.cos(a) * 0.22 * s, y + 0.22 * s, z + Math.sin(a) * 0.22 * s, {
      sy: 0.55,
      ry: r() * TAU,
    });
  }
  // 大叶片：扁平多面体，向外放射
  const nLeaf = 16;
  for (let i = 0; i < nLeaf; i++) {
    const a = (i / nLeaf) * TAU + (r() - 0.5) * 0.4;
    const rad = range(r, 0.34, 0.68) * s;
    const ly = y + range(r, 0.2, 0.48) * s;
    const lk = i % 3 === 0 ? 'leafBright' : i % 3 === 1 ? 'leafMid' : 'leafDeep';
    kit.ico(lk, range(r, 0.2, 0.3) * s, 0, x + Math.cos(a) * rad, ly, z + Math.sin(a) * rad, {
      sx: 0.72,
      sy: 0.2,
      sz: 1.15,
      ry: -a + Math.PI / 2,
      rx: range(r, -0.3, 0.3),
      rz: range(r, -0.25, 0.25),
    });
  }
  // 花球：4~5 颗，每颗由 12~15 个小球组成
  const nHead = 4 + ((r() * 2) | 0);
  for (let h = 0; h < nHead; h++) {
    const a = (h / nHead) * TAU + r() * 0.9;
    const rad = (h === 0 ? 0.08 : range(r, 0.3, 0.5)) * s;
    const hx = x + Math.cos(a) * rad;
    const hz = z + Math.sin(a) * rad;
    const hy = y + range(r, 0.52, 0.74) * s;
    const hr = range(r, 0.17, 0.215) * s;
    const c0 = cols[(h + ((r() * 3) | 0)) % cols.length];
    kit.ico(c0, hr * 0.72, 0, hx, hy, hz);
    const nBall = 13;
    for (let k = 0; k < nBall; k++) {
      // 黄金角螺旋分布在球面上半部
      const t = (k + 0.5) / nBall;
      const phi = Math.acos(1 - 1.35 * t);
      const theta = k * 2.39996 + h * 1.7;
      const bx = hx + Math.sin(phi) * Math.cos(theta) * hr * 0.82;
      const by = hy + Math.cos(phi) * hr * 0.78;
      const bz = hz + Math.sin(phi) * Math.sin(theta) * hr * 0.82;
      const ck = cols[(k + h * 2 + ((r() * 2) | 0)) % cols.length];
      kit.ico(ck, range(r, 0.045, 0.062) * s, 0, bx, by, bz, { sy: 0.92 });
    }
  }
}

// ---------- 爬墙藤蔓 ----------
function addVine(kit, opts) {
  const { axis, plane, a0, a1, y0, y1, normal, runners = 5, leaves = 40, seed = 1, flowers = 0 } = opts;
  const r = rng(seed);
  const pt = (a, y, off) => {
    if (axis === 'x') return [plane + normal * off, y, a];
    return [a, y, plane + normal * off];
  };
  for (let run = 0; run < runners; run++) {
    let a = lerp(a0, a1, (run + 0.5 + (r() - 0.5) * 0.5) / runners);
    const startY = y0 + r() * 0.3;
    const endY = lerp(startY + (y1 - y0) * 0.35, y1, 0.55 + r() * 0.45);
    const steps = Math.max(4, Math.round(leaves / runners));
    const pts = [];
    for (let i = 0; i <= 3; i++) pts.push(pt(a, lerp(startY, endY, i / 3), 0.06));
    // 主藤（细圆柱沿阶梯状折线）
    let prev = pt(a, startY, 0.06);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const y = lerp(startY, endY, t);
      a += (r() - 0.5) * 0.5;
      a = Math.max(a0, Math.min(a1, a));
      const off = 0.06 + r() * 0.05;
      const cur = pt(a, y, off);
      if (i % 2 === 0) {
        kit.rod('leafDeep', prev, cur, 0.022, { seg: 4 });
        prev = cur;
      }
      // 叶片 1~2 片
      const nL = 1 + (r() > 0.55 ? 1 : 0);
      for (let k = 0; k < nL; k++) {
        const la = a + (r() - 0.5) * 0.55;
        const ly = y + (r() - 0.5) * 0.3;
        const lr = range(r, 0.1, 0.19);
        const off2 = 0.07 + r() * 0.1;
        const p = pt(la, ly, off2);
        const lk = r() > 0.72 ? 'leafBright' : r() > 0.4 ? 'leafMid' : 'leafDeep';
        kit.ico(lk, lr, 0, p[0], p[1], p[2], {
          sx: 0.95,
          sy: 0.32,
          sz: 0.95,
          ry: r() * TAU,
          rx: (r() - 0.5) * 0.8,
          rz: (r() - 0.5) * 0.8,
        });
      }
      if (flowers && r() < flowers / steps) {
        const p = pt(a + (r() - 0.5) * 0.4, y + (r() - 0.5) * 0.2, 0.14);
        const fk = r() > 0.5 ? 'hydraBlue' : 'hydraLilac';
        kit.ico(fk, 0.075, 0, p[0], p[1], p[2], { sy: 0.8 });
      }
    }
  }
}

// ---------- 电线杆与电线 ----------
const POLES = [
  { id: 'P0', x: 29.5, y: 0, z: -11.5, h: 8.3, arm: [0.08, -0.996] },
  { id: 'P1', x: 9.5, y: 0, z: -13.2, h: 8.2, arm: [0.92, -0.38] },
  { id: 'P2', x: 11.5, y: 4.2, z: -29.5, h: 8.0, arm: [0.99, 0.12], transformer: true },
  { id: 'P3', x: 7.5, y: 8.8, z: -38.5, h: 8.0, arm: [0.9, -0.44], transformer: true },
  { id: 'P4', x: 2.5, y: 13.8, z: -46.5, h: 8.0, arm: [0.85, -0.53] },
  { id: 'P5', x: -18.0, y: 0, z: -15.2, h: 7.8, arm: [0.1, -0.995] },
];

function buildPole(kit, p, r) {
  const { x, y, z, h } = p;
  const [nx, nz] = p.arm;
  // 锥形水泥杆
  kit.cyl('concretePole', 0.12, 0.2, h, 12, x, y + h / 2, z);
  kit.cyl('concreteShade', 0.24, 0.26, 0.22, 12, x, y + 0.11, z);
  kit.cyl('concretePole', 0.1, 0.1, 0.12, 10, x, y + h + 0.04, z);
  // 横担（沿 arm 方向，即垂直于线路）
  const armAng = Math.atan2(-nz, nx);
  const arms = [
    { dy: -0.55, len: 1.95, offs: [-0.68, 0, 0.68] },
    { dy: -1.12, len: 1.5, offs: [-0.48, 0.48] },
  ];
  for (const arm of arms) {
    const ay = y + h + arm.dy;
    kit.box('metalSteel', arm.len, 0.09, 0.09, x, ay, z, { ry: armAng });
    kit.box('metalSteel', 0.1, 0.26, 0.1, x, ay - 0.08, z, { ry: armAng });
    for (const off of arm.offs) {
      const ix = x + nx * off;
      const iz = z + nz * off;
      // 绝缘子
      kit.cyl('plasticWhite', 0.05, 0.065, 0.12, 8, ix, ay + 0.11, iz);
      kit.cyl('plasticWhite', 0.075, 0.075, 0.035, 8, ix, ay + 0.12, iz);
      kit.cyl('metalSteel', 0.022, 0.022, 0.09, 5, ix, ay + 0.04, iz);
    }
  }
  // 脚钉（爬梯）
  for (let yy = 2.2; yy < h - 1.5; yy += 0.44) {
    const s = Math.round(yy / 0.44) % 2 ? 1 : -1;
    kit.rod('metalSteel', [x, y + yy, z], [x + s * 0.34, y + yy + 0.03, z + 0.06 * s], 0.022, { seg: 5 });
  }
  // 编号牌
  kit.box('plasticWhite', 0.03, 0.22, 0.15, x + 0.19, y + 1.75, z, { ry: armAng });
  // 变压器桶
  if (p.transformer) {
    const bx = x - nx * 0.5, bz = z - nz * 0.5;
    const by = y + h - 2.35;
    kit.box('metalSteel', 0.9, 0.1, 0.2, x - nx * 0.26, by + 0.5, z - nz * 0.26, { ry: armAng });
    for (const s of [-0.26, 0.26]) {
      const tx = x - nx * (0.5 + s * 0.0) + (nz * s * 1.0) * 0.0 + nx * 0.0;
      const cx = x - nx * 0.5 + (-nz) * s * 1.2 * 0.0;
      kit.cyl('concreteShade', 0.27, 0.27, 0.78, 12, x - nx * 0.52 + (-nz) * s, by, z - nz * 0.52 + nx * s);
      kit.cyl('concretePole', 0.29, 0.29, 0.06, 12, x - nx * 0.52 + (-nz) * s, by + 0.41, z - nz * 0.52 + nx * s);
      kit.cyl('concretePole', 0.29, 0.29, 0.06, 12, x - nx * 0.52 + (-nz) * s, by - 0.36, z - nz * 0.52 + nx * s);
      kit.cyl('plasticWhite', 0.055, 0.07, 0.16, 8, x - nx * 0.52 + (-nz) * s, by + 0.52, z - nz * 0.52 + nx * s);
    }
    kit.box('metalSteel', 0.14, 0.1, 0.14, x - nx * 0.2, by + 0.05, z - nz * 0.2);
  }
}

function buildPolesAndWires(kit, T) {
  const r = rng(880);
  const byId = {};
  for (const p of POLES) {
    buildPole(kit, p, r);
    byId[p.id] = p;
  }
  // 绝缘子世界坐标
  const ins = (p, off, dy) => [p.x + p.arm[0] * off, p.y + p.h + dy, p.z + p.arm[1] * off];
  const spans = [
    ['P5', 'P1', 0.95],
    ['P0', 'P1', 0.85],
    ['P1', 'P2', 0.62],
    ['P2', 'P3', 0.55],
    ['P3', 'P4', 0.5],
  ];
  for (const [a, b, sag] of spans) {
    const pa = byId[a], pb = byId[b];
    for (const off of [-0.68, 0, 0.68]) {
      const A = ins(pa, off, -0.43);
      const B = ins(pb, off, -0.43);
      const dist = Math.hypot(B[0] - A[0], B[2] - A[2]);
      kit.tube('metalDark', catenaryPoints(A, B, sag * (0.7 + dist / 30), 14), 0.05, { seg: 26, radial: 5 });
    }
    for (const off of [-0.48, 0.48]) {
      const A = ins(pa, off, -1.0);
      const B = ins(pb, off, -1.0);
      const dist = Math.hypot(B[0] - A[0], B[2] - A[2]);
      kit.tube('metalDark', catenaryPoints(A, B, sag * 1.15 * (0.7 + dist / 30), 12), 0.062, { seg: 24, radial: 5 });
    }
    // 杆间通信线（更低一层）
    const A = [pa.x - pa.arm[0] * 0.2, pa.y + pa.h - 1.85, pa.z - pa.arm[1] * 0.2];
    const B = [pb.x - pb.arm[0] * 0.2, pb.y + pb.h - 1.85, pb.z - pb.arm[1] * 0.2];
    const dist = Math.hypot(B[0] - A[0], B[2] - A[2]);
    kit.tube('metalDark', catenaryPoints(A, B, sag * (0.9 + dist / 26), 12), 0.055, { seg: 24, radial: 5 });
  }
  // 入户线（接户线）
  const drops = [
    [[9.5, 6.9, -13.2], [10.06, 4.3, -12.06], 0.22], // P1 → 餐厅左檐
    [[11.5, 10.75, -29.5], [12.6, 7.05, -28.35], 0.25], // P2 → 日都商店
    [[7.5, 15.35, -38.5], [10.1, 13.75, -37.25], 0.3], // P3 → 民宿 潮風
    [[2.5, 20.35, -46.5], [6.7, 18.35, -45.25], 0.25], // P4 → T3 民居
    [[29.5, 6.45, -11.5], [25.1, 4.2, -11.9], 0.35], // P0 → 餐厅右檐
  ];
  for (const [A, B, sag] of drops) {
    kit.tube('metalDark', catenaryPoints(A, B, sag, 10), 0.032, { seg: 18, radial: 5 });
  }
}

// ---------- 分类垃圾桶 ----------
function binLabelTexture(text, accent) {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#f5f2e8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, 0, w, 22);
    g.fillRect(0, h - 12, w, 12);
    g.strokeStyle = '#3a3f45';
    g.lineWidth = 5;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#232c35';
    g.font = `700 44px ${JP_SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 8);
  });
}

function buildBins(kit, T) {
  const defs = [
    { x: 27.55, z: -10.0, ry: 0.12, body: 'plasticRed', accent: '#c83c31', text: 'もえるごみ' },
    { x: 28.28, z: -10.06, ry: 0.06, body: 'plasticBlue', accent: '#2b72b8', text: 'かん・びん' },
  ];
  for (const d of defs) {
    const k = kit.view(d.x, 0, d.z, d.ry);
    // 桶身（上宽下窄的带轮垃圾桶）
    k.box(d.body, 0.54, 0.62, 0.48, 0, 0.47, 0);
    k.box(d.body, 0.58, 0.1, 0.52, 0, 0.83, 0, { rx: -0.06 });
    k.box('metalDark', 0.6, 0.07, 0.55, 0, 0.9, -0.01);
    k.box('metalDark', 0.1, 0.07, 0.5, 0, 0.965, -0.02);
    // 提手
    k.rod('metalDark', [0.0, 0.92, 0.3], [0.0, 0.99, 0.34], 0.025, { seg: 5 });
    k.rod('metalDark', [-0.18, 0.94, 0.3], [0.18, 0.94, 0.3], 0.025, { seg: 5 });
    // 轮子
    for (const s of [-1, 1]) {
      k.cyl('tire', 0.1, 0.1, 0.06, 10, s * 0.25, 0.1, -0.18, { rz: Math.PI / 2 });
      k.cyl('metalSteel', 0.04, 0.04, 0.08, 8, s * 0.25, 0.1, -0.18, { rz: Math.PI / 2 });
    }
    k.box('metalDark', 0.5, 0.08, 0.08, 0, 0.13, -0.18);
    // 正面分类标签
    const tex = binLabelTexture(d.text, d.accent);
    const wp = k.worldPoint(0, 0.52, 0.252);
    textPlane(T.group, tex, 0.4, 0.2, wp.x, wp.y, wp.z, { ry: d.ry, name: 'town:bin-label' });
  }
}

// ---------- 风向袋与三角旗 ----------
function buildWindsock(kit, T) {
  const px = 31.4, py = 4.2, pz = -26.0;
  const poleH = 5.0;
  // 支柱与斜撑
  kit.rod('concretePole', [px, py, pz], [px, py + poleH, pz], 0.075, { r2: 0.05, seg: 8 });
  kit.cyl('concreteShade', 0.16, 0.18, 0.2, 10, px, py + 0.1, pz);
  kit.rod('metalSteel', [px, py + 1.2, pz], [px - 0.9, py + 0.02, pz + 0.5], 0.032, { seg: 6 });
  kit.rod('metalSteel', [px, py + 1.2, pz], [px - 0.9, py + 0.02, pz - 0.5], 0.032, { seg: 6 });
  kit.cyl('metalSteel', 0.32, 0.32, 0.05, 14, px - 0.32, py + poleH - 0.28, pz, { rz: Math.PI / 2 });

  // 分段锥形风向袋（橙白相间）
  const yaw = -0.55;
  const root = new THREE.Group();
  root.position.set(px - 0.3, py + poleH - 0.28, pz);
  root.rotation.y = yaw;
  T.group.add(root);
  const orange = new THREE.MeshToonMaterial({ color: 0xf3702a, side: THREE.DoubleSide, gradientMap: T.mats.plasticOrange.gradientMap });
  const white = new THREE.MeshToonMaterial({ color: 0xf4efe2, side: THREE.DoubleSide, gradientMap: T.mats.plasticWhite.gradientMap });
  const joints = [root];
  let parent = root;
  for (let i = 0; i < 5; i++) {
    const r0 = 0.3 - i * 0.05;
    const r1 = 0.3 - (i + 1) * 0.05;
    const segLen = 0.48;
    const geo = new THREE.CylinderGeometry(r1, r0, segLen, 12, 1, true);
    geo.rotateZ(Math.PI / 2);
    geo.translate(-segLen / 2, 0, 0);
    const mesh = new THREE.Mesh(geo, i % 2 === 0 ? orange : white);
    mesh.castShadow = true;
    parent.add(mesh);
    const joint = new THREE.Group();
    joint.position.set(-segLen, 0, 0);
    mesh.add(joint);
    joint.rotation.z = -0.07;
    joints.push(joint);
    parent = joint;
  }
  T.anim.push((t) => {
    root.rotation.y = yaw + Math.sin(t * 1.1) * 0.07;
    root.rotation.z = -0.06 + Math.sin(t * 1.7 + 0.4) * 0.05;
    for (let i = 1; i < joints.length; i++) {
      const j = joints[i];
      j.rotation.y = Math.sin(t * 3.4 - i * 0.9) * 0.2 + Math.sin(t * 1.9 - i * 0.5) * 0.08;
      j.rotation.z = (i === 1 ? 0 : -0.05) + Math.sin(t * 2.6 - i * 0.7) * 0.13;
    }
  });
  return { px, py, pz, poleH };
}

function buildBunting(kit, T, a, b, sag, n, mats, seed) {
  const r = rng(seed);
  // 绳
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]);
  }
  kit.tube('ropeDark', pts, 0.02, { seg: 16, radial: 4 });
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz / len, dx / len);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const topY = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - 0.015;
    const x = lerp(a[0], b[0], t);
    const z = lerp(a[2], b[2], t);
    const w = 0.3, h = 0.34;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, -h, 0], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    const mesh = new THREE.Mesh(geo, mats[i % mats.length]);
    mesh.position.set(x, topY, z);
    mesh.rotation.y = yaw + (r() - 0.5) * 0.25;
    mesh.castShadow = true;
    mesh.name = 'town:bunting-flag';
    T.group.add(mesh);
    const ph = r() * TAU, sp = 1.9 + r() * 1.2;
    T.anim.push((t2) => {
      mesh.rotation.x = Math.sin(t2 * sp + ph) * 0.28 + Math.sin(t2 * sp * 2.2 + ph) * 0.08;
      mesh.rotation.z = Math.sin(t2 * sp * 0.7 + ph * 1.4) * 0.1;
    });
  }
}

function buildFlags(kit, T) {
  const ws = buildWindsock(kit, T);
  // 褪色三角旗材质
  const cols = [0xd46a5e, 0xe6c368, 0x6d9cc6, 0xefe9da, 0x79aa88];
  const mats = cols.map((c) => new THREE.MeshToonMaterial({ color: c, side: THREE.DoubleSide, gradientMap: T.mats.plasticRed.gradientMap }));
  // T1 临水边缘的短旗杆（与风向袋杆之间拉一串）
  kit.rod('concretePole', [27.0, 4.2, -26.3], [27.0, 4.2 + 3.4, -26.3], 0.06, { r2: 0.045, seg: 8 });
  kit.cyl('concreteShade', 0.15, 0.17, 0.18, 10, 27.0, 4.29, -26.3);
  buildBunting(kit, T, [ws.px, ws.py + ws.poleH - 0.55, ws.pz], [27.05, 4.2 + 3.3, -26.3], 0.45, 12, mats, 501);
  // 梯脚与电线杆之间的另一串（餐厅左侧上空）
  kit.rod('bamboo', [2.55, 0, -16.6], [2.55, 3.1, -16.6], 0.05, { seg: 7 });
  kit.rod('metalSteel', [9.5, 3.6, -13.2], [9.2, 3.95, -13.0], 0.045, { seg: 6 });
  buildBunting(kit, T, [2.55, 3.05, -16.6], [9.3, 3.9, -13.05], 0.55, 11, mats, 502);
  // 神社鸟居前的小旗串（T4 树上到鸟居左柱）——从略，保持鸟居干净
}

// ---------- 杂项灌木 ----------
function buildBushes(kit) {
  const r = rng(4123);
  const spots = [
    [-3.2, 4.2, -27.6, 0.9], [-1.4, 8.8, -37.2, 0.8], [9.0, 8.8, -38.2, 0.75],
    [-9.8, 8.8, -36.4, 0.85], [5.4, 13.8, -49.6, 0.75], [-9.6, 13.8, -48.2, 0.85],
    [-34.5, 4.2, -26.4, 0.9], [-35.0, 8.8, -36.6, 0.8], [25.0, 13.8, -45.2, 0.8],
    [-14.0, 19.5, -52.6, 0.8], [1.0, 19.5, -52.6, 0.75], [26.0, 0, -22.5, 0.85],
    // 左侧台地补植灌木丛
    [-52.4, 4.2, -32.8, 0.95], [-58.2, 4.2, -27.4, 0.8], [-50.6, 8.8, -42.5, 0.9],
    [-58.2, 8.8, -39.2, 0.8], [-34.3, 13.8, -50.5, 0.6], [-50.8, 13.8, -50.4, 0.9],
    [-58.0, 13.8, -47.2, 0.8], [11.0, 4.2, -33.9, 0.8], [20.1, 4.2, -34.2, 0.6],
    [16.6, 8.8, -35.6, 0.65],
    // T4 神社林缘灌木带（位于玉垣外侧，衬托大树树干下段）
    [-12.7, 19.5, -54.4, 0.8], [-19.2, 19.5, -53.6, 0.9], [-23.4, 19.5, -53.8, 0.85],
    [-30.0, 19.5, -53.7, 0.9], [-39.0, 19.5, -53.8, 0.85], [-47.5, 19.5, -53.7, 0.9],
    [-54.5, 19.5, -53.8, 0.85], [0.6, 19.5, -54.6, 0.85], [5.2, 19.5, -53.5, 0.85],
    [11.2, 19.5, -53.6, 0.9], [19.8, 19.5, -53.5, 0.85], [27.4, 19.5, -53.7, 0.9],
    [30.2, 19.5, -55.6, 0.8],
  ];
  for (const [x, y, z, s] of spots) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + r() * 0.8;
      const rad = range(r, 0.1, 0.45) * s;
      const key = i % 3 === 0 ? 'leafBright' : i % 3 === 1 ? 'leafMid' : 'leafDeep';
      kit.ico(key, range(r, 0.28, 0.42) * s, 0, x + Math.cos(a) * rad, y + 0.26 * s + r() * 0.18 * s, z + Math.sin(a) * rad, { sy: 0.76, ry: r() * TAU });
    }
  }
}

export function buildNature(kit, ctx) {
  const T = ctx.town;
  // 树木
  for (const spec of TREES) addTree(T, kit, spec);
  // 石墙花坛
  FLOWER_BEDS.forEach((b, i) => addFlowerBed(kit, b, 3100 + i * 17));
  // 绣球花
  HYDRANGEA_SPOTS.forEach((h, i) => addHydrangea(kit, h.x, h.y, h.z, h.s, h.tone, 2000 + i * 13));
  // 藤蔓：餐厅左墙、右墙后角、各层挡土墙
  addVine(kit, { axis: 'x', plane: 10.0, a0: -21.7, a1: -14.9, y0: 0.15, y1: 3.95, normal: -1, runners: 7, leaves: 56, seed: 701, flowers: 14 });
  addVine(kit, { axis: 'x', plane: 25.03, a0: -23.0, a1: -19.5, y0: 0.15, y1: 4.05, normal: 1, runners: 4, leaves: 44, seed: 702, flowers: 6 });
  addVine(kit, { axis: 'z', plane: -24.93, a0: 0.0, a1: 2.7, y0: 0.2, y1: 4.15, normal: 1, runners: 4, leaves: 30, seed: 703, flowers: 5 });
  addVine(kit, { axis: 'z', plane: -34.93, a0: -0.9, a1: 1.6, y0: 4.3, y1: 8.7, normal: 1, runners: 4, leaves: 28, seed: 704, flowers: 4 });
  addVine(kit, { axis: 'z', plane: -43.93, a0: -4.6, a1: -1.6, y0: 8.9, y1: 13.7, normal: 1, runners: 4, leaves: 28, seed: 705, flowers: 4 });
  addVine(kit, { axis: 'z', plane: -51.93, a0: -2.6, a1: -0.6, y0: 13.9, y1: 16.4, normal: 1, runners: 2, leaves: 16, seed: 706, flowers: 0 });
  // 电线杆与电线
  buildPolesAndWires(kit, T);
  // 垃圾桶
  buildBins(kit, T);
  // 风向袋与三角旗
  buildFlags(kit, T);
  // 灌木
  buildBushes(kit);
}
