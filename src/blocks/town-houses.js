// 层叠的昭和风离岛民居：木造/灰泥墙体、日式瓦顶（切妻/入母屋）、格栅窗、缘侧、阳台、晾衣、空调外机与招牌。
import * as THREE from 'three';
import {
  rng,
  range,
  TAU,
  lerp,
  signBoard,
  JP_SANS,
  JP_SERIF,
  JP_DISPLAY,
} from '../core/utils.js';
import {
  addWindow,
  buildGableRoof,
  buildIrimoyaRoof,
  gablePrismGeo,
} from './town-common.js';

// 各层台地上的民居落点。local 坐标：正面朝 +z，x 为面宽方向，z 为进深方向。
export const HOUSES = [
  // ---------------- T1 (y = 4.2) ----------------
  {
    id: 'H1', x: 15.9, z: -31.25, y: 4.2, w: 7.4, d: 6.0, ry: -0.02, floors: 1,
    wallH: 3.15, ridgeY: 5.72, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'plasterCream', wainscot: true,
    doorX: -2.35, win1: [[0.9, 2.9, true, 1.25]], overhang: 0.66, gableOver: 0.46,
    doorCanopy: true, ac: 'side', antenna: true, patches: 1, shop: true,
  },
  {
    id: 'H2', x: 23.7, z: -31.0, y: 4.2, w: 6.2, d: 5.6, ry: 0.04, floors: 2,
    wallH: 4.95, ridgeY: 7.0, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodDark', upperKey: 'plasterCream',
    doorX: 1.75, win1: [[-1.1, 1.8, 'dim']], win2: [[-0.6, 2.0, true], [1.75, 0.8, false]],
    balcony: { x0: -2.7, x1: 1.1, laundry: ['clothWhite', 'clothBlue', 'clothWhite', 'clothMatch'] },
    overhang: 0.72, gableOver: 0.46, ac: 'front-right', antenna: true, patches: 1,
  },
  {
    id: 'H3', x: 29.4, z: -30.6, y: 4.2, w: 4.3, d: 5.0, ry: 0.06, floors: 1,
    wallH: 2.85, ridgeY: 4.9, roofType: 'gable', roofKey: 'roofBrown', wallKey: 'woodWeathered',
    doorX: 0.95, win1: [[-0.85, 1.4, 'dim']], overhang: 0.55, gableOver: 0.42,
    laundrySide: { z0: -1.8, z1: 1.8, keys: ['clothWhite', 'clothPink', 'clothWhite'] },
    ac: 'front-left', antenna: true, pots: true,
  },
  {
    id: 'H4', x: -7.3, z: -31.2, y: 4.2, w: 6.4, d: 5.8, ry: 0.03, floors: 2,
    wallH: 4.9, ridgeY: 6.95, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodWeathered', upperKey: 'plasterCream',
    doorX: 1.85, win1: [[-1.1, 2.0, true]], win2: [[-0.8, 2.0, 'dim'], [1.85, 0.85, false]],
    balcony: { x0: -2.8, x1: 0.9, laundry: ['clothWhite', 'clothPink', 'clothWhite', 'clothBlue'] },
    overhang: 0.72, gableOver: 0.46, ac: 'front-left', antenna: true, pots: true,
  },
  {
    id: 'H5', x: -15.6, z: -31.3, y: 4.2, w: 6.6, d: 5.8, ry: -0.03, floors: 1,
    wallH: 3.05, ridgeY: 5.35, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'woodMid',
    doorX: -2.0, win1: [[-0.5, 1.55, true], [1.65, 1.3, 'dim']], overhang: 0.66, gableOver: 0.46,
    doorCanopy: true, laundrySide: { z0: -1.9, z1: 1.6, keys: ['clothWhite', 'clothStripeBlue', 'clothWhite'] },
    ac: 'side', tank: true, patches: 1,
  },
  {
    id: 'H6', x: -24.2, z: -31.0, y: 4.2, w: 6.8, d: 6.0, ry: 0.02, floors: 2,
    wallH: 5.0, ridgeY: 7.1, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'woodDark', upperKey: 'plasterWhite',
    doorX: -2.1, win1: [[0.9, 2.1, 'dim']], win2: [[0.2, 2.1, true], [2.35, 0.8, false]],
    balcony: { x0: -0.9, x1: 2.9, laundry: ['clothWhite', 'clothYellow', 'clothWhite', 'clothMatch'] },
    overhang: 0.74, gableOver: 0.48, ac: 'side', antenna: true, chimney: true, patches: 1,
  },
  {
    id: 'H7', x: -32.6, z: -31.2, y: 4.2, w: 6.2, d: 5.6, ry: -0.04, floors: 1,
    wallH: 2.95, ridgeY: 5.1, roofType: 'gable', roofKey: 'roofBrown', wallKey: 'plasterGrey', wainscot: true,
    doorX: 0.9, win1: [[-1.0, 1.9, 'dim']], overhang: 0.62, gableOver: 0.44,
    doorCanopy: true, ac: 'front-left', antenna: true, pots: true,
  },

  // ---------------- T2 (y = 8.8) ----------------
  {
    id: 'H8', x: 13.9, z: -40.0, y: 8.8, w: 7.2, d: 5.8, ry: 0.03, floors: 2,
    wallH: 5.05, ridgeY: 7.15, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodDark', upperKey: 'plasterCream',
    doorX: -2.2, win1: [[0.6, 2.2, true]], win2: [[0.1, 2.2, 'dim'], [2.3, 0.85, true]],
    balcony: { x0: -1.4, x1: 2.9, laundry: ['clothWhite', 'clothBlue', 'clothWhite', 'clothPink', 'clothWhite'] },
    overhang: 0.72, gableOver: 0.48, ac: 'side', antenna: true, patches: 1, pots: true, chimney: true,
  },
  {
    id: 'H9', x: 21.4, z: -40.1, y: 8.8, w: 6.8, d: 5.6, ry: -0.03, floors: 1,
    wallH: 3.1, ridgeY: 5.5, roofType: 'irimoya', roofKey: 'roofTeal', wallKey: 'woodSiding', wainscot: false,
    doorX: 1.9, win1: [[-0.7, 2.25, true]], overhang: 0.72, gableOver: 0.3,
    doorCanopy: false, ac: 'front-left', patches: 0, cafe: true, pots: true,
  },
  {
    id: 'H10', x: 28.5, z: -39.8, y: 8.8, w: 5.2, d: 5.4, ry: 0.05, floors: 2,
    wallH: 4.8, ridgeY: 6.8, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'woodWeathered', upperKey: 'woodDark',
    doorX: -1.35, win1: [[0.65, 1.6, 'dim']], win2: [[0.0, 1.8, true]],
    balcony: { x0: -1.8, x1: 1.4, laundry: ['clothWhite', 'clothMatch', 'clothWhite'] },
    overhang: 0.68, gableOver: 0.42, ac: 'side', tank: true,
  },
  {
    id: 'H11', x: -7.2, z: -40.0, y: 8.8, w: 6.2, d: 5.8, ry: 0.0, floors: 1,
    wallH: 3.1, ridgeY: 5.42, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'plasterCream', wainscot: true,
    doorX: 1.65, win1: [[-0.95, 2.1, true]], overhang: 0.68, gableOver: 0.46,
    doorCanopy: true, ac: 'side', antenna: true, patches: 1, postbox: true,
  },
  {
    id: 'H12', x: -14.8, z: -40.2, y: 8.8, w: 7.2, d: 5.9, ry: -0.03, floors: 2,
    wallH: 5.0, ridgeY: 7.15, roofType: 'irimoya', roofKey: 'roofIndigo', wallKey: 'woodMid', upperKey: 'plasterCream',
    doorX: 2.05, win1: [[-0.9, 2.1, 'dim']], win2: [[-0.8, 2.1, true], [1.9, 0.85, false]],
    balcony: { x0: -3.0, x1: 0.7, laundry: ['clothWhite', 'clothBlue', 'clothWhite', 'clothYellow'] },
    overhang: 0.74, gableOver: 0.3, ac: 'front-left', antenna: true, solar: true, pots: true,
  },
  {
    id: 'H13', x: -23.0, z: -40.0, y: 8.8, w: 6.4, d: 5.6, ry: 0.04, floors: 1,
    wallH: 2.95, ridgeY: 5.15, roofType: 'gable', roofKey: 'roofBrown', wallKey: 'plasterWhite', wainscot: true,
    doorX: -1.9, win1: [[0.55, 1.9, 'dim']], overhang: 0.64, gableOver: 0.44,
    doorCanopy: true,
    laundrySide: { z0: -1.8, z1: 1.6, keys: ['clothWhite', 'clothPink', 'clothWhite'] },
    ac: 'side', antenna: true, pots: true,
  },
  {
    id: 'H14', x: -30.8, z: -40.2, y: 8.8, w: 6.0, d: 5.4, ry: -0.05, floors: 2,
    wallH: 4.85, ridgeY: 6.85, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'woodDark', upperKey: 'plasterGrey',
    doorX: 1.6, win1: [[-1.0, 1.8, true]], win2: [[-0.5, 1.9, 'dim']],
    balcony: { x0: -2.2, x1: 1.1, laundry: ['clothWhite', 'clothStripeBlue', 'clothWhite'] },
    overhang: 0.68, gableOver: 0.42, ac: 'side', antenna: true, chimney: true, patches: 1,
  },

  // ---------------- T3 (y = 13.8) ----------------
  {
    id: 'H15', x: 10.0, z: -48.4, y: 13.8, w: 7.0, d: 5.4, ry: 0.03, floors: 2,
    wallH: 4.95, ridgeY: 7.0, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodWeathered', upperKey: 'plasterCream',
    doorX: -2.1, win1: [[0.7, 2.1, true]], win2: [[0.0, 2.1, 'dim'], [2.25, 0.8, false]],
    balcony: { x0: -1.2, x1: 2.8, laundry: ['clothWhite', 'clothYellow', 'clothWhite', 'clothBlue'] },
    overhang: 0.7, gableOver: 0.46, ac: 'side', antenna: true, patches: 2, pots: true,
  },
  {
    id: 'H16', x: 17.6, z: -48.2, y: 13.8, w: 6.6, d: 5.2, ry: -0.02, floors: 1,
    wallH: 3.1, ridgeY: 5.6, roofType: 'gable', roofKey: 'roofTeal', wallKey: 'woodDark',
    doorX: 1.9, win1: [[-0.9, 2.2, 'dim']], overhang: 0.68, gableOver: 0.46,
    doorCanopy: true,
    laundrySide: { z0: -1.6, z1: 1.5, keys: ['clothWhite', 'clothPink', 'clothWhite'] },
    ac: 'front-left', tank: true, solar: true,
  },
  {
    id: 'H17', x: 25.2, z: -48.4, y: 13.8, w: 6.8, d: 5.2, ry: 0.03, floors: 2,
    wallH: 4.9, ridgeY: 6.95, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'plasterCream', wainscot: true,
    doorX: -2.0, win1: [[0.8, 2.1, 'dim']], win2: [[0.0, 2.0, true]],
    balcony: { x0: -1.4, x1: 1.3, laundry: ['clothWhite', 'clothMatch', 'clothWhite'] },
    overhang: 0.7, gableOver: 0.46, ac: 'side', antenna: true, pots: true,
  },
  {
    id: 'H19', x: -14.6, z: -48.3, y: 13.8, w: 6.8, d: 5.4, ry: -0.03, floors: 2,
    wallH: 4.95, ridgeY: 7.0, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodMid', upperKey: 'plasterWhite',
    doorX: 2.0, win1: [[-0.9, 2.0, true]], win2: [[-0.6, 2.0, 'dim']],
    balcony: { x0: -2.6, x1: 1.0, laundry: ['clothWhite', 'clothBlue', 'clothWhite', 'clothPink'] },
    overhang: 0.7, gableOver: 0.46, ac: 'front-left', antenna: true, chimney: true, patches: 1,
  },
  {
    id: 'H20', x: -22.6, z: -48.4, y: 13.8, w: 6.4, d: 5.2, ry: 0.04, floors: 1,
    wallH: 3.0, ridgeY: 5.3, roofType: 'gable', roofKey: 'roofBrown', wallKey: 'plasterCream', wainscot: true,
    doorX: -1.8, win1: [[0.7, 1.9, 'dim']], overhang: 0.64, gableOver: 0.44,
    doorCanopy: true,
    laundrySide: { z0: -1.6, z1: 1.5, keys: ['clothWhite', 'clothStripeBlue', 'clothWhite'] },
    ac: 'side', patches: 1, pots: true,
  },
  {
    id: 'H21', x: -30.4, z: -48.3, y: 13.8, w: 6.2, d: 5.2, ry: -0.04, floors: 2,
    wallH: 4.85, ridgeY: 6.8, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'woodWeathered', upperKey: 'plasterCream',
    doorX: 1.8, win1: [[-0.9, 1.9, 'dim']], win2: [[-0.5, 1.9, true]],
    balcony: { x0: -2.2, x1: 1.15, laundry: ['clothWhite', 'clothWhite', 'clothYellow'] },
    overhang: 0.66, gableOver: 0.42, ac: 'side', antenna: true,
  },

  // ---------------- 左侧台地延伸（x < -35，避开石阶走廊） ----------------
  {
    id: 'H22', x: -39.2, z: -31.05, y: 4.2, w: 5.9, d: 5.7, ry: 0.03, floors: 2,
    wallH: 4.95, ridgeY: 7.0, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodMid', upperKey: 'plasterCream',
    doorX: 1.8, win1: [[-0.9, 1.9, 'dim']], win2: [[-0.6, 1.9, true], [1.8, 0.8, false]],
    balcony: { x0: -2.5, x1: 0.8, laundry: ['clothWhite', 'clothBlue', 'clothWhite', 'clothYellow'] },
    overhang: 0.7, gableOver: 0.46, ac: 'front-left', antenna: true, patches: 1, pots: true,
  },
  {
    id: 'H23', x: -47.2, z: -31.2, y: 4.2, w: 5.8, d: 5.4, ry: -0.03, floors: 1,
    wallH: 3.0, ridgeY: 5.3, roofType: 'gable', roofKey: 'roofBrown', wallKey: 'plasterWhite', wainscot: true,
    doorX: -1.8, win1: [[0.5, 1.85, 'dim']], overhang: 0.62, gableOver: 0.44,
    doorCanopy: true,
    laundrySide: { z0: -1.6, z1: 1.5, keys: ['clothWhite', 'clothPink', 'clothWhite'] },
    ac: 'side', antenna: true, pots: true,
  },
  {
    id: 'H24', x: -37.6, z: -40.1, y: 8.8, w: 6.0, d: 5.5, ry: -0.02, floors: 1,
    wallH: 3.05, ridgeY: 5.4, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'woodDark',
    doorX: 1.7, win1: [[-0.8, 1.9, true]], overhang: 0.64, gableOver: 0.44,
    doorCanopy: true, ac: 'front-left', antenna: true, patches: 1, pots: true,
  },
  {
    id: 'H25', x: -46.2, z: -40.2, y: 8.8, w: 6.8, d: 5.8, ry: 0.04, floors: 2,
    wallH: 5.0, ridgeY: 7.12, roofType: 'gable', roofKey: 'roofIndigo', wallKey: 'woodWeathered', upperKey: 'plasterCream',
    doorX: -2.0, win1: [[0.8, 2.05, 'dim']], win2: [[0.2, 2.0, true], [2.1, 0.82, false]],
    balcony: { x0: -1.2, x1: 2.6, laundry: ['clothWhite', 'clothBlue', 'clothWhite', 'clothMatch'] },
    overhang: 0.72, gableOver: 0.46, ac: 'side', antenna: true, chimney: true, patches: 1, pots: true,
  },
  {
    id: 'H26', x: -38.8, z: -48.3, y: 13.8, w: 6.4, d: 5.3, ry: 0.03, floors: 2,
    wallH: 4.9, ridgeY: 6.95, roofType: 'gable', roofKey: 'roofSlate', wallKey: 'plasterCream', wainscot: true,
    doorX: -1.9, win1: [[0.7, 1.95, 'dim']], win2: [[0.0, 1.95, true]],
    balcony: { x0: -1.5, x1: 1.4, laundry: ['clothWhite', 'clothMatch', 'clothWhite'] },
    overhang: 0.68, gableOver: 0.44, ac: 'front-left', antenna: true, pots: true,
  },
  {
    id: 'H27', x: -46.6, z: -48.4, y: 13.8, w: 5.8, d: 5.1, ry: -0.04, floors: 1,
    wallH: 3.0, ridgeY: 5.35, roofType: 'gable', roofKey: 'roofTeal', wallKey: 'woodSiding',
    doorX: 1.55, win1: [[-0.8, 1.85, 'dim']], overhang: 0.64, gableOver: 0.44,
    doorCanopy: true,
    laundrySide: { z0: -1.5, z1: 1.4, keys: ['clothWhite', 'clothStripeBlue', 'clothWhite'] },
    ac: 'side', antenna: true, pots: true,
  },
];

function tileSpec(key) {
  if (key === 'woodSiding') return [2.4, 1.7];
  if (key === 'woodDark' || key === 'woodMid' || key === 'woodWeathered') return [1.7, 2.4];
  return [2.4, 2.4];
}

function wallBox(k, key, w, h, d, y0) {
  const [tu, tv] = tileSpec(key);
  k.box(key, w, h, d, 0, y0 + h / 2, 0, { uv: [w / tu, h / tv] });
}

// 门前小庇（单坡）
function addCanopy(k, cx, y, dHalf, width, depth, roofKey, drop = 0.3, frame = 'woodBeam') {
  const ang = Math.atan2(drop, depth);
  const len = Math.hypot(depth, drop);
  k.box(roofKey, width, 0.1, len, cx, y - drop / 2 - 0.02, dHalf + depth / 2, {
    rx: ang,
    uv: [width / 3.0, len / 2.4],
  });
  k.box('roofTrim', width + 0.08, 0.09, 0.1, cx, y - drop - 0.03, dHalf + depth - 0.02);
  k.box(frame, width + 0.08, 0.11, 0.1, cx, y - 0.02, dHalf + 0.04);
  for (const s of [-1, 1]) {
    k.rod(frame, [cx + s * (width / 2 - 0.12), y - drop - 0.38, dHalf + 0.03], [cx + s * (width / 2 - 0.12), y - drop - 0.03, dHalf + depth - 0.1], 0.035, { seg: 5 });
  }
}

// 门（木框玻璃拉门风格）
function addDoor(k, wHalf, dHalf, doorX, frame, lit, r) {
  const dw = 0.98, dh = 2.0, y0 = 0.3;
  const zf = dHalf + 0.03;
  k.box(frame, dw + 0.26, 0.11, 0.11, doorX, y0 + dh + 0.07, zf + 0.02);
  k.box(frame, 0.11, dh + 0.14, 0.11, doorX - dw / 2 - 0.055, y0 + dh / 2, zf + 0.02);
  k.box(frame, 0.11, dh + 0.14, 0.11, doorX + dw / 2 + 0.055, y0 + dh / 2, zf + 0.02);
  // 门板
  k.box(r() > 0.5 ? 'woodDark' : 'woodMid', dw, dh, 0.06, doorX, y0 + dh / 2, zf, { uv: [dw / 0.8, dh / 2.0] });
  // 上部玻璃格
  const gw = dw - 0.24, gh = 0.74, gy = y0 + dh - 0.56;
  k.box(lit ? 'winWarmDim' : 'winDark2', gw, gh, 0.035, doorX, gy, zf + 0.035);
  for (let i = 1; i < 3; i++) {
    k.box('woodWarm', 0.045, gh, 0.03, doorX - gw / 2 + (i * gw) / 3, gy, zf + 0.058);
  }
  k.box('woodWarm', gw, 0.04, 0.03, doorX, gy, zf + 0.058);
  k.box('woodBeam', 0.05, dh, 0.04, doorX, y0 + dh / 2, zf + 0.035);
  k.box('woodWarm', dw - 0.14, 0.07, 0.05, doorX, y0 + 0.48, zf + 0.04);
  k.box('woodWarm', dw - 0.14, 0.06, 0.05, doorX, y0 + 0.86, zf + 0.04);
  // 拉手
  k.sphere('brass', 0.035, doorX - 0.13, y0 + 1.03, zf + 0.065, { ws: 8, hs: 6 });
  k.sphere('brass', 0.035, doorX + 0.13, y0 + 1.03, zf + 0.065, { ws: 8, hs: 6 });
  // 门阶石 + 小踏石
  k.box('stoneCarved', dw + 0.5, 0.17, 0.56, doorX, 0.085, dHalf + 0.34, { uv: [0.8, 0.3] });
  k.box('stoneDark', dw + 0.1, 0.08, 0.4, doorX, 0.04, dHalf + 0.8, { uv: [0.7, 0.2] });
  // 门边小壁灯
  k.box('woodBeam', 0.08, 0.08, 0.2, doorX + dw / 2 + 0.24, y0 + 1.85, dHalf + 0.1);
  k.box('glowWarm', 0.13, 0.17, 0.13, doorX + dw / 2 + 0.24, y0 + 1.72, dHalf + 0.19);
  k.cone('woodBeam', 0.12, 0.08, 4, doorX + dw / 2 + 0.24, y0 + 1.85, dHalf + 0.19, { ry: Math.PI / 4 });
}

function addPot(k, r, x, z, s = 1) {
  const pots = ['terracotta', 'stoneCarved', 'woodDark'];
  k.cyl(pots[(r() * 3) | 0], 0.17 * s, 0.13 * s, 0.28 * s, 9, x, 0.14 * s, z);
  k.cyl('woodBeam', 0.15 * s, 0.15 * s, 0.03 * s, 9, x, 0.285 * s, z);
  for (let i = 0; i < 3; i++) {
    const a = r() * TAU;
    k.ico(i === 0 ? 'leafBright' : i === 1 ? 'leafMid' : 'leafDeep', range(r, 0.12, 0.19) * s, 0, x + Math.cos(a) * 0.1 * s, (0.42 + r() * 0.16) * s, z + Math.sin(a) * 0.1 * s, { sy: 0.8, ry: r() * TAU });
  }
  const fk = ['hydraPink', 'flowerYellow', 'flowerRed', 'hydraBlue2'][(r() * 4) | 0];
  k.ico(fk, 0.05 * s, 0, x + (r() - 0.5) * 0.15 * s, (0.58 + r() * 0.08) * s, z + (r() - 0.5) * 0.15 * s);
}

function addACHouse(k, x, y, z, ry = 0) {
  const v = k.view(x, y, z, ry);
  v.box('plasticWhite', 0.82, 0.58, 0.3, 0, 0.36, 0);
  v.box('concreteShade', 0.86, 0.05, 0.32, 0, 0.065, 0);
  v.box('plasticWhite', 0.84, 0.04, 0.32, 0, 0.655, 0);
  v.cyl('concreteShade', 0.21, 0.21, 0.03, 14, -0.12, 0.37, 0.16, { rx: Math.PI / 2 });
  v.cyl('winDark', 0.175, 0.175, 0.035, 14, -0.12, 0.37, 0.165, { rx: Math.PI / 2 });
  for (let i = 0; i < 4; i++) v.box('metalSteel', 0.33, 0.03, 0.02, -0.12, 0.37, 0.19, { rz: (i * Math.PI) / 4 });
  v.cyl('metalSteel', 0.05, 0.05, 0.03, 8, -0.12, 0.37, 0.19, { rx: Math.PI / 2 });
  for (let i = 0; i < 5; i++) v.box('concreteShade', 0.2, 0.028, 0.02, 0.25, 0.2 + i * 0.08, 0.16);
  v.rod('plasticGrey', [0.36, 0.52, -0.04], [0.56, 1.3, -0.18], 0.03, { seg: 5 });
  v.rod('plasticGrey', [0.3, 0.5, -0.08], [0.46, 1.1, -0.2], 0.02, { seg: 5 });
  v.box('metalRust', 0.14, 0.1, 0.34, -0.3, 0.0, 0.0);
  v.box('metalRust', 0.14, 0.1, 0.34, 0.3, 0.0, 0.0);
}

function addAntenna(k, x, yBase, z) {
  k.rod('metalSteel', [x, yBase, z], [x, yBase + 2.05, z], 0.03, { seg: 6 });
  k.rod('metalSteel', [x, yBase + 0.3, z], [x + 0.34, yBase - 0.25, z], 0.018, { seg: 5 });
  k.rod('metalSteel', [x - 0.58, yBase + 1.68, z], [x + 0.58, yBase + 1.68, z], 0.02, { seg: 5 });
  for (const dx of [-0.52, -0.26, 0, 0.26, 0.52]) {
    k.rod('metalSteel', [x + dx, yBase + 1.44, z], [x + dx, yBase + 1.92, z], 0.012, { seg: 4 });
  }
  k.rod('metalSteel', [x - 0.4, yBase + 2.03, z], [x + 0.4, yBase + 2.03, z], 0.016, { seg: 5 });
}

function addWaterTank(k, x, yBase, z) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box('metalSteel', 0.06, 0.58, 0.06, x + sx * 0.36, yBase + 0.2, z + sz * 0.36);
  }
  k.box('metalSteel', 0.96, 0.06, 0.96, x, yBase + 0.46, z);
  k.box('metalRust', 0.92, 0.05, 0.92, x, yBase + 0.05, z);
  k.cyl('concreteShade', 0.42, 0.42, 0.88, 12, x, yBase + 0.95, z);
  k.cyl('plasticWhite', 0.445, 0.445, 0.07, 12, x, yBase + 1.12, z);
  k.cyl('plasticWhite', 0.445, 0.445, 0.06, 12, x, yBase + 0.76, z);
  k.cone('concreteShade', 0.42, 0.16, 12, x, yBase + 1.46, z);
}

function addChimneyPipe(k, x, yBase, z) {
  k.cyl('metalRust', 0.085, 0.1, 1.45, 8, x, yBase + 0.72, z);
  k.cone('metalDark', 0.19, 0.14, 8, x, yBase + 1.52, z);
  k.cyl('metalDark', 0.11, 0.11, 0.05, 8, x, yBase + 1.02, z);
  k.box('metalRust', 0.36, 0.08, 0.36, x, yBase + 0.05, z);
}

function addSolar(k, cx, y, z, angle, roofKey) {
  // 太阳能板：两块并排，支架架空
  for (let i = 0; i < 2; i++) {
    const px = cx + (i === 0 ? -0.72 : 0.72);
    k.box('solar', 1.32, 0.05, 1.62, px, y, z, { rx: angle - 0.05 });
    // 边框
    for (const sx of [-1, 1]) k.box('metalSteel', 0.05, 0.07, 1.66, px + sx * 0.66, y + 0.01, z, { rx: angle - 0.05 });
    for (const sz of [-1, 1]) k.box('metalSteel', 1.34, 0.07, 0.05, px, y + 0.01, z + sz * 0.83 * Math.sin(angle) + 0, { rx: angle - 0.05 });
    // 电池片分隔线
    for (let j = -1; j <= 1; j++) k.box('winDark2', 0.025, 0.065, 1.56, px + j * 0.33, y + 0.012, z, { rx: angle - 0.05 });
    k.box('winDark2', 1.24, 0.065, 0.025, px, y + 0.012, z, { rx: angle - 0.05 });
  }
  // 支架腿
  for (const sx of [-1, 1]) {
    k.box('metalSteel', 0.06, 0.3, 0.06, cx + sx * 1.1, y - 0.2, z + 0.5);
    k.box('metalSteel', 0.06, 0.3, 0.06, cx + sx * 1.1, y - 0.2, z - 0.5);
  }
}

function addCloths(T, k, x0, x1, posY, posZ, keys, r, baseRy, alongZ = false) {
  const n = keys.length;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const u = lerp(x0, x1, t) + (r() - 0.5) * 0.1;
    const cw = 0.34 + r() * 0.2;
    const ch = 0.46 + r() * 0.3;
    const geo = new THREE.PlaneGeometry(cw, ch, 1, 2);
    geo.translate(0, -ch / 2, 0);
    // 轻微收腰，像被风吹起的布
    const gp = geo.attributes.position;
    for (let q = 0; q < gp.count; q++) {
      const yy = gp.getY(q);
      const f = 1 + (yy / ch) * 0.14;
      gp.setX(q, gp.getX(q) * f);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, T.mats[keys[i]]);
    const p = alongZ ? k.worldPoint(posZ, posY - 0.035, u) : k.worldPoint(u, posY - 0.035, posZ);
    mesh.position.copy(p);
    mesh.rotation.y = baseRy + (alongZ ? Math.PI / 2 : 0) + (r() - 0.5) * 0.12;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = 'town:laundry';
    T.group.add(mesh);
    const phase = r() * TAU;
    const sp = 1.25 + r() * 0.75;
    const baseX = 0.02 + r() * 0.04;
    T.anim.push((t2) => {
      mesh.rotation.x = baseX + Math.sin(t2 * sp + phase) * 0.13 + Math.sin(t2 * sp * 2.1 + phase * 1.7) * 0.04;
      mesh.rotation.z = Math.sin(t2 * sp * 0.8 + phase * 0.6) * 0.045;
    });
  }
}

function buildHouse(kit, T, def, idx) {
  const r = rng(5100 + idx * 97);
  const k = kit.view(def.x, def.y, def.z, def.ry);
  const { w, d, wallH, ridgeY, floors } = def;
  const wHalf = w / 2, dHalf = d / 2;
  const frame = def.frameKey || 'woodBeam';
  const wallKey = def.wallKey;
  const upperKey = floors === 2 ? def.upperKey || wallKey : wallKey;
  const overhang = def.overhang ?? 0.66;
  const gableOver = def.gableOver ?? 0.44;

  // ---- 基座 ----
  k.box('foundation', w + 0.22, 0.34, d + 0.22, 0, 0.17, 0, { uv: [(w + 0.22) / 1.6, 0.3] });
  k.box('stoneCarved', w + 0.34, 0.1, d + 0.34, 0, 0.05, 0);
  // ---- 墙体 ----
  const yB = 0.3;
  if (floors === 2) {
    const h1 = 2.42;
    wallBox(k, wallKey, w, h1, d, yB);
    wallBox(k, upperKey, w, wallH - (yB + h1), d, yB + h1);
    // 层间腰梁
    k.box(frame, w + 0.14, 0.15, d + 0.14, 0, yB + h1, 0);
  } else {
    wallBox(k, wallKey, w, wallH - yB, d, yB);
  }
  // 灰泥墙的腰板（下段木板）
  if (def.wainscot) {
    const wh = 0.82;
    k.box('woodDark', w + 0.06, wh, d + 0.06, 0, yB + wh / 2, 0, { uv: [w / 1.7, wh / 2.2] });
    k.box(frame, w + 0.16, 0.1, d + 0.16, 0, yB + wh + 0.03, 0);
  }
  // ---- 木骨架 ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box(frame, 0.17, wallH - 0.25, 0.17, sx * (wHalf - 0.045), 0.15 + (wallH - 0.25) / 2, sz * (dHalf - 0.045));
  }
  k.box(frame, w + 0.16, 0.2, d + 0.16, 0, wallH - 0.1, 0); // 檐下额枋
  k.box(frame, w + 0.1, 0.15, d + 0.1, 0, 0.39, 0); // 地覆
  if (floors === 1 && wallH - 2.42 > 0.45) {
    // 窗上小横枋（避开窗洞时让位）
    const yb = 2.42;
    const gaps = [];
    for (const wd of def.win1 || []) gaps.push([wd[0] - wd[1] / 2 - 0.12, wd[0] + wd[1] / 2 + 0.12]);
    gaps.sort((a, b) => a[0] - b[0]);
    let cur = -wHalf;
    for (const [g0, g1] of gaps) {
      if (g0 - cur > 0.25) k.box(frame, g0 - cur, 0.12, 0.1, (g0 + cur) / 2, yb, dHalf + 0.045);
      cur = Math.max(cur, g1);
    }
    if (wHalf - cur > 0.25) k.box(frame, wHalf - cur, 0.12, 0.1, (cur + wHalf) / 2, yb, dHalf + 0.045);
  }
  // 侧墙与背墙竖向板条
  for (const sx of [-1, 1]) {
    k.box(frame, 0.05, wallH - 0.7, 0.09, sx * (wHalf + 0.03), (wallH + 0.5) / 2, -dHalf * 0.32);
    k.box(frame, 0.05, wallH - 0.7, 0.09, sx * (wHalf + 0.03), (wallH + 0.5) / 2, dHalf * 0.32);
    k.box(frame, 0.07, 0.12, d + 0.08, sx * (wHalf + 0.035), 2.34, 0, {});
  }
  for (const bx of [-wHalf * 0.55, 0, wHalf * 0.55]) {
    if (Math.abs(bx) > wHalf - 0.5) continue;
    k.box(frame, 0.09, 0.1, 0.05, bx, wallH * 0.6, -dHalf - 0.03);
  }
  k.box(frame, 0.09, wallH - 0.75, 0.05, 0, (wallH + 0.5) / 2, -dHalf - 0.03);

  // ---- 正面门窗 ----
  const barCount = (ww) => [Math.max(1, Math.round(ww / 0.55)), 1];
  for (const wd of def.win1 || []) {
    const [wx, ww, lit, wh] = wd;
    const h = wh ?? 1.02;
    addWindow(k, wx, 1.7, dHalf + 0.025, ww, h, { lit, bars: barCount(ww), frame, frameW: 0.085 });
  }
  addDoor(k, wHalf, dHalf, def.doorX, frame, r() > 0.45, r);
  if (def.doorCanopy) {
    addCanopy(k, def.doorX, 2.56, dHalf, 1.85, 0.82, def.roofKey, 0.28, frame);
  }
  for (const wd of def.win2 || []) {
    const [wx, ww, lit, wh] = wd;
    const h = wh ?? 0.98;
    addWindow(k, wx, 3.88, dHalf + 0.025, ww, h, { lit, bars: barCount(ww), frame, frameW: 0.085 });
  }
  // 2 层竖向板条（窗之间）
  if (floors === 2) {
    for (const bx of [-wHalf + 0.5, wHalf - 0.5]) {
      k.box(frame, 0.07, wallH - 2.95, 0.06, bx, (2.72 + wallH) / 2, dHalf + 0.04);
    }
  }

  // ---- 侧窗、后窗 ----
  const kr = k.view(wHalf, 0, 0, Math.PI / 2);
  const kl = k.view(-wHalf, 0, 0, -Math.PI / 2);
  const kb = k.view(0, 0, -dHalf, Math.PI);
  if (def.sideWin1) {
    addWindow(kr, -def.sideWin1[0], 1.72, 0.025, 1.0, 0.92, { lit: def.sideWin1[1], bars: [2, 1], frame, frameW: 0.08 });
  } else {
    addWindow(kr, 0.3, 1.72, 0.025, 0.95, 0.9, { lit: r() > 0.55 ? 'dim' : false, bars: [2, 1], frame, frameW: 0.08 });
  }
  addWindow(kl, -0.2, 1.72, 0.025, 0.95, 0.9, { lit: 'dim', bars: [2, 1], frame, frameW: 0.08 });
  if (floors === 2) {
    const sw2 = def.sideWin2 || [0.0, 'dim'];
    addWindow(kr, -sw2[0], 3.86, 0.025, 0.95, 0.88, { lit: sw2[1], bars: [2, 1], frame, frameW: 0.08 });
    addWindow(kl, 0.0, 3.86, 0.025, 0.95, 0.88, { lit: r() > 0.5 ? false : 'dim', bars: [2, 1], frame, frameW: 0.08 });
  }
  // 背面窗 + 换气扇
  addWindow(kb, 0.4, 1.75, 0.025, 1.2, 0.95, { lit: r() > 0.5 ? 'dim' : false, bars: [2, 1], frame, frameW: 0.08 });
  k.box('metalSteel', 0.34, 0.34, 0.06, -0.9, 2.25, -dHalf - 0.04);
  k.cyl('winDark', 0.13, 0.13, 0.03, 10, -0.9, 2.25, -dHalf - 0.075, { rx: Math.PI / 2 });

  // ---- 阳台 / 晾衣 ----
  let laundryPoleY = 0;
  if (def.balcony) {
    const { x0, x1 } = def.balcony;
    const bw = x1 - x0, cx = (x0 + x1) / 2;
    const zDeck = dHalf + 0.4;
    k.box('woodWarm', bw, 0.09, 0.74, cx, 2.67, zDeck, { uv: [bw / 1.4, 0.45] });
    k.box('woodBeam', bw + 0.08, 0.12, 0.09, cx, 2.62, dHalf + 0.77);
    k.box('woodBeam', 0.08, 0.1, 0.74, x0, 2.62, zDeck);
    k.box('woodBeam', 0.08, 0.1, 0.74, x1, 2.62, zDeck);
    // 栏杆
    const yRail = 3.33;
    for (const px of [x0 + 0.04, (x0 + x1) / 2, x1 - 0.04]) {
      k.box('woodBeam', 0.075, 0.66, 0.075, px, 3.0, dHalf + 0.755);
    }
    k.box('woodBeam', bw + 0.1, 0.08, 0.09, cx, yRail, dHalf + 0.755);
    k.box('woodBeamLight', bw, 0.05, 0.055, cx, 3.14, dHalf + 0.76);
    for (let i = 1; i < 6; i++) {
      k.box('woodWarm', 0.04, 0.5, 0.04, x0 + (i * bw) / 6, 2.95, dHalf + 0.757);
    }
    // 侧向栏杆
    for (const px of [x0, x1]) {
      k.box('woodBeam', 0.07, 0.66, 0.07, px, 3.0, dHalf + 0.42);
      k.box('woodBeam', 0.07, 0.07, 0.72, px, yRail, dHalf + 0.4);
    }
    // 托架
    for (const px of [x0 + 0.14, x1 - 0.14]) {
      k.rod(frame, [px, 2.22, dHalf + 0.02], [px, 2.6, dHalf + 0.66], 0.04, { seg: 5 });
    }
    // 晾衣杆
    laundryPoleY = 3.86;
    const pz = dHalf + 0.8;
    k.rod('metalSteel', [x0 + 0.04, laundryPoleY, pz], [x1 - 0.04, laundryPoleY, pz], 0.022, { seg: 6 });
    for (const px of [x0 + 0.08, x1 - 0.08]) {
      k.rod('metalSteel', [px, yRail, dHalf + 0.77], [px, laundryPoleY, pz], 0.018, { seg: 5 });
    }
    if (def.balcony.laundry) {
      addCloths(T, k, x0 + 0.12, x1 - 0.12, laundryPoleY, pz, def.balcony.laundry, r, def.ry);
    }
  }
  if (def.laundrySide) {
    const ls = def.laundrySide;
    const lx = wHalf + 0.52;
    const ly = wallH - 0.62;
    k.rod('metalSteel', [lx, ly, ls.z0], [lx, ly, ls.z1], 0.022, { seg: 6 });
    for (const zz of [ls.z0 + 0.1, ls.z1 - 0.1]) {
      k.rod('metalSteel', [wHalf + 0.02, ly, zz], [lx, ly, zz], 0.02, { seg: 5 });
      k.rod('metalSteel', [wHalf + 0.02, ly - 0.35, zz], [lx, ly - 0.02, zz], 0.018, { seg: 5 });
    }
    addCloths(T, k, ls.z0 + 0.15, ls.z1 - 0.15, ly, lx, ls.keys, r, def.ry, true);
  }

  // ---- 屋顶 ----
  let roofInfo = null;
  let roofAngle = 0, roofMidY = 0, roofMidZ = 0, roofEaveEdge = wallH, L = 0;
  if (def.roofType === 'irimoya') {
    roofInfo = buildIrimoyaRoof(k, {
      w, d, eaveY: wallH, ridgeY, overhang: overhang + 0.1, gableOver: 0.3, roofKey: def.roofKey, trimKey: 'roofTrim', zc: 0,
    });
  } else {
    roofInfo = buildGableRoof(k, {
      w, d, eaveY: wallH, ridgeY, overhang, gableOver, roofKey: def.roofKey, trimKey: 'roofTrim', zc: 0, tileW: 3.0, tileL: 2.4,
    });
    const halfD = dHalf + overhang;
    const rise = ridgeY - wallH;
    const slopeDrop = (rise / dHalf) * overhang;
    roofEaveEdge = wallH - slopeDrop;
    L = Math.hypot(halfD, ridgeY - roofEaveEdge);
    roofAngle = Math.atan2(ridgeY - roofEaveEdge, halfD);
    roofMidY = (ridgeY + roofEaveEdge) / 2 + 0.08;
    roofMidZ = halfD / 2;
    // 山墙三角
    const gableKey = def.gableKey || (upperKey.startsWith('plaster') ? upperKey : wallKey.startsWith('plaster') ? wallKey : 'plasterCream');
    const riseG = ridgeY - wallH;
    k.addGeo(gableKey, gablePrismGeo(0.22, dHalf, riseG), wHalf - 0.2, wallH, 0, { uv: [0.12, 0.12] });
    k.addGeo(gableKey, gablePrismGeo(0.22, dHalf, riseG), -wHalf, wallH, 0, { uv: [0.12, 0.12] });
    for (const sx of [-1, 1]) {
      const gx = sx * (wHalf + 0.025);
      k.box(frame, 0.1, 0.16, d + 0.06, gx, wallH + 0.1, 0);
      k.box(frame, 0.09, riseG * 0.8, 0.14, gx, wallH + riseG * 0.4 + 0.12, 0);
      for (const sz of [-1, 1]) {
        k.box(frame, 0.08, Math.max(0.2, riseG * 0.45), 0.1, gx, wallH + 0.2 + riseG * 0.225, sz * dHalf * 0.42);
      }
      addCanopyBarge(k, sx, gx, wallH, ridgeY, halfD, roofAngle, 'roofTrim');
    }
    // 屋顶局部补瓦（色差）
    if (def.patches) {
      const arch = [];
      for (let i = 0; i < def.patches; i++) arch.push([-wHalf + (i + 0.5) * (w / def.patches) + (r() - 0.5) * 1.2, 0.55 + r() * 0.35, 0.08 + r() * 0.04]);
      for (const [px, sFrac, pw] of arch) {
        const ds = (sFrac - 0.5) * L;
        const nx = Math.cos(roofAngle), nz = Math.sin(roofAngle);
        const px2 = Math.max(-wHalf + 0.4, Math.min(wHalf - 0.4, px));
        // 沿坡面向下偏移 ds：y -= ds·sin，z += ds·cos
        k.box('roofRust', pw, 0.03, 0.85, px2, roofMidY + 0.095 * nx + ds * -nz, roofMidZ + 0.095 * nz + ds * nx, { rx: roofAngle });
      }
    }
  }
  // 山墙小圆窗（切妻）
  if (def.roofType !== 'irimoya') {
    const gx = wHalf + 0.03;
    k.torus(frame, 0.2, 0.045, gx, wallH + (ridgeY - wallH) * 0.42, 0, { ry: Math.PI / 2, rs: 5, ts: 14 });
    k.cyl('winDark', 0.19, 0.19, 0.04, 10, gx - 0.015, wallH + (ridgeY - wallH) * 0.42, 0, { rz: Math.PI / 2 });
  }

  // ---- 屋顶设备 ----
  if (def.antenna) {
    addAntenna(k, wHalf * 0.45, ridgeY + 0.36, (r() - 0.5) * 1.2);
  }
  if (def.tank) {
    const tx = -wHalf * 0.38;
    addWaterTank(k, tx, ridgeY - 0.02, -dHalf * 0.12);
  }
  if (def.chimney) {
    addChimneyPipe(k, -wHalf * 0.5, ridgeY - 0.15, 0.7);
  }
  if (def.solar && def.roofType !== 'irimoya') {
    const cx = (r() - 0.5) * (wHalf * 0.5);
    const ds = 0.06 * L; // 靠近屋脊
    const ang = roofAngle;
    const sx0 = cx;
    const sy0 = roofMidY + 0.14 + ds * -Math.sin(ang) + 0.1;
    const sz0 = roofMidZ + ds * Math.cos(ang) + 0.12;
    addSolar(k, sx0, sy0, sz0, ang, def.roofKey);
  }

  // ---- 空调外机 ----
  if (def.ac === 'front-left') addACHouse(k, -wHalf + 0.66, 0, dHalf + 0.36, 0);
  else if (def.ac === 'front-right') addACHouse(k, wHalf - 0.66, 0, dHalf + 0.36, 0);
  else if (def.ac === 'side') addACHouse(k, wHalf + 0.36, 0, -dHalf + 1.05, Math.PI / 2);

  // ---- 门口小盆栽、杂物 ----
  if (def.pots) {
    const side = def.doorX > 0 ? -1 : 1;
    addPot(k, r, def.doorX + side * 0.86, dHalf + 0.42, 0.95 + r() * 0.2);
    addPot(k, r, def.doorX + side * 1.25, dHalf + 0.32, 0.75 + r() * 0.15);
  }
  // 屋角杂物：水桶或木箱
  if (idx % 2 === 0) {
    const bx = wHalf - 0.6, bz = dHalf + 0.5;
    k.box('woodWarm', 0.55, 0.4, 0.42, bx, 0.2, bz, { uv: [0.4, 0.35] });
    k.box('woodBeam', 0.58, 0.06, 0.45, bx, 0.42, bz);
    k.cyl('plasticBlue', 0.16, 0.13, 0.32, 10, bx - 0.02, 0.61, bz);
  }
  return k;
}

// 沿山墙檐口的破风板（装饰）
function addCanopyBarge(k, sx, gx, wallH, ridgeY, halfD, angle, key) {
  const len = Math.hypot(halfD, ridgeY - (wallH - 0)) + 0.1;
  const ang = Math.atan2(ridgeY - wallH, halfD);
  // 前坡与后坡的破风板
  const midY = (ridgeY + wallH) / 2 + 0.08;
  const midZ = halfD / 2;
  k.box(key, 0.1, 0.16, len, gx + sx * 0.03, midY, midZ, { rx: ang });
  k.box(key, 0.1, 0.16, len, gx + sx * 0.03, midY, -midZ, { rx: -ang });
}

// ---------- 招牌、邮筒与店铺外摆 ----------
function addWorldSign(T, def, text, lx, ly, lz, width, height, opts = {}) {
  const c = Math.cos(def.ry), s = Math.sin(def.ry);
  const x = def.x + lx * c + lz * s;
  const y = def.y + ly;
  const z = def.z - lx * s + lz * c;
  return signBoard(T.group, text, {
    x, y, z,
    rotY: def.ry + (opts.rotY || 0),
    width, height,
    bg: opts.bg, color: opts.color, border: opts.border, borderWidth: opts.borderWidth ?? 8, borderInset: 7,
    font: opts.font || JP_SERIF,
    weight: opts.weight || '700',
    boardColor: opts.boardColor ?? 0x2c211a,
    borderW: opts.borderW ?? 0.1,
    depth: opts.depth ?? 0.1,
    sub: opts.sub, subColor: opts.subColor,
    weathering: true, seed: opts.seed || 7,
    texW: opts.texW || 1024,
    name: 'sign:' + def.id,
  });
}

// 切妻屋顶檐口前沿的世界局部坐标（招牌装在檐口立面上，避免被出檐瓦面吞没）
function eaveFront(def) {
  const slope = (def.ridgeY - def.wallH) / (def.d / 2);
  const eaveEdgeY = def.wallH - slope * def.overhang;
  return { y: eaveEdgeY, z: def.d / 2 + def.overhang + 0.07 };
}

function buildHouseSigns(kit, T, defs) {
  const byId = Object.fromEntries(defs.map((h) => [h.id, h]));
  const r = rng(7701);
  // ---- H1 日都商店 ----
  {
    const def = byId.H1;
    const k = kit.view(def.x, def.y, def.z, def.ry);
    const dH = def.d / 2;
    const ef = eaveFront(def);
    // 绿色条纹店棚
    k.box('awningGreen', 3.5, 0.04, 1.0, 0.9, 2.35, dH + 0.46, { rx: 0.34 });
    k.box('woodBeam', 3.56, 0.07, 0.07, 0.9, 2.52, dH + 0.03);
    for (const px of [0.9 - 1.6, 0.9 + 1.6]) {
      k.rod('woodBeam', [px, 2.15, dH + 0.92], [px, 2.44, dH + 0.03], 0.03, { seg: 5 });
    }
    // 店头木箱与蔬果
    k.box('woodPale', 0.72, 0.36, 0.48, 0.35, 0.18, dH + 0.62, { uv: [0.5, 0.3] });
    k.box('woodBeam', 0.76, 0.06, 0.5, 0.35, 0.39, dH + 0.62);
    k.box('woodWarm', 0.72, 0.36, 0.48, 1.15, 0.18, dH + 0.62, { uv: [0.5, 0.3] });
    k.box('woodBeam', 0.76, 0.06, 0.5, 1.15, 0.39, dH + 0.62);
    // 橙子/西瓜/蔬菜
    for (let i = 0; i < 5; i++) {
      k.ico(i % 2 ? 'flowerYellow' : 'plasticOrange', 0.085, 0, 0.14 + i * 0.11, 0.5, dH + 0.62 + (r() - 0.5) * 0.14);
      k.ico(i % 2 ? 'leafBright' : 'leafMid', 0.095, 0, 0.94 + i * 0.11, 0.5, dH + 0.62 + (r() - 0.5) * 0.14);
    }
    k.ico('leafDeep', 0.17, 0, 1.28, 0.52, dH + 0.55, { sy: 0.9 });
    // 招牌（立在檐口前沿、绿棚上方）
    addWorldSign(T, def, '日都商店', 0.9, ef.y + 0.24, ef.z, 3.3, 0.52, {
      bg: '#f3e7c9', color: '#7c2b1e', border: '#7c2b1e', boardColor: 0x3b2a20, font: JP_DISPLAY, borderW: 0.09,
    });
    // 侧挂小木牌「たばこ」（门与橱窗之间的窄墙）
    addWorldSign(T, def, 'たばこ', -1.15, 1.62, dH + 0.12, 0.5, 0.28, {
      bg: '#b6392c', color: '#fff6e2', border: '#fff6e2', boardColor: 0x5a1d17, font: JP_SANS, borderW: 0.06, texW: 512,
    });
  }
  // ---- H8 民宿 潮風 ----
  {
    const def = byId.H8;
    const dH = def.d / 2;
    const ef = eaveFront(def);
    addWorldSign(T, def, '民宿 潮風', 0.75, ef.y + 0.27, ef.z, 3.0, 0.5, {
      bg: '#38271d', color: '#f8e9c7', border: '#e7cc97', boardColor: 0x2a1c14, font: JP_SERIF,
    });
    // 门口木牌「ゆ」
    const k = kit.view(def.x, def.y, def.z, def.ry);
    const plaqueX = def.doorX - 0.95;
    k.box('woodPale', 0.44, 0.62, 0.05, plaqueX, 1.62, dH + 0.08);
    // 门口长凳
    k.box('woodWarm', 1.5, 0.07, 0.38, def.doorX + 1.1, 0.46, dH + 0.62, { uv: [1.0, 0.3] });
    for (const s of [-1, 1]) k.box('woodBeam', 0.09, 0.42, 0.34, def.doorX + 1.1 + s * 0.6, 0.21, dH + 0.62);
    // 门口小立牌
    addWorldSign(T, def, 'ゆ', plaqueX, 1.62, dH + 0.12, 0.3, 0.42, {
      bg: '#f4ead2', color: '#3b2a1f', border: '#3b2a1f', boardColor: 0x4a3324, font: JP_SERIF, borderW: 0.05, texW: 256,
    });
  }
  // ---- H9 喫茶 なぎさ ----
  {
    const def = byId.H9;
    const k = kit.view(def.x, def.y, def.z, def.ry);
    const dH = def.d / 2;
    // 酒红条纹遮阳篷
    k.box('awningWine', 3.1, 0.04, 0.98, -0.7, 2.33, dH + 0.45, { rx: 0.34 });
    k.box('woodBeam', 3.16, 0.07, 0.07, -0.7, 2.5, dH + 0.03);
    for (const px of [-2.2, 0.8]) k.rod('woodBeam', [px, 2.08, dH + 0.9], [px, 2.42, dH + 0.03], 0.03, { seg: 5 });
    // 门外小圆桌 + 两把椅子
    const tx = -1.9, tz = dH + 1.0;
    k.cyl('metalDark', 0.03, 0.03, 0.68, 6, tx, 0.34, tz);
    k.cyl('metalDark', 0.22, 0.26, 0.04, 12, tx, 0.02, tz);
    k.cyl('woodPale', 0.36, 0.36, 0.04, 14, tx, 0.7, tz);
    for (const s of [-1, 1]) {
      const chx = tx + s * 0.68;
      k.box('woodWarm', 0.38, 0.045, 0.38, chx, 0.45, tz + 0.05);
      k.box('woodWarm', 0.38, 0.42, 0.045, chx, 0.68, tz - 0.14);
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) k.box('metalDark', 0.035, 0.45, 0.035, chx + cx * 0.16, 0.225, tz + 0.05 + cz * 0.16);
    }
    // 招牌（檐口前沿、酒红遮阳篷上方）
    const ef = eaveFront(def);
    addWorldSign(T, def, '喫茶 なぎさ', -0.7, ef.y + 0.26, ef.z, 2.9, 0.56, {
      bg: '#1d4a52', color: '#f8efd9', border: '#e9d39f', boardColor: 0x163238, font: JP_SERIF,
    });
    // 小挂旗「珈琲」
    addWorldSign(T, def, '珈琲', 1.25, 1.55, dH + 0.13, 0.5, 0.34, {
      bg: '#f1e6cd', color: '#6b2b20', border: '#6b2b20', boardColor: 0x3d2a1e, font: JP_SERIF, borderW: 0.06, texW: 512,
    });
  }
  // ---- H11 郵便局 ----
  {
    const def = byId.H11;
    const dH = def.d / 2;
    const ef = eaveFront(def);
    addWorldSign(T, def, '郵便局', -0.95, ef.y + 0.25, ef.z, 2.7, 0.58, {
      bg: '#b6322a', color: '#fff7ea', border: '#fff7ea', boardColor: 0x7c1f1b, font: JP_DISPLAY, borderW: 0.1,
      sub: '日都ヶ島', subColor: '#ffe9d8',
    });
    // 红色圆邮筒（丸ポスト）
    const k = kit.view(def.x, def.y, def.z, def.ry);
    const px = 3.15 + 0.45, pz = 1.0;
    // 邮筒放在房屋右侧外墙边（world 局部 +x）
    const kp = k.view(px + 0.35, 0, pz, 0);
    kp.cyl('stoneDark', 0.32, 0.36, 0.12, 12, 0, 0.06, 0);
    kp.cyl('plasticRed', 0.24, 0.25, 1.02, 14, 0, 0.63, 0);
    kp.sphere('plasticRed', 0.25, 0, 1.14, 0, { ws: 14, hs: 8, sy: 0.55 });
    kp.cyl('plasticRed', 0.29, 0.29, 0.06, 14, 0, 1.22, 0);
    kp.box('plasticRed', 0.22, 0.045, 0.08, 0, 0.95, 0.235);
    kp.box('metalDark', 0.16, 0.03, 0.03, 0, 0.95, 0.275);
    kp.box('paper', 0.2, 0.24, 0.03, 0, 0.72, 0.235);
    addWorldSign(T, def, '〒', px + 0.35, 0.72, pz + 0.27, 0.2, 0.22, {
      bg: '#f6f1e4', color: '#b6322a', border: '#b6322a', boardColor: 0xb6322a, font: JP_SANS, borderW: 0, depth: 0.03, texW: 256,
    });
  }
}

export function buildHouses(kit, ctx) {
  const T = ctx.town;
  HOUSES.forEach((def, i) => buildHouse(kit, T, def, i));
  buildHouseSigns(kit, T, HOUSES);
  return { houses: HOUSES };
}
