// 山顶日都神社：朱红明神鸟居、匾额、注连绳，本殿（入母屋铜绿屋顶、千木、坚鱼木、向拜）、玉垣、狛犬、石灯笼与奉纳箱。
import * as THREE from 'three';
import { SHRINE as S } from '../core/constants.js';
import { rng, range, TAU, canvasTexture, JP_SERIF, JP_SANS, signBoard } from '../core/utils.js';
import { textPlane, addStoneLantern, curvedBeamGeo, buildIrimoyaRoof } from './town-common.js';

// ---------- 贴图 ----------
function toriiPlaqueTexture() {
  return canvasTexture(256, 384, (g, w, h) => {
    // 黑漆底
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1b1f27');
    bg.addColorStop(0.5, '#11141b');
    bg.addColorStop(1, '#191c24');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 金框
    g.strokeStyle = '#e6c172';
    g.lineWidth = 10;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.lineWidth = 3;
    g.strokeRect(26, 26, w - 52, h - 52);
    // 四角饰
    for (const [cx, cy] of [[44, 44], [w - 44, 44], [44, h - 44], [w - 44, h - 44]]) {
      g.fillStyle = '#e6c172';
      g.beginPath();
      g.moveTo(cx, cy - 9);
      g.lineTo(cx + 9, cy);
      g.lineTo(cx, cy + 9);
      g.lineTo(cx - 9, cy);
      g.closePath();
      g.fill();
    }
    // 竖排金字「日都神社」
    const chars = ['日', '都', '神', '社'];
    g.font = `700 78px ${JP_SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    chars.forEach((c, i) => {
      const y = 78 + i * 77;
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillText(c, w / 2 + 3, y + 4);
      const gr = g.createLinearGradient(0, y - 38, 0, y + 38);
      gr.addColorStop(0, '#fff3c9');
      gr.addColorStop(0.55, '#f0d183');
      gr.addColorStop(1, '#c99a45');
      g.fillStyle = gr;
      g.fillText(c, w / 2, y);
    });
  });
}

function lanternTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#ffecc4';
    g.fillRect(0, 0, w, h);
    // 上下红环
    g.fillStyle = '#b9342a';
    g.fillRect(0, 0, w, 14);
    g.fillRect(0, h - 14, w, 14);
    // 竖排神社字样（分两处，便于圆柱两侧都可见）
    g.fillStyle = '#2a1a14';
    g.font = `700 46px ${JP_SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('日都', 64, 36);
    g.fillText('神社', 64, 86);
    g.fillText('日都', 192, 36);
    g.fillText('神社', 192, 86);
    // 灯骨线
    g.strokeStyle = 'rgba(120,70,40,0.25)';
    g.lineWidth = 2;
    for (let y = 24; y < h - 16; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  });
}

// ---------- 鸟居 ----------
function buildTorii(kit, T) {
  const bx = S.x, bz = S.toriiZ, by = S.y;
  // 柱位与柱高
  const pillarX = 2.6;
  const pillarH = 6.2;
  const pillarY0 = 0.24;
  for (const s of [-1, 1]) {
    const bxp = bx + s * pillarX;
    // 石础
    kit.cyl('stoneCarved', 0.62, 0.7, 0.24, 12, bxp, by + 0.12, bz);
    kit.cyl('stoneLight', 0.56, 0.6, 0.1, 12, bxp, by + 0.27, bz);
    // 根卷（黑漆金属箍）
    kit.cyl('woodBlack', 0.45, 0.49, 0.56, 12, bxp, by + 0.62, bz);
    kit.cyl('brass', 0.47, 0.47, 0.07, 12, bxp, by + 0.36, bz);
    kit.cyl('brass', 0.465, 0.465, 0.07, 12, bxp, by + 0.9, bz);
    // 朱红圆柱（略收分、上端内倾）
    const tilt = s * 0.0244;
    const cx = bxp - s * 0.076;
    kit.cyl('woodRed', 0.3, 0.37, pillarH, 16, cx, by + pillarY0 + pillarH / 2, bz, { rz: tilt });
    // 柱身黑漆环（岛木下）
    kit.cyl('woodBlack', 0.33, 0.35, 0.16, 16, cx, by + pillarY0 + pillarH - 0.35, bz, { rz: tilt });
  }
  // 贯（下横梁）
  const nukiY = 4.25;
  kit.box('woodRed', 7.45, 0.42, 0.34, bx, by + nukiY, bz);
  kit.box('woodRed', 7.55, 0.06, 0.4, bx, by + nukiY + 0.24, bz);
  // 楔（贯两侧的木楔）
  for (const s of [-1, 1]) {
    kit.box('woodBlack', 0.13, 0.3, 0.4, bx + s * (2.6 + 0.43), by + nukiY, bz);
    kit.box('woodRed', 0.13, 0.34, 0.38, bx + s * (2.6 + 0.6), by + nukiY, bz);
    // 贯与岛木之间的束柱
    kit.box('woodRed', 0.24, 1.55, 0.28, bx + s * 2.42, by + 5.28, bz);
  }
  // 额束（中央）
  kit.box('woodRed', 0.4, 1.6, 0.32, bx, by + 5.3, bz);
  // 岛木（朱红，微翘）
  const shimaki = curvedBeamGeo(8.05, 0.4, 0.52, 0.16, 2.2, 26);
  kit.addGeo('woodRed', shimaki, bx, by + 6.52, bz);
  // 岛木下的朱红压条
  const under = curvedBeamGeo(7.95, 0.12, 0.42, 0.15, 2.2, 26);
  kit.addGeo('woodRedDark', under, bx, by + 6.4, bz);
  // 笠木（黑漆，两端上翘）
  const kasagi = curvedBeamGeo(8.82, 0.37, 0.7, 0.42, 2.35, 28);
  kit.addGeo('woodBlack', kasagi, bx, by + 6.92, bz);
  // 笠木顶面黑漆压顶与前后金边细条
  const cap = curvedBeamGeo(8.86, 0.05, 0.74, 0.42, 2.35, 28);
  kit.addGeo('woodBlack', cap, bx, by + 7.29, bz);
  for (const sz of [-1, 1]) {
    const trim = curvedBeamGeo(8.7, 0.035, 0.05, 0.4, 2.35, 26);
    kit.addGeo('brass', trim, bx, by + 7.31, bz + sz * 0.345);
  }
  // 笠木端头包铜
  for (const s of [-1, 1]) {
    kit.box('brass', 0.16, 0.42, 0.74, bx + s * 4.41, by + 7.3, bz, { rz: s * 0.32 });
  }

  // 匾额（双面）
  const plqY = by + 5.42, plqZ = bz;
  kit.box('woodBlack', 1.32, 1.86, 0.5, bx, plqY, plqZ);
  // 金色边框（正反两面）
  for (const sz of [-1, 1]) {
    const zf = plqZ + sz * 0.255;
    kit.box('brass', 1.36, 0.08, 0.05, bx, plqY + 0.9, zf);
    kit.box('brass', 1.36, 0.08, 0.05, bx, plqY - 0.9, zf);
    kit.box('brass', 0.08, 1.86, 0.05, bx - 0.64, plqY, zf);
    kit.box('brass', 0.08, 1.86, 0.05, bx + 0.64, plqY, zf);
  }
  const plqTex = toriiPlaqueTexture();
  textPlane(T.group, plqTex, 1.16, 1.72, bx, plqY, plqZ + 0.262, { name: 'shrine:torii-plaque-front' });
  textPlane(T.group, plqTex, 1.16, 1.72, bx, plqY, plqZ - 0.262, { ry: Math.PI, name: 'shrine:torii-plaque-back' });

  // 注连绳（贯下，两柱之间）
  const ropeY = by + 3.45;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = bx - 2.18 + t * 4.36;
    const y = ropeY - 0.36 * 4 * t * (1 - t);
    pts.push([x, y, bz + 0.02]);
  }
  kit.tube('rope', pts, 0.115, { seg: 20, radial: 7 });
  // 绳结与垂饰
  kit.sphere('rope', 0.17, bx, ropeY - 0.39, bz + 0.02, { sx: 1.5, sy: 0.9, sz: 0.8, ws: 10, hs: 6 });
  // 纸垂（4 组白色之字纸）
  const shideX = [-1.55, -0.52, 0.52, 1.55];
  for (const sx of shideX) {
    const t = (sx + 2.18) / 4.36;
    const topY = ropeY - 0.36 * 4 * t * (1 - t) - 0.12;
    const x = bx + sx;
    for (let k = 0; k < 3; k++) {
      kit.box('paper', 0.17, 0.26, 0.025, x + (k % 2 ? 0.055 : -0.035), topY - 0.14 - k * 0.22, bz + 0.16 + k * 0.004, { rz: k % 2 ? 0.14 : -0.14 });
    }
  }
  // 绳下垂穗
  for (const sx of [-1.05, 0, 1.05]) {
    const t = (sx + 2.18) / 4.36;
    const topY = ropeY - 0.36 * 4 * t * (1 - t) - 0.05;
    kit.cyl('ropeDark', 0.04, 0.075, 0.42, 6, bx + sx, topY - 0.24, bz - 0.02);
    kit.cyl('rope', 0.085, 0.05, 0.12, 6, bx + sx, topY - 0.02, bz - 0.02);
  }
  // 柱脚周围碎石
  const r = rng(88);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = r() * TAU;
      kit.ico('stoneDark', range(r, 0.06, 0.11), 0, bx + s * pillarX + Math.cos(a) * range(r, 0.75, 0.95), by + 0.04, bz + Math.sin(a) * range(r, 0.7, 0.9), { sy: 0.5 });
    }
  }
}

// ---------- 狛犬 ----------
function addKomainu(kit, x, y, z, ry = 0, flip = 1) {
  const k = kit.view(x, y, z, ry);
  // 石台
  k.box('stoneWall', 0.66, 0.56, 0.66, 0, 0.28, 0, { uv: [0.5, 0.45] });
  k.box('stoneCarved', 0.78, 0.1, 0.78, 0, 0.61, 0);
  k.box('stoneLight', 0.7, 0.05, 0.7, 0, 0.685, 0);
  const yb = 0.7;
  // 坐姿身躯：后臀 + 胸
  k.sphere('stoneCarved', 0.27, 0, yb + 0.28, -0.08, { sx: 0.95, sy: 1.0, sz: 1.08, ws: 10, hs: 8 });
  k.sphere('stoneLight', 0.21, 0, yb + 0.36, 0.12, { sx: 0.82, sy: 1.0, sz: 0.82, ws: 10, hs: 8 });
  // 后腿
  for (const s of [-1, 1]) {
    k.sphere('stoneCarved', 0.14, s * 0.2, yb + 0.14, -0.02, { sx: 0.7, sy: 0.95, sz: 1.25, ws: 8, hs: 6 });
    // 前腿（直立）
    k.box('stoneLight', 0.1, 0.42, 0.12, s * 0.115, yb + 0.21, 0.21, { rx: 0.1 });
    k.sphere('stoneCarved', 0.075, s * 0.115, yb + 0.035, 0.29, { sx: 0.95, sy: 0.65, sz: 1.25, ws: 8, hs: 6 });
  }
  // 颈与头
  k.sphere('stoneCarved', 0.17, 0, yb + 0.6, 0.13, { sx: 0.95, sy: 0.95, sz: 0.95, ws: 10, hs: 8 });
  k.sphere('stoneLight', 0.19, 0, yb + 0.78, 0.17, { sx: 0.98, sy: 0.95, sz: 1.0, ws: 10, hs: 8 });
  // 吻部
  k.sphere('stoneLight', 0.11, 0, yb + 0.72, 0.34, { sx: 1.05, sy: 0.82, sz: 0.95, ws: 8, hs: 6 });
  k.box('stoneDark', 0.13, 0.045, 0.08, 0, yb + 0.665, 0.39);
  // 眼
  for (const s of [-1, 1]) {
    k.sphere('stoneDark', 0.027, s * 0.082, yb + 0.84, 0.315, { ws: 6, hs: 5 });
    // 耳
    k.cone('stoneCarved', 0.058, 0.14, 6, s * 0.125, yb + 0.96, 0.11, { rz: -s * 0.25 });
    // 鬃毛团
    k.ico('stoneCarved', 0.1, 0, s * 0.16, yb + 0.74, 0.04, { sy: 1.1 });
    k.ico('stoneLight', 0.075, 0, s * 0.205, yb + 0.62, -0.02, { sy: 1.05 });
  }
  k.ico('stoneCarved', 0.12, 0, 0, yb + 0.86, -0.02, { sy: 0.9 });
  // 尾巴（卷尾）
  k.sphere('stoneCarved', 0.13, 0.06 * flip, yb + 0.48, -0.3, { sx: 0.75, sy: 1.25, sz: 0.82, ws: 8, hs: 6 });
  k.sphere('stoneLight', 0.095, 0.09 * flip, yb + 0.7, -0.26, { sx: 0.8, sy: 1.0, sz: 0.8, ws: 8, hs: 6 });
  // 红围兜（奉纳的红色前挂）
  k.box('woodRed', 0.24, 0.16, 0.06, 0, yb + 0.53, 0.26, { rx: 0.18 });
  k.cone('woodRed', 0.11, 0.12, 4, 0, yb + 0.42, 0.275, { ry: Math.PI / 4, rx: Math.PI });
}

// ---------- 玉垣 ----------
function addFenceRun(kit, x0, z0, x1, z1, y, r) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  // 使局部 +x 沿线段方向
  const ux = dx / len, uz = dz / len;
  const ang = Math.atan2(-uz, ux);
  // 基础石条
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  kit.box('stoneCarved', len, 0.2, 0.26, cx, y + 0.1, cz, { ry: ang, uv: [len / 1.2, 0.18] });
  // 立柱
  const n = Math.max(1, Math.round(len / 0.9));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x0 + dx * t, pz = z0 + dz * t;
    kit.box('woodRed', 0.11, 1.02, 0.11, px, y + 0.2 + 0.51, pz, { ry: ang });
    kit.box('woodBlack', 0.15, 0.07, 0.15, px, y + 1.25, pz, { ry: ang });
  }
  // 上下横杆
  kit.box('woodRed', len, 0.085, 0.07, cx, y + 1.14, cz, { ry: ang });
  kit.box('woodRed', len, 0.075, 0.06, cx, y + 0.42, cz, { ry: ang });
  kit.box('woodRedDark', len, 0.06, 0.055, cx, y + 0.78, cz, { ry: ang });
  // 竖格栅
  const ns = Math.floor(len / 0.17);
  for (let i = 1; i < ns; i++) {
    const t = i / ns;
    const px = x0 + dx * t, pz = z0 + dz * t;
    kit.box('woodRed', 0.05, 0.66, 0.035, px, y + 0.78, pz, { ry: ang });
  }
}

// ---------- 本殿 ----------
function buildHonden(kit, T) {
  const cx = S.x; // -7
  const zc = -56.6;
  const bx0 = -9.35, bx1 = -4.65;
  const bz0 = -58.4, bz1 = -54.8;
  const floorY = 20.12;
  const eaveY = 22.9, ridgeY = 24.9;
  const r = rng(2024);

  // ---- 石基坛 ----
  kit.box('stoneWall', 5.9, 0.56, 4.85, cx, 19.5 + 0.28, -56.38, { uv: [5.9 / 2.0, 0.56 / 1.2] });
  kit.box('stoneCarved', 6.12, 0.08, 5.05, cx, 20.08, -56.38);
  kit.box('stepLight', 5.95, 0.04, 4.9, cx, 20.1, -56.38);
  // 正面石阶（三级）
  kit.box('stoneCarved', 2.35, 0.19, 0.34, cx, 19.5 + 0.095, -53.8, { uv: [1.4, 0.2] });
  kit.box('stoneCarved', 2.35, 0.35, 0.34, cx, 19.5 + 0.175, -54.1, { uv: [1.4, 0.32] });
  kit.box('stoneLight', 2.42, 0.05, 0.36, cx, 19.89 - 0.025, -54.1);
  // 台阶两侧小石栏
  for (const s of [-1, 1]) {
    kit.box('stoneCarved', 0.16, 0.62, 0.8, cx + s * 1.28, 19.82, -53.98, { uv: [0.2, 0.5] });
    kit.sphere('stoneLight', 0.1, cx + s * 1.28, 20.18, -53.98, { ws: 8, hs: 6 });
  }

  // ---- 缘侧（木平台 + 朱红栏杆）----
  kit.box('woodWarm', 5.42, 0.1, 0.92, cx, floorY - 0.04, -54.36, { uv: [3.6, 0.62] });
  // 缘侧板缝
  for (const zz of [-54.6, -54.36, -54.12]) kit.box('woodBeam', 5.42, 0.02, 0.03, cx, floorY + 0.015, zz);
  // 侧缘（左右各一小段）
  for (const s of [-1, 1]) {
    kit.box('woodWarm', 0.62, 0.1, 2.4, cx + s * 2.7, floorY - 0.04, -56.0, { uv: [0.45, 1.6] });
  }
  // 栏杆（正面留出中央台阶口）
  const railSegs = [
    [bx0 - 0.42, -8.18, -54.0, -54.0],
    [-5.82, bx1 + 0.42, -54.0, -54.0],
    [bx0 - 0.42, bx0 - 0.42, -54.0, -55.3],
    [bx1 + 0.42, bx1 + 0.42, -54.0, -55.3],
  ];
  for (const [x0, x1, z0, z1] of railSegs) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 0.55));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      kit.box('woodRed', 0.075, 0.62, 0.075, px, floorY + 0.28, pz);
      kit.box('woodBlack', 0.1, 0.05, 0.1, px, floorY + 0.6, pz);
    }
    const cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2;
    const ang = x1 !== x0 ? 0 : Math.PI / 2;
    kit.box('woodRed', len, 0.07, 0.08, cxm, floorY + 0.55, czm, { ry: ang });
    kit.box('woodRed', len, 0.055, 0.055, cxm, floorY + 0.3, czm, { ry: ang });
  }

  // ---- 本殿墙体（柱间白墙 + 腰板）----
  const wallTop = 22.82;
  // 四周白墙芯（略缩进，让柱子凸出）
  kit.box('plasterWhite', bx1 - bx0 - 0.1, wallTop - floorY, bz1 - bz0 - 0.1, cx, (floorY + wallTop) / 2, zc, { uv: [1.8, 1.15] });
  // 腰板（四周下段）
  kit.box('woodDark', bx1 - bx0 + 0.04, 1.05, bz1 - bz0 + 0.04, cx, floorY + 0.525, zc, { uv: [2.7, 0.6] });
  // 柱：正面 4 根、背面 4 根、侧面中间各 1 根
  const colX = [-9.33, -8.2, -5.8, -4.67];
  const colZ = [-58.38, -56.6, -54.82];
  for (const x of colX) {
    for (const z of [bz1, bz0]) {
      kit.cyl('woodRed', 0.13, 0.14, wallTop - floorY + 0.12, 10, x, (floorY + wallTop) / 2 + 0.06, z);
      kit.cyl('woodBlack', 0.16, 0.17, 0.1, 10, x, floorY + 0.05, z);
    }
  }
  for (const z of [-56.6]) {
    for (const x of [bx0, bx1]) {
      kit.cyl('woodRed', 0.13, 0.14, wallTop - floorY + 0.12, 10, x, (floorY + wallTop) / 2 + 0.06, z);
    }
  }
  // 头贯（上部横梁，朱红）与地覆
  kit.box('woodRed', bx1 - bx0 + 0.34, 0.22, 0.22, cx, 22.48, bz1 + 0.04);
  kit.box('woodRed', bx1 - bx0 + 0.34, 0.22, 0.22, cx, 22.48, bz0 - 0.04);
  for (const s of [-1, 1]) kit.box('woodRed', 0.22, 0.22, bz1 - bz0 + 0.3, cx + s * 2.42, 22.48, zc);
  kit.box('woodRed', bx1 - bx0 + 0.2, 0.16, 0.2, cx, floorY + 0.1, bz1 + 0.03);
  // 正面中央门扉（格栅双开门 + 金色饰件）
  const dz = bz1 + 0.02;
  kit.box('woodDark', 2.3, 2.25, 0.09, cx, floorY + 1.14, dz, { uv: [1.4, 1.6] });
  kit.box('woodBeam', 0.08, 2.3, 0.12, cx, floorY + 1.15, dz + 0.03);
  for (const s of [-1, 1]) {
    // 门扇格栅
    for (let i = 0; i < 3; i++) kit.box('woodWarm', 0.05, 1.5, 0.04, cx + s * (0.28 + i * 0.3), floorY + 1.45, dz + 0.06);
    for (let j = 0; j < 4; j++) kit.box('woodWarm', 0.92, 0.055, 0.04, cx + s * 0.58, floorY + 0.82 + j * 0.44, dz + 0.06);
    kit.box('woodWarm', 1.0, 0.62, 0.045, cx + s * 0.58, floorY + 0.45, dz + 0.055);
    // 金色八曜纹 / 把手
    kit.cyl('brass', 0.075, 0.075, 0.035, 10, cx + s * 0.13, floorY + 1.12, dz + 0.09, { rx: Math.PI / 2 });
    kit.cyl('brass', 0.035, 0.035, 0.045, 8, cx + s * 0.13, floorY + 1.12, dz + 0.095, { rx: Math.PI / 2 });
    for (let k = 0; k < 4; k++) {
      kit.box('brass', 0.16, 0.035, 0.02, cx + s * 0.86, floorY + 0.2 + k * 0.012, dz + 0.09);
    }
  }
  // 门上方横格亮子（朱红棂条）
  for (let i = 0; i < 9; i++) kit.box('woodRed', 0.045, 0.34, 0.06, cx - 1.0 + i * 0.25, floorY + 2.48, dz + 0.06);
  kit.box('woodRed', 2.2, 0.06, 0.07, cx, floorY + 2.48, dz + 0.06);
  // 正面两侧小窗（格子窗）
  for (const sx of [-1, 1]) {
    const wx = cx + sx * 1.69;
    kit.box('winDark', 0.72, 0.86, 0.05, wx, floorY + 1.72, dz + 0.02);
    for (let i = 0; i < 4; i++) kit.box('woodRed', 0.045, 0.9, 0.06, wx - 0.27 + i * 0.18, floorY + 1.72, dz + 0.05);
    for (let j = 0; j < 3; j++) kit.box('woodRed', 0.78, 0.05, 0.06, wx, floorY + 1.38 + j * 0.34, dz + 0.05);
  }
  // 背面格窗（朝 -z）
  kit.box('winDark', 1.3, 0.9, 0.05, cx, floorY + 1.78, bz0 - 0.035);
  for (let i = 0; i < 6; i++) kit.box('woodRed', 0.05, 0.95, 0.06, cx - 0.55 + i * 0.22, floorY + 1.78, bz0 - 0.06);
  for (const dy of [-0.3, 0.3]) kit.box('woodRed', 1.36, 0.05, 0.06, cx, floorY + 1.78 + dy, bz0 - 0.06);
  // 右侧格窗（朝 +x，从坡道方向可见）
  kit.box('winDark', 0.05, 0.84, 1.0, bx1 + 0.035, floorY + 1.75, zc);
  for (let i = 0; i < 5; i++) kit.box('woodRed', 0.06, 0.9, 0.05, bx1 + 0.06, floorY + 1.75, zc - 0.42 + i * 0.21);
  for (const dy of [-0.28, 0.28]) kit.box('woodRed', 0.06, 0.05, 1.06, bx1 + 0.06, floorY + 1.75 + dy, zc);
  // 左侧格窗
  kit.box('winDark', 0.05, 0.84, 1.0, bx0 - 0.035, floorY + 1.75, zc);
  for (let i = 0; i < 5; i++) kit.box('woodRed', 0.06, 0.9, 0.05, bx0 - 0.06, floorY + 1.75, zc - 0.42 + i * 0.21);
  for (const dy of [-0.28, 0.28]) kit.box('woodRed', 0.06, 0.05, 1.06, bx0 - 0.06, floorY + 1.75 + dy, zc);

  // ---- 向拜（正面小屋顶与两根朱柱）----
  const porchZ = -53.86;
  for (const sx of [-1.4, 1.4]) {
    const px = cx + sx;
    kit.cyl('stoneCarved', 0.22, 0.26, 0.16, 10, px, floorY + 0.08, porchZ);
    kit.cyl('woodRed', 0.115, 0.13, 2.2, 10, px, floorY + 0.16 + 1.1, porchZ);
    kit.cyl('woodBlack', 0.15, 0.16, 0.08, 10, px, floorY + 0.2, porchZ);
    // 柱头斗栱（简化）
    kit.box('woodRed', 0.42, 0.14, 0.42, px, floorY + 2.4, porchZ);
    kit.box('woodRed', 0.72, 0.14, 0.2, px, floorY + 2.56, porchZ);
    kit.box('woodRed', 0.2, 0.14, 0.66, px, floorY + 2.56, porchZ);
  }
  // 向拜横梁（海老虹梁风格微拱）
  kit.box('woodRed', 3.3, 0.2, 0.18, cx, floorY + 2.22, porchZ);
  kit.box('woodRed', 3.1, 0.14, 0.14, cx, floorY + 2.36, porchZ);
  // 侧向联系梁（从向拜柱到本殿柱）
  for (const sx of [-1.4, 1.4]) {
    kit.box('woodRed', 0.16, 0.18, 1.1, cx + sx, floorY + 2.26, porchZ - 0.52);
  }
  // 向拜屋顶（单坡向前，与主屋面相接）
  {
    const x0 = cx - 2.0, x1 = cx + 2.0;
    const w = x1 - x0;
    const zBack = -55.2, zFront = -53.56;
    const yBack = 23.58, yFront = 22.62;
    const dz = zBack - zFront;
    const ang = Math.atan2(yBack - yFront, dz);
    const len = Math.hypot(dz, yBack - yFront);
    kit.box('roofTeal', w, 0.13, len, cx, (yBack + yFront) / 2 + 0.02, (zBack + zFront) / 2, {
      rx: ang,
      uv: [w / 3.0, len / 2.4],
    });
    // 檐口封边 + 圆瓦当
    kit.box('roofTrim', w + 0.08, 0.13, 0.14, cx, yFront - 0.02, zFront - 0.02);
    for (let i = 0; i < 9; i++) {
      kit.cyl('roofTrim', 0.07, 0.07, 0.1, 8, cx - w / 2 + 0.22 + (i * (w - 0.44)) / 8, yFront - 0.02, zFront + 0.02, { rx: Math.PI / 2 });
    }
    // 向拜两侧博风板（朱红）
    for (const s of [-1, 1]) {
      const gx = cx + s * (w / 2 + 0.02);
      kit.box('woodRed', 0.07, 0.15, len + 0.05, gx, (yBack + yFront) / 2 + 0.1, (zBack + zFront) / 2, { rx: ang });
      // 侧面小三角山花
      kit.box('plasterWhite', 0.04, 0.32, 0.62, gx, yFront + 0.26, zFront + 0.22, { rx: ang });
    }
    // 屋脊短翘（向拜顶部小装饰）
    kit.box('roofTrim', 0.18, 0.3, 0.4, cx, yBack + 0.22, zBack - 0.02);
  }
  // 向拜下悬挂提灯 ×2（贴在柱外侧）
  const lanTex = lanternTexture();
  const lanMat = new THREE.MeshBasicMaterial({ map: lanTex, toneMapped: false });
  for (const sx of [-1.78, 1.78]) {
    const lx = cx + sx, ly = floorY + 1.92, lz = porchZ + 0.1;
    // 吊绳 + 上下黑盖
    kit.cyl('woodBlack', 0.015, 0.015, 0.34, 5, lx, ly + 0.42, lz);
    kit.cyl('woodBlack', 0.19, 0.19, 0.06, 12, lx, ly + 0.25, lz);
    kit.cyl('woodBlack', 0.17, 0.17, 0.05, 12, lx, ly - 0.25, lz);
    kit.cyl('woodRed', 0.025, 0.025, 0.12, 5, lx, ly - 0.33, lz);
    const geo = new THREE.CylinderGeometry(0.175, 0.175, 0.46, 14, 1, true);
    const m = new THREE.Mesh(geo, lanMat);
    m.position.set(lx, ly, lz);
    m.castShadow = false;
    m.userData.noOutline = true;
    m.userData.noReflect = true;
    T.group.add(m);
    // 提灯内部微光球
    kit.sphere('glowPaper', 0.11, lx, ly, lz, { ws: 8, hs: 6 });
  }

  // ---- 奉纳箱 ----
  {
    const ox = cx, oz = -54.42, oy = floorY;
    kit.box('woodDark', 1.3, 0.52, 0.62, ox, oy + 0.26, oz, { uv: [0.8, 0.4] });
    kit.box('woodBeam', 1.38, 0.08, 0.7, ox, oy + 0.56, oz);
    kit.box('woodBeam', 1.38, 0.07, 0.7, ox, oy + 0.05, oz);
    // 格栅投币口
    for (let i = 0; i < 7; i++) {
      kit.box('woodPale', 0.11, 0.05, 0.64, ox - 0.5 + i * 0.167, oy + 0.63, oz, { rx: 0.0, rz: 0.0 });
    }
    // 正面「奉納」匾
    signBoard(T.group, '奉納', {
      x: ox, y: oy + 0.34, z: oz + 0.315, width: 0.8, height: 0.27,
      bg: '#3a2619', color: '#f3d68b', border: '#c79a4b', borderWidth: 5, borderInset: 4,
      font: JP_SERIF, boardColor: 0x2a1a12, borderW: 0.04, depth: 0.03, texW: 512,
      name: 'shrine:offering',
    });
  }

  // ---- 铃绪与本坪铃 ----
  {
    const sx = cx, sz = porchZ + 0.32;
    // 铃
    kit.sphere('brass', 0.15, sx, floorY + 2.08, sz - 0.05, { ws: 12, hs: 9 });
    kit.cyl('woodBlack', 0.05, 0.05, 0.08, 8, sx, floorY + 2.25, sz - 0.05);
    // 粗绳（红白相间用圆环表示）
    const pts = [
      [sx, floorY + 2.0, sz - 0.03],
      [sx + 0.03, floorY + 1.5, sz + 0.02],
      [sx - 0.02, floorY + 1.0, sz + 0.05],
      [sx + 0.02, floorY + 0.62, sz + 0.08],
    ];
    kit.tube('rope', pts, 0.055, { seg: 12, radial: 6 });
    for (let i = 0; i < 5; i++) {
      kit.cyl('woodRed', 0.06, 0.06, 0.11, 8, sx + (i % 2 ? 0.02 : -0.01), floorY + 1.85 - i * 0.26, sz, { rz: i % 2 ? 0.05 : -0.04 });
    }
    kit.cyl('rope', 0.05, 0.11, 0.3, 8, sx, floorY + 0.5, sz + 0.09);
  }

  // ---- 主屋顶（入母屋，铜绿瓦）----
  const kr = kit.view(cx, 0, 0, 0);
  const info = buildIrimoyaRoof(kr, {
    w: 4.7, d: 3.6, eaveY, ridgeY, overhang: 0.82, gableOver: 0.28,
    roofKey: 'roofTeal', trimKey: 'roofTrim', zc, midRatio: 0.42, skirtRatio: 0.46,
  });
  // 千木（两端交叉木，自然木色 + 金端）
  const upW = info.wt + 0.28 * 2;
  const gx = upW / 2 + 0.02;
  for (const s of [-1, 1]) {
    const x = cx + s * gx;
    for (const tilt of [-0.62, 0.62]) {
      kit.box('woodWarm', 0.15, 2.15, 0.2, x, ridgeY + 0.52, zc, { rx: tilt });
      // 端头金饰
      const zEnd = -Math.sin(tilt) * 1.07;
      const yEnd = ridgeY + 0.52 + Math.cos(tilt) * 1.07;
      kit.box('brass', 0.17, 0.1, 0.22, x, yEnd, zc + zEnd, { rx: tilt });
      const yLow = ridgeY + 0.52 - Math.cos(tilt) * 1.07;
      const zLow = zc + Math.sin(tilt) * 1.07;
      kit.box('brass', 0.17, 0.08, 0.22, x, yLow, zLow, { rx: tilt });
    }
  }
  // 坚鱼木（屋脊上的横木，5 根）
  for (let i = 0; i < 5; i++) {
    const kx = cx - 1.6 + i * 0.8;
    kit.cyl('woodWarm', 0.115, 0.115, 1.32, 10, kx, ridgeY + 0.66, zc, { rx: Math.PI / 2 });
    for (const sz of [-1, 1]) {
      kit.cyl('brass', 0.122, 0.122, 0.06, 10, kx, ridgeY + 0.66, zc + sz * 0.67, { rx: Math.PI / 2 });
    }
  }
  // 屋顶上的金色小纹章（正面）
  kit.cyl('brass', 0.22, 0.22, 0.04, 12, cx, 23.95, -54.62, { rx: 0.75 });

  // 本殿暖色点光源
  const pl = new THREE.PointLight(0xffc98a, 8, 8, 2);
  pl.position.set(cx, 21.8, -54.3);
  pl.castShadow = false;
  T.group.add(pl);
}

// ---------- 拜殿前石灯笼、玉垣、院内铺装 ----------
function buildCourtyard(kit, T) {
  const cx = S.x;
  // 白砂/碎石院地
  kit.box('gravel', 9.5, 0.05, 6.3, cx, 19.5 + 0.022, -56.1, { uv: [4.4, 3.0] });
  // 参道石板（从本殿石阶直通鸟居与梯顶）
  kit.box('paving', 3.4, 0.06, 0.72, cx, 19.535, -53.3, { uv: [1.7, 0.45] });
  // 石板接缝
  for (const jz of [-53.5, -53.16]) kit.box('stoneDark', 3.36, 0.012, 0.03, cx, 19.57, jz);

  // 玉垣围栏
  const y = 19.55;
  const X0 = cx - 4.78, X1 = cx + 4.78;
  const Z0 = -59.22, Z1 = -53.78;
  addFenceRun(kit, X0, Z0, X0, Z1, y, null);
  addFenceRun(kit, X1, Z0, X1, Z1, y, null);
  addFenceRun(kit, X0, Z0, X1, Z0, y, null);
  addFenceRun(kit, X0, Z1, cx - 2.95, Z1, y, null);
  addFenceRun(kit, cx + 2.95, Z1, X1, Z1, y, null);

  // 院内石灯笼一对（微光）
  addStoneLantern(kit, cx - 3.55, 19.56, -54.62, { scale: 1.08, ry: 0.2 });
  addStoneLantern(kit, cx + 3.55, 19.56, -54.62, { scale: 1.08, ry: -0.2 });

  // 鸟居两侧狛犬一对（面向前方 +z）
  addKomainu(kit, cx - 3.95, 19.5, -52.86, 0.12, 1);
  addKomainu(kit, cx + 3.95, 19.5, -52.86, -0.12, -1);

  // 院内角落的小灌木与碎石
  const r = rng(606);
  const bushSpots = [
    [cx - 4.1, -55.4], [cx + 4.15, -55.35], [cx - 4.2, -57.9], [cx + 4.2, -57.95],
  ];
  for (const [bx, bz] of bushSpots) {
    for (let i = 0; i < 4; i++) {
      const a = r() * TAU;
      kit.ico(i % 2 ? 'leafDeep' : 'leafMid', range(r, 0.22, 0.32), 0, bx + Math.cos(a) * 0.18, 19.56 + 0.24 + r() * 0.14, bz + Math.sin(a) * 0.18, { sy: 0.82, ry: r() * TAU });
    }
  }
}

export function buildShrine(kit, ctx) {
  const T = ctx.town;
  buildTorii(kit, T);
  buildHonden(kit, T);
  buildCourtyard(kit, T);
}
