// 海鸥：8 只盘旋滑翔 + 1 只低飞掠水 + 2 只停歇（系船柱顶 / 渡轮顶棚）。
import * as THREE from 'three';
import { GRADIENT_SOFT, toon } from '../core/materials.js';
import { QUAY_EDGE } from '../core/constants.js';
import { rng, range, clamp, lerp, smoothstep, TAU } from '../core/utils.js';

const fract = (x) => x - Math.floor(x);
const wrapAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

// ---------- 材质 ----------
function makeGullMaterials() {
  return {
    white: toon('#fbfcfe', { soft: true }),
    offWhite: toon('#eef2f7', { soft: true }),
    gray: toon('#b9c4d2', { soft: true }),
    dark: toon('#232c3a', { soft: true }),
    beak: toon('#f3a63a', { soft: true }),
    beakTip: toon('#e2822a', { soft: true }),
    eye: new THREE.MeshBasicMaterial({ color: 0x0b0e14 }),
    wing: new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: GRADIENT_SOFT,
      side: THREE.DoubleSide,
    }),
  };
}

// ---------- 翅膀几何（顶点色：灰白内翼 -> 灰色中段 -> 黑色翼尖）----------
const WING_STOPS = [
  [0.0, new THREE.Color('#f6f8fb')],
  [0.46, new THREE.Color('#e4eaf1')],
  [0.58, new THREE.Color('#c4cedb')],
  [0.72, new THREE.Color('#a9b7c8')],
  [0.79, new THREE.Color('#2c3645')],
  [1.0, new THREE.Color('#1b2432')],
];
function wingColorAt(s, out) {
  for (let i = 1; i < WING_STOPS.length; i++) {
    if (s <= WING_STOPS[i][0]) {
      const [s0, c0] = WING_STOPS[i - 1];
      const [s1, c1] = WING_STOPS[i];
      const k = clamp((s - s0) / (s1 - s0), 0, 1);
      return out.copy(c0).lerp(c1, k);
    }
  }
  return out.copy(WING_STOPS[WING_STOPS.length - 1][1]);
}
function wingHalfChord(s) {
  if (s < 0.28) return lerp(0.33, 0.41, s / 0.28);
  if (s < 0.68) return lerp(0.41, 0.31, (s - 0.28) / 0.4);
  return lerp(0.31, 0.035, Math.pow((s - 0.68) / 0.32, 0.88));
}
function wingSweep(s) {
  return 0.05 - 0.44 * Math.pow(s, 1.55);
}
function wingDihedral(s) {
  return 0.11 * Math.sin(clamp(s, 0, 1) * Math.PI * 0.84);
}

const WING_SPAN = 1.72;
const WING_SPLIT = 0.5;

function buildWingGeo(side, s0, s1) {
  const NS = 6;
  const NC = 4;
  const positions = [];
  const colors = [];
  const indices = [];
  const col = new THREE.Color();
  const y0 = wingDihedral(s0);
  const z0 = wingSweep(s0);
  for (let i = 0; i <= NS; i++) {
    const u = i / NS;
    const s = lerp(s0, s1, u);
    const hc = wingHalfChord(s);
    for (let j = 0; j <= NC; j++) {
      const c = (j / NC) * 2 - 1;
      const camber = -0.03 * (1 - c * c) * (hc / 0.41);
      const x = side * (s - s0) * WING_SPAN;
      const y = wingDihedral(s) - y0 + camber;
      const z = wingSweep(s) - z0 + c * hc;
      positions.push(x, y, z);
      wingColorAt(s, col);
      colors.push(col.r, col.g, col.b);
    }
  }
  const row = NC + 1;
  for (let i = 0; i < NS; i++) {
    for (let j = 0; j < NC; j++) {
      const a = i * row + j;
      const b = a + row;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function setGullMeshFlags(obj, cast = false) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !!o.userData.castShadow;
      o.receiveShadow = false;
    }
  });
}

// ---------- 海鸥模型（模型朝向 +z，翼展沿 ±x，顶点在脚底）----------
function buildFlyingGull(mats, opts = {}) {
  const scale = opts.scale ?? 0.85;
  const root = new THREE.Group();
  root.name = opts.name || 'gull';
  const model = new THREE.Group();
  model.scale.setScalar(scale);
  root.add(model);

  // 身体（流线型白身）
  const body = new THREE.Group();
  body.position.set(0, 0, 0);
  body.rotation.x = -0.06;
  model.add(body);

  const bodyGeo = new THREE.SphereGeometry(1, 14, 10);
  const torso = new THREE.Mesh(bodyGeo, mats.white);
  torso.scale.set(0.19, 0.185, 0.62);
  torso.position.set(0, 0, 0.02);
  torso.userData.castShadow = true;
  body.add(torso);
  const chest = new THREE.Mesh(bodyGeo, mats.white);
  chest.scale.set(0.2, 0.19, 0.32);
  chest.position.set(0, -0.012, 0.26);
  body.add(chest);
  // 背部淡灰披羽，让俯视也有层次
  const back = new THREE.Mesh(bodyGeo, mats.gray);
  back.scale.set(0.165, 0.07, 0.5);
  back.position.set(0, 0.145, -0.06);
  body.add(back);

  // 头
  const head = new THREE.Group();
  head.position.set(0, 0.095, 0.58);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 9), mats.white);
  skull.scale.set(0.95, 0.95, 1.12);
  skull.position.set(0, 0.02, 0.08);
  skull.userData.castShadow = true;
  head.add(skull);

  // 喙（橙黄，尖端略深）
  const beakGeo = new THREE.ConeGeometry(0.055, 0.25, 8);
  const beak = new THREE.Mesh(beakGeo, mats.beak);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.0, 0.34);
  head.add(beak);
  const beakTip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), mats.beakTip);
  beakTip.rotation.x = Math.PI / 2;
  beakTip.position.set(0, 0.0, 0.44);
  head.add(beakTip);

  // 眼睛
  const eyeGeo = new THREE.SphereGeometry(0.03, 8, 6);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mats.eye);
    eye.position.set(sx * 0.108, 0.075, 0.165);
    head.add(eye);
  }

  // 分叉尾
  for (const sx of [-1, 1]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.5), mats.offWhite);
    prong.position.set(sx * 0.115, 0.012, -0.7);
    prong.rotation.y = sx * -0.24;
    body.add(prong);
  }

  // 收起的脚（飞行时贴在腹下）
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.3, 5), mats.beak);
    leg.rotation.x = Math.PI / 2 - 0.12;
    leg.position.set(sx * 0.065, -0.15, -0.3);
    body.add(leg);
  }

  // 翅膀：内翼 + 外翼两级铰接，绕肩部扇动
  const wings = [];
  for (const side of [1, -1]) {
    const inner = new THREE.Group();
    inner.position.set(side * 0.13, 0.055, 0.04);
    inner.rotation.z = side * 0.1;
    body.add(inner);
    const innerMesh = new THREE.Mesh(buildWingGeo(side, 0, WING_SPLIT), mats.wing);
    inner.add(innerMesh);

    const outer = new THREE.Group();
    outer.position.set(
      side * WING_SPLIT * WING_SPAN,
      wingDihedral(WING_SPLIT) - wingDihedral(0),
      wingSweep(WING_SPLIT) - wingSweep(0)
    );
    inner.add(outer);
    const outerMesh = new THREE.Mesh(buildWingGeo(side, WING_SPLIT, 1), mats.wing);
    outer.add(outerMesh);
    wings.push({ side, inner, outer });
  }

  setGullMeshFlags(root, false);
  return { root, model, body, head, wings };
}

function buildPerchedGull(mats, opts = {}) {
  const scale = opts.scale ?? 0.42;
  const root = new THREE.Group();
  root.name = opts.name || 'gullPerched';
  const model = new THREE.Group();
  model.scale.setScalar(scale);
  root.add(model);

  // 腿与脚蹼（脚底在 y=0）
  const legH = 0.44;
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.031, legH, 6), mats.beak);
    leg.position.set(sx * 0.1, legH / 2, 0.02);
    model.add(leg);
    for (let k = -1; k <= 1; k++) {
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.034, 0.24), mats.beak);
      toe.position.set(sx * 0.1 + k * 0.048, 0.017, 0.12);
      toe.rotation.y = k * 0.34;
      model.add(toe);
    }
  }

  // 身体（停歇时抬头挺胸，流线型）
  const body = new THREE.Group();
  body.position.set(0, 0.8, 0);
  body.rotation.x = -0.56;
  model.add(body);

  const sph = new THREE.SphereGeometry(1, 14, 10);
  const torso = new THREE.Mesh(sph, mats.white);
  torso.scale.set(0.3, 0.31, 0.72);
  torso.position.set(0, 0, 0.0);
  torso.userData.castShadow = true;
  body.add(torso);
  const chest = new THREE.Mesh(sph, mats.white);
  chest.scale.set(0.27, 0.29, 0.42);
  chest.position.set(0, -0.025, 0.3);
  body.add(chest);

  // 收拢的翅膀（灰白 + 黑翼尖），紧贴身体两侧
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(sph, mats.gray);
    wing.scale.set(0.085, 0.235, 0.6);
    wing.position.set(sx * 0.245, 0.03, -0.18);
    wing.rotation.x = 0.07;
    wing.rotation.z = sx * -0.1;
    body.add(wing);
    const wingTop = new THREE.Mesh(sph, mats.offWhite);
    wingTop.scale.set(0.06, 0.18, 0.46);
    wingTop.position.set(sx * 0.275, 0.085, -0.12);
    wingTop.rotation.z = sx * -0.22;
    body.add(wingTop);
    const wingTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.52, 8), mats.dark);
    wingTip.rotation.x = -Math.PI / 2 + 0.14;
    wingTip.position.set(sx * 0.215, -0.07, -0.8);
    wingTip.scale.set(0.55, 1, 1);
    body.add(wingTip);
  }

  // 尾羽
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.56, 4), mats.offWhite);
  tail.rotation.x = -Math.PI / 2 - 0.22;
  tail.rotation.z = Math.PI / 4;
  tail.scale.set(1, 1, 0.42);
  tail.position.set(0, -0.11, -0.72);
  body.add(tail);

  // 头（小头，可独立转动/理羽）
  const head = new THREE.Group();
  head.position.set(0, 0.19, 0.52);
  body.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.175, 0.3, 10), mats.white);
  neck.position.set(0, -0.09, 0.02);
  neck.rotation.x = 0.25;
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 9), mats.white);
  skull.scale.set(0.92, 0.92, 1.1);
  skull.position.set(0, 0.1, 0.09);
  skull.userData.castShadow = true;
  head.add(skull);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.3, 8), mats.beak);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.07, 0.37);
  head.add(beak);
  const eyeGeo = new THREE.SphereGeometry(0.036, 8, 6);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mats.eye);
    eye.position.set(sx * 0.128, 0.15, 0.195);
    head.add(eye);
  }

  setGullMeshFlags(root, false);
  return { root, model, body, head };
}

// ---------- 飞行路径（全部是 t 的闭合函数）----------
function ellipsePath(cx, cz, rx, rz, y0, yAmp, yFreq, yPhase, omega, phase, dir = 1) {
  return (t) => {
    const a = dir * omega * t + phase;
    return new THREE.Vector3(
      cx + rx * Math.cos(a),
      y0 + yAmp * Math.sin(a * yFreq + yPhase),
      cz + rz * Math.sin(a)
    );
  };
}
function figure8Path(cx, cz, rx, rz, y0, yAmp, omega, phase, dir = 1) {
  return (t) => {
    const a = dir * omega * t + phase;
    return new THREE.Vector3(cx + rx * Math.sin(a), y0 + yAmp * Math.sin(2 * a + 0.7), cz + rz * Math.sin(2 * a) * 0.85 + rz * 0.25 * Math.cos(a));
  };
}
// 低飞掠水：平时在港池上空 5~10 高度盘旋，每圈在东南侧压到 y≈0.9 掠过水面再拉起
const LOW_DIP_AT = 0.55;
const lowPath = (t) => {
  const a = 0.16 * t + 1.0;
  const x = 2 + 21 * Math.cos(a);
  const z = 38 + 10 * Math.sin(a);
  let d = a - LOW_DIP_AT;
  d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const bump = Math.exp(-(d * d) / (0.4 * 0.4));
  const y = 7.6 + 2.2 * Math.sin(2 * a + 0.5) - 8.9 * bump;
  return new THREE.Vector3(x, y, z);
};

// x -25..30, z -10..35 上空，高度 12~34
const FLYERS = [
  { name: 'gull1', path: ellipsePath(-2, 14, 22, 11, 21.5, 4.5, 1, 0.3, 0.21, 0.3, 1), scale: 0.88, flapHz: 2.5, flapEvery: 10.5, flapDur: 3.4, flapOff: 0.0 },
  { name: 'gull2', path: ellipsePath(6, 20, 18, 13, 27.5, 4.0, 2, 0.4, 0.17, 1.7, -1), scale: 0.8, flapHz: 2.3, flapEvery: 12.0, flapDur: 3.2, flapOff: 4.0 },
  { name: 'gull3', path: figure8Path(2, 15, 19, 9.5, 24.5, 5.5, 0.19, 0.9, 1), scale: 0.86, flapHz: 2.6, flapEvery: 9.5, flapDur: 3.0, flapOff: 2.0 },
  { name: 'gull4', path: ellipsePath(4, 10, 26, 17, 31.0, 2.8, 2, 0.2, 0.13, 2.6, 1), scale: 0.98, flapHz: 2.1, flapEvery: 13.0, flapDur: 3.6, flapOff: 7.0 },
  { name: 'gull5', path: ellipsePath(-6, 10, 13, 9, 18.5, 4.0, 1, 1.0, 0.24, 4.1, -1), scale: 0.76, flapHz: 2.8, flapEvery: 8.5, flapDur: 2.6, flapOff: 1.2 },
  { name: 'gull6', path: ellipsePath(-6, 4, 14, 10, 16.5, 3.5, 2, 0.4, 0.2, 0.2, 1), scale: 0.8, flapHz: 2.4, flapEvery: 10.0, flapDur: 3.0, flapOff: 5.3 },
  { name: 'gull7', path: ellipsePath(13, 15, 12, 15, 23.0, 5.0, 1, 2.0, 0.22, 3.3, 1), scale: 0.84, flapHz: 2.5, flapEvery: 11.0, flapDur: 3.2, flapOff: 3.1 },
  { name: 'gull8', path: figure8Path(2, 12, 23, 10, 26.5, 4.0, 0.15, 5.0, -1), scale: 0.9, flapHz: 2.2, flapEvery: 12.5, flapDur: 3.4, flapOff: 8.2 },
  { name: 'gullLow', path: lowPath, scale: 0.92, flapHz: 2.3, flapEvery: 11.0, flapDur: 3.2, flapOff: 0.6, low: true },
];

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();

export function createGulls(ctx) {
  const group = new THREE.Group();
  group.name = 'gulls';
  const mats = makeGullMaterials();

  // ---- 飞行海鸥 ----
  const flyers = FLYERS.map((f, i) => {
    const g = buildFlyingGull(mats, { name: f.name, scale: f.scale });
    group.add(g.root);
    return { def: f, ...g, phase: i * 1.91 };
  });

  // ---- 停歇海鸥：系船柱顶 + 渡轮顶棚 ----
  const bollardX = QUAY_EDGE.bollards[5]; // 21.5
  const bollardZ = QUAY_EDGE.bollardZ; // 6.9
  const bollardTopY = ctx.anchors?.bollardTopY ?? 0.79; // harbor-quay 系船柱球顶 y=0.63+0.15
  // vessels-ferry 驾驶舱顶棚前沿栏杆（世界坐标约 z=10.88, 栏顶 y=8.62）
  const roofGullPos = ctx.anchors?.ferryPerch ?? { x: 6.0, y: 8.645, z: 10.88 };

  const perched = [
    {
      ...buildPerchedGull(mats, { name: 'gullPerchedBollard', scale: 0.43 }),
      base: new THREE.Vector3(bollardX, bollardTopY, bollardZ),
      yaw: -0.42,
      seed: 0.17,
      bob: 0,
    },
    {
      ...buildPerchedGull(mats, { name: 'gullPerchedFerry', scale: 0.45 }),
      base: new THREE.Vector3(roofGullPos.x, roofGullPos.y, roofGullPos.z),
      yaw: 0.32,
      seed: 0.63,
      // 跟随渡轮浮动的同一相位，避免停在栏杆上悬空
      bob: 1,
    },
  ];
  for (const p of perched) {
    p.root.position.copy(p.base);
    p.root.rotation.y = p.yaw;
    group.add(p.root);
  }

  function orientFlyer(g, def, t, idx) {
    const eps = 0.06;
    _p0.copy(def.path(t - eps));
    _p1.copy(def.path(t));
    _p2.copy(def.path(t + eps));
    const vx = (_p2.x - _p0.x) / (2 * eps);
    const vy = (_p2.y - _p0.y) / (2 * eps);
    const vz = (_p2.z - _p0.z) / (2 * eps);
    const ax = (_p2.x - 2 * _p1.x + _p0.x) / (eps * eps);
    const az = (_p2.z - 2 * _p1.z + _p0.z) / (eps * eps);
    const yaw = Math.atan2(vx, vz);
    const vh = Math.hypot(vx, vz) || 1e-4;
    const pitch = -Math.atan2(vy, vh);

    // 水平加速度在机体左侧（局部 +x，航向 +z 时即世界 +x）上的分量：左转为正
    const speed2 = vx * vx + vz * vz || 1e-4;
    const aLeft = (ax * vz - az * vx) / Math.sqrt(speed2);
    // 左转时左翼压低（roll 为负），右转时相反
    const bank = clamp(-aLeft * 0.075, -0.62, 0.62);
    const wobble = Math.sin(t * 1.7 + idx * 1.3) * 0.045;

    g.root.position.copy(_p1);
    g.root.rotation.order = 'YXZ';
    g.root.rotation.set(pitch, yaw, bank + wobble);

    // 扇动 / 滑翔分段：每个周期开头扇几下，其余时间展翼滑翔
    const cyc = fract(t / def.flapEvery + def.flapOff);
    const dur = def.flapDur / def.flapEvery;
    let env = smoothstep(0, 0.08, cyc) * (1 - smoothstep(dur * 0.72, dur, cyc));
    if (def.low) env *= smoothstep(1.6, 4.2, _p1.y); // 掠水时保持滑翔
    const glideWobble = Math.sin(t * 1.25 + idx * 2.1) * 0.035;
    const flap = Math.sin(t * TAU * def.flapHz + idx * 1.7);
    const flapOuter = Math.sin(t * TAU * def.flapHz + idx * 1.7 - 0.85);
    const inner = glideWobble + env * (0.12 + 0.58 * flap);
    // 滑翔时外翼略下反，呈浅浅的 M 形
    const outerA = -0.1 + 0.04 * Math.sin(t * 1.05 + idx) + env * (-0.08 + 0.52 * flapOuter);
    for (const w of g.wings) {
      w.inner.rotation.z = w.side * inner;
      w.outer.rotation.z = w.side * outerA;
    }
    // 扇动时身体略有起伏
    g.body.position.y = Math.sin(t * TAU * def.flapHz * 0.5 + idx) * 0.03 * env;
    g.head.rotation.x = Math.sin(t * 0.9 + idx * 0.7) * 0.05 - pitch * 0.25;
  }

  function updatePerched(p, t, idx) {
    const s = p.seed;
    // 小跳（偶尔，幅度很小）
    const hopC = fract(t / 13.5 + s * 4.3);
    let hop = 0;
    if (hopC > 0.86 && hopC < 0.9) hop = Math.sin(((hopC - 0.86) / 0.04) * Math.PI) * 0.11;
    const ferryBob = p.bob ? 0.028 * Math.sin(t * 0.85 + 0.4) + 0.012 * Math.sin(t * 1.95 + 1.3) : 0;
    p.root.position.set(p.base.x, p.base.y + hop + ferryBob, p.base.z);
    // 身体轻微呼吸与平衡摆动
    const breathe = Math.sin(t * 1.55 + s * 6.0) * 0.018;
    let bodyPitch = -0.56 + breathe - hop * 0.9;
    p.body.rotation.x = bodyPitch;
    p.body.rotation.z = Math.sin(t * 0.7 + s * 3.0) * 0.025 + hop * 0.05 * Math.cos(s * 9);

    // 转头张望：约 9 秒一个周期，左右各看一眼
    const lookC = fract(t / 9.0 + s * 2.0);
    let look = 0;
    if (lookC > 0.08 && lookC < 0.26) look = Math.sin(((lookC - 0.08) / 0.18) * Math.PI) * 0.75;
    else if (lookC > 0.42 && lookC < 0.6) look = -Math.sin(((lookC - 0.42) / 0.18) * Math.PI) * 0.6;
    // 理羽：约 19 秒一次，头低向背羽轻啄
    const preenC = fract(t / 19.0 + s * 3.3 + 0.35);
    let preen = 0;
    let peck = 0;
    if (preenC > 0.42 && preenC < 0.6) {
      const u = (preenC - 0.42) / 0.18;
      preen = Math.sin(u * Math.PI);
      preen = preen * preen * (3 - 2 * preen);
      peck = Math.max(0, Math.sin(t * TAU * 3.6 + idx)) * preen;
    }
    p.head.rotation.y = look + preen * 1.55;
    p.head.rotation.x = -0.06 + preen * 0.42 + peck * 0.1 + Math.sin(t * 1.1 + s * 5) * 0.035;
    p.head.rotation.z = preen * 0.28;
    // 理羽时身体随之微微侧倾
    p.body.rotation.z += preen * 0.1;
  }

  function update(t, dt, ctx) {
    for (let i = 0; i < flyers.length; i++) orientFlyer(flyers[i], flyers[i].def, t, i);
    for (let i = 0; i < perched.length; i++) updatePerched(perched[i], t, i);
  }

  return { group, update, flyers, perched, mats, anchors: { bollardTopY, roofGullPos } };
}
