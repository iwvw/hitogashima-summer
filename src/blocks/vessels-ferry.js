// 定期客运渡轮「日都ヶ島」号：船体、上层建筑、客舱室内、驾驶舱室内与舷梯。
import * as THREE from 'three';
import { toon } from '../core/materials.js';
import { FERRY, QUAY_EDGE } from '../core/constants.js';
import { clamp, lerp, smoothstep, signTexture, cable, TAU, JP_DISPLAY } from '../core/utils.js';
import {
  Batch,
  slabGeo,
  quadGeo,
  loftHullGeo,
  bandGeo,
  planShape,
  cosStations,
  textPlane,
  rodGeo,
} from './vessels-kit.js';

const SEA = -1.8;
const DECK = FERRY.deckY;

// 沿 X 方向的墙（z 固定），可带矩形洞口
function wallX(b, mat, x0, x1, zc, t, yb, yt, openings = []) {
  const cuts = Array.from(new Set([x0, x1, ...openings.flatMap((o) => [o.x0, o.x1])])).sort((a, c) => a - c);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i];
    const c = cuts[i + 1];
    if (c - a < 1e-3) continue;
    const mid = (a + c) / 2;
    const op = openings.find((o) => mid > o.x0 && mid < o.x1);
    const w = c - a;
    const cx = (a + c) / 2;
    if (!op) b.box(mat, w, yt - yb, t, cx, (yb + yt) / 2, zc);
    else {
      if (op.y0 > yb + 0.01) b.box(mat, w, op.y0 - yb, t, cx, (yb + op.y0) / 2, zc);
      if (op.y1 < yt - 0.01) b.box(mat, w, yt - op.y1, t, cx, (op.y1 + yt) / 2, zc);
    }
  }
}

// 沿 Z 方向的墙（x 固定），可带矩形洞口
function wallZ(b, mat, z0, z1, xc, t, yb, yt, openings = []) {
  const cuts = Array.from(new Set([z0, z1, ...openings.flatMap((o) => [o.z0, o.z1])])).sort((a, c) => a - c);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i];
    const c = cuts[i + 1];
    if (c - a < 1e-3) continue;
    const mid = (a + c) / 2;
    const op = openings.find((o) => mid > o.z0 && mid < o.z1);
    const d = c - a;
    const cz = (a + c) / 2;
    if (!op) b.box(mat, t, yt - yb, d, xc, (yb + yt) / 2, cz);
    else {
      if (op.y0 > yb + 0.01) b.box(mat, t, op.y0 - yb, d, xc, (yb + op.y0) / 2, cz);
      if (op.y1 < yt - 0.01) b.box(mat, t, yt - op.y1, d, xc, (op.y1 + yt) / 2, cz);
    }
  }
}

// 船体半宽（局部 x ∈ [-17, 17]）
const HL = FERRY.length / 2;
const HB = FERRY.beam / 2;
function halfBeam(x) {
  const sb = -12.2;
  const bs = 5.2;
  if (x < sb) {
    const u = clamp((sb - x) / (sb + HL), 0, 1);
    return HB * Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.4)));
  }
  if (x > bs) {
    const u = clamp((x - bs) / (HL - bs), 0, 1);
    return HB * Math.pow(Math.max(0, 1 - Math.pow(u, 1.7)), 0.8);
  }
  return HB;
}
function topY(x) {
  return DECK + 0.62 * Math.pow(smoothstep(3.5, HL, x), 1.5) + 0.12 * smoothstep(-5, -HL, x);
}
function keelY(x) {
  return -4.0 + 1.35 * Math.pow(Math.max(smoothstep(9, HL, x), smoothstep(-9, -HL, x)), 1.6);
}
function wlY(x) {
  return SEA + 0.55 * Math.pow(smoothstep(12.2, HL, x), 1.9);
}
// 上层甲板半宽
function upperHB(x) {
  if (x < -15.9) {
    const u = clamp((-15.9 - x) / 0.7, 0, 1);
    return 3.85 * Math.sqrt(Math.max(0, 1 - u * u));
  }
  if (x <= 2.4) return 3.85;
  if (x <= 12.6) return 3.85 + (2.95 - 3.85) * smoothstep(2.4, 12.6, x);
  const u = clamp((x - 12.6) / 1.5, 0, 1);
  return 2.95 * Math.sqrt(Math.max(0, 1 - u * u));
}

export function buildFerry(ctx, assets) {
  const { M, tex } = assets;
  const root = new THREE.Group();
  root.name = 'ferry-hitogashima';
  root.position.set(FERRY.x, SEA, FERRY.z);
  const body = new THREE.Group();
  body.name = 'ferry-body';
  body.position.y = -SEA;
  root.add(body);

  // 世界坐标静态件（舷梯、系泊缆）
  const extra = new THREE.Group();
  extra.name = 'ferry-gangway-mooring';

  const eb = new Batch(); // 外观静态
  const glassB = new Batch(); // 所有透明玻璃
  const ib = new Batch(); // 客舱室内
  const wb = new Batch(); // 驾驶舱室内
  const animated = {};

  // ============================================================
  // 1. 船体
  // ============================================================
  const stations = cosStations(HL, 56);
  const hullGeo = loftHullGeo({
    stations,
    halfBeam,
    keelY,
    wlY,
    topY,
    stripeH: 0.32,
    colors: { anti: 0x8e3a30, stripe: 0x153a72, white: 0xfafaf5 },
    uvRepeat: 3.2,
    yMin: -4.2,
    yMax: 2.0,
  });
  const hullMesh = new THREE.Mesh(hullGeo, M.hull);
  hullMesh.name = 'ferry-hull';
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  body.add(hullMesh);

  // 主甲板
  const deckStations = cosStations(HL - 0.04, 46);
  const deckShape = planShape({ stations: deckStations, halfBeam, inset: 0.985 });
  const deckGeo = new THREE.ShapeGeometry(deckShape, 1);
  deckGeo.rotateX(-Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, M.deck);
  deckMesh.position.y = DECK + 0.01;
  deckMesh.castShadow = false;
  deckMesh.receiveShadow = true;
  body.add(deckMesh);

  // 船体腰线（海蓝宽带 + 浅蓝细线）
  eb.add(M.blue, bandGeo({ stations, halfBeam, y0: () => -1.52, y1: () => -1.2, offset: 0.018 }));
  eb.add(M.blueLight, bandGeo({ stations, halfBeam, y0: () => -1.12, y1: () => -1.04, offset: 0.018 }));
  // 护舷条（深色橡胶）
  eb.add(M.rubber, bandGeo({ stations, halfBeam, y0: (x) => topY(x) - 0.34, y1: (x) => topY(x) - 0.19, offset: 0.07 }));
  // 甲板边缘白色压条
  eb.add(M.white, bandGeo({ stations, halfBeam, y0: (x) => DECK - 0.04, y1: (x) => DECK + 0.05, offset: 0.045 }));

  // 舷墙封口（船首尾上翘部分的内壁与顶盖，避免露空）
  {
    const bpos = [];
    const bidx = [];
    for (const side of [1, -1]) {
      const base = bpos.length / 3;
      const R = 3;
      for (let i = 0; i < stations.length; i++) {
        const x = stations[i];
        const b = halfBeam(x);
        const t = topY(x);
        bpos.push(x, t + 0.01, side * (b + 0.015), x, t + 0.01, side * (b - 0.085), x, DECK - 0.05, side * (b - 0.085));
      }
      for (let i = 0; i < stations.length - 1; i++) {
        for (let j = 0; j < 2; j++) {
          const a = base + i * R + j;
          const bb = base + (i + 1) * R + j;
          const c = bb + 1;
          const d = a + 1;
          if (side > 0) bidx.push(a, bb, c, a, c, d);
          else bidx.push(a, c, bb, a, d, c);
        }
      }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3));
    bg.setIndex(bidx);
    bg.computeVertexNormals();
    const bm = new THREE.Mesh(bg, M.whiteDS);
    bm.castShadow = true;
    bm.receiveShadow = true;
    body.add(bm);
  }

  // 船名「日都ヶ島」大字（右舷 +z 与左舷 -z，均不镜像）
  const nameZ = HB * 1.004 + 0.03;
  textPlane(body, tex.nameTex, 8.4, 2.1, -3.95, 0.12, nameZ, { transparent: true });
  textPlane(body, tex.subTex, 6.0, 0.75, -3.95, -1.0, nameZ + 0.005, { transparent: true });
  textPlane(body, tex.nameTex, 8.4, 2.1, -3.95, 0.12, -nameZ, { transparent: true, rotY: Math.PI });
  textPlane(body, tex.subTex, 6.0, 0.75, -3.95, -1.0, -nameZ - 0.005, { transparent: true, rotY: Math.PI });

  // ============================================================
  // 2. 上层甲板（客舱顶棚 / 驾驶舱基座）
  // ============================================================
  {
    const xs = [];
    for (let x = -16.6; x < -15.8; x += 0.1) xs.push(x);
    for (let x = -15.8; x < 2.4; x += 0.6) xs.push(x);
    for (let x = 2.4; x < 12.6; x += 0.45) xs.push(x);
    for (let x = 12.6; x <= 14.1; x += 0.08) xs.push(x);
    xs.push(14.1);
    const shape = planShape({ stations: xs, halfBeam: upperHB, inset: 1 });
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: false, curveSegments: 1 });
    slab.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(slab, M.white);
    m.position.y = FERRY.cabinTopY - 0.32;
    m.castShadow = true;
    m.receiveShadow = true;
    body.add(m);
    // 顶棚边缘蓝色饰带
    eb.box(M.blue, 18.5, 0.1, 0.04, -6.9, 5.15, 3.868);
    eb.box(M.blue, 18.5, 0.1, 0.04, -6.9, 5.15, -3.868);
    // 上层甲板防滑走道
    eb.box(M.walk, 19.0, 0.02, 1.5, -6.6, 5.312, 0);
    eb.box(M.walk, 7.4, 0.02, 0.55, 8.5, 5.312, 2.98);
    eb.box(M.walk, 7.4, 0.02, 0.55, 8.5, 5.312, -2.98);
  }

  // ============================================================
  // 3. 主甲板客舱外壳
  // ============================================================
  const CX0 = -16.1;
  const CX1 = 1.8;
  const CTOP = 5.0;
  const WY0 = 1.95;
  const WY1 = 4.25;
  const wins = [
    { x0: -15.5, x1: -10.7, y0: WY0, y1: WY1 },
    { x0: -10.1, x1: -5.3, y0: WY0, y1: WY1 },
    { x0: -4.7, x1: -0.3, y0: WY0, y1: WY1 },
  ];
  const door = { x0: 0.75, x1: 1.55, y0: DECK, y1: 3.35 };
  const transom = { x0: 0.75, x1: 1.55, y0: 3.5, y1: WY1 };
  const WT = 0.12;
  // +z 外墙
  wallX(eb, M.offWhite, CX0, CX1, 3.4, WT, DECK, CTOP, [...wins, door, transom]);
  // -z 外墙
  wallX(eb, M.offWhite, CX0, CX1, -3.4, WT, DECK, CTOP, wins);
  // 船艉墙（后窗）
  wallZ(eb, M.offWhite, -3.46, 3.46, CX0, WT, DECK, CTOP, [{ z0: -1.5, z1: 1.5, y0: 2.2, y1: 4.0 }]);
  // 船艏侧前墙：左侧一扇窗，右侧为面向艏甲板的全景大窗（cabin 预设镜头从艏甲板向前舱内看）
  const FZ = { z0: 0.12, z1: 3.0, y0: 1.25, y1: 4.25 };
  wallZ(eb, M.offWhite, -3.46, 3.46, CX1, WT, DECK, CTOP, [
    { z0: -2.2, z1: -0.2, y0: 2.2, y1: 4.0 },
    { z0: FZ.z0, z1: FZ.z1, y0: FZ.y0, y1: FZ.y1 },
  ]);

  // 客舱外墙海蓝腰线
  eb.box(M.blue, 0.75 - CX0, 0.14, 0.04, (CX0 + 0.75) / 2, 1.52, 3.475);
  eb.box(M.blue, CX1 - 1.55, 0.14, 0.04, (1.55 + CX1) / 2, 1.52, 3.475);
  eb.box(M.blue, CX1 - CX0, 0.14, 0.04, (CX0 + CX1) / 2, 1.52, -3.475);
  eb.box(M.blue, 0.04, 0.14, 6.86, CX0 - 0.075, 1.52, 0);
  eb.box(M.blue, 0.04, 0.14, 3.58, CX1 + 0.075, 1.52, -1.67);
  eb.box(M.blue, 0.04, 0.14, 0.46, CX1 + 0.075, 1.52, 3.23);

  // 窗框（木色）与窗台
  for (const side of [1, -1]) {
    const zf = side * 3.44;
    for (const w of [...wins, transom]) {
      const ww = w.x1 - w.x0;
      const wh = w.y1 - w.y0;
      const cxm = (w.x0 + w.x1) / 2;
      const cym = (w.y0 + w.y1) / 2;
      eb.box(M.wood, ww + 0.18, 0.1, 0.22, cxm, w.y1 + 0.045, zf);
      eb.box(M.wood, ww + 0.18, 0.1, 0.22, cxm, w.y0 - 0.045, zf);
      eb.box(M.wood, 0.1, wh, 0.22, w.x0 - 0.045, cym, zf);
      eb.box(M.wood, 0.1, wh, 0.22, w.x1 + 0.045, cym, zf);
      // 窗台白边
      eb.box(M.white, ww + 0.34, 0.05, 0.24, cxm, w.y0 - 0.14, side * 3.5);
      // 玻璃
      glassB.add(
        M.glass,
        xformPlane(ww + 0.08, wh + 0.08, 0, cxm, cym, side * 3.39, 0)
      );
    }
  }
  // 艉窗、艏窗与门楣玻璃
  glassB.add(M.glass, xformPlane(3.04, 1.84, 0, CX0, 3.1, 0, Math.PI / 2));
  glassB.add(M.glass, xformPlane(2.04, 1.84, 0, CX1, 3.1, -1.2, -Math.PI / 2));
  glassB.add(M.glass, xformPlane(0.82, 0.78, 0, 1.15, 3.875, 3.39, 0));
  // 艏侧全景窗玻璃（cabin 预设镜头透过它看到客舱室内）
  glassB.add(M.glass, xformPlane(FZ.z1 - FZ.z0, FZ.y1 - FZ.y0, 0, CX1, (FZ.y0 + FZ.y1) / 2, (FZ.z0 + FZ.z1) / 2, -Math.PI / 2));
  // 艉窗木框
  eb.add(M.wood, rodGeo([CX0 - 0.02, 4.02, -1.6], [CX0 - 0.02, 4.02, 1.6], 0.055, 4));
  eb.add(M.wood, rodGeo([CX0 - 0.02, 2.18, -1.6], [CX0 - 0.02, 2.18, 1.6], 0.055, 4));
  eb.add(M.wood, rodGeo([CX0 - 0.02, 2.18, -1.55], [CX0 - 0.02, 4.02, -1.55], 0.055, 4));
  eb.add(M.wood, rodGeo([CX0 - 0.02, 2.18, 1.55], [CX0 - 0.02, 4.02, 1.55], 0.055, 4));

  // 半敞开的舱门（+z 侧靠船艏，向内半开 48°）
  {
    const doorG = new THREE.Group();
    doorG.name = 'cabin-door';
    doorG.position.set(door.x0, DECK, 3.44);
    doorG.rotation.y = -0.84;
    const dw = door.x1 - door.x0 - 0.02;
    const dh = door.y1 - door.y0 - 0.02;
    const dg = new THREE.Group();
    // 门框边梃与上下横档
    const fb = new Batch();
    fb.box(M.white, dw, 0.11, 0.06, dw / 2, 0.07, 0);
    fb.box(M.white, dw, 0.11, 0.06, dw / 2, 0.78, 0);
    fb.box(M.white, dw, 1.1, 0.06, dw / 2, 1.59, 0);
    fb.box(M.white, 0.09, dh, 0.06, 0.045, dh / 2, 0);
    fb.box(M.white, 0.09, dh, 0.06, dw - 0.045, dh / 2, 0);
    fb.box(M.steel, 0.14, 0.03, 0.09, dw - 0.1, 0.86, 0.03);
    fb.box(M.steel, 0.03, 0.22, 0.09, dw - 0.15, 0.86, 0.03);
    fb.flush(dg);
    const glassGeo = new THREE.PlaneGeometry(dw - 0.16, 1.02);
    const gm = new THREE.Mesh(glassGeo, M.glass);
    gm.position.set(dw / 2, 1.59, 0.005);
    gm.userData.noOutline = true;
    gm.renderOrder = 6;
    gm.castShadow = false;
    dg.add(gm);
    doorG.add(dg);
    body.add(doorG);
  }

  // 艏侧全景窗木框与窗台（面向艏甲板）
  {
    const fx = CX1 + 0.06;
    const zc = (FZ.z0 + FZ.z1) / 2;
    const zlen = FZ.z1 - FZ.z0;
    eb.box(M.wood, 0.22, 0.1, zlen + 0.2, fx, FZ.y1 + 0.04, zc);
    eb.box(M.wood, 0.22, 0.1, zlen + 0.2, fx, FZ.y0 - 0.035, zc);
    eb.box(M.wood, 0.22, FZ.y1 - FZ.y0, 0.1, fx, (FZ.y0 + FZ.y1) / 2, FZ.z0 - 0.04);
    eb.box(M.wood, 0.22, FZ.y1 - FZ.y0, 0.1, fx, (FZ.y0 + FZ.y1) / 2, FZ.z1 + 0.04);
    eb.box(M.wood, 0.2, 0.075, zlen, fx, 3.98, zc);
    eb.box(M.wood, 0.2, FZ.y1 - FZ.y0, 0.07, fx, (FZ.y0 + FZ.y1) / 2, 0.7);
    eb.box(M.wood, 0.2, FZ.y1 - FZ.y0, 0.07, fx, (FZ.y0 + FZ.y1) / 2, 2.42);
    // 窗台白边与门槛
    eb.box(M.white, 0.34, 0.05, zlen + 0.3, CX1 + 0.13, FZ.y0 - 0.13, zc);
    eb.box(M.steel, 0.16, 0.03, zlen, CX1 + 0.07, DECK + 0.03, zc);
  }

  // ============================================================
  // 4. 驾驶舱外壳 + 所有玻璃
  // ============================================================
  const WH = { x0: 4.5, x1: 12.13, z: 2.42, floor: 5.3, sill: 6.05, top: 7.86, frontTopX: 12.505 };
  {
    // 侧墙下裙
    eb.box(M.white, 7.65, 0.75, 0.1, 8.325, 5.675, 2.42);
    eb.box(M.white, 7.65, 0.75, 0.1, 8.325, 5.675, -2.42);
    // 艉墙（留后窗）
    wallZ(eb, M.white, -2.47, 2.47, 4.5, 0.12, 5.3, 7.86, [{ z0: -0.6, z1: 0.6, y0: 6.25, y1: 7.35 }]);
    // 前墙下裙
    eb.box(M.white, 0.1, 0.75, 4.84, 12.11, 5.675, 0);
    // 后角柱
    eb.box(M.white, 0.16, 2.56, 0.14, 4.5, 6.58, 2.4);
    eb.box(M.white, 0.16, 2.56, 0.14, 4.5, 6.58, -2.4);
    // 侧窗立柱
    for (const x of [6.55, 8.6, 10.45]) {
      eb.box(M.white, 0.09, 1.81, 0.11, x, 6.955, 2.42);
      eb.box(M.white, 0.09, 1.81, 0.11, x, 6.955, -2.42);
    }
    // 前挡风斜柱
    for (const z of [-2.4, -0.8, 1.25, 2.4]) {
      const r = Math.abs(z) > 2 ? 0.065 : 0.045;
      eb.add(M.white, rodGeo([12.11, 6.05, z], [WH.frontTopX, 7.86, z], r, 6));
    }
    // 前角下柱
    eb.box(M.white, 0.16, 0.75, 0.14, 12.11, 5.675, 2.4);
    eb.box(M.white, 0.16, 0.75, 0.14, 12.11, 5.675, -2.4);
    // 驾驶舱顶棚（圆角厚板）+ 蓝色饰带
    const roofGeo = slabGeo(8.46, 5.3, 0.36, 0.45);
    eb.add(M.white, xformGeo(roofGeo, 8.56, 7.99, 0));
    eb.box(M.blue, 8.0, 0.08, 0.04, 8.56, 7.97, 2.66);
    eb.box(M.blue, 8.0, 0.08, 0.04, 8.56, 7.97, -2.66);
    eb.box(M.blue, 0.04, 0.08, 4.9, 12.8, 7.97, 0);
    eb.box(M.blue, 0.04, 0.08, 4.9, 4.32, 7.97, 0);
    // 顶棚下沿内衬
    eb.box(M.cream, 7.5, 0.06, 4.72, 8.32, 7.79, 0);
    // 驾驶舱室内墙面内衬（奶油色）
    eb.box(M.cream, 7.56, 0.74, 0.025, 8.32, 5.675, 2.362);
    eb.box(M.cream, 7.56, 0.74, 0.025, 8.32, 5.675, -2.362);
    wallZ(eb, M.cream, -2.36, 2.36, 4.585, 0.03, 5.3, 7.78, [{ z0: -0.6, z1: 0.6, y0: 6.25, y1: 7.35 }]);

    // 侧窗玻璃（4 扇）
    const panes = [
      [4.58, 6.5],
      [6.6, 8.55],
      [8.65, 10.4],
      [10.5, 12.1],
    ];
    for (const side of [1, -1]) {
      for (const [a, c] of panes) {
        glassB.add(M.glass, xformPlane(c - a, 1.81, 0, (a + c) / 2, 6.955, side * 2.43, 0));
      }
    }
    // 倾斜前挡风
    glassB.add(
      M.glass,
      quadGeo([12.11, 6.05, -2.4], [12.11, 6.05, 2.4], [WH.frontTopX, 7.86, 2.4], [WH.frontTopX, 7.86, -2.4])
    );
    // 艉窗
    glassB.add(M.glass, xformPlane(1.18, 1.08, 0, 4.5, 6.8, 0, Math.PI / 2));
  }

  // ============================================================
  // 5. 桅杆、雷达、烟囱、探照灯、导航灯
  // ============================================================
  {
    // 桅杆
    eb.cyl(M.white, 0.15, 0.2, 0.35, 12, 8.2, 8.37, 0);
    eb.add(M.white, rodGeo([8.2, 8.2, 0], [8.2, 9.7, 0], 0.085, 8));
    eb.add(M.white, rodGeo([8.2, 9.7, 0], [8.12, 10.7, 0], 0.07, 8));
    eb.add(M.white, rodGeo([8.12, 10.7, 0], [8.05, 11.72, 0], 0.05, 8));
    eb.add(M.white, rodGeo([8.12, 10.45, -1.28], [8.12, 10.45, 1.28], 0.04, 6));
    eb.add(M.white, rodGeo([8.13, 9.95, 0], [8.12, 10.45, -0.95], 0.022, 5));
    eb.add(M.white, rodGeo([8.13, 9.95, 0], [8.12, 10.45, 0.95], 0.022, 5));
    eb.add(M.white, rodGeo([7.68, 10.98, 0], [8.52, 10.98, 0], 0.03, 6));
    eb.cyl(M.white, 0.36, 0.36, 0.05, 14, 8.2, 9.02, 0);
    // 桅顶航行灯
    eb.sphere(M.bulbWhite, 0.075, 8.04, 11.78, 0, 10, 8);
    eb.cyl(M.iron, 0.06, 0.09, 0.1, 8, 8.04, 11.68, 0);
    // 汽笛
    eb.cyl(M.steel, 0.1, 0.13, 0.36, 10, 8.62, 9.6, 0.16, { rz: Math.PI / 2 });
    eb.cyl(M.steel, 0.085, 0.11, 0.3, 10, 8.58, 9.42, -0.14, { rz: Math.PI / 2 });
    // 雷达罩（白色球罩）
    eb.cyl(M.white, 0.2, 0.24, 0.2, 12, 6.55, 8.3, 0);
    eb.sphere(M.white, 0.37, 6.55, 8.64, 0, 16, 12, { sy: 0.92 });
    eb.torus(M.blue, 0.372, 0.022, 6.55, 8.64, 0, { rx: Math.PI / 2, ts: 24 });
    // 小卫星罩
    eb.sphere(M.white, 0.15, 5.5, 8.36, 1.95, 10, 8);
    eb.sphere(M.white, 0.15, 5.5, 8.36, -1.95, 10, 8);
    // 天线
    eb.add(M.steel, rodGeo([5.05, 8.2, -2.15], [4.95, 10.6, -2.15], 0.018, 5));
    eb.add(M.steel, rodGeo([4.85, 8.2, 2.15], [4.78, 10.15, 2.15], 0.018, 5));
    eb.add(M.steel, rodGeo([10.6, 8.2, -2.1], [10.66, 10.0, -2.1], 0.02, 5));
    eb.sphere(M.steel, 0.035, 4.95, 10.62, -2.15, 6, 5);
    eb.sphere(M.steel, 0.035, 4.78, 10.17, 2.15, 6, 5);
    // 探照灯
    eb.cyl(M.steel, 0.1, 0.13, 0.22, 10, 11.85, 8.33, 0.35);
    eb.cyl(M.steel, 0.19, 0.2, 0.34, 12, 11.92, 8.56, 0.35, { rz: Math.PI / 2 });
    eb.add(M.bulbWarm, xformPlaneCircle(0.16, 12.1, 8.56, 0.35, Math.PI / 2));
    // 驾驶舱顶栏杆
    for (const side of [1, -1]) {
      const zz = side * 2.52;
      for (const x of [4.62, 7.2, 9.8, 12.32]) eb.add(M.white, rodGeo([x, 8.2, zz], [x, 8.62, zz], 0.026, 5));
      eb.add(M.white, rodGeo([4.62, 8.62, zz], [12.32, 8.62, zz], 0.032, 5));
      eb.add(M.white, rodGeo([4.62, 8.42, zz], [12.32, 8.42, zz], 0.02, 5));
    }
    eb.add(M.white, rodGeo([4.62, 8.62, -2.52], [4.62, 8.62, 2.52], 0.032, 5));
    // 航行灯（左红右绿，+z 为右舷）
    eb.box(M.iron, 0.16, 0.05, 0.14, 12.3, 8.235, 2.48);
    eb.sphere(M.bulbGreen, 0.07, 12.3, 8.31, 2.48, 8, 6);
    eb.box(M.iron, 0.16, 0.05, 0.14, 12.3, 8.235, -2.48);
    eb.sphere(M.bulbRed, 0.07, 12.3, 8.31, -2.48, 8, 6);
    eb.sphere(M.bulbWhite, 0.055, 4.36, 8.3, 0, 8, 6);

    // 旋转雷达天线
    eb.cyl(M.white, 0.12, 0.16, 0.5, 12, 9.55, 8.45, 0);
    eb.cyl(M.white, 0.22, 0.22, 0.06, 14, 9.55, 8.73, 0);
    const scanner = new THREE.Group();
    scanner.name = 'ferry-radar-scanner';
    scanner.position.set(9.55, 8.87, 0);
    const sb = new Batch();
    sb.add(M.white, xformGeo(slabGeo(1.9, 0.24, 0.12, 0.1), 0, 0, 0));
    sb.box(M.white, 0.5, 0.1, 0.28, 0, -0.04, 0);
    sb.box(M.blueLight, 1.9, 0.035, 0.255, 0, 0.01, 0);
    sb.cyl(M.iron, 0.06, 0.06, 0.12, 8, 0, -0.1, 0);
    sb.flush(scanner);
    body.add(scanner);
    animated.scanner = scanner;

    // 桅杆小旗（蓝底「日都」）
    const flagG = new THREE.Group();
    flagG.position.set(8.0, 10.82, 0.0);
    const flag = textPlane(flagG, tex.flagHitoTex, 0.72, 0.46, -0.37, 0, 0.02, { transparent: false, doubleSide: true });
    flag.castShadow = false;
    body.add(flagG);
    animated.mastFlag = flagG;
  }

  // 烟囱
  {
    const fg = new THREE.Group();
    fg.name = 'ferry-funnel';
    fg.position.set(0.95, 5.3, 0);
    fg.rotation.z = -0.075;
    const fb = new Batch();
    const rAt = (y) => 0.82 - 0.2 * (y / 4.0);
    fb.cyl(M.white, 0.9, 0.95, 0.2, 18, 0, 0.1, 0, { sz: 1.3 });
    fb.cyl(M.blue, rAt(3.1), 0.82, 3.0, 18, 0, 1.6, 0, { sz: 1.32 });
    fb.cyl(M.white, rAt(3.68), rAt(3.1), 0.58, 18, 0, 3.39, 0, { sz: 1.32 });
    fb.cyl(M.iron, rAt(4.05), rAt(3.68), 0.37, 18, 0, 3.865, 0, { sz: 1.32 });
    fb.cyl(M.iron, 0.1, 0.11, 0.52, 10, 0.22, 4.2, 0.1);
    fb.cyl(M.iron, 0.1, 0.11, 0.46, 10, -0.2, 4.17, -0.12);
    fb.torus(M.steel, 0.7, 0.035, 0, 3.12, 0, { rx: Math.PI / 2, ts: 24, rs: 5 });
    fb.flush(fg);
    textPlane(fg, tex.badgeTex, 0.66, 0.66, 0, 2.02, 0.955, { transparent: true });
    body.add(fg);
  }

  // ============================================================
  // 6. 救生艇与吊艇架（左右舷上层甲板）
  // ============================================================
  for (const side of [1, -1]) {
    const cx = -4.2;
    const cz = side * 3.78;
    const cy = 6.52;
    const hull = new THREE.CapsuleGeometry(0.52, 3.65, 6, 14);
    hull.rotateZ(Math.PI / 2);
    hull.scale(1, 0.62, 1.2);
    hull.translate(cx, cy, cz);
    eb.add(M.lifeOrange, hull);
    const canopy = new THREE.CapsuleGeometry(0.44, 3.45, 6, 14);
    canopy.rotateZ(Math.PI / 2);
    canopy.scale(1, 0.58, 1.13);
    canopy.translate(cx, cy + 0.27, cz);
    eb.add(M.white, canopy);
    // 艇身系带
    for (const dx of [-1.35, 0, 1.35]) {
      eb.torus(M.steel, 0.55, 0.022, cx + dx, cy + 0.08, cz, { ry: Math.PI / 2, ts: 14, rs: 5, sz: 1.15 });
    }
    // 吊艇架
    for (const dx of [-1.95, 1.95]) {
      const x = cx + dx;
      eb.box(M.white, 0.34, 0.08, 0.34, x, 5.34, side * 3.55);
      eb.add(M.white, rodGeo([x, 5.3, side * 3.55], [x, 7.24, side * 3.55], 0.075, 7));
      eb.add(M.white, rodGeo([x, 7.24, side * 3.55], [x, 7.5, side * 3.72], 0.07, 7));
      eb.add(M.white, rodGeo([x, 7.5, side * 3.72], [x, 7.32, side * 3.8], 0.06, 7));
      eb.box(M.iron, 0.14, 0.12, 0.1, x, 7.3, side * 3.8);
      eb.add(M.rope, rodGeo([x, 7.28, side * 3.8], [x + (dx < 0 ? -0.25 : 0.25) * 0.6, cy + 0.42, side * 3.8], 0.022, 5));
    }
    // 艇身文字
    textPlane(body, tex.lifeboatTex, 1.05, 0.26, cx, cy - 0.04, side * (3.78 + 0.64), {
      transparent: true,
      rotY: side > 0 ? 0 : Math.PI,
    });
  }

  // ============================================================
  // 7. 栏杆（主甲板 + 上层甲板）
  // ============================================================
  const railB = new Batch();
  for (const side of [1, -1]) {
    let xsR = [];
    for (let x = -16.5; x <= 15.1; x += 1.32) xsR.push(x);
    xsR.push(15.65, 16.15, 16.55, 16.82);
    if (side < 0) {
      xsR = xsR.filter((x) => x < -12.3 || x > -10.5).concat([-12.15, -10.65]).sort((a, c) => a - c);
    }
    let prev = null;
    for (const x of xsR) {
      const z = side * (halfBeam(x) - 0.06);
      const yb = DECK;
      const top = yb + 0.98;
      const isGateA = side < 0 && Math.abs(x + 12.15) < 0.01;
      const isGateB = side < 0 && Math.abs(x + 10.65) < 0.01;
      railB.add(M.white, rodGeo([x, yb, z], [x, isGateA || isGateB ? top + 0.08 : top, z], isGateA || isGateB ? 0.04 : 0.028, 6));
      if (prev) {
        const crossesGap = side < 0 && prev.x < -12.1 && x > -10.7;
        if (!crossesGap) {
          railB.add(M.white, rodGeo([prev.x, top, prev.z], [x, top, z], 0.036, 6));
          railB.add(M.white, rodGeo([prev.x, yb + 0.55, prev.z], [x, yb + 0.55, z], 0.022, 5));
          railB.add(M.white, rodGeo([prev.x, yb + 0.2, prev.z], [x, yb + 0.2, z], 0.02, 5));
        }
      }
      prev = { x, z };
    }
  }
  // 船首栏杆合拢
  railB.add(M.white, rodGeo([16.82, DECK + 0.98, halfBeam(16.82) - 0.06], [16.82, DECK + 0.98, -(halfBeam(16.82) - 0.06)], 0.034, 6));
  railB.add(M.white, rodGeo([16.82, DECK + 0.55, halfBeam(16.82) - 0.06], [16.82, DECK + 0.55, -(halfBeam(16.82) - 0.06)], 0.022, 5));

  // 上层甲板栏杆
  {
    const xsU = [];
    for (let x = -16.3; x < 2.4; x += 1.45) xsU.push(x);
    for (let x = 2.4; x < 12.6; x += 1.25) xsU.push(x);
    xsU.push(12.95, 13.3, 13.62, 13.88);
    for (const side of [1, -1]) {
      let prev = null;
      for (const x of xsU) {
        const b = upperHB(x);
        if (b < 0.35) {
          prev = null;
          continue;
        }
        const z = side * (b + 0.02);
        const yb = 5.3;
        const top = 6.32;
        railB.add(M.white, rodGeo([x, yb, z], [x, top, z], 0.027, 6));
        if (prev) {
          railB.add(M.white, rodGeo([prev.x, top, prev.z], [x, top, z], 0.034, 6));
          railB.add(M.white, rodGeo([prev.x, yb + 0.5, prev.z], [x, yb + 0.5, z], 0.02, 5));
        }
        prev = { x, z };
      }
    }
    // 艉部横栏
    const zb = 3.5;
    railB.add(M.white, rodGeo([-15.95, 6.32, zb], [-15.95, 6.32, -zb], 0.034, 6));
    railB.add(M.white, rodGeo([-15.95, 5.8, zb], [-15.95, 5.8, -zb], 0.02, 5));
    for (const z of [-3.2, -1.6, 0, 1.6, 3.2]) railB.add(M.white, rodGeo([-15.95, 5.3, z], [-15.95, 6.32, z], 0.027, 6));
  }
  railB.flush(body).forEach((m) => {
    m.name = 'ferry-railing';
  });

  // ============================================================
  // 8. 甲板设备：系缆桩、绞盘、舱盖、缆绳、救生圈、锚
  // ============================================================
  // 系缆桩
  const bollardAt = (x, y, z, along = 'x') => {
    eb.box(M.iron, 0.46, 0.05, 0.46, x, y + 0.025, z);
    for (const k of [-0.12, 0.12]) {
      if (along === 'x') eb.cyl(M.iron, 0.08, 0.09, 0.34, 8, x + k, y + 0.22, z);
      else eb.cyl(M.iron, 0.08, 0.09, 0.34, 8, x, y + 0.22, z + k);
    }
    eb.cyl(M.iron, 0.055, 0.055, 0.44, 8, x, y + 0.27, z, along === 'x' ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 });
  };
  bollardAt(13.6, DECK, 1.15);
  bollardAt(13.6, DECK, -1.15);
  bollardAt(5.2, DECK, 3.45);
  bollardAt(5.2, DECK, -3.45);
  bollardAt(-15.6, DECK, 3.15, 'z');
  bollardAt(-15.6, DECK, -3.15, 'z');
  // 艏部锚机
  eb.box(M.dark, 1.0, 0.26, 1.25, 13.7, DECK + 0.13, 0);
  eb.box(M.steel, 0.14, 0.62, 1.05, 13.25, DECK + 0.42, 0);
  eb.box(M.steel, 0.14, 0.62, 1.05, 14.15, DECK + 0.42, 0);
  eb.cyl(M.steel, 0.2, 0.2, 0.78, 12, 13.7, DECK + 0.56, 0, { rx: Math.PI / 2 });
  eb.cyl(M.iron, 0.07, 0.07, 1.0, 8, 13.7, DECK + 0.4, 0, { rx: Math.PI / 2 });
  // 链
  for (let i = 0; i < 5; i++) eb.box(M.iron, 0.08, 0.05, 0.12, 13.72 - i * 0.01, DECK + 0.07, 0.35 + i * 0.16);
  // 舱盖
  eb.box(M.offWhite, 2.1, 0.14, 2.0, 8.5, DECK + 0.08, 0);
  eb.box(M.dark, 2.14, 0.05, 0.08, 8.5, DECK + 0.16, 0.72);
  eb.box(M.dark, 2.14, 0.05, 0.08, 8.5, DECK + 0.16, -0.72);
  eb.box(M.steel, 0.5, 0.05, 0.08, 8.5, DECK + 0.19, 0);
  // 缆绳盘（艏甲板与上层甲板）
  for (let k = 0; k < 3; k++) {
    eb.torus(M.rope, 0.3, 0.055, 10.9, DECK + 0.07 + k * 0.085, 1.85, { rx: Math.PI / 2, ts: 18 });
    eb.torus(M.rope, 0.24, 0.05, 10.9, DECK + 0.07 + k * 0.085, 1.85, { rx: Math.PI / 2, ts: 18, rs: 6 });
  }
  for (let k = 0; k < 3; k++) {
    eb.torus(M.rope, 0.3, 0.055, -3.2, 5.38 + k * 0.085, -2.15, { rx: Math.PI / 2, ts: 18 });
  }
  // 艏部锚（右舷侧）
  {
    const ax = 15.3;
    const az = halfBeam(ax) + 0.06;
    eb.cyl(M.iron, 0.13, 0.13, 0.08, 10, ax - 0.1, 1.05, az, { rx: Math.PI / 2 });
    eb.add(M.iron, rodGeo([ax, 0.5, az + 0.02], [ax, 1.3, az + 0.02], 0.05, 6));
    eb.add(M.iron, rodGeo([ax - 0.34, 1.12, az + 0.02], [ax + 0.34, 1.12, az + 0.02], 0.04, 6));
    eb.torus(M.iron, 0.3, 0.05, ax, 0.56, az + 0.02, { arc: Math.PI * 0.95, rz: Math.PI * 1.02, ts: 14, rs: 6 });
    eb.box(M.iron, 0.13, 0.2, 0.08, ax - 0.3, 0.62, az + 0.02, { rz: -0.4 });
    eb.box(M.iron, 0.13, 0.2, 0.08, ax + 0.3, 0.62, az + 0.02, { rz: 0.4 });
  }
  // 船首旗杆（日之丸）
  eb.add(M.white, rodGeo([16.25, DECK, 0], [16.25, DECK + 2.25, 0], 0.04, 6));
  eb.sphere(M.brass, 0.07, 16.25, DECK + 2.28, 0, 8, 6);
  {
    const flag = textPlane(body, tex.flagHinodeTex, 0.72, 0.5, 15.87, DECK + 1.95, 0.03, { transparent: false, doubleSide: true });
    flag.castShadow = false;
  }

  // 救生圈
  const lifeRing = (b, x, y, z, ry = 0, R = 0.34, tube = 0.095) => {
    b.torus(M.lifeOrange, R, tube, x, y, z, { ry, ts: 20, rs: 8 });
    for (let k = 0; k < 4; k++) {
      b.add(
        M.white,
        xformGeo(new THREE.TorusGeometry(R, tube + 0.012, 6, 5, 0.42), x, y, z, { ry, rz: 0.38 + (k * Math.PI) / 2 })
      );
    }
    // 绳圈
    b.torus(M.rope, R + tube + 0.025, 0.02, x, y, z, { ry, ts: 18, rs: 5 });
  };
  lifeRing(eb, -11.3, 2.52, halfBeam(-11.3) - 0.06 + 0.11, 0);
  lifeRing(eb, 3.1, 2.52, halfBeam(3.1) - 0.06 + 0.11, 0);
  lifeRing(eb, -9.6, 2.52, -(halfBeam(-9.6) - 0.06 + 0.11), 0);
  lifeRing(eb, -8.8, 5.3 + 0.68, upperHB(-8.8) + 0.13, 0);
  lifeRing(eb, 11.2, 5.3 + 0.68, -(upperHB(11.2) + 0.13), 0);

  // 上层甲板：遮阳篷、通风筒、救生筏、长椅
  {
    const ax0 = -16.1;
    const ax1 = -10.4;
    const az = 3.35;
    const ay = 7.12;
    for (const x of [ax0, (ax0 + ax1) / 2, ax1]) {
      for (const side of [1, -1]) eb.add(M.white, rodGeo([x, 5.3, side * az], [x, ay - 0.02, side * az], 0.042, 6));
    }
    for (const side of [1, -1]) eb.add(M.white, rodGeo([ax0, ay - 0.03, side * az], [ax1, ay - 0.03, side * az], 0.035, 6));
    for (const x of [ax0, (ax0 + ax1) / 2, ax1]) eb.add(M.white, rodGeo([x, ay - 0.03, -az], [x, ay - 0.03, az], 0.03, 6));
    // 篷布
    const awm = new THREE.Mesh(new THREE.PlaneGeometry(ax1 - ax0 + 0.3, az * 2 + 0.3), M.awning);
    awm.geometry.rotateX(-Math.PI / 2);
    awm.position.set((ax0 + ax1) / 2, ay, 0);
    awm.castShadow = true;
    awm.receiveShadow = true;
    body.add(awm);
    // 垂边
    for (const side of [1, -1]) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(ax1 - ax0 + 0.3, 0.24, 0.03), M.awning);
      v.position.set((ax0 + ax1) / 2, ay - 0.12, side * (az + 0.15));
      v.castShadow = true;
      body.add(v);
    }
    // 通风筒
    const vent = (x, z, s = 1) => {
      eb.cyl(M.white, 0.085 * s, 0.11 * s, 1.05, 10, x, 5.83, z);
      eb.sphere(M.white, 0.23 * s, x + 0.16, 6.48, z, 12, 8, { sx: 1.35 });
      eb.cyl(M.iron, 0.15 * s, 0.15 * s, 0.04, 10, x + 0.47 * s, 6.48, z, { rz: Math.PI / 2 });
    };
    vent(-7.0, 2.55);
    vent(-7.0, -2.55);
    vent(-13.4, 2.55, 0.9);
    vent(-13.4, -2.55, 0.9);
    // 救生筏储存筒
    for (const z of [1.35, 0.78]) {
      eb.cyl(M.white, 0.24, 0.24, 0.95, 14, 3.15, 5.56, z, { rz: Math.PI / 2 });
      eb.torus(M.blue, 0.245, 0.025, 3.05, 5.56, z, { ry: Math.PI / 2, ts: 16, rs: 6 });
      eb.torus(M.blue, 0.245, 0.025, 3.3, 5.56, z, { ry: Math.PI / 2, ts: 16, rs: 6 });
      eb.box(M.steel, 0.82, 0.1, 0.34, 3.15, 5.35, z);
    }
    // 长椅
    for (const x of [-9.6, -6.2]) {
      eb.box(M.wood, 1.9, 0.07, 0.42, x, 5.75, 0);
      eb.box(M.wood, 1.9, 0.4, 0.07, x, 5.98, -0.2);
      eb.box(M.iron, 0.06, 0.45, 0.38, x - 0.75, 5.53, 0);
      eb.box(M.iron, 0.06, 0.45, 0.38, x + 0.75, 5.53, 0);
    }
  }

  // ============================================================
  // 9. 轮胎护舷（动画：随波轻摆）
  // ============================================================
  const fenders = [];
  const addFender = (x, side, R = 0.33, tube = 0.125, ropeLen = 0.36) => {
    const g = new THREE.Group();
    g.position.set(x, 1.2, side * (halfBeam(x) + 0.05));
    const fb = new Batch();
    fb.cyl(M.rope, 0.03, 0.03, ropeLen, 6, 0, -ropeLen / 2, side * 0.06);
    const cy = -(ropeLen + R + tube);
    fb.torus(M.rubber, R, tube, 0, cy, side * 0.2, { rs: 8, ts: 20 });
    // 胎面纹（几道凸棱）
    fb.torus(M.dark, R, tube + 0.012, 0, cy, side * 0.2, { rs: 4, ts: 20, arc: 0.35, rz: 0.4 });
    fb.torus(M.dark, R, tube + 0.012, 0, cy, side * 0.2, { rs: 4, ts: 20, arc: 0.35, rz: 2.0 });
    fb.torus(M.dark, R, tube + 0.012, 0, cy, side * 0.2, { rs: 4, ts: 20, arc: 0.35, rz: 3.6 });
    fb.flush(g);
    body.add(g);
    fenders.push({ group: g, side, phase: x * 0.7 + side });
  };
  for (const x of [-13.7, -9.4, -5.0, -0.6, 3.8]) addFender(x, -1);
  for (const x of [-12.6, 6.9]) addFender(x, 1);

  // 系泊缆绳（世界坐标，静态；连接前岸壁系船柱）
  {
    const zm = QUAY_EDGE.bollardZ - 0.05;
    const sternLine = cable([-18.1, 1.6, 9.55], [-19.0, 0.42, zm], 0.42, 0.045, M.rope, extra, { n: 18, seg: 28, radial: 5 });
    const bowLine = cable([12.6, 1.65, 9.4], [12.5, 0.42, zm], 0.48, 0.045, M.rope, extra, { n: 18, seg: 28, radial: 5 });
    sternLine.castShadow = bowLine.castShadow = true;
    // 缆绳在船上的系点小段
    eb.cyl(M.rope, 0.055, 0.055, 0.3, 6, -16.1, 1.5, -3.95, { rz: 0.5 });
  }

  // ============================================================
  // 10. 舷梯（世界坐标，搭在码头前缘与前岸壁之间）
  // ============================================================
  {
    const gb = new Batch();
    const gx = FERRY.gangwayX;
    const zA = 7.55;
    const yA = 0.07;
    const zB = 9.42;
    const yB = 1.12;
    const run = zB - zA;
    const rise = yB - yA;
    const len = Math.hypot(run, rise);
    const th = Math.atan2(rise, run);
    const zm = (zA + zB) / 2;
    const ym = (yA + yB) / 2;
    // 斜坡踏板
    gb.box(M.steel, 1.2, 0.06, len + 0.06, gx, ym, zm, { rx: -th });
    // 防滑条
    for (let k = 0; k < 9; k++) {
      const t = (k + 0.5) / 9;
      gb.box(M.dark, 1.1, 0.022, 0.055, gx, yA + rise * t + 0.045, zA + run * t, { rx: -th });
    }
    // 两侧边梁
    for (const sx of [-1, 1]) {
      gb.box(M.white, 0.085, 0.17, len + 0.12, gx + sx * 0.63, ym + 0.02, zm, { rx: -th });
    }
    // 码头侧落脚板
    gb.box(M.steel, 1.4, 0.05, 0.62, gx, 0.035, 7.42);
    gb.box(M.yellow, 1.34, 0.012, 0.08, gx, 0.066, 7.68);
    gb.box(M.yellow, 1.34, 0.012, 0.08, gx, 0.066, 7.16);
    // 渡轮侧搭板
    gb.box(M.steel, 1.3, 0.055, 0.74, gx, 1.135, 9.77);
    gb.box(M.white, 1.3, 0.06, 0.08, gx, 1.12, 9.42);
    for (const sx of [-1, 1]) {
      gb.box(M.white, 0.06, 0.1, 0.74, gx + sx * 0.62, 1.16, 9.77);
      gb.cyl(M.rubber, 0.085, 0.085, 0.06, 8, gx + sx * 0.5, 1.14, 9.42, { rx: Math.PI / 2 });
    }
    // 斜坡扶手
    const railSides = [-0.64, 0.64];
    const postZ = [7.66, 8.1, 8.54, 8.98, 9.36];
    const yAt = (z) => yA + (rise * (z - zA)) / run;
    for (const sx of railSides) {
      const px = gx + sx;
      let prevTop = null;
      let prevMid = null;
      for (const z of postZ) {
        const yb = yAt(z) + 0.02;
        const h = 0.92;
        gb.add(M.white, rodGeo([px, yb, z], [px, yb + h, z], 0.03, 6));
        const top = [px, yb + h, z];
        const mid = [px, yb + 0.5, z];
        if (prevTop) {
          gb.add(M.white, rodGeo(prevTop, top, 0.034, 6));
          gb.add(M.white, rodGeo(prevMid, mid, 0.022, 5));
        }
        prevTop = top;
        prevMid = mid;
      }
      // 搭板扶手
      for (const z of [9.42, 10.08]) gb.add(M.white, rodGeo([px, 1.17, z], [px, 1.17 + 0.92, z], 0.03, 6));
      gb.add(M.white, rodGeo([px, 1.17 + 0.92, 9.42], [px, 1.17 + 0.92, 10.08], 0.034, 6));
      gb.add(M.white, rodGeo([px, 1.17 + 0.5, 9.42], [px, 1.17 + 0.5, 10.08], 0.022, 5));
      gb.add(M.white, rodGeo(prevTop, [px, 1.17 + 0.92, 9.42], 0.034, 6));
      gb.add(M.white, rodGeo(prevMid, [px, 1.17 + 0.5, 9.42], 0.022, 5));
    }
    // 安全告示牌
    gb.add(M.steel, rodGeo([gx - 0.86, 0.02, 7.36], [gx - 0.86, 0.86, 7.36], 0.028, 6));
    gb.box(M.steel, 0.62, 0.3, 0.04, gx - 0.86, 0.88, 7.36);
    gb.flush(extra);
    const cautionTex = signTexture('足元注意', {
      w: 384,
      h: 192,
      bg: '#ffd23f',
      color: '#1c2b4a',
      border: '#1c2b4a',
      borderWidth: 8,
      size: 92,
      font: undefined,
    });
    textPlane(extra, cautionTex, 0.58, 0.27, gx - 0.86, 0.88, 7.385, { transparent: false });
  }

  // ============================================================
  // 11. 客舱室内
  // ============================================================
  const IN = { x0: -15.98, x1: 1.68, z: 3.28 };
  {
    // 地板
    const floorGeo = new THREE.PlaneGeometry(17.76, 6.62);
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, M.cabinFloor);
    floor.position.set(-7.1, DECK + 0.02, 0);
    floor.receiveShadow = true;
    body.add(floor);
    // 门口地板压条
    ib.box(M.steel, 0.86, 0.03, 0.24, 1.15, DECK + 0.045, 3.3);

    // 墙裙（暖木色）
    ib.box(M.wood, 0.72 - IN.x0 + 0.1, 0.78, 0.05, (IN.x0 + 0.72) / 2, 1.54, 3.31);
    ib.box(M.wood, 1.68 - 1.58, 0.78, 0.05, 1.63, 1.54, 3.31);
    ib.box(M.wood, IN.x1 - IN.x0, 0.78, 0.05, (IN.x0 + IN.x1) / 2, 1.54, -3.31);
    wallZ(ib, M.wood, -3.31, 3.31, -16.0, 0.05, DECK, 1.93, []);
    wallZ(ib, M.wood, -3.31, 3.31, 1.7, 0.05, DECK, FZ.y0 - 0.03, []);

    // 天花板与装饰梁
    ib.box(M.ceiling, 17.66, 0.08, 6.6, (IN.x0 + IN.x1) / 2, 4.74, 0);
    for (const x of [-12.6, -7.4, -2.2]) ib.box(M.woodPale, 0.16, 0.1, 6.5, x, 4.67, 0);
    // 天花板灯带（两列三段）+ 筒灯
    for (const z of [1.72, -1.72]) {
      for (const x of [-13.2, -7.35, -1.5]) {
        ib.box(M.steel, 4.64, 0.05, 0.26, x, 4.685, z);
        ib.box(M.bulbWarm, 4.36, 0.04, 0.16, x, 4.648, z);
      }
    }
    for (const x of [-13.6, -9.0, -4.4, 0.2]) {
      ib.cyl(M.steel, 0.17, 0.17, 0.035, 12, x, 4.69, 0);
      ib.cyl(M.bulbWarm, 0.125, 0.125, 0.03, 12, x, 4.665, 0);
    }

    // 过道地毯
    ib.box(M.tealDark, 11.8, 0.022, 0.82, -5.2, DECK + 0.05, 1.72);
    ib.box(M.woodPale, 11.8, 0.024, 0.045, -5.2, DECK + 0.052, 1.29);
    ib.box(M.woodPale, 11.8, 0.024, 0.045, -5.2, DECK + 0.052, 2.15);

    // 靠窗长椅（+z 侧 8 座，-z 侧 9 座）
    const SEAT_Y = 1.61;
    const addSideBench = (x0, n, seatW, dir) => {
      const zBack = dir * 3.2;
      const zSeat = dir * 2.84;
      for (let k = 0; k < n; k++) {
        const cx = x0 + (k + 0.5) * seatW;
        const sw = seatW - 0.06;
        // 底座
        ib.box(M.tealDark, seatW - 0.03, 0.37, 0.6, cx, 1.335, zSeat - dir * 0.02);
        // 坐垫
        ib.add(M.teal, xformGeo(slabGeo(sw, 0.68, 0.14, 0.09), cx, SEAT_Y, zSeat));
        // 靠背
        ib.add(M.teal, xformGeo(slabGeo(sw, 0.16, 0.88, 0.08), cx, 2.14, zBack, { rx: 0.085 * dir }));
        // 靠背与坐垫连接弧
        ib.add(M.tealDark, xformGeo(slabGeo(sw, 0.2, 0.12, 0.06), cx, 1.74, dir * 3.1));
      }
      // 木扶手
      for (let k = 0; k <= n; k++) {
        const xb = x0 + k * seatW;
        ib.box(M.wood, 0.075, 0.06, 0.66, xb, 1.87, zSeat + dir * 0.02);
        ib.add(M.steel, rodGeo([xb, DECK, zSeat + dir * 0.26], [xb, 1.86, zSeat + dir * 0.26], 0.026, 6));
        if (k === 0 || k === n) {
          ib.add(M.wood, xformGeo(slabGeo(0.085, 0.72, 0.74, 0.07), xb + (k === 0 ? -0.04 : 0.04) * 1, 1.56, zSeat + dir * 0.02));
        }
      }
      // 底座踢脚线
      ib.box(M.iron, n * seatW - 0.06, 0.05, 0.5, x0 + (n * seatW) / 2, 1.14 + 0.02, zSeat);
    };
    addSideBench(-15.35, 8, 1.85, 1);
    addSideBench(-15.35, 9, 1.84, -1);

    // 中央背靠背长椅（2×2 座）
    {
      const x0 = -15.2;
      const n = 2;
      const seatW = 1.88;
      for (let k = 0; k < n; k++) {
        const cx = x0 + (k + 0.5) * seatW;
        const sw = seatW - 0.06;
        for (const dir of [1, -1]) {
          const zSeat = dir * 0.56;
          ib.box(M.tealDark, seatW - 0.03, 0.37, 0.62, cx, 1.335, zSeat + dir * 0.03);
          ib.add(M.teal, xformGeo(slabGeo(sw, 0.68, 0.14, 0.09), cx, SEAT_Y, zSeat));
          ib.box(M.wood, 0.075, 0.06, 0.62, cx - seatW / 2, 1.87, zSeat);
          ib.box(M.wood, 0.075, 0.06, 0.62, cx + seatW / 2, 1.87, zSeat);
        }
        // 共用的双面靠背
        ib.add(M.teal, xformGeo(slabGeo(sw, 0.22, 0.9, 0.08), cx, 2.14, 0));
      }
      for (const xb of [x0, x0 + (n * seatW) / 2, x0 + n * seatW]) {
        ib.add(M.wood, xformGeo(slabGeo(0.085, 0.8, 0.76, 0.07), xb, 1.57, 0));
        for (const dir of [1, -1]) ib.add(M.steel, rodGeo([xb, DECK, dir * 0.78], [xb, 1.87, dir * 0.78], 0.026, 6));
      }
    }

    // 小桌（靠窗两处）
    const table = (cx, cz, w, d) => {
      ib.add(M.wood, xformGeo(slabGeo(w, d, 0.05, 0.07, false), cx, 2.0, cz));
      ib.box(M.woodDark, w - 0.1, 0.05, 0.05, cx, 1.955, cz);
      ib.cyl(M.steel, 0.045, 0.055, 0.8, 10, cx, 1.56, cz);
      ib.cyl(M.steel, 0.2, 0.23, 0.04, 14, cx, DECK + 0.055, cz);
    };
    table(-1.9, 2.2, 1.45, 0.52);
    table(-7.0, -2.2, 1.35, 0.52);

    // 公告板（软木板 + 木框 + 地图 + 夏祭海报）
    ib.box(M.cork, 3.55, 1.62, 0.05, -12.9, 3.44, -3.3);
    ib.box(M.woodDark, 3.69, 0.075, 0.09, -12.9, 4.27, -3.275);
    ib.box(M.woodDark, 3.69, 0.075, 0.09, -12.9, 2.61, -3.275);
    ib.box(M.woodDark, 0.075, 1.6, 0.09, -14.71, 3.44, -3.275);
    ib.box(M.woodDark, 0.075, 1.6, 0.09, -11.09, 3.44, -3.275);
    // 图钉
    for (const [px, py] of [
      [-14.5, 4.08],
      [-12.6, 4.08],
      [-11.3, 4.1],
    ]) {
      ib.cyl(M.red, 0.025, 0.025, 0.03, 8, px, py, -3.25, { rx: Math.PI / 2 });
    }
    textPlane(body, tex.mapTex, 2.12, 1.42, -13.55, 3.44, -3.262, { transparent: false });
    textPlane(body, tex.posterTex, 1.04, 1.46, -11.68, 3.44, -3.262, { transparent: false });

    // 自动售货机
    ib.box(M.offWhite, 0.62, 1.9, 1.06, -15.66, 2.1, 2.48);
    ib.box(M.red, 0.66, 0.12, 1.1, -15.66, 2.99, 2.48);
    ib.box(M.iron, 0.64, 0.08, 1.08, -15.66, 1.19, 2.48);
    ib.box(M.dark, 0.08, 0.16, 0.5, -15.3, 1.28, 2.48);
    textPlane(body, tex.vendingTex, 1.0, 1.84, -15.338, 2.1, 2.48, { transparent: false, rotY: Math.PI / 2 });

    // 救生衣收纳箱（橙白 + 「救命胴衣」）
    const ljBox = (z, yBase, w, h) => {
      ib.box(M.orange, 0.5, h, w, -15.6, yBase + h / 2, z);
      ib.box(M.white, 0.51, 0.05, w + 0.01, -15.6, yBase + 0.04, z);
      ib.box(M.iron, 0.06, 0.08, 0.16, -15.33, yBase + h / 2, z);
      textPlane(body, tex.lifejacketTex, w - 0.06, h - 0.06, -15.342, yBase + h / 2, z, { transparent: false, rotY: Math.PI / 2 });
    };
    ljBox(-2.45, 1.15, 0.95, 0.42);
    ljBox(-2.45, 1.57, 0.95, 0.42);
    ljBox(1.48, 1.15, 0.72, 0.44);

    // 墙上挂钟（售货机上方）
    ib.torus(M.iron, 0.24, 0.035, -16.02, 3.72, 2.48, { ry: Math.PI / 2, ts: 20, rs: 6 });
    textPlane(body, tex.clockTex, 0.44, 0.44, -16.015, 3.72, 2.48, { transparent: false, rotY: Math.PI / 2 });

    // 灭火器与标识
    ib.cyl(M.red, 0.085, 0.085, 0.5, 12, -15.86, 1.42, -3.0);
    ib.cyl(M.iron, 0.03, 0.04, 0.12, 8, -15.86, 1.73, -3.0);
    ib.cyl(M.iron, 0.02, 0.02, 0.22, 6, -15.86, 1.72, -3.1, { rx: 0.9 });
    ib.box(M.dark, 0.3, 0.04, 0.3, -15.86, 1.17, -3.0);

    // 窗帘（每个窗洞两侧的束帘）
    for (const side of [1, -1]) {
      for (const w of wins) {
        for (const x of [w.x0 + 0.15, w.x1 - 0.15]) {
          ib.box(M.curtain, 0.28, 2.36, 0.06, x, 3.1, side * 3.265);
          ib.box(M.woodDark, 0.3, 0.06, 0.09, x, 2.6, side * 3.24);
        }
      }
    }
    // 行李架（两侧）
    for (const side of [1, -1]) {
      ib.add(M.woodPale, xformGeo(slabGeo(15.0, 0.36, 0.04, 0.05, false), -7.3, 4.33, side * 3.06));
      ib.add(M.steel, rodGeo([-14.8, 4.42, side * 2.89], [0.2, 4.42, side * 2.89], 0.02, 5));
      for (let x = -14.2; x <= -0.2; x += 2.8) {
        ib.box(M.steel, 0.05, 0.3, 0.05, x, 4.2, side * 3.24);
        ib.box(M.steel, 0.05, 0.05, 0.24, x, 4.37, side * 3.12);
      }
    }
    ib.box(M.wood, 0.52, 0.24, 0.3, -4.6, 4.47, 3.06);
    ib.box(M.woodDark, 0.54, 0.04, 0.32, -4.6, 4.6, 3.06);
    ib.box(M.blueLight, 0.44, 0.32, 0.26, -9.4, 4.51, 3.04);

    // 过道扶手（镀铬）
    ib.add(M.chrome, rodGeo([-10.9, 3.96, 1.16], [1.42, 3.96, 1.16], 0.028, 8));
    for (const x of [-10.75, -6.3, -1.8, 1.3]) ib.add(M.chrome, rodGeo([x, 3.96, 1.16], [x, 4.7, 1.16], 0.024, 6));
    // 端头弯头
    for (const x of [-10.9, 1.42]) ib.add(M.chrome, rodGeo([x, 3.96, 1.16], [x + Math.sign(x + 4.7) * -0.001, 3.96, 1.3], 0.028, 6));

    // 桌面小物：报纸、纸杯
    ib.box(M.paper, 0.5, 0.02, 0.34, -7.2, 2.04, -2.15, { ry: 0.25 });
    ib.box(M.offWhite, 0.44, 0.012, 0.3, -7.2, 2.052, -2.15, { ry: 0.25 });
    ib.cyl(M.paper, 0.05, 0.038, 0.11, 10, -6.65, 2.075, -2.05);
    ib.torus(M.paper, 0.05, 0.008, -6.65, 2.13, -2.05, { rx: Math.PI / 2, ts: 12, rs: 5 });
  }

  // 弹珠汽水（半瓶）与备用瓶：放在靠窗小桌上
  {
    const makeRamune = (x, z, ry, fill) => {
      const g = new THREE.Group();
      g.position.set(x, 2.05, z);
      g.rotation.y = ry;
      const gb = new Batch();
      gb.cyl(M.bottleGlass, 0.068, 0.07, 0.25, 16, 0, 0.125, 0);
      gb.sphere(M.bottleGlass, 0.07, 0, 0.25, 0, 16, 10, { sy: 0.62 });
      gb.cyl(M.bottleGlass, 0.034, 0.052, 0.1, 14, 0, 0.33, 0);
      gb.cyl(M.bottleGlass, 0.045, 0.045, 0.028, 14, 0, 0.392, 0);
      const gm = gb.flush(g, { cast: false, receive: false, noOutline: true });
      gm.forEach((m) => {
        m.renderOrder = 7;
      });
      // 液体
      const lh = fill ? 0.115 : 0.22;
      const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.061, lh, 14), M.ramuneLiquid);
      liquid.position.y = lh / 2 + 0.012;
      liquid.renderOrder = 5;
      liquid.userData.noOutline = true;
      liquid.castShadow = false;
      g.add(liquid);
      // 弹珠
      const marble = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 8), M.marble);
      marble.position.y = fill ? 0.238 : 0.3;
      g.add(marble);
      // 吸管（半瓶才有）
      if (fill) {
        const sb = new Batch();
        sb.add(M.red, rodGeo([0.0, 0.045, 0.02], [0.028, 0.47, 0.025], 0.009, 6));
        sb.add(M.red, rodGeo([0.028, 0.47, 0.025], [0.1, 0.495, 0.03], 0.009, 6));
        sb.add(M.offWhite, rodGeo([0.0, 0.045, 0.02], [0.026, 0.44, 0.025], 0.0095, 6));
        sb.flush(g, { cast: false });
      }
      // 标签与高光
      textPlane(g, tex.ramuneLabelTex, 0.105, 0.078, 0, 0.122, 0.0715, { transparent: false });
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }));
      hl.position.set(0.042, 0.13, 0.05);
      hl.rotation.y = 0.65;
      hl.userData.noOutline = true;
      g.add(hl);
      body.add(g);
      return g;
    };
    makeRamune(-1.68, 2.17, 1.15, true);
    makeRamune(-2.25, 2.3, 0.9, false);
    // 小托盘
    ib.add(M.blueLight, xformGeo(slabGeo(0.56, 0.34, 0.018, 0.07, false), -1.95, 2.036, 2.22));
  }

  // 客舱暖光
  const cabinLight = new THREE.PointLight(0xffcf96, 36, 19, 2);
  cabinLight.position.set(-7.0, 4.25, 1.0);
  cabinLight.castShadow = false;
  body.add(cabinLight);

  // ============================================================
  // 12. 驾驶舱室内
  // ============================================================
  {
    // 地垫
    ib.box(M.console, 7.55, 0.03, 4.66, 8.32, 5.315, 0);
    wb.box(M.walk, 7.4, 0.025, 2.2, 8.3, 5.345, 0);

    // 前仪表台（收窄并改为深色台面，避免在 wheelhouse 近景里遮挡画面）
    wb.box(M.console, 0.64, 1.18, 2.95, 11.76, 5.89, 0);
    wb.box(M.console, 0.76, 0.05, 3.02, 11.76, 6.505, 0);
    wb.box(M.wood, 0.08, 0.035, 2.9, 11.42, 6.535, 0);
    wb.box(M.dark, 0.05, 0.5, 2.85, 11.43, 5.8, 0);
    // 仪表盘（面向驾驶员的 -x 面）
    for (let k = 0; k < 4; k++) {
      const z = -1.25 + k * 0.42;
      wb.cyl(M.iron, 0.125, 0.125, 0.05, 14, 11.425, 6.17, z, { rz: Math.PI / 2 });
      textPlane(body, tex.gaugeTex, 0.21, 0.21, 11.396, 6.17, z, { transparent: false, rotY: -Math.PI / 2 });
    }
    for (let k = 0; k < 7; k++) {
      wb.box(k % 3 === 0 ? M.red : M.steel, 0.03, 0.05, 0.045, 11.432, 5.82, -1.3 + k * 0.2);
    }
    // 仪表台顶部：纸杯、对讲机
    wb.cyl(M.paper, 0.05, 0.065, 0.11, 12, 11.72, 6.585, -1.2);
    wb.box(M.iron, 0.1, 0.18, 0.07, 11.8, 6.62, 0.95);
    wb.add(M.steel, rodGeo([11.8, 6.7, 0.95], [11.78, 6.9, 0.95], 0.015, 5));

    // 主雷达显示器（斜向面对镜头与驾驶员）
    {
      const rg = new THREE.Group();
      rg.position.set(10.72, 6.66, -0.5);
      rg.rotation.y = 0.62;
      rg.rotation.x = -0.14;
      const rb = new Batch();
      rb.box(M.console, 1.04, 0.8, 0.16, 0, 0, -0.08);
      rb.box(M.dark, 1.08, 0.08, 0.3, 0, 0.42, 0.0);
      rb.box(M.dark, 0.08, 0.84, 0.28, -0.52, 0, 0.0);
      rb.box(M.dark, 0.08, 0.84, 0.28, 0.52, 0, 0.0);
      rb.box(M.iron, 0.42, 0.06, 0.2, 0, -0.43, -0.02);
      rb.flush(rg);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.675), M.screen(tex.radarTex));
      scr.position.set(0, 0, 0.002);
      scr.userData.noOutline = true;
      scr.userData.noReflect = true;
      scr.castShadow = false;
      rg.add(scr);
      body.add(rg);
      // 底座
      const pb = new Batch();
      pb.box(M.console, 0.5, 0.72, 0.5, 10.72, 5.68, -0.62);
      pb.box(M.dark, 0.62, 0.1, 0.62, 10.72, 5.38, -0.62);
      pb.flush(body);
    }
    // 鱼探仪
    {
      const fg = new THREE.Group();
      fg.position.set(10.98, 6.42, -1.42);
      fg.rotation.y = 0.95;
      fg.rotation.x = -0.22;
      const fb = new Batch();
      fb.box(M.console, 0.52, 0.7, 0.14, 0, 0, -0.07);
      fb.box(M.dark, 0.56, 0.06, 0.24, 0, 0.36, 0.0);
      fb.box(M.dark, 0.06, 0.74, 0.24, -0.26, 0, 0.0);
      fb.box(M.dark, 0.06, 0.74, 0.24, 0.26, 0, 0.0);
      fb.box(M.iron, 0.24, 0.05, 0.18, 0, -0.38, 0);
      fb.flush(fg);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.6), M.screen(tex.fishfinderTex));
      scr.position.set(0, 0, 0.003);
      scr.userData.noOutline = true;
      scr.userData.noReflect = true;
      scr.castShadow = false;
      fg.add(scr);
      body.add(fg);
      const pb = new Batch();
      pb.box(M.console, 0.22, 0.9, 0.22, 11.02, 5.82, -1.45);
      pb.box(M.dark, 0.34, 0.06, 0.34, 11.02, 5.37, -1.45);
      pb.flush(body);
    }

    // 舵轮（带辐条与握把）
    {
      const wg = new THREE.Group();
      wg.name = 'ferry-helm';
      wg.position.set(11.2, 6.44, 0.62);
      const hb = new Batch();
      // 舵柱
      hb.cyl(M.dark, 0.055, 0.07, 0.42, 10, 0.2, 0, 0, { rz: Math.PI / 2 });
      hb.box(M.dark, 0.1, 0.24, 0.24, 0.05, 0, 0);
      // 轮缘
      hb.torus(M.wood, 0.4, 0.045, 0, 0, 0, { ry: Math.PI / 2, ts: 28, rs: 8 });
      hb.torus(M.brass, 0.43, 0.022, 0, 0, 0, { ry: Math.PI / 2, ts: 28, rs: 6 });
      // 辐条与握把
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.2;
        const y1 = Math.sin(a) * 0.4;
        const z1 = Math.cos(a) * 0.4;
        const y2 = Math.sin(a) * 0.52;
        const z2 = Math.cos(a) * 0.52;
        hb.add(M.wood, rodGeo([0, 0, 0], [0, y1, z1], 0.024, 6));
        hb.add(M.wood, rodGeo([0, y1, z1], [0, y2, z2], 0.03, 6));
        hb.sphere(M.brass, 0.038, 0, y2, z2, 8, 6);
      }
      // 轮毂
      hb.cyl(M.brass, 0.085, 0.085, 0.14, 14, 0, 0, 0, { rz: Math.PI / 2 });
      hb.flush(wg);
      body.add(wg);
      animated.helm = wg;
    }

    // 罗经（黄铜）
    wb.cyl(M.brass, 0.19, 0.19, 0.04, 14, 11.18, 6.55, 1.14);
    wb.cyl(M.brass, 0.14, 0.17, 0.24, 14, 11.18, 6.69, 1.14);
    wb.sphere(M.glass, 0.135, 11.18, 6.82, 1.14, 14, 8, { sy: 0.8 });
    wb.cyl(M.paper, 0.11, 0.11, 0.02, 14, 11.18, 6.81, 1.14);
    wb.box(M.red, 0.02, 0.03, 0.1, 11.18, 6.83, 1.14);

    // 车钟/油门杆
    wb.box(M.dark, 0.16, 0.07, 0.38, 11.32, 6.565, 1.3);
    wb.add(M.steel, rodGeo([11.32, 6.58, 1.2], [11.2, 6.86, 1.16], 0.022, 6));
    wb.add(M.steel, rodGeo([11.32, 6.58, 1.36], [11.26, 6.84, 1.4], 0.022, 6));
    wb.sphere(M.iron, 0.05, 11.19, 6.89, 1.15, 8, 6);
    wb.sphere(M.red, 0.05, 11.25, 6.87, 1.41, 8, 6);

    // 驾驶椅
    wb.cyl(M.steel, 0.065, 0.075, 0.68, 10, 9.72, 5.64, 0.62);
    wb.cyl(M.steel, 0.27, 0.3, 0.05, 14, 9.72, 5.33, 0.62);
    wb.add(M.leather, xformGeo(slabGeo(0.56, 0.54, 0.12, 0.1), 9.72, 6.04, 0.62));
    wb.box(M.leather, 0.13, 0.62, 0.5, 9.44, 6.42, 0.62, { rz: 0.12 });
    wb.box(M.dark, 0.05, 0.34, 0.42, 9.39, 6.9, 0.62, { rz: 0.12 });
    for (const dz of [0.3, -0.3]) wb.box(M.dark, 0.3, 0.05, 0.06, 9.66, 6.42, 0.62 + dz);
    wb.box(M.steel, 0.26, 0.06, 0.3, 9.72, 6.12, 0.62);

    // 海图桌（-z 舷侧）
    wb.add(M.wood, xformGeo(slabGeo(2.5, 0.92, 0.06, 0.06, false), 8.9, 6.45, -1.9));
    wb.box(M.woodDark, 2.5, 0.07, 0.07, 8.9, 6.39, -1.45);
    for (const dx of [-1.15, 1.15]) {
      for (const dz of [-0.36, 0.36]) wb.add(M.steel, rodGeo([8.9 + dx, 5.3, -1.9 + dz], [8.9 + dx, 6.42, -1.9 + dz], 0.035, 6));
    }
    wb.box(M.wood, 2.3, 0.04, 0.5, 8.9, 5.78, -1.94);
    // 海图、潮汐表（带图钉法与底托）
    textPlane(body, tex.chartTex, 1.02, 0.715, 8.5, 6.487, -1.94, { transparent: false, rotX: -Math.PI / 2, rotZ: 0.05 });
    wb.box(M.woodDark, 0.5, 0.025, 0.66, 9.6, 6.492, -1.86, { ry: 0.18 });
    textPlane(body, tex.tideTex, 0.44, 0.585, 9.6, 6.508, -1.86, { transparent: false, rotX: -Math.PI / 2, rotZ: 0.18 });
    wb.box(M.steel, 0.14, 0.035, 0.07, 9.6, 6.525, -2.115, { ry: 0.18 });
    // 铅笔、平行尺、分规、杯子
    wb.add(M.yellow, rodGeo([8.05, 6.5, -1.75], [8.32, 6.5, -1.66], 0.016, 6));
    wb.box(M.woodPale, 0.66, 0.03, 0.06, 10.0, 6.5, -1.62, { ry: -0.25 });
    wb.box(M.woodPale, 0.66, 0.03, 0.06, 10.0, 6.5, -1.53, { ry: -0.25 });
    wb.add(M.brass, rodGeo([8.35, 6.52, -1.55], [8.55, 6.5, -1.62], 0.012, 5));
    wb.add(M.brass, rodGeo([8.35, 6.52, -1.55], [8.55, 6.5, -1.48], 0.012, 5));
    wb.cyl(M.offWhite, 0.06, 0.048, 0.12, 12, 7.85, 6.54, -1.85);
    wb.torus(M.offWhite, 0.035, 0.014, 7.91, 6.57, -1.85, { ts: 10, rs: 5 });

    // 挂在 -z 墙上的深蓝船员制服外套（带肩章与金扣）
    {
      const bx = 6.15;
      const wz = -2.33;
      // 挂钩与衣架
      wb.cyl(M.brass, 0.022, 0.022, 0.12, 6, bx, 7.42, wz + 0.04, { rx: Math.PI / 2 });
      wb.add(M.woodDark, rodGeo([bx - 0.28, 7.27, wz + 0.1], [bx, 7.44, wz + 0.1], 0.024, 6));
      wb.add(M.woodDark, rodGeo([bx + 0.28, 7.27, wz + 0.1], [bx, 7.44, wz + 0.1], 0.024, 6));
      wb.add(M.woodDark, rodGeo([bx - 0.28, 7.27, wz + 0.1], [bx + 0.28, 7.27, wz + 0.1], 0.022, 6));
      // 衣身
      wb.add(M.coat, xformGeo(slabGeo(0.62, 0.17, 1.26, 0.09), bx, 6.62, wz + 0.16));
      wb.add(M.coat, xformGeo(slabGeo(0.74, 0.19, 0.24, 0.08), bx, 7.11, wz + 0.15));
      // 袖子
      for (const s of [-1, 1]) {
        wb.add(M.coat, xformGeo(slabGeo(0.19, 0.18, 1.0, 0.07), bx + s * 0.39, 6.56, wz + 0.15, { rz: s * -0.07 }));
        wb.box(M.coatTrim, 0.2, 0.07, 0.19, bx + s * 0.425, 6.08, wz + 0.15);
        // 袖口金条
        wb.box(M.yellow, 0.2, 0.022, 0.195, bx + s * 0.42, 6.12, wz + 0.15);
      }
      // 翻领与衬衫
      wb.box(M.paper, 0.2, 0.34, 0.03, bx, 7.03, wz + 0.255);
      wb.box(M.iron, 0.045, 0.3, 0.035, bx, 7.02, wz + 0.26);
      for (const s of [-1, 1]) {
        wb.box(M.coatTrim, 0.16, 0.48, 0.04, bx + s * 0.125, 7.02, wz + 0.25, { rz: s * 0.3 });
      }
      // 金扣
      for (const y of [6.86, 6.62, 6.38]) {
        wb.sphere(M.yellow, 0.032, bx, y, wz + 0.27, 8, 6);
      }
      // 肩章
      for (const s of [-1, 1]) {
        wb.box(M.coatTrim, 0.19, 0.035, 0.12, bx + s * 0.27, 7.245, wz + 0.16, { rz: s * -0.12 });
        wb.box(M.yellow, 0.035, 0.02, 0.12, bx + s * 0.31, 7.275, wz + 0.16, { rz: s * -0.12 });
        wb.box(M.yellow, 0.035, 0.02, 0.12, bx + s * 0.245, 7.288, wz + 0.16, { rz: s * -0.12 });
      }
      // 胸牌
      wb.box(M.paper, 0.16, 0.05, 0.02, bx - 0.17, 6.86, wz + 0.262);
      wb.box(M.iron, 0.12, 0.02, 0.022, bx - 0.17, 6.86, wz + 0.264);
    }

    // 艉墙上的舱名铭牌、挂钟
    const plateTex = signTexture('日都ヶ島', { w: 768, h: 160, bg: '#163d7a', color: '#ffffff', border: '#ffffff', borderWidth: 6, font: JP_DISPLAY, size: 96 });
    textPlane(body, plateTex, 0.92, 0.2, 4.62, 7.36, 0.0, { transparent: false, rotY: Math.PI / 2 });
    // 衣帽钩上的白帽
    wb.cyl(M.paper, 0.04, 0.04, 0.1, 8, 5.05, 7.3, -1.0, { rx: Math.PI / 2 });
    wb.add(M.paper, xformGeo(slabGeo(0.28, 0.26, 0.035, 0.12), 5.08, 7.08, -1.0));
    wb.sphere(M.paper, 0.13, 5.08, 7.0, -1.0, 12, 8, { sy: 0.55 });
    wb.cyl(M.white, 0.135, 0.135, 0.03, 12, 5.08, 6.965, -1.0);
    wb.cyl(M.iron, 0.12, 0.12, 0.02, 12, 5.08, 7.005, -1.0);

    // 天花板：冷白灯带、空调格栅
    wb.box(M.steel, 2.3, 0.05, 0.26, 6.9, 7.7, 0.0);
    wb.box(M.bulbCool, 2.1, 0.04, 0.16, 6.9, 7.665, 0.0);
    wb.box(M.steel, 2.3, 0.05, 0.26, 10.0, 7.7, 0.0);
    wb.box(M.bulbCool, 2.1, 0.04, 0.16, 10.0, 7.665, 0.0);
    wb.box(M.offWhite, 0.9, 0.04, 0.36, 8.5, 7.72, 1.5);
    wb.box(M.steel, 0.7, 0.05, 0.1, 8.5, 7.71, 0.0);
    // 遮阳板顶置仪表盒
    wb.box(M.console, 0.42, 0.2, 3.5, 11.62, 7.62, 0);
    for (let k = 0; k < 5; k++) wb.box(k % 2 ? M.bulbGreen : M.bulbWarm, 0.04, 0.04, 0.07, 11.4, 7.62, -1.0 + k * 0.2);

    // 挡风玻璃边的小护身符（红金小袋，挂在前窗内侧）
    {
      const og = new THREE.Group();
      og.position.set(12.26, 6.98, 0.95);
      og.rotation.y = 0.22;
      const ob = new Batch();
      ob.box(M.red, 0.165, 0.225, 0.04, 0, 0, 0);
      ob.box(M.yellow, 0.175, 0.025, 0.048, 0, 0.1, 0);
      ob.box(M.yellow, 0.175, 0.025, 0.048, 0, -0.1, 0);
      // 挂绳与流苏
      ob.add(M.yellow, rodGeo([0, 0.11, 0], [0, 0.3, 0], 0.008, 5));
      ob.torus(M.yellow, 0.03, 0.008, 0, 0.32, 0, { ts: 12, rs: 5 });
      ob.add(M.yellow, rodGeo([0, -0.11, 0], [0, -0.2, 0], 0.008, 5));
      ob.add(M.red, rodGeo([-0.015, -0.19, 0], [-0.02, -0.27, 0], 0.006, 5));
      ob.add(M.red, rodGeo([0.015, -0.19, 0], [0.02, -0.27, 0], 0.006, 5));
      ob.flush(og);
      textPlane(og, tex.omamoriTex, 0.15, 0.21, 0, 0, 0.021, { transparent: false });
      // 吸盘
      const cup = new Batch();
      cup.cyl(M.steel, 0.035, 0.04, 0.02, 10, 12.33, 7.29, 0.95, { rz: Math.PI / 2 });
      cup.flush(body);
      body.add(og);
    }
  }
  // 驾驶舱冷白灯
  const whLight = new THREE.PointLight(0xd6ecff, 26, 10, 2);
  whLight.position.set(8.6, 7.25, 0.3);
  whLight.castShadow = false;
  body.add(whLight);

  // ============================================================
  // 13. 合批落地 + 玻璃
  // ============================================================
  eb.flush(body).forEach((m) => (m.name = m.name || 'ferry-exterior'));
  ib.flush(body).forEach((m) => (m.name = m.name || 'ferry-cabin-interior'));
  wb.flush(body).forEach((m) => (m.name = m.name || 'ferry-wheelhouse-interior'));
  const glassMeshes = glassB.flush(body, { cast: false, receive: false, noOutline: true });
  glassMeshes.forEach((m) => {
    m.name = 'ferry-glass';
    m.renderOrder = 6;
  });

  // ============================================================
  // 动画：随港湾余波轻摇；护舷摆动；雷达旋转；舵轮微动
  // ============================================================
  function update(t) {
    root.position.y = SEA + 0.028 * Math.sin(t * 0.85 + 0.4) + 0.012 * Math.sin(t * 1.95 + 1.3);
    body.rotation.x = 0.006 * Math.sin(t * 0.8) + 0.0028 * Math.sin(t * 1.55 + 0.7);
    body.rotation.z = 0.0018 * Math.sin(t * 0.62 + 1.2);
    for (const f of fenders) {
      const s = Math.sin(t * 1.25 + f.phase);
      const s2 = Math.sin(t * 2.2 + f.phase * 1.7);
      f.group.rotation.x = f.side * (0.045 * s + 0.02 * s2);
      f.group.rotation.z = 0.03 * Math.sin(t * 0.9 + f.phase);
    }
    if (animated.scanner) animated.scanner.rotation.y = t * 0.65;
    if (animated.helm) animated.helm.rotation.x = 0.14 * Math.sin(t * 0.42 + 0.5);
    if (animated.mastFlag) animated.mastFlag.rotation.y = 0.1 * Math.sin(t * 2.4) + 0.04 * Math.sin(t * 4.1);
  }

  return { root, extra, update, animated, light: cabinLight, whLight };
}

// ---------- 小工具 ----------
function xformPlane(w, h, seg, x, y, z, ry = 0) {
  // 返回一个 xy 平面（可绕 y 旋转），供玻璃合批使用
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
function xformPlaneCircle(r, x, y, z, ry = 0) {
  const g = new THREE.CircleGeometry(r, 16);
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
function xformGeo(geo, x = 0, y = 0, z = 0, r = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.rx || 0, r.ry || 0, r.rz || 0, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r.sx ?? 1, r.sy ?? 1, r.sz ?? 1));
  geo.applyMatrix4(m);
  return geo;
}
