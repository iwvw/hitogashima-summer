// 折返石阶主路：F1~F4 四段石阶、各层平台铺装、石砌侧墙、扶手、石灯笼与石花坛。
import { rng, range, TAU } from '../core/utils.js';
import { addStoneLantern } from './town-common.js';

export const FLIGHTS = [
  { name: 'F1', x0: 3.2, x1: 7.8, y0: 0.0, y1: 4.2, zBot: -17.44, zTop: -25.0, steps: 21, rail: 'wood' },
  { name: 'F2', x0: 1.9, x1: 6.1, y0: 4.2, y1: 8.8, zBot: -27.0, zTop: -35.0, steps: 23, rail: 'bamboo' },
  { name: 'F3', x0: -1.1, x1: 3.1, y0: 8.8, y1: 13.8, zBot: -36.0, zTop: -44.0, steps: 25, rail: 'wood' },
  { name: 'F4', x0: -7.7, x1: -3.3, y0: 13.8, y1: 19.5, zBot: -44.8, zTop: -52.0, steps: 24, rail: 'wood' },
];

// 平台两侧石花坛（nature 模块在顶部种绣球花）
export const STAIR_PLANTERS = [
  { x: 8.72, z: -26.1, w: 1.6, d: 1.85, top: 4.2 + 0.55 },
  { x: 0.35, z: -26.05, w: 1.55, d: 1.8, top: 4.2 + 0.55 },
  { x: 7.45, z: -36.15, w: 1.7, d: 1.7, top: 8.8 + 0.55 },
  { x: -2.5, z: -36.15, w: 1.6, d: 1.7, top: 8.8 + 0.55 },
  { x: 4.45, z: -45.55, w: 1.6, d: 1.35, top: 13.8 + 0.55 },
];

// 石灯笼落点（供奉于各层平台）
export const STAIR_LANTERNS = [
  { x: 1.0, y: 4.2, z: -25.45, scale: 0.92 },
  { x: 9.55, y: 4.2, z: -25.35, scale: 0.92 },
  { x: -2.35, y: 8.8, z: -35.25, scale: 0.92 },
  { x: 8.45, y: 8.8, z: -35.3, scale: 0.92 },
  { x: -9.3, y: 13.8, z: -45.15, scale: 0.92 },
  { x: 5.2, y: 13.8, z: -44.65, scale: 0.9 },
];

function addPaving(kit, x0, x1, z0, z1, yTop, thick = 0.07) {
  const w = x1 - x0;
  const d = Math.abs(z1 - z0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  kit.box('paving', w, thick, d, cx, yTop - thick / 2, cz, { uv: [w / 2.3, d / 2.0] });
  // 收边石
  kit.box('stepMid', w + 0.12, thick + 0.02, 0.14, cx, yTop - thick / 2 + 0.01, z0 + 0.05);
  kit.box('stepMid', w + 0.12, thick + 0.02, 0.14, cx, yTop - thick / 2 + 0.01, z1 - 0.05);
}

function addPlanter(kit, p) {
  const h = 0.55;
  const yBase = p.top - h;
  // 石砌花坛：外框 + 内部土
  kit.box('stoneWall', p.w, h, p.d, p.x, yBase + h / 2, p.z, { uv: [p.w / 1.2, h / 0.9] });
  kit.box('stoneLight', p.w + 0.1, 0.09, p.d + 0.1, p.x, p.top - 0.045, p.z);
  kit.box('stepDark', p.w - 0.3, 0.06, p.d - 0.3, p.x, p.top + 0.01, p.z);
}

function addStepFlight(kit, f, r) {
  const { x0, x1, y0, y1, zBot, zTop, steps } = f;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const tread = (zBot - zTop) / steps;
  const rise = (y1 - y0) / steps;
  const stepKeys = ['stepLight', 'stepMid', 'stepLight', 'stepDark'];
  for (let i = 0; i < steps; i++) {
    const topY = y0 + (i + 1) * rise;
    const zFront = zBot - i * tread;
    const zc = zFront - tread / 2;
    // 台阶实心体（从下层地面砌起，不悬空）
    const bodyH = topY - y0 - 0.05;
    kit.box(i % 2 ? 'stepMid' : 'stepDark', w - 0.12, bodyH, tread - 0.03, cx, y0 + bodyH / 2, zc - 0.02, {
      uv: [w / 1.1, bodyH / 1.1],
    });
    // 踏面石板：两块错缝
    const split = 0.38 + ((i * 37) % 11) * 0.022;
    const wA = w * split - 0.015;
    const wB = w * (1 - split) - 0.015;
    const keyA = stepKeys[(i + ((r() * 4) | 0)) % stepKeys.length];
    const keyB = stepKeys[(i + 1 + ((r() * 4) | 0)) % stepKeys.length];
    const th = 0.085;
    kit.box(keyA, wA, th, tread + 0.05, x0 + wA / 2 + 0.01, topY - th / 2, zc + 0.025, { uv: [wA / 0.8, (tread + 0.05) / 0.8] });
    kit.box(keyB, wB, th, tread + 0.05, x1 - wB / 2 - 0.01, topY - th / 2, zc + 0.025, { uv: [wB / 0.8, (tread + 0.05) / 0.8] });
    // 踏面前缘小倒角（细亮条）
    kit.box('stepLight', w - 0.08, 0.022, 0.035, cx, topY - 0.015, zFront + 0.03);
  }
}

function addCheek(kit, f, side, r) {
  const { x0, x1, y0, y1, zBot, zTop } = f;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const x = cx + side * (w / 2 + 0.17);
  const run = zBot - zTop;
  const angle = Math.atan2(y1 - y0, run);
  const len = Math.hypot(run, y1 - y0) + 0.34;
  const zMid = (zBot + zTop) / 2;
  const yMid = (y0 + y1) / 2;
  const cosA = Math.cos(angle);
  const wallH = 1.72;
  const topAbove = 0.44;
  const off = topAbove - (wallH / 2) * cosA;
  // 斜向石砌侧墙（顶部随台阶坡度）
  kit.box('stoneWall', 0.34, wallH, len, x, yMid + off, zMid, {
    rx: angle,
    uv: [len / 1.9, wallH / 1.45],
  });
  // 压顶石
  kit.box('stepLight', 0.44, 0.1, len + 0.08, x, yMid + topAbove + 0.045, zMid, {
    rx: angle,
    uv: [len / 1.4, 0.3],
  });
  // 侧墙外立面局部包边石（竖缝）
  for (let t = 0.12; t < 0.95; t += 0.19) {
    const z = zBot - run * t;
    const y = y0 + (y1 - y0) * t;
    kit.box('stepMid', 0.07, wallH * 0.92, 0.13, x + side * 0.185, y - 0.22, z, { rx: angle });
  }
  // 扶手
  const railKey = f.rail === 'bamboo' ? 'bamboo' : 'woodBeam';
  const postTop = topAbove + 0.5;
  const nPosts = Math.max(3, Math.round(len / 1.25));
  for (let i = 0; i <= nPosts; i++) {
    const t = 0.06 + (0.88 * i) / nPosts;
    const z = zBot - run * t;
    const y = y0 + (y1 - y0) * t + topAbove + 0.045;
    if (f.rail === 'bamboo') {
      kit.cyl(railKey, 0.04, 0.046, 0.52, 7, x, y + 0.26, z);
      kit.cyl('ropeDark', 0.052, 0.052, 0.03, 7, x, y + 0.4, z);
    } else {
      kit.box(railKey, 0.075, 0.52, 0.075, x, y + 0.26, z);
    }
  }
  // 顶扶手
  const ry0 = y0 + topAbove + 0.045 + postTop - 0.02;
  const ry1 = y1 + topAbove + 0.045 + postTop - 0.02;
  if (f.rail === 'bamboo') {
    kit.rod(railKey, [x, ry0, zBot + 0.1], [x, ry1, zTop - 0.1], 0.052, { seg: 8 });
  } else {
    const rl = Math.hypot(run + 0.2, ry1 - ry0);
    kit.box(railKey, 0.085, 0.075, rl, x, (ry0 + ry1) / 2, zMid, { rx: angle });
  }
  // 端头与中间立柱（石）
  const newel = (z, yBase, h) => {
    kit.box('stoneCarved', 0.5, h, 0.5, x, yBase + h / 2, z, { uv: [0.5, h / 0.9] });
    kit.box('stepLight', 0.6, 0.1, 0.6, x, yBase + h + 0.05, z);
    if (newel && side !== 0) {
      // 柱顶小青苔
      if (r() > 0.35) kit.ico('moss', 0.09, 0, x + (r() - 0.5) * 0.2, yBase + h + 0.12, z + (r() - 0.5) * 0.2, { sy: 0.45 });
    }
  };
  newel(zBot + 0.3, y0, 0.86);
  newel(zTop - 0.24, y1, 0.92);
}

function addMossAndWeeds(kit, f, r) {
  const { x0, x1, y0, y1, zBot, zTop } = f;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const run = zBot - zTop;
  // 侧墙顶与墙脚的青苔、野草
  for (const side of [-1, 1]) {
    const x = cx + side * (w / 2 + 0.17);
    for (let i = 0; i < 14; i++) {
      const t = 0.04 + r() * 0.92;
      const z = zBot - run * t;
      const yLine = y0 + (y1 - y0) * t + 0.44 + 0.1;
      if (r() > 0.35) {
        const key = r() > 0.5 ? 'moss' : r() > 0.4 ? 'mossDark' : 'leafMid';
        kit.ico(key, range(r, 0.08, 0.17), 0, x + (r() - 0.5) * 0.3, yLine + 0.02, z + (r() - 0.5) * 0.2, {
          sy: 0.42,
          ry: r() * TAU,
        });
      }
      // 野草（细锥叶片）
      if (r() > 0.42) {
        const bx = x + side * 0.24 + (r() - 0.5) * 0.08;
        const by = yLine - 0.08;
        const gKey = r() > 0.45 ? 'leafMid' : 'leafBright';
        for (let k = 0; k < 3; k++) {
          kit.cone(gKey, 0.028, range(r, 0.2, 0.4), 4, bx + (r() - 0.5) * 0.12, by + 0.12, z + (r() - 0.5) * 0.16, {
            rx: (r() - 0.5) * 0.6,
            rz: (r() - 0.5) * 0.6 + side * 0.16,
          });
        }
      }
    }
  }
  // 踏面边缘青苔
  const steps = f.steps;
  for (let i = 0; i < 12; i++) {
    const si = 1 + ((r() * (steps - 2)) | 0);
    const t = si / steps;
    const y = y0 + (y1 - y0) * t + 0.01;
    const z = zBot - run * (si - 0.5) / steps - 0.1;
    const side = r() > 0.5 ? 1 : -1;
    const x = cx + side * (w / 2 - range(r, 0.06, 0.22));
    kit.ico(r() > 0.5 ? 'mossDark' : 'moss', range(r, 0.06, 0.13), 0, x, y + 0.02, z + (r() - 0.5) * 0.1, { sy: 0.24 });
  }
}

export function buildStairs(kit, ctx) {
  const r = rng(4107);
  const tower = ctx.town;

  // ---- 铺装平台 ----
  // F1 梯脚小广场（T0）
  addPaving(kit, 2.6, 8.4, -17.44, -15.3, 0.035);
  // 梯脚起步石阶（连接码头地面）
  kit.box('stepMid', 1.0, 0.11, 0.42, 4.35, 0.055, -15.0, { uv: [1, 0.5] });
  kit.box('stepMid', 1.0, 0.06, 0.42, 4.35, 0.03, -14.55, { uv: [1, 0.5] });
  // T1 平台：F1 顶 → F2 脚
  addPaving(kit, 1.2, 7.8, -27.02, -24.96, 4.2 + 0.03);
  // T2 平台：F2 顶 → F3 脚
  addPaving(kit, -1.55, 6.45, -36.04, -34.96, 8.8 + 0.03);
  // T3 平台：F3 顶 → F4 脚 + 右侧观景转角
  addPaving(kit, -8.05, 3.4, -44.86, -43.96, 13.8 + 0.03);
  addPaving(kit, -3.25, 5.1, -45.65, -44.86, 13.8 + 0.03);
  // T4 鸟居前小平台（神社院内铺装由 shrine 模块续接）
  addPaving(kit, -9.6, -2.2, -52.9, -51.94, 19.5 + 0.035);

  // ---- 四段石阶 ----
  for (const f of FLIGHTS) {
    addStepFlight(kit, f, r);
    addCheek(kit, f, -1, r);
    addCheek(kit, f, 1, r);
    addMossAndWeeds(kit, f, r);
  }

  // ---- 平台石花坛 ----
  for (const p of STAIR_PLANTERS) addPlanter(kit, p);

  // ---- 石灯笼 ----
  for (const l of STAIR_LANTERNS) {
    addStoneLantern(kit, l.x, l.y + 0.03, l.z, { scale: l.scale ?? 0.95, ry: (l.x * 0.7) % 0.4 });
  }

  // ---- 台阶两侧零散青苔团与野草（平台边缘） ----
  const edgeSpots = [
    [7.95, 4.26, -25.8], [8.1, 4.26, -27.3], [1.05, 4.26, -26.9], [-1.3, 4.26, -25.2],
    [6.6, 8.86, -35.4], [-1.35, 8.86, -35.7], [3.6, 8.86, -44.3], [-8.3, 13.86, -44.3],
    [-2.9, 13.86, -45.4], [-9.4, 19.54, -52.2],
  ];
  for (const [x, y, z] of edgeSpots) {
    for (let k = 0; k < 4; k++) {
      kit.ico(k % 2 ? 'moss' : 'mossDark', range(r, 0.07, 0.16), 0, x + (r() - 0.5) * 0.5, y + 0.03, z + (r() - 0.5) * 0.6, { sy: 0.45 });
    }
    for (let k = 0; k < 2; k++) {
      kit.cone(k ? 'leafBright' : 'leafMid', 0.03, range(r, 0.22, 0.42), 4, x + (r() - 0.5) * 0.5, y + 0.14, z + (r() - 0.5) * 0.5, {
        rx: (r() - 0.5) * 0.5,
        rz: (r() - 0.5) * 0.5,
      });
    }
  }
  return { flights: FLIGHTS };
}
