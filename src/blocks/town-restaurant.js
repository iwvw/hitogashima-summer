// 街角洋食屋「洋食コフネ」外观：壳体、屋根、廊檐、遮阳篷、门窗、招牌、黑板立牌、脚踏车与生活杂物。
import * as THREE from 'three';
import { RESTAURANT as R } from '../core/constants.js';
import { rng, range, TAU, canvasTexture, JP_SANS, JP_SERIF, JP_DISPLAY, roundedBox } from '../core/utils.js';
import { toon, basic } from '../core/materials.js';
import { textPlane, addWindow, buildGableRoof, gablePrismGeo } from './town-common.js';

// ---------- 贴图 ----------
function mainSignTexture() {
  return canvasTexture(2048, 288, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#18384f');
    gr.addColorStop(0.55, '#122c42');
    gr.addColorStop(1, '#0d2234');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // 木纹/旧化
    const r = rng(811);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,240,210' : '0,10,20'},${0.02 + r() * 0.04})`;
      g.fillRect(r() * w, r() * h, 60 + r() * 260, 1 + r() * 3);
    }
    // 金色双线框
    g.strokeStyle = '#e3c37c';
    g.lineWidth = 7;
    g.strokeRect(16, 14, w - 32, h - 28);
    g.lineWidth = 2.5;
    g.strokeRect(30, 28, w - 60, h - 56);
    // 四角菱形饰
    for (const [cx, cy] of [[48, 46], [w - 48, 46], [48, h - 46], [w - 48, h - 46]]) {
      g.save();
      g.translate(cx, cy);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#e3c37c';
      g.fillRect(-7, -7, 14, 14);
      g.restore();
    }
    // 主字「洋食コフネ」
    const fs = 176;
    g.font = `700 ${fs}px ${JP_SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const main = '洋食コフネ';
    const chars = [...main];
    const gap = 10;
    const widths = chars.map((c) => g.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
    let x = w / 2 - total / 2;
    const yMain = 116;
    chars.forEach((c, i) => {
      g.fillStyle = 'rgba(3,10,18,0.55)';
      g.fillText(c, x + widths[i] / 2 + 5, yMain + 6);
      g.lineJoin = 'round';
      g.strokeStyle = '#6b4a1f';
      g.lineWidth = 5;
      g.strokeText(c, x + widths[i] / 2, yMain);
      const tg = g.createLinearGradient(0, yMain - 86, 0, yMain + 86);
      tg.addColorStop(0, '#fff6d8');
      tg.addColorStop(0.5, '#f7e3ae');
      tg.addColorStop(1, '#e2bd72');
      g.fillStyle = tg;
      g.fillText(c, x + widths[i] / 2, yMain);
      x += widths[i] + gap;
    });
    // 右侧小字与底部副标
    g.font = `700 44px ${JP_SERIF}`;
    g.fillStyle = '#ecd9a8';
    g.fillText('YOSHOKU  KOFUNE', 690, 224);
    g.fillStyle = '#e3c37c';
    g.fillText('創業 昭和三十年', 1520, 224);
    g.font = `600 20px ${JP_SERIF}`;
    g.fillStyle = 'rgba(236,217,168,0.62)';
    g.fillText('H I T O G A S H I M A', w / 2, 264);
  });
}

function chalkTexture() {
  return canvasTexture(640, 896, (g, w, h) => {
    const r = rng(921);
    // 黑板底
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#22342d');
    bg.addColorStop(0.5, '#1d2d28');
    bg.addColorStop(1, '#1a2824');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 粉笔擦痕
    for (let i = 0; i < 40; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 30 + r() * 90;
      const grr = g.createRadialGradient(x, y, 0, x, y, rad);
      grr.addColorStop(0, `rgba(240,240,230,${0.025 + r() * 0.05})`);
      grr.addColorStop(1, 'rgba(240,240,230,0)');
      g.fillStyle = grr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 16; i++) {
      g.strokeStyle = `rgba(240,240,230,${0.03 + r() * 0.04})`;
      g.lineWidth = 6 + r() * 10;
      g.beginPath();
      g.arc(r() * w, r() * h, 40 + r() * 80, r() * TAU, r() * TAU + 1.4);
      g.stroke();
    }
    const chalk = (text, x, y, size, color, opts = {}) => {
      g.save();
      g.font = `${opts.weight || '700'} ${size}px ${opts.font || JP_SANS}`;
      g.textAlign = opts.align || 'center';
      g.textBaseline = 'middle';
      if (opts.stroke) {
        g.lineJoin = 'round';
        g.strokeStyle = opts.stroke;
        g.lineWidth = opts.strokeW || 5;
        g.globalAlpha = 0.8;
        g.strokeText(text, x + 2, y + 3);
      }
      g.fillStyle = color;
      g.globalAlpha = 0.93;
      g.fillText(text, x, y);
      g.globalAlpha = 0.4;
      g.fillText(text, x + 1.6, y - 1.4);
      g.restore();
    };
    const line = (x0, y0, x1, y1, color, lw = 4) => {
      g.save();
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.lineCap = 'round';
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      g.restore();
    };
    // 顶部小标题
    chalk('本日のおすすめ', 320, 72, 62, '#ffe27a');
    // 波浪下划线
    g.save();
    g.strokeStyle = '#ffe27a';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    for (let x = 64; x <= 576; x += 8) {
      const y = 116 + Math.sin(x * 0.13) * 5;
      if (x === 64) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.restore();
    // 主推大字
    chalk('カツカレー', 320, 224, 110, '#fff9ea', { stroke: '#d98b3a', strokeW: 7 });
    // 星星点缀
    const star = (x, y, s, color) => {
      g.save();
      g.strokeStyle = color;
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4 + 0.3;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s);
        g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
        g.stroke();
      }
      g.restore();
    };
    star(52, 200, 14, '#ffc7d6');
    star(590, 186, 12, '#9fe1ff');
    star(580, 272, 9, '#ffe27a');
    // 价格
    chalk('850円', 320, 372, 112, '#ffd45e', { stroke: '#8a5a1a', strokeW: 4 });
    // 套餐说明
    chalk('サラダ・スープ付き', 320, 462, 44, '#e9f6ff');
    // 虚线
    g.save();
    g.strokeStyle = 'rgba(240,240,225,0.65)';
    g.lineWidth = 4;
    g.setLineDash([14, 12]);
    g.beginPath();
    g.moveTo(56, 512);
    g.lineTo(584, 512);
    g.stroke();
    g.restore();
    // 咖喱饭简笔画
    g.save();
    g.translate(150, 648);
    g.strokeStyle = '#f2efe2';
    g.lineWidth = 6;
    g.fillStyle = 'rgba(245,242,230,0.10)';
    g.beginPath();
    g.ellipse(0, 16, 108, 44, 0, 0, TAU);
    g.fill();
    g.stroke();
    // 米饭
    g.fillStyle = 'rgba(250,246,232,0.88)';
    g.beginPath();
    g.ellipse(-38, 0, 42, 30, -0.2, 0, TAU);
    g.fill();
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(190,190,180,0.6)';
      g.fillRect(-62 + r() * 48, -18 + r() * 30, 4, 3);
    }
    // 咖喱
    g.fillStyle = 'rgba(236,168,62,0.9)';
    g.beginPath();
    g.ellipse(34, 2, 54, 32, 0.1, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(168,96,36,0.85)';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.arc(10 + r() * 56, -10 + r() * 26, 4 + r() * 5, 0, TAU);
      g.fill();
    }
    // 炸猪排
    g.fillStyle = 'rgba(244,204,120,0.92)';
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(12 + i * 14, -6 - i * 5);
      g.rotate(-0.42);
      g.fillRect(-16, -6, 30, 13);
      g.restore();
    }
    // 热气
    g.strokeStyle = 'rgba(245,245,235,0.7)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (const sx of [-30, 10, 46]) {
      g.beginPath();
      g.moveTo(sx, -42);
      g.bezierCurveTo(sx - 10, -58, sx + 12, -70, sx + 2, -88);
      g.stroke();
    }
    g.restore();
    // 店名
    chalk('洋食コフネ', 438, 636, 46, '#ffc4d3');
    chalk('日都ヶ島', 438, 696, 34, 'rgba(233,246,255,0.85)');
    // 底部花边
    g.save();
    g.strokeStyle = 'rgba(255,226,122,0.75)';
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.beginPath();
    for (let x = 70; x <= 570; x += 10) {
      const y = 806 + Math.sin(x * 0.1) * 7;
      if (x === 70) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    for (let i = 0; i < 5; i++) star(160 + i * 80, 846, 9, i % 2 ? '#ffc7d6' : '#9fe1ff');
    g.restore();
  });
}

function norenTexture(kind) {
  return canvasTexture(344, 200, (g, w, h) => {
    g.fillStyle = '#1c3a57';
    g.fillRect(0, 0, w, h);
    // 布纹
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = 'rgba(255,255,255,0.03)';
      g.fillRect(0, y, w, 1.5);
    }
    g.strokeStyle = '#f2ead8';
    g.lineWidth = 5;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f5efe0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (kind === 0) {
      g.font = `700 84px ${JP_SERIF}`;
      g.fillText('洋', 112, 104);
      g.fillText('食', 232, 104);
    } else if (kind === 1) {
      g.font = `700 66px ${JP_SERIF}`;
      g.fillText('コ', 90, 104);
      g.fillText('フ', 172, 104);
      g.fillText('ネ', 254, 104);
    } else {
      // 波浪纹
      g.strokeStyle = '#f5efe0';
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const y = 78 + k * 30;
        g.beginPath();
        for (let x = 56; x <= 288; x += 6) {
          const yy = y + Math.sin((x + k * 20) * 0.075) * 10;
          if (x === 56) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
        g.stroke();
      }
    }
  });
}

function openSignTexture() {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#4a2f22';
    g.fillRect(0, 0, w, h);
    const r = rng(66);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,220,170' : '15,8,5'},${0.05 + r() * 0.08})`;
      g.fillRect(0, r() * h, w, 1 + r() * 2);
    }
    g.strokeStyle = '#e9d3a6';
    g.lineWidth = 5;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#f6e7c2';
    g.font = `700 74px ${JP_SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('OPEN', w / 2, h / 2 + 4);
  });
}

function valanceTexture() {
  return canvasTexture(512, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const n = 12;
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 === 0 ? '#d7462f' : '#f3e8d2';
      g.fillRect(Math.floor(i * sw), 0, Math.ceil(sw) + 1, h);
    }
    // 顶部阴影与布褶
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(60,20,10,0.35)');
    gr.addColorStop(0.25, 'rgba(0,0,0,0)');
    gr.addColorStop(0.8, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(40,15,5,0.22)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // 底部扇贝形裁切
    g.globalCompositeOperation = 'destination-out';
    const sc = 8;
    const sw2 = w / sc;
    for (let i = 0; i < sc; i++) {
      g.beginPath();
      g.arc(i * sw2 + sw2 / 2, h, sw2 / 2 - 3, 0, TAU);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  });
}

function menuCardTexture() {
  return canvasTexture(256, 320, (g, w, h) => {
    g.fillStyle = '#f6f0de';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b23b2c';
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#b23b2c';
    g.font = `700 40px ${JP_SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('本日のランチ', w / 2, 52);
    g.fillStyle = '#33404c';
    g.font = `600 27px ${JP_SANS}`;
    const items = ['カツカレー　850円', 'オムライス　800円', 'ナポリタン　750円', 'クリームソーダ 450円'];
    items.forEach((t, i) => g.fillText(t, w / 2, 112 + i * 44));
    g.fillStyle = '#b23b2c';
    g.font = `700 26px ${JP_SERIF}`;
    g.fillText('洋食コフネ', w / 2, 288);
  });
}

// ---------- 玻璃 ----------
function addGlass(g, T, w, h, x, y, z, ry = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), T.glass);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  if (rx) m.rotation.x = rx;
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.noOutline = true;
  m.userData.noReflect = true;
  m.renderOrder = 6;
  m.name = 'kofune:glass';
  g.add(m);
  return m;
}

function addGlassShine(g, T, w, h, x, y, z, rz = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), T.glassHi);
  m.position.set(x, y, z);
  m.rotation.z = rz;
  if (ry) m.rotation.y = ry;
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.noOutline = true;
  m.userData.noReflect = true;
  m.renderOrder = 7;
  g.add(m);
  return m;
}

// ---------- 建筑壳体 ----------
function buildShell(kit, T) {
  const M = T.mats;
  // 地板（顶面 y=0.2）与门槛
  kit.box('floorWood', 14.3, 0.2, 10.45, 17.5, 0.1, -17.475, { uv: [4.2, 3.2] });
  kit.box('floorWood', 2.72, 0.2, 0.5, 21.95, 0.1, -12.02, { uv: [0.8, 0.2] });
  kit.box('brass', 2.66, 0.025, 0.12, 21.95, 0.208, -12.02);
  // 天花板（底面 y=3.8）
  kit.box('ceilingWood', 14.34, 0.1, 10.46, 17.5, 3.85, -17.475, { uv: [4.2, 3.2] });
  for (const z of [-13.6, -15.9, -18.2, -20.5, -22.4]) {
    kit.box('woodBeam', 14.3, 0.13, 0.15, 17.5, 3.735, z);
  }
  kit.box('woodBeam', 0.15, 0.13, 10.4, 17.35, 3.735, -17.475);
  kit.box('woodBeam', 0.15, 0.13, 10.4, 21.95, 3.735, -17.475);

  // ---- 正面墙（z -12.3..-12.0）----
  const fz = -12.15;
  const P = (w, h, x, y, key = 'plasterCream', uvs = true) => kit.box(key, w, h, 0.3, x, y, fz, uvs ? { uv: [w / 2.4, h / 2.4] } : {});
  P(1.4, 4.25, 10.7, 2.125); // 左墩
  P(1.9, 4.25, 19.65, 2.125); // 窗门之间
  P(1.7, 4.25, 24.15, 2.125); // 右墩
  P(7.3, 1.1, 15.05, 3.7); // 橱窗上方
  P(2.7, 1.2, 21.95, 3.65); // 门上方
  // 橱窗下方木墙裙
  kit.box('woodDark', 7.3, 0.95, 0.3, 15.05, 0.475, fz, { uv: [7.3 / 1.7, 0.95 / 2.0] });
  // 墙裙小木压条
  kit.box('woodBeam', 7.34, 0.08, 0.06, 15.05, 0.38, -11.98);
  kit.box('woodBeam', 7.34, 0.08, 0.06, 15.05, 0.66, -11.98);

  // 左墙（实心）
  kit.box('plasterCream', 0.3, 4.25, 11.0, 10.15, 2.125, -17.5, { uv: [4.4, 1.7] });
  // 右墙（开侧窗洞 z -19.2..-14.2, y 1.1..3.1）
  const rx = 24.85;
  const Rw = (h, cy, cz, d) => kit.box('plasterCream', 0.3, h, d, rx, cy, cz, { uv: [d / 2.4, h / 2.4] });
  Rw(4.25, 2.125, -13.1, 2.2);
  Rw(4.25, 2.125, -21.1, 3.8);
  Rw(1.1, 0.55, -16.7, 5.0);
  Rw(1.15, 3.675, -16.7, 5.0);
  // 后墙（实心）
  kit.box('plasterCream', 15.0, 4.25, 0.3, 17.5, 2.125, -22.85, { uv: [6.0, 1.7] });

  // 基座勒脚
  kit.box('foundation', 1.44, 0.24, 0.1, 10.7, 0.12, -11.97);
  kit.box('foundation', 1.94, 0.24, 0.1, 19.65, 0.12, -11.97);
  kit.box('foundation', 1.74, 0.24, 0.1, 24.15, 0.12, -11.97);
  kit.box('foundation', 0.1, 0.3, 11.06, 9.97, 0.15, -17.5);
  kit.box('foundation', 0.1, 0.3, 11.06, 25.03, 0.15, -17.5);
  kit.box('foundation', 15.06, 0.3, 0.1, 17.5, 0.15, -23.03);

  // ---- 木梁柱骨架 ----
  for (const x of [10.08, 11.3, 18.8, 20.52, 23.4, 24.92]) {
    kit.box('woodBeam', 0.18, 4.25, 0.14, x, 2.125, -11.94);
  }
  kit.box('woodBeam', 15.1, 0.26, 0.18, 17.5, 4.13, -11.93); // 檐下额枋
  kit.box('woodBeam', 13.9, 0.2, 0.12, 17.5, 3.31, -11.945); // 窗顶横枋
  // 斜撑（窗上两角）
  for (const s of [-1, 1]) {
    const bx = s < 0 ? 11.52 : 18.58;
    kit.box('woodBeam', 0.14, 0.82, 0.1, bx + s * 0.12, 3.66, -11.94, { rz: s * 0.72 });
  }
  // 左墙骨架：角柱、腰梁、竖向板条
  for (const z of [-12.1, -15.4, -18.7, -22.9]) {
    kit.box('woodBeam', 0.14, 4.25, 0.24, 9.98, 2.125, z);
  }
  kit.box('woodBeam', 0.16, 0.22, 11.05, 9.97, 3.42, -17.5);
  kit.box('woodBeam', 0.16, 0.2, 11.05, 9.97, 0.98, -17.5);
  kit.box('woodBeam', 0.14, 11.1, 0.26, 9.98, 4.13, -17.5);
  // 右墙骨架
  for (const z of [-12.1, -14.06, -19.34, -22.9]) {
    kit.box('woodBeam', 0.14, 4.25, 0.22, 25.01, 2.125, z);
  }
  kit.box('woodBeam', 0.16, 0.2, 11.05, 25.02, 3.36, -17.5);
  kit.box('woodBeam', 0.16, 0.2, 11.05, 25.02, 1.06, -17.5);
  kit.box('woodBeam', 0.14, 11.1, 0.26, 25.02, 4.13, -17.5);
  // 后墙骨架（背视图可见）
  for (const x of [10.08, 13.6, 17.5, 21.4, 24.92]) {
    kit.box('woodBeam', 0.2, 4.25, 0.14, x, 2.125, -23.02);
  }
  kit.box('woodBeam', 15.05, 0.22, 0.16, 17.5, 3.42, -23.01);
  kit.box('woodBeam', 15.1, 0.26, 0.18, 17.5, 4.13, -23.02);

  // 背面小门与小窗
  kit.box('woodDark', 1.0, 2.05, 0.08, 14.3, 1.225, -23.02, { uv: [0.6, 1.2] });
  kit.box('woodBeam', 1.2, 0.1, 0.12, 14.3, 2.32, -23.03);
  kit.box('woodBeam', 0.1, 2.15, 0.12, 13.76, 1.275, -23.03);
  kit.box('woodBeam', 0.1, 2.15, 0.12, 14.84, 1.275, -23.03);
  kit.sphere('brass', 0.045, 14.68, 1.2, -23.08, { ws: 8, hs: 6 });
  // 背面小窗（朝 -z）
  addWindow(kit.view(0, 0, -23.02, Math.PI), -3.3, 2.55, 0, 1.5, 1.0, { lit: 'dim', bars: [2, 1] });
}

// ---------- 室内侧木墙板 ----------
function buildInteriorPanels(kit) {
  // 后墙内侧木墙裙
  kit.box('woodDark', 14.3, 1.1, 0.04, 17.5, 0.75, -22.69, { uv: [8.5, 0.7] });
  kit.box('woodBeam', 14.34, 0.09, 0.08, 17.5, 1.32, -22.68);
  // 左墙内侧墙裙
  kit.box('woodDark', 0.04, 1.1, 10.4, 10.32, 0.75, -17.5, { uv: [6.2, 0.7] });
  kit.box('woodBeam', 0.08, 0.09, 10.4, 10.33, 1.32, -17.5);
  // 右墙内侧窗下墙裙
  kit.box('woodDark', 0.04, 0.95, 5.0, 24.68, 0.675, -16.7, { uv: [3.0, 0.6] });
  // 正面内侧窗下木护板
  kit.box('woodDark', 7.3, 0.95, 0.04, 15.05, 0.475, -12.31, { uv: [4.4, 0.6] });
}

// ---------- 山墙、屋顶、烟囱、老虎窗 ----------
function buildRoof(kit) {
  const roof = buildGableRoof(kit, {
    w: 15.0,
    d: 11.0,
    eaveY: 4.25,
    ridgeY: 7.3,
    overhang: 0.85,
    gableOver: 0.5,
    roofKey: 'roofIndigo',
    trimKey: 'roofTrim',
    zc: -17.5,
    xOff: 17.5,
    tileW: 3.0,
    tileL: 2.4,
  });

  // 山墙三角（左右）
  for (const [gx, sx] of [[10.0, -1], [24.7, 1]]) {
    kit.addGeo('plasterCream', gablePrismGeo(0.3, 5.5, 3.05), gx, 4.25, -17.5, { uv: [0.1, 0.1] });
    const ox = sx < 0 ? 9.985 : 25.015;
    // 山墙木架：系梁、束柱、斜椽
    kit.box('woodBeam', 0.12, 0.24, 11.05, ox, 4.34, -17.5);
    kit.box('woodBeam', 0.12, 2.6, 0.22, ox, 5.66, -17.5);
    kit.box('woodBeam', 0.12, 0.16, 5.2, ox, 5.86, -17.5);
    const ang = Math.atan2(3.05, 5.5);
    const rl = Math.hypot(5.5, 3.05) + 0.3;
    kit.box('woodBeam', 0.12, 0.17, rl, ox, 5.95, -14.85, { rx: ang });
    kit.box('woodBeam', 0.12, 0.17, rl, ox, 5.95, -20.15, { rx: -ang });
    // 斜撑与竖板条
    for (const zz of [-15.9, -16.9, -18.1, -19.1]) {
      const dz = Math.abs(zz + 17.5);
      const topY = 7.3 - (3.05 / 5.5) * dz - 0.12;
      const hh = topY - 4.46;
      if (hh > 0.2) kit.box('woodBeam', 0.08, hh, 0.1, ox + sx * 0.02, 4.46 + hh / 2, zz);
    }
    // 阁楼圆窗
    const vx = sx < 0 ? 9.95 : 25.05;
    kit.torus('woodBeam', 0.32, 0.06, vx, 5.62, -17.5, { ry: Math.PI / 2, rs: 6, ts: 18 });
    kit.cyl('winDark', 0.3, 0.3, 0.04, 14, vx - sx * 0.02, 5.62, -17.5, { rz: Math.PI / 2 });
    kit.box('woodBeam', 0.05, 0.56, 0.04, vx + sx * 0.02, 5.62, -17.5);
    kit.box('woodBeam', 0.05, 0.04, 0.56, vx + sx * 0.02, 5.62, -17.5);
  }

  // 烟囱（右后坡）
  const chx = 22.4, chz = -20.3;
  kit.box('brick', 0.78, 3.75, 0.78, chx, 6.475, chz, { uv: [1.0, 4.6] });
  kit.box('concrete', 0.98, 0.13, 0.98, chx, 8.42, chz);
  kit.box('concrete', 0.86, 0.08, 0.86, chx, 8.52, chz);
  for (const dx of [-0.2, 0.2]) {
    kit.cyl('terracotta', 0.13, 0.16, 0.46, 10, chx + dx, 8.79, chz);
    kit.cyl('terracotta', 0.175, 0.175, 0.07, 10, chx + dx, 9.02, chz);
  }
  kit.box('metalDark', 0.84, 0.06, 0.84, chx, 7.2, chz);

  // 老虎窗（前坡 x≈13.8）
  const dx = 13.8, dzF = -13.95;
  kit.box('plasterCream', 1.5, 1.2, 0.14, dx, 5.9, dzF, { uv: [0.9, 0.7] });
  for (const s of [-1, 1]) {
    kit.box('plasterCream', 0.12, 1.3, 1.55, dx + s * 0.69, 5.72, -14.72, { uv: [0.9, 0.7] });
  }
  addWindow(kit, dx, 5.98, dzF + 0.08, 0.72, 0.62, { lit: true, bars: [1, 0], frameW: 0.07 });
  // 老虎窗山花
  const triShape = new THREE.Shape();
  triShape.moveTo(-0.75, 0);
  triShape.lineTo(0.75, 0);
  triShape.lineTo(0, 0.52);
  triShape.closePath();
  const triGeo = new THREE.ShapeGeometry(triShape);
  kit.addGeo('plasterCream', triGeo, dx, 6.5, dzF + 0.07);
  kit.box('woodBeam', 1.58, 0.1, 0.1, dx, 6.5, dzF + 0.08);
  // 老虎窗小屋顶（脊沿 z）
  const dHalf = 0.98, dRise = 0.62, dLen = 2.1;
  const dAng = Math.atan2(dRise, dHalf);
  const dSlope = Math.hypot(dHalf, dRise);
  const dMidY = 6.5 + dRise / 2 + 0.07;
  kit.box('roofIndigo', dSlope, 0.11, dLen, dx + dHalf / 2, dMidY, -14.48, { rz: -dAng, uv: [dSlope / 3.0, dLen / 2.4] });
  kit.box('roofIndigo', dSlope, 0.11, dLen, dx - dHalf / 2, dMidY, -14.48, { rz: dAng, uv: [dSlope / 3.0, dLen / 2.4] });
  kit.box('roofTrim', 0.16, 0.14, dLen + 0.06, dx, 6.5 + dRise + 0.1, -14.48);
  for (const s of [-1, 1]) {
    kit.box('roofTrim', 0.05, 0.13, dLen + 0.04, dx + s * (dHalf + 0.01), 6.5 + 0.02, -14.48);
    // 破风板
    kit.box('roofTrim', dSlope + 0.05, 0.11, 0.09, dx + s * dHalf / 2, dMidY + 0.05, -13.43, { rz: s * -dAng });
  }
  return roof;
}

// ---------- 廊檐（porch） ----------
function buildPorch(kit) {
  const { x0, x1, z0, z1 } = R.porch;
  const w = x1 - x0; // 15.8
  const cx = (x0 + x1) / 2; // 17.5
  const topWall = 3.66, topEdge = 3.38;
  const dz = z0 - z1; // 1.95
  const ang = Math.atan2(topWall - topEdge, dz);
  const slopeLen = Math.hypot(dz, topWall - topEdge);
  const cz = (z0 + z1) / 2;
  const cy = (topWall + topEdge) / 2 - 0.065;
  // 廊顶板（瓦面）
  kit.box('roofSlate', w, 0.13, slopeLen + 0.04, cx, cy, cz, { rx: ang, uv: [w / 3.0, slopeLen / 2.4] });
  // 廊顶瓦垄
  for (let x = x0 + 0.35; x < x1; x += 0.5) {
    kit.box('roofTrim', 0.07, 0.055, slopeLen - 0.1, x, cy + 0.075, cz, { rx: ang });
  }
  // 檐口圆瓦当
  for (let x = x0 + 0.25; x < x1; x += 0.5) {
    kit.cyl('roofTrim', 0.07, 0.07, 0.1, 8, x, topEdge - 0.02, z1 + 0.03, { rx: Math.PI / 2 });
  }
  // 檐口封檐板 + 木条檐口
  kit.box('woodBeam', w + 0.06, 0.17, 0.08, cx, 3.27, z1 - 0.02);
  const nSlat = 44;
  for (let i = 0; i < nSlat; i++) {
    const x = x0 + 0.2 + (i * (w - 0.4)) / (nSlat - 1);
    kit.box(i % 2 ? 'woodBeam' : 'woodBeamLight', 0.06, 0.16, 0.05, x, 3.115, z1 + 0.015);
  }
  kit.box('woodBeam', w + 0.06, 0.07, 0.07, cx, 3.03, z1 - 0.01);
  // 廊架前梁
  kit.box('woodBeam', w - 0.3, 0.2, 0.2, cx, 3.16, -10.28);
  // 侧向联系梁
  for (const s of [-1, 1]) {
    kit.box('woodBeam', 0.16, 0.2, 1.9, s < 0 ? x0 + 0.14 : x1 - 0.14, 3.2, -11.0);
  }
  // 梁下椽条
  for (let i = 0; i < 9; i++) {
    const x = x0 + 0.5 + (i * (w - 1.0)) / 8;
    kit.box('woodBeamLight', 0.085, 0.1, slopeLen - 0.15, x, cy - 0.1, cz, { rx: ang });
  }
  // 立柱 + 柱础 + 斜撑
  const posts = [10.08, 19.52, 24.92];
  for (const px of posts) {
    const pz = -10.3;
    kit.box('stoneCarved', 0.3, 0.2, 0.3, px, 0.1, pz);
    kit.box('stoneLight', 0.36, 0.08, 0.36, px, 0.23, pz);
    kit.box('woodBeam', 0.19, 3.1, 0.19, px, 1.75, pz);
    // 斜撑（左右）
    const braceR = px > 24 ? 0 : 1;
    const braceL = px < 11 ? 0 : 1;
    if (braceR) {
      kit.box('woodBeam', 0.76, 0.085, 0.085, px + 0.285, 2.88, pz, { rz: Math.PI / 4 });
    }
    if (braceL) {
      kit.box('woodBeam', 0.76, 0.085, 0.085, px - 0.285, 2.88, pz, { rz: -Math.PI / 4 });
    }
    // 柱头小托木
    kit.box('woodBeam', 0.34, 0.12, 0.28, px, 3.2, pz);
  }
  // 小木台阶（门前）
  kit.box('woodWarm', 2.9, 0.16, 0.62, 21.95, 0.08, -11.68, { uv: [1.6, 0.4] });
  kit.box('woodBeam', 3.0, 0.05, 0.1, 21.95, 0.135, -11.36);
  kit.box('woodBeam', 2.95, 0.09, 0.08, 21.95, 0.045, -11.35);
}

// ---------- 红白遮阳篷（awning） ----------
function buildAwning(kit, T) {
  const { x0, x1, y, z0, z1, drop } = R.awning;
  const w = x1 - x0; // 8.1
  const cx = (x0 + x1) / 2; // 15.05
  const dz = z1 - z0; // 2.0：从墙侧 z0 向檐口 z1（+z）延伸，保证篷布与垂边都在外墙外侧
  const ang = Math.atan2(drop, dz);
  const len = Math.hypot(dz, drop);
  const cy = (y + (y - drop)) / 2;
  const cz = (z0 + z1) / 2;
  // 篷布（略带弧度：主面 + 两条折面）
  kit.box('awning', w, 0.04, len, cx, cy - 0.02, cz, { rx: ang });
  // 前垂边（扇贝形）
  const valTex = valanceTexture();
  const valMat = toon(0xffffff, { map: valTex, side: THREE.DoubleSide, soft: true, alphaTest: 0.5 });
  const valGeo = new THREE.PlaneGeometry(w, 0.34);
  const val = new THREE.Mesh(valGeo, valMat);
  val.position.set(cx, y - drop - 0.16, z1 + 0.01);
  val.castShadow = false;
  val.receiveShadow = true;
  val.userData.noOutline = true;
  val.name = 'kofune:awning-valance';
  T.group.add(val);
  // 两侧垂边（三角形，用简单平面）
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(dz, 0);
    shape.lineTo(dz, -drop);
    shape.closePath();
    const sg = new THREE.ShapeGeometry(shape);
    const sm = new THREE.Mesh(sg, toon(0xd8482f, { side: THREE.DoubleSide }));
    sm.position.set(s < 0 ? x0 - 0.01 : x1 + 0.01, y, z0);
    sm.rotation.y = -Math.PI / 2;
    sm.castShadow = true;
    sm.userData.noOutline = true;
    T.group.add(sm);
  }
  // 墙侧固定木条
  kit.box('woodBeam', w + 0.08, 0.09, 0.07, cx, y + 0.035, z0 + 0.03);
  // 金属支撑杆
  for (const sx of [x0 + 0.06, cx, x1 - 0.06]) {
    kit.rod('metalDark', [sx, y - 0.2, z0 - 0.02], [sx, y - drop + 0.0, z1 + 0.02], 0.028, { seg: 6 });
    kit.cyl('metalDark', 0.06, 0.06, 0.03, 8, sx, y - 0.2, z0 + 0.02, { rx: Math.PI / 2 });
  }
}

// ---------- 门窗 ----------
function buildOpenings(kit, T) {
  const g = T.group;
  // ---- 大橱窗 ----
  const { x0, x1, y0, y1 } = R.window;
  const wcx = (x0 + x1) / 2, wcy = (y0 + y1) / 2, ww = x1 - x0, wh = y1 - y0;
  addGlass(g, T, ww, wh, wcx, wcy, -12.14);
  // 玻璃斜向高光
  addGlassShine(g, T, 0.3, 2.4, 12.45, wcy, -12.12, 0.5);
  addGlassShine(g, T, 0.12, 2.2, 13.1, wcy, -12.12, 0.5);
  addGlassShine(g, T, 0.2, 1.2, 17.4, 2.55, -12.12, 0.5);
  // 外框
  const fk = 'woodBeam';
  kit.box(fk, ww + 0.32, 0.18, 0.22, wcx, y1 + 0.09, -11.98);
  kit.box(fk, ww + 0.36, 0.14, 0.3, wcx, y0 - 0.02, -11.92);
  kit.box('woodBeamLight', ww + 0.42, 0.045, 0.36, wcx, y0 + 0.035, -11.9);
  kit.box(fk, 0.18, wh, 0.22, x0 - 0.04, wcy, -11.98);
  kit.box(fk, 0.18, wh, 0.22, x1 + 0.04, wcy, -11.98);
  // 竖棂（4 格）+ 横梃
  for (const mx of [13.22, 15.05, 16.88]) {
    kit.box(fk, 0.11, wh, 0.17, mx, wcy, -12.03);
    kit.box('woodWarm', 0.03, wh - 0.1, 0.04, mx - 0.035, wcy, -11.94);
  }
  kit.box(fk, ww, 0.1, 0.17, wcx, 2.64, -12.03);
  kit.box('woodWarm', ww - 0.1, 0.03, 0.04, wcx, 2.64, -11.94);
  // 窗上小铜扣
  kit.sphere('brass', 0.035, 15.12, 2.46, -11.95, { ws: 8, hs: 6 });
  // 窗台板下小托架
  for (const bx of [12.2, 15.05, 17.9]) {
    kit.box('woodBeam', 0.08, 0.2, 0.26, bx, y0 - 0.16, -11.9);
  }

  // ---- 入口玻璃门 ----
  const d = R.door;
  const dcx = (d.x0 + d.x1) / 2;
  const dh = d.y1 - d.y0;
  // 门套
  kit.box(fk, 0.18, dh + 0.2, 0.24, d.x0 - 0.06, d.y0 + dh / 2 + 0.08, -11.97);
  kit.box(fk, 0.18, dh + 0.2, 0.24, d.x1 + 0.06, d.y0 + dh / 2 + 0.08, -11.97);
  kit.box(fk, d.x1 - d.x0 + 0.3, 0.2, 0.24, dcx, d.y1 + 0.1, -11.97);
  // 门楣上方亮子（木格，贴装于门楣上方的墙面）
  kit.box('winWarmDim', 2.5, 0.3, 0.05, dcx, d.y1 + 0.44, -11.955);
  for (let i = 0; i <= 8; i++) {
    kit.box(fk, 0.05, 0.32, 0.07, d.x0 + 0.15 + (i * 2.4) / 8, d.y1 + 0.44, -11.92);
  }
  kit.box(fk, 2.66, 0.07, 0.1, dcx, d.y1 + 0.61, -11.91);
  kit.box(fk, 2.66, 0.07, 0.1, dcx, d.y1 + 0.27, -11.91);

  // 左扇（关闭）x 20.62..21.95
  const lx = 20.62, lw = 1.33, lh = 2.82, ly = 0.2;
  const lk = kit.view(lx, ly, -12.12);
  lk.box('woodBeam', 0.11, lh, 0.07, 0.055, lh / 2, 0);
  lk.box('woodBeam', 0.11, lh, 0.07, lw - 0.055, lh / 2, 0);
  lk.box('woodBeam', lw, 0.12, 0.07, lw / 2, lh - 0.06, 0);
  lk.box('woodBeam', lw, 0.16, 0.07, lw / 2, 0.08, 0);
  lk.box('woodBeam', lw, 0.36, 0.07, lw / 2, 0.34, 0); // 下裙板
  lk.box('woodWarm', lw - 0.22, 0.2, 0.05, lw / 2, 0.34, 0.03);
  lk.box('woodBeam', lw, 0.1, 0.07, lw / 2, 1.02, 0); // 中横档
  lk.box('woodBeam', 0.07, 1.66, 0.07, lw / 2, 1.86, 0); // 竖棂
  addGlass(g, T, lw - 0.22, 1.66, lx + lw / 2, ly + 1.86, -12.13);
  // 拉手
  kit.rod('brass', [lx + lw - 0.16, ly + 1.15, -12.02], [lx + lw - 0.16, ly + 1.55, -12.02], 0.022, { seg: 6 });
  kit.rod('brass', [lx + 0.16, ly + 1.15, -12.02], [lx + 0.16, ly + 1.55, -12.02], 0.022, { seg: 6 });

  // 右扇（半开，向店内旋开）
  const hingeX = 23.3, hingeZ = -12.12, openAng = -0.62;
  const rk = kit.view(hingeX, ly, hingeZ, openAng);
  // 门扇局部 x ∈ [-1.33, 0]
  rk.box('woodBeam', 0.11, lh, 0.07, -0.055, lh / 2, 0);
  rk.box('woodBeam', 0.11, lh, 0.07, -lw + 0.055, lh / 2, 0);
  rk.box('woodBeam', lw, 0.12, 0.07, -lw / 2, lh - 0.06, 0);
  rk.box('woodBeam', lw, 0.16, 0.07, -lw / 2, 0.08, 0);
  rk.box('woodBeam', lw, 0.36, 0.07, -lw / 2, 0.34, 0);
  rk.box('woodWarm', lw - 0.22, 0.2, 0.05, -lw / 2, 0.34, 0.03);
  rk.box('woodBeam', lw, 0.1, 0.07, -lw / 2, 1.02, 0);
  rk.box('woodBeam', 0.07, 1.66, 0.07, -lw / 2, 1.86, 0);
  rk.rod('brass', [-0.16, 1.15, 0.07], [-0.16, 1.55, 0.07], 0.022, { seg: 6 });
  // 开启扇的玻璃（世界坐标，与门扇同角度）
  const ca = Math.cos(openAng), sa = Math.sin(openAng);
  const gcx = hingeX + (-lw / 2) * ca;
  const gcz = hingeZ - (-lw / 2) * sa;
  addGlass(g, T, lw - 0.22, 1.66, gcx, ly + 1.86, gcz, openAng);
  // 铰链
  for (const hy of [0.45, 1.5, 2.6]) {
    kit.cyl('brass', 0.028, 0.028, 0.14, 8, hingeX, ly + hy, -12.1);
  }

  // ---- 右侧窗（x=25 墙）----
  const sw = R.sideWindow;
  const scz = (sw.z0 + sw.z1) / 2, scy = (sw.y0 + sw.y1) / 2;
  const swW = sw.z1 - sw.z0, swH = sw.y1 - sw.y0;
  addGlass(g, T, swW, swH, 25.08, scy, scz, Math.PI / 2);
  addGlassShine(g, T, 0.22, swH * 0.85, 25.1, scy, scz - 0.8, 0.5, Math.PI / 2);
  // 窗框（朝向 +x）
  kit.box(fk, 0.2, 0.16, swW + 0.3, 25.03, sw.y1 + 0.08, scz);
  kit.box(fk, 0.26, 0.14, swW + 0.34, 25.06, sw.y0 - 0.04, scz);
  kit.box('woodBeamLight', 0.34, 0.05, swW + 0.4, 25.08, sw.y0 + 0.02, scz);
  kit.box(fk, 0.2, swH, 0.16, 25.03, scy, sw.z0 - 0.04);
  kit.box(fk, 0.2, swH, 0.16, 25.03, scy, sw.z1 + 0.04);
  for (const mz of [scz - 0.83, scz + 0.83]) kit.box(fk, 0.16, swH, 0.1, 25.05, scy, mz);
  kit.box(fk, 0.16, 0.09, swW, 25.05, scy + 0.42, scz);
}

// ---------- 招牌、暖帘、OPEN 牌、菜单牌 ----------
function buildSigns(kit, T) {
  const g = T.group;
  // 主招牌：廊顶上方大招牌
  const sx = 16.4, sy = 4.32, sz = -10.4;
  kit.box('woodNavy', 9.96, 1.46, 0.12, sx, sy, -10.41);
  // 边框
  kit.box('woodBeam', 10.16, 0.11, 0.16, sx, sy + 0.735, -10.34);
  kit.box('woodBeam', 10.16, 0.11, 0.16, sx, sy - 0.735, -10.34);
  kit.box('woodBeam', 0.12, 1.56, 0.16, sx - 5.02, sy, -10.34);
  kit.box('woodBeam', 0.12, 1.56, 0.16, sx + 5.02, sy, -10.34);
  // 顶部小檐（木制雨披）
  kit.box('woodBeam', 10.36, 0.07, 0.34, sx, sy + 0.84, -10.36, { rx: 0.14 });
  // 支撑立柱
  for (const px of [12.5, 20.3]) {
    kit.box('woodBeam', 0.11, 0.42, 0.11, px, 3.6, -10.44);
    kit.box('woodBeam', 0.4, 0.08, 0.1, px, 3.44, -10.44);
  }
  const signTex = mainSignTexture();
  textPlane(g, signTex, 9.82, 1.36, sx, sy, -10.342, { name: 'kofune:main-sign' });

  // 门边竖向小菜单牌（挂在窗与门之间的墙墩上）
  const mcTex = menuCardTexture();
  kit.box('woodBeam', 0.62, 0.8, 0.06, 19.65, 1.86, -11.97);
  textPlane(g, mcTex, 0.54, 0.68, 19.65, 1.86, -11.93, { name: 'kofune:menu-card' });

  // 暖帘（三片，挂于门楣）
  const panelW = 0.86, panelH = 0.52;
  const px0 = 21.95 - (panelW * 3 + 0.06) / 2 + panelW / 2;
  for (let i = 0; i < 3; i++) {
    const tex = norenTexture(i);
    const geo = new THREE.PlaneGeometry(panelW, panelH);
    geo.translate(0, -panelH / 2, 0);
    const mat = new THREE.MeshToonMaterial({ map: tex, side: THREE.DoubleSide, transparent: false });
    const mesh = new THREE.Mesh(geo, mat);
    const topY = 3.0;
    mesh.position.set(px0 + i * (panelW + 0.03), topY, -11.94);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noOutline = true;
    mesh.name = 'kofune:noren';
    g.add(mesh);
    const phase = i * 0.9;
    T.anim.push((t) => {
      mesh.rotation.x = -0.05 + Math.sin(t * 1.7 + phase) * 0.07;
      mesh.rotation.z = Math.sin(t * 1.1 + phase) * 0.025;
    });
  }
  kit.rod('bamboo', [20.52, 3.03, -11.94], [23.38, 3.03, -11.94], 0.035, { seg: 8 });
  kit.cyl('woodBeam', 0.12, 0.12, 0.1, 8, 20.5, 3.03, -11.94, { rz: Math.PI / 2 });
  kit.cyl('woodBeam', 0.12, 0.12, 0.1, 8, 23.4, 3.03, -11.94, { rz: Math.PI / 2 });

  // 悬挂 OPEN 木牌（前廊梁下，随风轻摆）
  const openTex = openSignTexture();
  const piv = new THREE.Group();
  piv.position.set(19.95, 3.07, -10.32);
  g.add(piv);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.05), toon(0x4a2f22));
  board.position.set(0, -0.42, 0);
  board.castShadow = true;
  piv.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.3), new THREE.MeshBasicMaterial({ map: openTex, toneMapped: false }));
  face.position.set(0, -0.42, 0.028);
  face.userData.noOutline = true;
  face.userData.noReflect = true;
  piv.add(face);
  const chainMat = toon(0x2a2d34);
  for (const s of [-1, 1]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 5), chainMat);
    chain.position.set(s * 0.24, -0.125, 0);
    piv.add(chain);
  }
  T.anim.push((t) => {
    piv.rotation.z = Math.sin(t * 1.9 + 0.7) * 0.075;
    piv.rotation.x = Math.sin(t * 1.3) * 0.04;
  });

  // 门边小木牌「営業中」+ 风铃
  // 风铃挂在右前柱附近廊梁下
  const windPiv = new THREE.Group();
  windPiv.position.set(24.2, 3.02, -10.42);
  g.add(windPiv);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4), toon(0x6b5a44));
  str.position.y = -0.15;
  windPiv.add(str);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), T.glass);
  bell.scale.y = 1.05;
  bell.position.y = -0.33;
  bell.userData.noOutline = true;
  bell.userData.noReflect = true;
  bell.renderOrder = 6;
  windPiv.add(bell);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), toon(0xdfe7ee));
  clapper.position.y = -0.39;
  windPiv.add(clapper);
  // 短冊（纸签）
  const tanGeo = new THREE.PlaneGeometry(0.085, 0.3);
  tanGeo.translate(0, -0.15, 0);
  const tanPiv = new THREE.Group();
  tanPiv.position.set(0, -0.43, 0);
  const tanMat = new THREE.MeshToonMaterial({ color: 0xf6ecd2, side: THREE.DoubleSide, emissive: 0x332a18 });
  const tan = new THREE.Mesh(tanGeo, tanMat);
  tan.castShadow = false;
  tanPiv.add(tan);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), new THREE.MeshBasicMaterial({ color: 0xd8482f, side: THREE.DoubleSide }));
  stripe.position.set(0, -0.2, 0.002);
  tanPiv.add(stripe);
  windPiv.add(tanPiv);
  T.anim.push((t) => {
    windPiv.rotation.z = Math.sin(t * 1.5 + 0.4) * 0.09;
    windPiv.rotation.x = Math.sin(t * 1.1 + 1.2) * 0.05;
    tanPiv.rotation.z = Math.sin(t * 2.3 + 0.8) * 0.32;
    tanPiv.rotation.x = Math.sin(t * 1.9 + 0.3) * 0.16;
  });
}

// ---------- 壁灯、花箱、盆栽、煤气罐、啤酒箱、AC ----------
function addWallLantern(kit, T, x, y, z, ry = 0) {
  const k = kit.view(x, y, z, ry);
  // 支架
  k.rod('metalDark', [0, 0.32, 0], [0, 0.32, 0.32], 0.026, { seg: 6 });
  k.rod('metalDark', [0, 0.12, 0.02], [0, 0.32, 0.24], 0.02, { seg: 6 });
  k.cyl('metalDark', 0.05, 0.05, 0.08, 8, 0, 0.32, 0.09, { rx: Math.PI / 2 });
  // 吊链
  k.cyl('metalDark', 0.014, 0.014, 0.14, 5, 0, 0.24, 0.32);
  // 灯帽
  k.cone('metalDark', 0.16, 0.12, 8, 0, 0.12, 0.32);
  k.cyl('brass', 0.03, 0.03, 0.06, 6, 0, 0.2, 0.32);
  // 灯体（暖光）
  k.box('glowWarm', 0.17, 0.24, 0.17, 0, -0.05, 0.32);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box('metalDark', 0.03, 0.27, 0.03, sx * 0.095, -0.05, 0.32 + sz * 0.095);
  }
  k.box('metalDark', 0.2, 0.035, 0.2, 0, 0.075, 0.32);
  k.box('metalDark', 0.22, 0.045, 0.22, 0, -0.2, 0.32);
  k.box('brass', 0.09, 0.09, 0.09, 0, -0.15, 0.32);
}

function addPottedPlant(kit, r, x, y, z, opts = {}) {
  const s = opts.scale ?? 1;
  const pot = opts.pot || 'terracotta';
  // 花盆
  kit.cyl(pot, 0.2 * s, 0.15 * s, 0.34 * s, 10, x, y + 0.17 * s, z);
  kit.cyl(pot, 0.22 * s, 0.22 * s, 0.06 * s, 10, x, y + 0.34 * s, z);
  kit.cyl('woodBeam', 0.19 * s, 0.19 * s, 0.03 * s, 10, x, y + 0.36 * s, z);
  // 植株团
  const n = opts.blobs ?? 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.8;
    const rad = range(r, 0.1, 0.26) * s;
    const key = i % 3 === 0 ? 'leafBright' : i % 3 === 1 ? 'leafMid' : 'leafDeep';
    kit.ico(key, range(r, 0.16, 0.25) * s, 0, x + Math.cos(a) * rad, y + (0.48 + r() * 0.26) * s, z + Math.sin(a) * rad, {
      sy: 0.82,
      ry: r() * TAU,
    });
  }
  kit.ico('leafMid', 0.24 * s, 0, x, y + 0.58 * s, z, { sy: 0.85 });
  // 小花
  if (opts.flowers !== false) {
    const cols = ['flowerYellow', 'hydraPink', 'flowerRed', 'hydraBlue2'];
    for (let i = 0; i < 5; i++) {
      const a = r() * TAU;
      const rad = range(r, 0.08, 0.24) * s;
      kit.ico(cols[(i + ((r() * 4) | 0)) % cols.length], range(r, 0.045, 0.07) * s, 0, x + Math.cos(a) * rad, y + (0.62 + r() * 0.2) * s, z + Math.sin(a) * rad);
    }
  }
}

function buildProps(kit, T) {
  const g = T.group;
  const r = rng(9301);
  // 门旁壁灯 ×2
  addWallLantern(kit, T, 19.68, 2.75, -11.98, 0);
  addWallLantern(kit, T, 24.22, 2.72, -11.98, 0);
  // 橱窗下花箱
  kit.box('woodDark', 3.1, 0.26, 0.32, 15.1, 0.64, -11.82, { uv: [1.8, 0.2] });
  kit.box('woodBeam', 3.2, 0.05, 0.36, 15.1, 0.78, -11.82);
  kit.box('woodBeam', 3.14, 0.05, 0.06, 15.1, 0.52, -11.66);
  for (const bx of [13.9, 16.3]) kit.box('woodBeam', 0.08, 0.18, 0.24, bx, 0.43, -11.82);
  kit.box('woodBeam', 2.9, 0.03, 0.24, 15.1, 0.785, -11.82);
  for (let i = 0; i < 11; i++) {
    const fx = 13.75 + i * 0.27;
    kit.ico(i % 3 === 0 ? 'leafBright' : i % 3 === 1 ? 'leafMid' : 'leafDeep', range(r, 0.16, 0.23), 0, fx, 0.9 + r() * 0.06, -11.85 + (r() - 0.5) * 0.1, { sy: 0.72, ry: r() * TAU });
    if (i % 2 === 0) {
      const ck = ['flowerRed', 'flowerYellow', 'hydraPink', 'hydraBlue2'][i % 4];
      kit.ico(ck, 0.06, 0, fx + (r() - 0.5) * 0.1, 1.05 + r() * 0.08, -11.74 + r() * 0.08);
    }
  }
  // 门口盆栽
  addPottedPlant(kit, r, 20.0, 0, -11.42, { scale: 0.92, flowers: true });
  addPottedPlant(kit, r, 24.5, 0, -11.42, { scale: 1.08, flowers: true });
  addPottedPlant(kit, r, 10.42, 0, -11.72, { scale: 0.8, pot: 'stoneCarved', flowers: false });
  // 门右侧伞架（小木桶 + 和伞）
  kit.cyl('woodDark', 0.18, 0.16, 0.42, 10, 19.95, 0.21, -11.62);
  kit.cyl('metalSteel', 0.19, 0.19, 0.04, 10, 19.95, 0.42, -11.62);
  kit.rod('woodBeam', [19.92, 0.12, -11.62], [19.78, 1.05, -11.55], 0.022, { seg: 6 });
  kit.rod('woodWarm', [19.98, 0.12, -11.6], [20.08, 0.98, -11.5], 0.028, { seg: 6 });
  kit.cone('woodRed', 0.08, 0.7, 8, 19.8, 0.72, -11.55, { rz: 0.16, rx: -0.05 });

  // 啤酒箱（右墙前角）
  const crate = (x, y, z, w, h, d, key, bottles = 0) => {
    kit.box(key, w, h, d, x, y + h / 2, z);
    // 箱口深色
    kit.box(key === 'plasticYellow' ? 'woodBeam' : 'plasticBlue', w - 0.06, 0.03, d - 0.06, x, y + h - 0.01, z);
    for (let i = 0; i < bottles; i++) {
      const bx = x - w / 2 + 0.09 + (i % 4) * ((w - 0.18) / 3);
      const bz = z - d / 2 + 0.09 + Math.floor(i / 4) * ((d - 0.18) / 2);
      kit.cyl(i % 3 === 0 ? 'woodGreen' : 'woodBeam', 0.036, 0.045, 0.22, 6, bx, y + h + 0.1, bz);
      kit.cyl('brass', 0.02, 0.02, 0.035, 6, bx, y + h + 0.23, bz);
    }
  };
  crate(25.52, 0, -13.25, 0.5, 0.3, 0.36, 'plasticYellow', 8);
  crate(25.52, 0, -13.68, 0.5, 0.3, 0.36, 'plasticBlue', 8);
  crate(25.52, 0.3, -13.45, 0.5, 0.3, 0.36, 'plasticYellow', 8);
  // 煤气罐 ×2（右墙后段）
  for (const [gz, gx] of [[-21.25, 25.42], [-21.82, 25.46]]) {
    kit.cyl('metalSteel', 0.17, 0.17, 0.86, 12, gx, 0.45, gz);
    kit.sphere('metalSteel', 0.17, gx, 0.88, gz, { ws: 12, hs: 6, sy: 0.62 });
    kit.cyl('metalSteel', 0.09, 0.11, 0.16, 10, gx, 1.01, gz);
    kit.cyl('metalDark', 0.11, 0.11, 0.05, 10, gx, 0.94, gz);
    kit.cyl('brass', 0.045, 0.045, 0.1, 8, gx, 1.13, gz);
    kit.torus('metalDark', 0.095, 0.018, gx, 1.19, gz, { rx: Math.PI / 2 });
    kit.rod('metalRust', [gx - 0.05, 1.02, gz], [gx - 0.32, 0.95, gz + 0.1], 0.018, { seg: 5 });
    kit.box('metalDark', 0.04, 0.16, 0.24, gx + 0.11, 0.2, gz);
  }
  // 壁挂空调外机（侧窗下方）
  {
    const ax = 25.3, ay = 0.32, az = -16.6;
    kit.box('plasticWhite', 0.3, 0.6, 0.88, ax, ay + 0.3, az);
    kit.box('concreteShade', 0.3, 0.07, 0.86, ax, ay - 0.03, az);
    // 风扇格栅
    kit.cyl('concreteShade', 0.225, 0.225, 0.035, 16, ax + 0.16, ay + 0.32, az + 0.13, { rz: Math.PI / 2 });
    kit.cyl('winDark', 0.19, 0.19, 0.04, 16, ax + 0.168, ay + 0.32, az + 0.13, { rz: Math.PI / 2 });
    for (let i = 0; i < 4; i++) {
      kit.box('metalSteel', 0.02, 0.034, 0.4, ax + 0.195, ay + 0.32, az + 0.13, { rx: (i * Math.PI) / 4 });
    }
    kit.cyl('metalSteel', 0.055, 0.055, 0.035, 10, ax + 0.197, ay + 0.32, az + 0.13, { rz: Math.PI / 2 });
    for (let i = 0; i < 5; i++) kit.box('concreteShade', 0.02, 0.03, 0.68, ax + 0.155, ay + 0.12 + i * 0.09, az - 0.12);
    // 管线
    kit.rod('plasticGrey', [ax - 0.05, ay + 0.56, az - 0.3], [ax - 0.24, ay + 1.25, az - 0.3], 0.035, { seg: 6 });
    kit.rod('plasticGrey', [ax - 0.05, ay + 0.56, az - 0.36], [ax - 0.26, ay + 1.1, az - 0.36], 0.022, { seg: 6 });
    kit.box('metalRust', 0.14, 0.1, 0.2, ax - 0.06, 0, az - 0.28);
  }
  // 右墙雨水管
  kit.rod('metalRust', [25.06, 0.05, -12.08], [25.06, 3.75, -12.08], 0.055, { seg: 8 });
  kit.rod('metalRust', [25.06, 3.75, -12.08], [24.6, 3.86, -11.6], 0.055, { seg: 8 });
  for (const y of [0.6, 1.8, 3.0]) kit.box('metalRust', 0.1, 0.05, 0.2, 25.0, y, -12.08);
  // 左侧檐沟落水管
  kit.rod('metalRust', [9.93, 0.05, -12.1], [9.93, 3.72, -12.1], 0.05, { seg: 8 });

  // 檐下小壁灯（左橱窗边）
  addWallLantern(kit, T, 11.2, 2.7, -11.98, 0.0);

  // 暖色点光源（廊下）
  const pl = new THREE.PointLight(0xffc27a, 9, 8, 2);
  pl.position.set(17.4, 2.85, -11.15);
  pl.castShadow = false;
  g.add(pl);
}

// ---------- 黑板立牌（A 字架） ----------
function buildChalkboard(kit, T) {
  const g = T.group;
  const { x, z, rotY } = R.chalkboard;
  const k = kit.view(x, 0, z, rotY);
  const bw = 0.78, bh = 1.1, tilt = 0.16;
  // 前后板
  for (const s of [1, -1]) {
    // 以底边为基准的板面：局部平面朝 +z，向后仰
    const kk = k.view(0, 0.085, s * 0.22, s > 0 ? 0 : Math.PI).view(0, 0, 0, 0, -tilt, 0);
    // 外框
    const fr = 0.07;
    kk.box('woodBeam', bw + fr * 2, fr, 0.055, 0, bh - fr / 2, 0);
    kk.box('woodBeam', bw + fr * 2, fr, 0.055, 0, fr / 2, 0);
    kk.box('woodBeam', fr, bh, 0.055, -bw / 2 - fr / 2, bh / 2, 0);
    kk.box('woodBeam', fr, bh, 0.055, bw / 2 + fr / 2, bh / 2, 0);
    // 板芯
    kk.box(s > 0 ? 'woodBlack' : 'winDark', bw, bh - 0.01, 0.03, 0, bh / 2, -0.012);
    // 腿（延伸至地面）
    kk.box('woodBeam', 0.07, 0.14, 0.05, -bw / 2 - fr / 2, -0.02, 0.0);
    kk.box('woodBeam', 0.07, 0.14, 0.05, bw / 2 + fr / 2, -0.02, 0.0);
    if (s > 0) {
      // 粉笔槽
      kk.box('woodBeamLight', bw + 0.1, 0.045, 0.11, 0, 0.03, 0.065);
      kk.cyl('paper', 0.014, 0.014, 0.16, 5, -0.2, 0.066, 0.07, { rz: Math.PI / 2 });
      kk.cyl('flowerYellow', 0.014, 0.014, 0.12, 5, -0.02, 0.066, 0.07, { rz: Math.PI / 2 });
      kk.box('woodMid', 0.16, 0.045, 0.055, 0.22, 0.074, 0.07);
    }
  }
  // 顶部铰链横杆
  k.box('woodBeam', bw + 0.16, 0.07, 0.1, 0, 1.155, 0);
  k.cyl('metalDark', 0.025, 0.025, 0.12, 6, -0.32, 1.155, 0.05, { rz: Math.PI / 2 });

  // 正面粉笔字贴片（世界坐标/局部变换）
  const faceK = k.view(0, 0.085, 0.22, 0, -tilt, 0);
  const wp = faceK.worldPoint(0, bh / 2, 0.006);
  const tex = chalkTexture();
  const m = textPlane(g, tex, bw - 0.01, bh - 0.01, wp.x, wp.y, wp.z, { name: 'kofune:chalkboard' });
  m.rotation.order = 'YXZ';
  m.rotation.y = rotY;
  m.rotation.x = -tilt;
}

// ---------- 脚踏车 ----------
function buildBicycle(kit, T) {
  const { x, z, rotY } = R.bicycle;
  const k = kit.view(x, 0, z, rotY);
  const wy = 0.345, wr = 0.3, fx = 0.58, rx = -0.58;
  const wheel = (cx) => {
    k.torus('tire', wr, 0.036, cx, wy, 0, { rs: 8, ts: 28 });
    k.torus('metalSteel', wr - 0.04, 0.016, cx, wy, 0, { rs: 6, ts: 26 });
    k.cyl('metalSteel', 0.032, 0.032, 0.11, 8, cx, wy, 0, { rx: Math.PI / 2 });
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14;
      k.rod('metalSteel', [cx, wy, (i % 2 ? 1 : -1) * 0.03], [cx + Math.cos(a) * (wr - 0.045), wy + Math.sin(a) * (wr - 0.045), 0], 0.0052, { seg: 4 });
    }
  };
  wheel(fx);
  wheel(rx);
  // 挡泥板（浅蓝）
  const fender = (cx, arc, rot) => {
    k.torus('bikeBlue', wr + 0.035, 0.03, cx, wy, 0, { rs: 5, ts: 20, arc, rz: rot });
  };
  fender(fx, 2.15, 0.42);
  fender(rx, 2.5, 0.28);
  // 挡泥板支撑
  for (const [ax, cx] of [[fx, fx - 0.32], [rx, rx + 0.34]]) {
    k.rod('metalSteel', [cx, wy, 0.045], [cx + (ax - cx) * 1.0, wy + 0.3, 0.055], 0.008, { seg: 4 });
    k.rod('metalSteel', [cx, wy, -0.045], [cx + (ax - cx) * 1.0, wy + 0.3, -0.055], 0.008, { seg: 4 });
  }
  // 车架（奶油白低跨通勤车）
  const bb = [-0.08, 0.31, 0]; // 五通
  const headB = [0.4, 0.62, 0];
  const headT = [0.355, 0.99, 0];
  const seatT = [-0.22, 0.84, 0];
  // 后下叉 / 后上叉
  for (const s of [-1, 1]) {
    k.rod('bikeCream', [rx, wy, s * 0.055], [bb[0], bb[1], s * 0.04], 0.018, { seg: 6 });
    k.rod('bikeCream', [rx, wy, s * 0.055], [seatT[0], seatT[1] - 0.12, s * 0.03], 0.016, { seg: 6 });
    // 前叉
    k.rod('bikeCream', [0.39, 0.68, s * 0.045], [fx, wy, s * 0.05], 0.019, { seg: 6 });
  }
  // 立管、弯梁下管、上管
  k.rod('bikeCream', [bb[0], bb[1], 0], [seatT[0], seatT[1], 0], 0.026, { seg: 8 });
  k.rod('bikeCream', [headB[0], headB[1], 0], [0.2, 0.4, 0], 0.028, { seg: 8 });
  k.rod('bikeCream', [0.2, 0.4, 0], [bb[0], bb[1], 0], 0.028, { seg: 8 });
  k.rod('bikeCream', [headT[0] - 0.03, 0.85, 0], [0.02, 0.66, 0], 0.024, { seg: 8 });
  k.rod('bikeCream', [0.02, 0.66, 0], [seatT[0] + 0.02, 0.7, 0], 0.024, { seg: 8 });
  // 头管
  k.rod('metalSteel', [headB[0], headB[1] - 0.05, 0], [headT[0], headT[1] + 0.02, 0], 0.034, { seg: 8 });
  // 座管 + 车座
  k.rod('metalSteel', [seatT[0], seatT[1] - 0.02, 0], [seatT[0] - 0.02, 1.0, 0], 0.02, { seg: 6 });
  k.box('woodBeam', 0.28, 0.06, 0.15, -0.25, 1.03, 0);
  k.sphere('woodBeam', 0.1, -0.23, 1.04, 0, { sx: 1.35, sy: 0.45, sz: 1.05, ws: 10, hs: 6 });
  k.cyl('metalSteel', 0.03, 0.03, 0.07, 6, -0.36, 1.0, 0.05);
  k.cyl('metalSteel', 0.03, 0.03, 0.07, 6, -0.36, 1.0, -0.05);
  // 车把
  k.rod('metalSteel', [headT[0], headT[1], 0], [0.33, 1.13, 0], 0.02, { seg: 6 });
  k.tube('chrome', [[0.2, 1.11, -0.28], [0.3, 1.13, -0.25], [0.345, 1.13, 0], [0.3, 1.13, 0.25], [0.2, 1.11, 0.28]], 0.018, { seg: 14, radial: 6 });
  k.rod('tire', [0.24, 1.11, -0.26], [0.16, 1.1, -0.28], 0.028, { seg: 8 });
  k.rod('tire', [0.24, 1.11, 0.26], [0.16, 1.1, 0.28], 0.028, { seg: 8 });
  // 刹车把
  k.tube('metalSteel', [[0.22, 1.1, -0.27], [0.26, 1.06, -0.25], [0.32, 1.07, -0.2]], 0.011, { seg: 8, radial: 5 });
  // 车铃
  k.sphere('brass', 0.048, 0.34, 1.18, 0.13, { ws: 10, hs: 8 });
  k.cyl('metalSteel', 0.015, 0.015, 0.06, 5, 0.34, 1.145, 0.13);
  k.box('brass', 0.05, 0.016, 0.03, 0.29, 1.18, 0.14);
  // 前灯
  k.cyl('bikeCream', 0.05, 0.06, 0.11, 10, 0.45, 0.66, 0, { rz: Math.PI / 2 });
  k.cyl('glowWarm', 0.045, 0.045, 0.02, 10, 0.508, 0.66, 0, { rz: Math.PI / 2 });
  // 链罩（浅蓝）+ 曲柄踏板
  k.box('bikeBlue', 0.5, 0.11, 0.035, -0.32, 0.345, 0.07);
  k.cyl('bikeBlue', 0.085, 0.085, 0.035, 12, bb[0], bb[1], 0.07, { rx: Math.PI / 2 });
  k.cyl('bikeBlue', 0.07, 0.07, 0.035, 12, rx, wy, 0.07, { rx: Math.PI / 2 });
  k.rod('metalSteel', [bb[0], bb[1], 0.095], [bb[0] + 0.07, bb[1] - 0.14, 0.11], 0.014, { seg: 6 });
  k.box('tire', 0.1, 0.028, 0.07, bb[0] + 0.08, bb[1] - 0.16, 0.14);
  k.rod('metalSteel', [bb[0], bb[1], -0.075], [bb[0] - 0.07, bb[1] + 0.14, -0.1], 0.014, { seg: 6 });
  k.box('tire', 0.1, 0.028, 0.07, bb[0] - 0.08, bb[1] + 0.16, -0.13);
  // 后货架
  k.box('metalSteel', 0.44, 0.028, 0.2, -0.66, 0.745, 0);
  for (const s of [-1, 1]) {
    k.rod('metalSteel', [-0.45, 0.745, s * 0.085], [-0.88, 0.745, s * 0.085], 0.012, { seg: 5 });
    k.rod('metalSteel', [-0.84, 0.74, s * 0.085], [rx, wy, s * 0.06], 0.012, { seg: 5 });
    k.rod('chrome', [-0.5, 0.75, s * 0.095], [-0.92, 0.75, s * 0.095], 0.011, { seg: 5 });
  }
  k.rod('metalSteel', [-0.5, 0.735, 0.08], [-0.5, 0.71, 0.06], 0.01, { seg: 5 });
  // 脚撑
  k.rod('metalSteel', [-0.32, 0.3, 0.06], [-0.44, 0.012, 0.2], 0.016, { seg: 6 });
  k.box('metalSteel', 0.09, 0.02, 0.05, -0.44, 0.014, 0.2);
  k.rod('metalSteel', [-0.32, 0.3, 0.06], [-0.33, 0.34, 0.075], 0.022, { seg: 5 });

  // ---- 前车筐 ----
  const bx = 0.78, by0 = 0.74, by1 = 1.02, bz = 0.18, bwid = 0.34;
  // 底框
  k.box('metalSteel', bwid, 0.022, bz * 2, bx, by0, 0);
  // 横向细丝
  for (let i = 0; i < 6; i++) {
    k.rod('metalSteel', [bx - bwid / 2 + 0.02, by0 + 0.012, -bz + 0.035 + i * 0.062], [bx + bwid / 2 - 0.02, by0 + 0.012, -bz + 0.035 + i * 0.062], 0.006, { seg: 4 });
  }
  // 四角立柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.rod('metalSteel', [bx + sx * bwid / 2, by0, sz * bz], [bx + sx * (bwid / 2 + 0.03), by1, sz * bz], 0.012, { seg: 5 });
  }
  // 上下框线
  for (const yy of [by0 + 0.02, by0 + 0.15, by1]) {
    const ex = bwid / 2 + (yy > by0 + 0.5 ? 0.025 : 0);
    for (const sz of [-1, 1]) k.rod('metalSteel', [bx - ex, yy, sz * bz], [bx + ex, yy, sz * bz], 0.011, { seg: 5 });
    for (const sx of [-1, 1]) k.rod('metalSteel', [bx + sx * ex, yy, -bz], [bx + sx * ex, yy, bz], 0.011, { seg: 5 });
  }
  // 侧面与前面竖丝
  for (let i = 1; i < 7; i++) {
    const zz = -bz + (i * 2 * bz) / 7;
    for (const sx of [-1, 1]) k.rod('metalSteel', [bx + sx * bwid / 2, by0, zz], [bx + sx * (bwid / 2 + 0.03), by1, zz], 0.006, { seg: 4 });
  }
  for (let i = 1; i < 5; i++) {
    const xx = bx - bwid / 2 + (i * bwid) / 5;
    for (const sz of [-1, 1]) k.rod('metalSteel', [xx, by0, sz * bz], [xx, by1, sz * bz], 0.006, { seg: 4 });
  }
  // 车筐支架
  k.rod('metalSteel', [0.56, 0.775, 0.05], [0.66, 0.74, 0.08], 0.012, { seg: 5 });
  k.rod('metalSteel', [0.56, 0.775, -0.05], [0.66, 0.74, -0.08], 0.012, { seg: 5 });
  k.rod('metalSteel', [0.42, 0.72, 0], [0.63, 0.78, 0], 0.012, { seg: 5 });

  // ---- 车筐里的布袋（米色格子，露出一角） ----
  const bagMat = T.mats.bagCloth;
  const bagGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3, 2, 2, 2);
  // 让布袋略微鼓起
  const bp = bagGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const px = bp.getX(i), py = bp.getY(i), pz = bp.getZ(i);
    const bulge = 1 + 0.12 * Math.cos((px / 0.15) * 1.2) * Math.cos((pz / 0.15) * 1.2);
    bp.setXYZ(i, px * bulge, py + (py > 0 ? 0.02 : 0), pz * bulge);
  }
  bagGeo.computeVertexNormals();
  const bag = new THREE.Mesh(bagGeo, bagMat);
  const bwp = k.worldPoint(bx + 0.01, 0.985, 0);
  bag.position.copy(bwp);
  bag.rotation.y = rotY + 0.15;
  bag.rotation.z = -0.06;
  bag.castShadow = true;
  bag.receiveShadow = true;
  T.group.add(bag);
  // 袋口打结与垂出的一角（同样单独成网格，使用世界坐标）
  const k2 = kit.view(x, 0, z, rotY);
  k2.box('bagCloth', 0.32, 0.09, 0.32, bx + 0.01, 1.145, 0.01, { rz: 0.05 });
  k2.ico('bagCloth', 0.075, 1, bx + 0.08, 1.2, 0.04, { sy: 0.8, sz: 1.1 });
  // 布角搭在前筐边
  k2.box('bagCloth', 0.14, 0.19, 0.035, bx + 0.17, 1.005, 0.1, { rz: -0.34, ry: 0.2 });
  k2.box('bagCloth', 0.12, 0.16, 0.03, bx + 0.17, 1.02, -0.12, { rz: -0.28, ry: -0.25 });
  // 袋身外侧（正面可见）
  k2.box('bagCloth', 0.33, 0.29, 0.03, bx + 0.02, 0.985, 0.17, { ry: 0.0 });
  k2.box('bagCloth', 0.335, 0.29, 0.03, bx + 0.02, 0.985, -0.17, { ry: 0.0 });
}

// ---------- 入口 ----------
export function buildRestaurant(kit, ctx) {
  const T = ctx.town;
  // 壳体、地板、天花板
  buildShell(kit, T);
  buildInteriorPanels(kit);
  // 屋顶与山墙
  buildRoof(kit);
  // 廊檐
  buildPorch(kit);
  // 遮阳篷
  buildAwning(kit, T);
  // 门窗玻璃
  buildOpenings(kit, T);
  // 招牌与布帘
  buildSigns(kit, T);
  // 壁灯、花箱、杂物
  buildProps(kit, T);
  // 黑板立牌
  buildChalkboard(kit, T);
  // 脚踏车
  buildBicycle(kit, T);
}
