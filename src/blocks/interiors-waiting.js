// 区块 E：日都港フェリー待合所 室内陈设
// 室内范围 x -20.5..-1.5, z -12.0..-1.1，地板顶 y=0.2，吊顶 y=3.7；正面窗 z=-0.5，右侧窗 x=-1。
import * as THREE from 'three';
import { WAITING } from '../core/constants.js';
import {
  box,
  cyl,
  sphere,
  torus,
  rod,
  mesh,
  group,
  roundedBox,
  plane,
  canvasTexture,
  rng,
  TAU,
  lerp,
  JP_SANS,
  JP_SERIF,
  JP_DISPLAY,
  signBoard,
  mergeGeo,
  xform,
  fillNoise,
  tube,
} from '../core/utils.js';
import { toon } from '../core/materials.js';
import {
  FLOOR,
  frac,
  pushBox,
  pushCyl,
  pushSphere,
  pushTorus,
  pushGeom,
  merged,
  paperMat,
  emitMat,
  textPlateMat,
  handText,
  rr,
  makePlant,
  makePoster,
  makeClock,
  makePendant,
  makeSteam,
  makeCardboardBox,
} from './interiors-common.js';

const CEIL = WAITING.ceilingY; // 3.7
const BACK = WAITING.interior.minZ; // -12.0 墙内表面
const LEFT = WAITING.interior.minX; // -20.5
const RIGHT = WAITING.interior.maxX; // -1.5
const LZ = BACK + 0.03; // 内衬前表面 -11.97

// ============================================================================
// 画布纹理
// ============================================================================
function drawFerryIcon(c, cx, cy, s, color = '#1f5fa8', accent = '#d94a34') {
  c.save();
  c.translate(cx, cy);
  c.scale(s, s);
  // 船体
  c.fillStyle = '#ffffff';
  c.strokeStyle = color;
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(-78, -6);
  c.lineTo(78, -6);
  c.lineTo(58, 26);
  c.lineTo(-62, 26);
  c.closePath();
  c.fill();
  c.stroke();
  // 蓝条
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-70, 6);
  c.lineTo(71, 6);
  c.lineTo(64, 15);
  c.lineTo(-67, 15);
  c.closePath();
  c.fill();
  // 舱室
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.roundRect(-46, -38, 76, 33, 6);
  c.fill();
  c.stroke();
  // 烟囱
  c.fillStyle = accent;
  c.beginPath();
  c.roundRect(8, -54, 18, 20, 3);
  c.fill();
  c.fillStyle = '#2a2f3a';
  c.fillRect(6, -58, 22, 6);
  // 舷窗
  c.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.arc(-34 + i * 14, -21, 4.2, 0, TAU);
    c.fill();
  }
  // 波浪
  c.strokeStyle = color;
  c.lineWidth = 4.5;
  c.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    c.beginPath();
    for (let x = -88; x <= 88; x += 4) {
      const y = 38 + k * 12 + Math.sin(x * 0.09 + k * 1.7) * 4;
      if (x === -88) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  c.restore();
}

function makeTimetableTex() {
  return canvasTexture(1536, 600, (c, w, h) => {
    const r = rng(2024);
    // 纸底
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#fdf9ec');
    gr.addColorStop(0.6, '#f8f1de');
    gr.addColorStop(1, '#eee3c8');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 50 + r() * 160;
      const rg = c.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, r() > 0.5 ? 'rgba(255,255,250,0.12)' : 'rgba(150,118,66,0.06)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    fillNoise(c, w, h, r, { alpha: 0.05, light: false, count: 2600, size: 1.6 });
    // 折痕
    c.strokeStyle = 'rgba(120,95,60,0.12)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, h * 0.5);
    c.lineTo(w, h * 0.5);
    c.stroke();
    // 手绘边框
    c.strokeStyle = '#1f3a66';
    c.lineWidth = 6;
    c.lineJoin = 'round';
    rr(c, 22, 22, w - 44, h - 44, 16);
    c.stroke();
    c.lineWidth = 2.5;
    c.strokeStyle = 'rgba(31,58,102,0.55)';
    rr(c, 36, 36, w - 72, h - 72, 10);
    c.stroke();

    // 标题荧光笔底色
    c.fillStyle = 'rgba(255,206,86,0.62)';
    rr(c, 468, 98, 600, 38, 12);
    c.fill();
    // 标题
    handText(c, '定期船時刻表', 768, 86, {
      size: 88,
      weight: '800',
      font: JP_DISPLAY,
      color: '#17325e',
      align: 'center',
      seed: 11,
      jitter: 3,
      rot: 0.02,
      spacing: 6,
    });
    // 标题下的手绘波浪线
    c.strokeStyle = '#d0492f';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    for (let x = 505; x <= 1035; x += 6) {
      const y = 144 + Math.sin(x * 0.055) * 4;
      if (x === 505) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();

    // 左侧小渡轮
    drawFerryIcon(c, 168, 94, 0.95);
    // 右侧「毎日運航」红印章
    c.save();
    c.translate(1372, 90);
    c.rotate(-0.14);
    c.strokeStyle = '#c63a2b';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(0, 0, 64, 0, TAU);
    c.stroke();
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 53, 0, TAU);
    c.stroke();
    c.fillStyle = '#c63a2b';
    c.font = `800 34px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('毎日', 0, -17);
    c.fillText('運航', 0, 21);
    c.restore();

    // 区间带
    c.fillStyle = '#1f4a86';
    rr(c, 388, 168, 760, 54, 26);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.14)';
    rr(c, 398, 173, 740, 16, 8);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = `800 39px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('和歌山市加太 ↔ 日都ヶ島', 768, 197);

    // 两列表头
    const colL = 84;
    const colR = 812;
    const colW = 640;
    c.fillStyle = '#1f5fa8';
    rr(c, colL + colW / 2 - 156, 244, 312, 52, 26);
    c.fill();
    c.fillStyle = '#cf4f2e';
    rr(c, colR + colW / 2 - 170, 244, 340, 52, 26);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = `800 40px ${JP_SANS}`;
    c.textAlign = 'center';
    c.fillText('加太発', colL + colW / 2, 272);
    c.fillText('日都ヶ島発', colR + colW / 2, 272);

    // 中央虚线
    c.save();
    c.strokeStyle = 'rgba(31,58,102,0.4)';
    c.lineWidth = 3;
    c.setLineDash([4, 12]);
    c.beginPath();
    c.moveTo(768, 306);
    c.lineTo(768, 552);
    c.stroke();
    c.restore();

    const timesL = ['7:20', '9:10', '11:30', '13:40', '15:25', '17:05'];
    const timesR = ['8:05', '9:55', '12:15', '14:25', '16:10', '17:50'];
    const drawCol = (x0, times, dest, accent, seed) => {
      const rc = rng(seed);
      times.forEach((tm, i) => {
        const yc = 322 + i * 46;
        if (i % 2 === 1) {
          c.fillStyle = 'rgba(255,214,110,0.24)';
          rr(c, x0 + 6, yc - 22, colW - 12, 44, 8);
          c.fill();
        }
        // 项目圆点
        c.fillStyle = accent;
        c.beginPath();
        c.arc(x0 + 34, yc, 7, 0, TAU);
        c.fill();
        // 时刻（手写圆体）
        handText(c, tm, x0 + 190, yc, {
          size: 40,
          weight: '800',
          font: JP_DISPLAY,
          color: '#1b2c44',
          align: 'center',
          seed: seed + i * 3,
          jitter: 1.6,
          rot: 0.022,
        });
        // 目的地
        c.fillStyle = 'rgba(44,74,118,0.88)';
        c.font = `700 26px ${JP_SANS}`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(dest, x0 + (i === 2 ? 324 : 350) + (rc() - 0.5) * 8, yc + 2);
        // 点线
        if (i < times.length - 1) {
          c.save();
          c.strokeStyle = 'rgba(31,58,102,0.32)';
          c.lineWidth = 2.5;
          c.setLineDash([2, 10]);
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(x0 + 56, yc + 23);
          c.lineTo(x0 + colW - 42, yc + 23);
          c.stroke();
          c.restore();
        }
      });
    };
    drawCol(colL, timesL, '日都ヶ島 行', '#1f5fa8', 31);
    drawCol(colR, timesR, '加太 行', '#cf4f2e', 57);

    // 页脚
    c.fillStyle = 'rgba(40,56,86,0.82)';
    c.font = `700 24px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('※ 天候・海象により欠航となる場合があります　／　日都港フェリー待合所', 768, 574);
  });
}

function makePosterSummerTex() {
  return canvasTexture(768, 560, (c, w, h) => {
    const r = rng(88);
    // 空
    let gr = c.createLinearGradient(0, 0, 0, 350);
    gr.addColorStop(0, '#2f8fe0');
    gr.addColorStop(0.65, '#7cc5f2');
    gr.addColorStop(1, '#cdeefb');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, 470);
    // 太阳
    c.fillStyle = 'rgba(255,248,214,0.95)';
    c.beginPath();
    c.arc(64, 74, 40, 0, TAU);
    c.fill();
    // 入道云
    const blobs = [
      [470, 300, 78, '#ffffff'],
      [545, 280, 92, '#ffffff'],
      [612, 250, 78, '#fbfdff'],
      [540, 214, 84, '#ffffff'],
      [590, 170, 70, '#f4f9ff'],
      [500, 150, 62, '#f4f9ff'],
      [548, 104, 52, '#eaf3fd'],
      [625, 300, 58, '#f1f7fd'],
      [438, 326, 46, '#e5eff9'],
    ];
    for (const [bx, by, br, col] of blobs) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(bx, by, br, 0, TAU);
      c.fill();
    }
    for (const [bx, by, br, col] of [
      [470, 318, 48, '#c3d6ea'],
      [545, 312, 68, '#cfdff0'],
      [612, 310, 50, '#c3d6ea'],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(bx, by, br, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#d8e6f3';
    c.beginPath();
    c.ellipse(548, 332, 150, 20, 0, 0, TAU);
    c.fill();
    // 海
    gr = c.createLinearGradient(0, 336, 0, 470);
    gr.addColorStop(0, '#1b7cc2');
    gr.addColorStop(0.55, '#2aa5cf');
    gr.addColorStop(1, '#5fd0d4');
    c.fillStyle = gr;
    c.fillRect(0, 336, w, 134);
    // 海面波光
    c.strokeStyle = 'rgba(255,255,255,0.6)';
    c.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const x = r() * w;
      const y = 348 + r() * 100;
      const len = 12 + r() * 30;
      c.lineWidth = 2 + r() * 2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + len, y);
      c.stroke();
    }
    // 小岛与鸟居
    c.fillStyle = '#3f8f5c';
    c.beginPath();
    c.moveTo(40, 352);
    c.quadraticCurveTo(120, 286, 200, 322);
    c.quadraticCurveTo(250, 334, 286, 352);
    c.closePath();
    c.fill();
    c.fillStyle = '#2f7249';
    c.beginPath();
    c.moveTo(150, 352);
    c.quadraticCurveTo(175, 300, 235, 322);
    c.lineTo(286, 352);
    c.closePath();
    c.fill();
    c.fillStyle = '#e0442e';
    // 鸟居
    c.fillRect(124, 276, 9, 62);
    c.fillRect(176, 276, 9, 62);
    c.beginPath();
    c.roundRect(106, 264, 98, 12, 4);
    c.fill();
    c.beginPath();
    c.roundRect(118, 284, 74, 9, 3);
    c.fill();
    // 渡轮
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(364, 334);
    c.lineTo(430, 334);
    c.lineTo(420, 348);
    c.lineTo(370, 348);
    c.closePath();
    c.fill();
    c.fillStyle = '#1f5fa8';
    c.fillRect(372, 340, 56, 4);
    c.fillStyle = '#e8472f';
    c.fillRect(396, 320, 9, 14);
    c.fillStyle = '#ffffff';
    c.fillRect(374, 322, 28, 12);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(330, 352);
    c.lineTo(458, 352);
    c.moveTo(348, 360);
    c.lineTo(444, 360);
    c.stroke();

    // 左上角松枝
    c.strokeStyle = '#4a3524';
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-10, 30);
    c.quadraticCurveTo(90, 60, 170, 30);
    c.stroke();
    for (const [fx, fy, a] of [
      [30, 56, 0.5],
      [80, 66, 0.1],
      [130, 52, -0.4],
      [176, 32, -0.7],
    ]) {
      c.save();
      c.translate(fx, fy);
      c.rotate(a);
      c.fillStyle = '#1d5a3d';
      c.beginPath();
      c.ellipse(0, 18, 14, 34, 0, 0, TAU);
      c.fill();
      c.fillStyle = '#2e7d4d';
      c.beginPath();
      c.ellipse(-5, 12, 7, 24, 0.2, 0, TAU);
      c.fill();
      c.restore();
    }

    // 底部文字带
    c.fillStyle = '#fbf4e2';
    c.fillRect(0, 452, w, h - 452);
    c.fillStyle = '#17325e';
    c.fillRect(0, 452, w, 6);
    handText(c, '日都島　夏の旅', 384, 496, {
      size: 56,
      weight: '800',
      font: JP_DISPLAY,
      color: '#17325e',
      seed: 12,
      jitter: 2,
      rot: 0.015,
      spacing: 4,
    });
    c.fillStyle = '#c23f2c';
    c.font = `800 30px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('ようこそ日都ヶ島へ', 384, 540);
  });
}

function makePosterWelcomeTex() {
  return canvasTexture(560, 760, (c, w, h) => {
    const r = rng(404);
    let gr = c.createLinearGradient(0, 0, 0, 340);
    gr.addColorStop(0, '#3f9ee6');
    gr.addColorStop(1, '#c6eafd');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, 560);
    // 太阳
    c.fillStyle = 'rgba(255,244,200,0.95)';
    c.beginPath();
    c.arc(438, 110, 58, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,240,180,0.6)';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(438, 110, 78, 0, TAU);
    c.stroke();
    // 云
    c.fillStyle = '#ffffff';
    for (const [bx, by, br] of [
      [120, 150, 50],
      [175, 136, 62],
      [236, 152, 46],
      [300, 170, 34],
    ]) {
      c.beginPath();
      c.arc(bx, by, br, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#e3eff9';
    c.beginPath();
    c.ellipse(178, 172, 108, 18, 0, 0, TAU);
    c.fill();
    // 海
    gr = c.createLinearGradient(0, 330, 0, 570);
    gr.addColorStop(0, '#1583c8');
    gr.addColorStop(0.6, '#27a8cf');
    gr.addColorStop(1, '#6fd4d2');
    c.fillStyle = gr;
    c.fillRect(0, 330, w, 240);
    // 白浪
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath();
    c.moveTo(0, 548);
    c.quadraticCurveTo(140, 506, 280, 544);
    c.quadraticCurveTo(420, 578, 560, 530);
    c.lineTo(560, 580);
    c.lineTo(0, 580);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.65)';
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = r() * w;
      const y = 350 + r() * 170;
      c.lineWidth = 2 + r() * 2.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 18 + r() * 26, y);
      c.stroke();
    }
    // 沙滩
    gr = c.createLinearGradient(0, 560, 0, h);
    gr.addColorStop(0, '#f6e6bb');
    gr.addColorStop(1, '#eed6a0');
    c.fillStyle = gr;
    c.beginPath();
    c.moveTo(0, 572);
    c.quadraticCurveTo(280, 548, 560, 578);
    c.lineTo(560, h);
    c.lineTo(0, h);
    c.closePath();
    c.fill();
    // 椰子树
    c.strokeStyle = '#8a5a34';
    c.lineWidth = 24;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(104, 580);
    c.quadraticCurveTo(74, 440, 128, 320);
    c.stroke();
    c.strokeStyle = '#a06a3e';
    c.lineWidth = 8;
    for (let i = 0; i < 7; i++) {
      const t = 0.12 + i * 0.12;
      const x = lerp(lerp(104, 74, t), lerp(74, 128, t), t);
      const y = lerp(lerp(580, 440, t), lerp(440, 320, t), t);
      c.beginPath();
      c.moveTo(x - 12, y - 2);
      c.lineTo(x + 12, y + 4);
      c.stroke();
    }
    for (const a of [-2.5, -1.9, -1.2, -0.5, 0.1, 0.7]) {
      c.save();
      c.translate(128, 320);
      c.rotate(a);
      c.fillStyle = '#2c8a55';
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(80, -42, 168, 6);
      c.quadraticCurveTo(84, 4, 0, 16);
      c.closePath();
      c.fill();
      c.fillStyle = '#3aa566';
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(80, -30, 150, 2);
      c.quadraticCurveTo(80, -8, 0, 8);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.fillStyle = '#7a4a2a';
    for (const [cx, cy] of [
      [122, 334],
      [142, 330],
      [110, 336],
    ]) {
      c.beginPath();
      c.arc(cx, cy, 12, 0, TAU);
      c.fill();
    }
    // 扶桑花
    c.save();
    c.translate(444, 560);
    c.rotate(-0.2);
    for (let k = 0; k < 5; k++) {
      c.rotate(TAU / 5);
      c.fillStyle = k % 2 ? '#e23a4a' : '#ee4b5c';
      c.beginPath();
      c.ellipse(0, -34, 26, 36, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#ffd24a';
    c.beginPath();
    c.arc(0, 0, 13, 0, TAU);
    c.fill();
    c.restore();
    // 贝壳
    c.fillStyle = '#fff4e2';
    for (const [sx, sy, ss] of [
      [320, 622, 1],
      [500, 610, 0.8],
    ]) {
      c.beginPath();
      c.moveTo(sx, sy);
      c.arc(sx, sy, 18 * ss, Math.PI, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = '#d9b98a';
      c.lineWidth = 2;
      for (let k = -3; k <= 3; k++) {
        c.beginPath();
        c.moveTo(sx, sy + 6);
        c.lineTo(sx + k * 5 * ss, sy - 8 * ss);
        c.stroke();
      }
    }

    // 文字
    handText(c, 'ようこそ', 280, 648, {
      size: 76,
      weight: '800',
      font: JP_DISPLAY,
      color: '#17325e',
      seed: 5,
      jitter: 2.4,
      rot: 0.02,
      spacing: 6,
    });
    handText(c, '日都ヶ島へ', 280, 724, {
      size: 70,
      weight: '800',
      font: JP_DISPLAY,
      color: '#c23f2c',
      seed: 8,
      jitter: 2.4,
      rot: 0.02,
      spacing: 4,
    });
    // 白边
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.lineWidth = 12;
    c.strokeRect(6, 6, w - 12, h - 12);
  });
}

function makePosterMatsuriTex() {
  return canvasTexture(768, 600, (c, w, h) => {
    const r = rng(707);
    let gr = c.createLinearGradient(0, 0, 0, 420);
    gr.addColorStop(0, '#131c46');
    gr.addColorStop(0.6, '#2c3b78');
    gr.addColorStop(1, '#5d4c86');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, 430);
    // 星星
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const y = r() * 300;
      const s = 1 + r() * 2.2;
      c.fillStyle = `rgba(255,255,240,${0.35 + r() * 0.55})`;
      c.fillRect(x, y, s, s);
    }
    // 烟花
    const burst = (cx, cy, rad, col, col2, n = 22, seed = 1) => {
      const rb = rng(seed);
      for (let ring = 0; ring < 2; ring++) {
        const R = rad * (ring === 0 ? 1 : 0.62);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + rb() * 0.12;
          const rr0 = R * (0.72 + rb() * 0.28);
          c.strokeStyle = ring === 0 ? col : col2;
          c.lineCap = 'round';
          c.lineWidth = ring === 0 ? 4.5 : 3.2;
          c.globalAlpha = 0.9;
          c.beginPath();
          c.moveTo(cx + Math.cos(a) * rr0 * 0.25, cy + Math.sin(a) * rr0 * 0.25);
          c.lineTo(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0);
          c.stroke();
          c.fillStyle = '#fff7d8';
          c.beginPath();
          c.arc(cx + Math.cos(a) * rr0 * 1.04, cy + Math.sin(a) * rr0 * 1.04, 3.6, 0, TAU);
          c.fill();
        }
      }
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(255,240,200,0.16)';
      c.beginPath();
      c.arc(cx, cy, rad * 0.52, 0, TAU);
      c.fill();
    };
    burst(190, 148, 128, '#ffb347', '#ffe27a', 22, 3);
    burst(548, 118, 142, '#ff86b0', '#9fe6ff', 24, 7);
    burst(664, 262, 86, '#ffe27a', '#ff9f6e', 16, 11);
    burst(352, 236, 62, '#9fe6ff', '#c8b6ff', 14, 15);

    // 海
    gr = c.createLinearGradient(0, 418, 0, h);
    gr.addColorStop(0, '#1a2b5c');
    gr.addColorStop(1, '#111c40');
    c.fillStyle = gr;
    c.fillRect(0, 418, w, h - 418);
    // 倒影
    for (let i = 0; i < 26; i++) {
      const x = 100 + r() * 580;
      const y = 438 + r() * 150;
      const len = 14 + r() * 46;
      c.strokeStyle = ['#ffb347', '#ff86b0', '#ffe27a', '#9fe6ff'][i % 4];
      c.globalAlpha = 0.35;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x - len / 2, y);
      c.lineTo(x + len / 2, y);
      c.stroke();
    }
    c.globalAlpha = 1;
    // 小岛与鸟居剪影
    c.fillStyle = '#0e1634';
    c.beginPath();
    c.moveTo(0, 440);
    c.quadraticCurveTo(80, 392, 170, 414);
    c.quadraticCurveTo(240, 428, 286, 440);
    c.closePath();
    c.fill();
    c.fillStyle = '#e0442e';
    c.fillRect(72, 364, 10, 62);
    c.fillRect(124, 364, 10, 62);
    c.beginPath();
    c.roundRect(54, 350, 100, 12, 4);
    c.fill();
    c.beginPath();
    c.roundRect(66, 370, 76, 9, 3);
    c.fill();
    // 灯笼光点
    for (const [lx, ly] of [
      [40, 426],
      [212, 424],
      [250, 434],
    ]) {
      c.fillStyle = 'rgba(255,196,90,0.35)';
      c.beginPath();
      c.arc(lx, ly, 16, 0, TAU);
      c.fill();
      c.fillStyle = '#ffd36b';
      c.beginPath();
      c.arc(lx, ly, 6, 0, TAU);
      c.fill();
    }

    // 文字底带
    c.fillStyle = 'rgba(8,12,34,0.62)';
    c.fillRect(0, 424, w, h - 424);
    c.fillStyle = '#ffcf4a';
    c.fillRect(0, 424, w, 5);
    handText(c, '7月24日 夏祭り', 384, 494, {
      size: 82,
      weight: '800',
      font: JP_DISPLAY,
      color: '#ffe36b',
      stroke: '#7a2318',
      strokeWidth: 10,
      seed: 3,
      jitter: 2.5,
      rot: 0.018,
      spacing: 4,
    });
    c.fillStyle = '#ffffff';
    c.font = `700 32px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('日都神社 例大祭　夕方6時より', 384, 554);
    c.fillStyle = '#ffb7c5';
    c.font = `700 24px ${JP_SANS}`;
    c.fillText('海上花火あり', 384, 586);
    // 白边
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 10;
    c.strokeRect(5, 5, w - 10, h - 10);
  });
}

function makeLostBoardTex() {
  return canvasTexture(512, 384, (c, w, h) => {
    const r = rng(55);
    c.fillStyle = '#21332f';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 40 + r() * 90;
      const rg = c.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, 'rgba(255,255,255,0.06)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    fillNoise(c, w, h, r, { alpha: 0.06, light: true, count: 900, size: 1.5 });
    c.strokeStyle = 'rgba(250,245,230,0.55)';
    c.lineWidth = 3;
    rr(c, 14, 14, w - 28, h - 28, 12);
    c.stroke();
    // 标题
    handText(c, '忘れ物', 256, 66, {
      size: 76,
      weight: '800',
      font: JP_SANS,
      color: '#ffe27a',
      seed: 4,
      jitter: 2.6,
      rot: 0.03,
      spacing: 10,
    });
    c.strokeStyle = '#ffb7c5';
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(150, 108);
    c.quadraticCurveTo(256, 118, 362, 106);
    c.stroke();
    handText(c, 'お預かりしています', 256, 144, {
      size: 34,
      weight: '700',
      font: JP_SANS,
      color: '#f6f2e6',
      seed: 6,
      jitter: 1.6,
    });
    const rows = [
      ['・かさ　　　2本', '#bfe9ff'],
      ['・ぼうし　　1つ', '#ffd0d8'],
      ['・タオル　　1本', '#fff1b8'],
    ];
    rows.forEach(([txt, col], i) => {
      handText(c, txt, 66, 198 + i * 42, {
        size: 33,
        weight: '700',
        font: JP_SANS,
        color: col,
        align: 'left',
        seed: 20 + i,
        jitter: 1.6,
      });
    });
    handText(c, '日都港フェリー待合所', 256, 348, {
      size: 23,
      weight: '700',
      font: JP_SANS,
      color: 'rgba(246,242,230,0.8)',
      seed: 30,
      jitter: 1,
    });
    // 粉笔小伞
    c.strokeStyle = '#ffd0d8';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(430, 300, 30, Math.PI, 0);
    c.stroke();
    c.beginPath();
    c.moveTo(430, 300);
    c.lineTo(430, 330);
    c.arc(420, 330, 10, 0, Math.PI, false);
    c.stroke();
  });
}

// ============================================================================
// 候船长椅
// ============================================================================
function buildBench(parent, m, o) {
  const { x, z, ry = 0, len = 2.6, seats = 3 } = o;
  const g = group(parent, 'waitingBench');
  g.position.set(x, FLOOR, z);
  g.rotation.y = ry;
  const hx = len / 2;
  const frame = [];
  const trim = [];
  // 两侧腿部与扶手
  for (const s of [-1, 1]) {
    const sx = s * (hx - 0.055);
    pushBox(frame, 0.075, 0.64, 0.075, sx, 0.32, 0.22); // 前腿（直通扶手）
    pushBox(frame, 0.075, 0.87, 0.075, sx, 0.435, -0.275); // 后腿/靠背柱
    pushBox(frame, 0.065, 0.085, 0.52, sx, 0.335, -0.02); // 侧座框
  }
  // 座面木条
  for (const sz of [-0.19, -0.075, 0.04, 0.155]) {
    pushBox(frame, len - 0.2, 0.032, 0.09, 0, 0.36, sz);
  }
  pushBox(frame, len - 0.16, 0.075, 0.045, 0, 0.325, 0.225);
  pushBox(frame, len - 0.2, 0.06, 0.035, 0, 0.6, -0.29);
  merged(frame, m.honey, g);

  // 扶手与靠背圆角木条
  for (const s of [-1, 1]) {
    roundedBox(0.09, 0.62, 0.05, 0.022, m.oak, s * (hx - 0.05), 0.665, -0.02, g, { rx: Math.PI / 2 });
  }
  roundedBox(len - 0.06, 0.085, 0.055, 0.028, m.oak, 0, 0.862, -0.275, g);
  roundedBox(len - 0.22, 0.1, 0.04, 0.022, m.honey, 0, 0.585, -0.262, g);
  roundedBox(len - 0.22, 0.1, 0.04, 0.022, m.honey, 0, 0.72, -0.267, g);

  // 圆角坐垫
  const inner = len - 0.24;
  const gap = 0.045;
  const cw = (inner - gap * (seats - 1)) / seats;
  for (let i = 0; i < seats; i++) {
    const cx = -inner / 2 + cw / 2 + i * (cw + gap);
    const cush = roundedBox(cw, 0.47, 0.05, 0.03, m.camel, cx, 0.4, -0.015, g, { rx: -Math.PI / 2 });
    cush.name = 'cushion';
  }
  // 坐垫角上的小铜扣
  return g;
}

// ============================================================================
// 带玻璃挡板的售票窗口（后墙 z≈-11.965..-11.2，x -17.68..-13.32）
// ============================================================================
function buildTicketWindow(parent, m) {
  const g = group(parent, 'ticketWindow');
  const cx = -15.5;
  const zBack = LZ; // -11.97
  // 柜台柜体
  box(4.14, 0.99, 0.62, m.honeyV, cx, FLOOR + 0.5, zBack + 0.335, g);
  // 台面（圆角厚木板）
  roundedBox(4.36, 0.78, 0.075, 0.03, m.honey, cx, FLOOR + 1.05 - 0.0375, zBack + 0.39, g, { rx: Math.PI / 2 });
  // 台面下方深色装饰线
  box(4.2, 0.04, 0.03, m.trim, cx, FLOOR + 0.975, zBack + 0.65, g);
  // 正面三块嵌板（胡桃木细框）
  const frames = [];
  for (const px of [-0.95, 0, 0.95]) {
    const fw = 0.82;
    const fh = 0.64;
    const fy = FLOOR + 0.62;
    const zf = zBack + 0.663;
    pushBox(frames, fw, 0.045, 0.022, cx + px, fy + fh / 2, zf);
    pushBox(frames, fw, 0.045, 0.022, cx + px, fy - fh / 2, zf);
    pushBox(frames, 0.045, fh, 0.022, cx + px - fw / 2 + 0.0225, fy, zf);
    pushBox(frames, 0.045, fh, 0.022, cx + px + fw / 2 - 0.0225, fy, zf);
  }
  merged(frames, m.trim, g);
  // 黄铜踢脚板
  box(4.16, 0.1, 0.02, m.brass, cx, FLOOR + 0.07, zBack + 0.668, g);

  // 台面上靠里的工作台（售票员一侧）
  box(2.86, 0.3, 0.28, m.oak, cx, FLOOR + 1.05 + 0.15, zBack + 0.15, g);
  box(2.9, 0.035, 0.32, m.walnut, cx, FLOOR + 1.05 + 0.315, zBack + 0.15, g);
  const riserTop = FLOOR + 1.05 + 0.333;

  // 三屉小票柜（工作台左侧）
  {
    const cb = group(g, 'ticketCabinet');
    const bx = cx - 0.74;
    const bz = zBack + 0.14;
    box(0.62, 0.56, 0.24, m.oakV, bx, riserTop + 0.28, bz, cb);
    box(0.66, 0.04, 0.27, m.walnut, bx, riserTop + 0.58, bz, cb);
    for (let i = 0; i < 3; i++) {
      const dy = riserTop + 0.11 + i * 0.165;
      box(0.52, 0.13, 0.022, m.honey, bx, dy, bz + 0.126, cb);
      box(0.1, 0.055, 0.012, m.brass, bx, dy, bz + 0.14, cb, { cast: false });
      sphere(0.022, m.brass, bx, dy - 0.02, bz + 0.155, cb, 8, 6, { cast: false });
    }
  }
  // 票夹架（竖放彩色船票）
  {
    const rack = group(g, 'ticketRack');
    const rx = cx - 0.06;
    const rz = zBack + 0.14;
    box(0.46, 0.03, 0.2, m.walnut, rx, riserTop + 0.015, rz, rack);
    box(0.03, 0.16, 0.2, m.walnut, rx - 0.215, riserTop + 0.095, rz, rack);
    box(0.03, 0.16, 0.2, m.walnut, rx + 0.215, riserTop + 0.095, rz, rack);
    box(0.03, 0.08, 0.2, m.walnut, rx, riserTop + 0.055, rz, rack);
    const cols = [m.bookSky, m.cream, m.pinkSoft, m.bookCream, m.mustard, m.bookSky];
    for (let i = 0; i < 6; i++) {
      const tx = rx - 0.185 + i * 0.056;
      const t = box(0.036, 0.14, 0.17, cols[i], tx, riserTop + 0.095, rz, rack, { rz: (i % 2 ? -0.08 : 0.06) });
      t.castShadow = false;
    }
  }
  // 印章、印泥、按铃、一叠船票
  {
    const sx = cx + 0.42;
    const sz = zBack + 0.16;
    // 印章
    cyl(0.026, 0.03, 0.085, 10, m.oak, sx, riserTop + 0.07, sz + 0.02, g);
    box(0.075, 0.03, 0.075, m.ironDark, sx, riserTop + 0.015, sz + 0.02, g);
    // 印泥
    box(0.12, 0.025, 0.09, m.ironDark, sx + 0.17, riserTop + 0.0125, sz + 0.02, g);
    box(0.095, 0.012, 0.065, m.cherry, sx + 0.17, riserTop + 0.031, sz + 0.02, g, { cast: false });
    // 按铃
    cyl(0.06, 0.066, 0.022, 14, m.ironDark, sx - 0.16, riserTop + 0.011, sz + 0.03, g);
    const bell = sphere(0.055, m.brassLight, sx - 0.16, riserTop + 0.05, sz + 0.03, g, 12, 8);
    bell.scale.set(1, 0.8, 1);
    sphere(0.018, m.brass, sx - 0.16, riserTop + 0.095, sz + 0.03, g, 8, 6);
    // 一叠船票
    for (let i = 0; i < 4; i++) {
      const t = box(0.24, 0.012, 0.11, i % 2 ? m.ivory : m.cream, sx + 0.5, riserTop + 0.008 + i * 0.013, sz + 0.04, g, {
        ry: (i - 1.5) * 0.04,
        cast: false,
      });
    }
    // 红色小标签
    box(0.16, 0.008, 0.06, m.brick, sx + 0.5, riserTop + 0.062, sz + 0.04, g, { cast: false, ry: 0.03 });
  }

  // 玻璃隔断（带半圆传递口）
  const GZ = zBack + 0.47; // -11.50
  const GX0 = cx - 1.92;
  const GY0 = FLOOR + 1.05 + 0.06; // 1.31
  const GW = 3.84;
  const GH = 1.15;
  const holeX = 0.2; // 世界 x = -15.3
  const holeR = 0.33;
  const holeH = 0.22;
  {
    const s = new THREE.Shape();
    s.moveTo(-GW / 2, 0);
    s.lineTo(GW / 2, 0);
    s.lineTo(GW / 2, GH);
    s.lineTo(-GW / 2, GH);
    s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(holeX - holeR, 0);
    hole.lineTo(holeX - holeR, holeH);
    hole.absarc(holeX, holeH, holeR, Math.PI, 0, true);
    hole.lineTo(holeX + holeR, 0);
    hole.lineTo(holeX - holeR, 0);
    s.holes.push(hole);
    const geo = new THREE.ShapeGeometry(s, 24);
    const glass = mesh(geo, m.glass, g, cx, GY0, GZ, { cast: false, receive: false, noOutline: true, renderOrder: 4 });
    glass.userData.noReflect = true;
  }
  // 木框：上下横梁与竖框
  box(4.0, 0.075, 0.1, m.walnut, cx, FLOOR + 1.05 + 0.0375, GZ, g);
  box(4.0, 0.12, 0.12, m.walnut, cx, GY0 + GH + 0.06, GZ, g);
  box(4.12, 0.04, 0.15, m.oak, cx, GY0 + GH + 0.14, GZ, g);
  for (const px of [-1.96, -0.8, 1.2, 1.96]) {
    box(0.085, GH + 0.07, 0.09, m.walnut, cx + px, GY0 + GH / 2 + 0.035, GZ, g);
  }
  // 传递口黄铜包边
  {
    const arch = torus(holeR, 0.022, m.brass, cx + holeX, GY0 + holeH, GZ + 0.012, g, { arc: Math.PI, rs: 8, ts: 20 });
    arch.castShadow = false;
    for (const sx of [-1, 1]) {
      box(0.045, holeH, 0.045, m.brass, cx + holeX + sx * holeR, GY0 + holeH / 2, GZ + 0.012, g);
    }
    // 传递口下的小托板
    box(0.78, 0.025, 0.3, m.oak, cx + holeX, FLOOR + 1.05 + 0.012, GZ + 0.1, g);
    // 托板上的船票
    box(0.2, 0.01, 0.09, m.ivory, cx + holeX - 0.16, FLOOR + 1.05 + 0.032, GZ + 0.08, g, { ry: 0.1, cast: false });
    box(0.16, 0.008, 0.06, m.brick, cx + holeX - 0.16, FLOOR + 1.05 + 0.041, GZ + 0.08, g, { ry: 0.1, cast: false });
  }
  // 玻璃上的小贴纸「乗船券」
  {
    const tex = canvasTexture(256, 96, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,250,235,0.92)';
      rr(c, 4, 4, w - 8, h - 8, 14);
      c.fill();
      c.strokeStyle = '#c23f2c';
      c.lineWidth = 5;
      rr(c, 8, 8, w - 16, h - 16, 11);
      c.stroke();
      c.fillStyle = '#8a2a18';
      c.font = `800 44px ${JP_SANS}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('乗船券', w / 2, h / 2 + 2);
    });
    const st = plane(0.52, 0.2, textPlateMat(tex), cx + 1.22, GY0 + 0.42, GZ + 0.012, g, {
      cast: false,
      receive: false,
      noOutline: true,
      renderOrder: 5,
    });
    st.userData.noReflect = true;
  }

  // 挂在小梁上的「きっぷうりば」木牌
  signBoard(g, 'きっぷうりば', {
    x: cx,
    y: GY0 + GH + 0.46,
    z: GZ + 0.03,
    width: 2.5,
    height: 0.52,
    bg: '#f6e2a6',
    color: '#7a2617',
    border: '#7a2617',
    borderWidth: 9,
    font: JP_DISPLAY,
    size: 150,
    texW: 1024,
    texH: 216,
    boardColor: 0x4a2f22,
    depth: 0.07,
    name: 'sign-kip',
  });
  // 吊牌的两根黄铜吊杆
  for (const sx of [-0.85, 0.85]) {
    rod([cx + sx, GY0 + GH + 0.72, GZ + 0.02], [cx + sx, CEIL - 0.01, GZ + 0.02], 0.012, m.brass, g, 6);
  }
  return g;
}

// ============================================================================
// 老式立式电风扇（点头 + 摇头）
// ============================================================================
function buildFan(parent, m) {
  const baseX = -5.6;
  const baseZ = -5.4;
  const g = group(parent, 'electricFan');
  g.position.set(baseX, FLOOR, baseZ);

  // 圆底座
  cyl(0.31, 0.34, 0.065, 28, m.mintEnamel, 0, 0.033, 0, g);
  cyl(0.11, 0.31, 0.075, 28, m.mintEnamel, 0, 0.1, 0, g);
  torus(0.335, 0.02, m.chrome, 0, 0.028, 0, g, { rx: Math.PI / 2, rs: 8, ts: 34 });
  cyl(0.06, 0.075, 0.05, 14, m.chrome, 0, 0.16, 0, g);
  // 立杆
  cyl(0.034, 0.034, 0.96, 12, m.chrome, 0, 0.66, 0, g);
  cyl(0.05, 0.05, 0.075, 14, m.mintEnamel, 0, 0.88, 0, g);
  // 调速按键盒
  box(0.1, 0.15, 0.075, m.mintEnamel, 0.055, 0.88, 0, g);
  for (let i = 0; i < 3; i++) {
    box(0.032, 0.03, 0.03, i === 0 ? m.creamEnamel : m.ironDark, 0.075, 0.835 + i * 0.042, 0.045, g);
  }

  // 摇头轴（绕 y 轴）+ 俯仰
  const yaw = group(g, 'fanYaw');
  yaw.position.set(0, 1.36, 0.0);
  cyl(0.045, 0.05, 0.2, 12, m.chrome, 0, -0.1, 0, yaw);
  const tilt = group(yaw, 'fanTilt');
  tilt.rotation.x = 0.05;

  // 电机壳
  const motor = cyl(0.15, 0.15, 0.26, 20, m.mintEnamel, 0, 0, -0.05, tilt, { rx: Math.PI / 2 });
  motor.name = 'motor';
  torus(0.152, 0.013, m.brass, 0, 0, -0.12, tilt, { rs: 6, ts: 24 });
  torus(0.15, 0.013, m.brass, 0, 0, 0.0, tilt, { rs: 6, ts: 24 });
  const backCap = sphere(0.145, m.mintEnamel, 0, 0, -0.18, tilt, 14, 10);
  backCap.scale.set(1, 1, 0.55);
  cyl(0.115, 0.125, 0.06, 18, m.mintEnamel, 0, 0, 0.115, tilt, { rx: Math.PI / 2 });

  // 扇叶转子
  const rotor = group(tilt, 'fanRotor');
  rotor.position.set(0, 0, 0.03);
  cyl(0.08, 0.09, 0.095, 16, m.brass, 0, 0, 0, rotor, { rx: Math.PI / 2 });
  const nose = sphere(0.075, m.chrome, 0, 0, 0.07, rotor, 14, 10);
  nose.scale.set(1, 1, 0.7);
  const bladeMat = toon(0xcfe7de, { side: THREE.DoubleSide, soft: true });
  for (let i = 0; i < 4; i++) {
    const bh = group(rotor, 'bladeHolder');
    bh.rotation.z = (i / 4) * TAU + 0.3;
    const b = sphere(1, bladeMat, 0, 0.22, 0.03, bh, 12, 8);
    b.scale.set(0.105, 0.215, 0.02);
    b.rotation.y = 0.42;
    b.castShadow = false;
  }

  // 网罩（前后罩合并成 2 个 Mesh）
  {
    const front = [];
    pushTorus(front, 0.43, 0.016, 0, 0, 0.215, { ts: 36 });
    pushTorus(front, 0.32, 0.011, 0, 0, 0.225, { ts: 30 });
    pushTorus(front, 0.2, 0.01, 0, 0, 0.233, { ts: 24 });
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU;
      const r0 = 0.085;
      const r1 = 0.43;
      const rm = (r0 + r1) / 2;
      pushCyl(front, 0.0045, 0.0045, r1 - r0, 5, Math.sin(a) * rm, Math.cos(a) * rm, 0.222, { rz: -a });
    }
    const fm = merged(front, m.chrome, tilt);
    fm.castShadow = false;
    // 前罩中心铭牌
    cyl(0.092, 0.092, 0.03, 18, m.mintEnamel, 0, 0, 0.24, tilt, { rx: Math.PI / 2 });
    torus(0.092, 0.014, m.brass, 0, 0, 0.255, tilt, { rs: 6, ts: 22 });
    cyl(0.05, 0.05, 0.012, 14, m.brass, 0, 0, 0.262, tilt, { rx: Math.PI / 2, cast: false });

    const back = [];
    pushTorus(back, 0.425, 0.014, 0, 0, -0.11, { ts: 32 });
    pushTorus(back, 0.3, 0.01, 0, 0, -0.15, { ts: 26 });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const r0 = 0.15;
      const r1 = 0.425;
      const rm = (r0 + r1) / 2;
      pushCyl(back, 0.0045, 0.0045, r1 - r0, 5, Math.sin(a) * rm, Math.cos(a) * rm, -0.125, { rz: -a });
    }
    const bm = merged(back, m.chrome, tilt);
    bm.castShadow = false;
    // 前后罩连接杆
    const links = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4;
      pushCyl(links, 0.007, 0.007, 0.34, 5, Math.sin(a) * 0.428, Math.cos(a) * 0.428, 0.05, { rx: Math.PI / 2 });
    }
    merged(links, m.chrome, tilt);
  }

  // 摇头范围：朝正面略偏右
  yaw.rotation.y = 0.3;
  return {
    group: g,
    update(t) {
      yaw.rotation.y = 0.3 + Math.sin(t * 0.7) * 0.55;
      rotor.rotation.z = t * 15;
    },
  };
}

// ============================================================================
// 伞桶与雨伞
// ============================================================================
function buildUmbrella(parent, m, o) {
  const { dx, dz, rx, rz, ry, mat, handleMat, clear = false } = o;
  const g = group(parent, 'umbrella');
  g.position.set(dx, 0.07, dz);
  g.rotation.set(rx, ry, rz, 'YXZ');
  // 伞尖
  cyl(0.014, 0.004, 0.08, 8, m.chrome, 0, 0.04, 0, g, { cast: false });
  // 收拢的伞面
  const pts = [
    new THREE.Vector2(0.014, 0.06),
    new THREE.Vector2(0.036, 0.13),
    new THREE.Vector2(0.06, 0.3),
    new THREE.Vector2(0.066, 0.42),
    new THREE.Vector2(0.052, 0.54),
    new THREE.Vector2(0.032, 0.62),
    new THREE.Vector2(0.013, 0.66),
  ];
  const canopy = mesh(new THREE.LatheGeometry(pts, 12), mat, g, 0, 0, 0, {
    noOutline: clear,
    cast: !clear,
    receive: !clear,
  });
  if (clear) {
    canopy.renderOrder = 4;
    canopy.material.userData.noReflect = true;
  }
  // 束带
  torus(0.06, 0.011, clear ? m.ivory : m.cream, 0, 0.36, 0, g, { rx: Math.PI / 2, rs: 6, ts: 16, cast: false });
  // 伞杆
  cyl(0.011, 0.011, 0.36, 8, m.chrome, 0, 0.82, 0, g, { cast: false });
  // 弯钩伞柄
  torus(0.058, 0.02, handleMat, -0.058, 0.995, 0, g, { arc: Math.PI, rs: 8, ts: 16 });
  return g;
}

function buildUmbrellaStand(parent, m) {
  const g = group(parent, 'umbrellaStand');
  const x = -4.62;
  const z = -1.74;
  g.position.set(x, FLOOR, z);
  // 搪瓷桶
  cyl(0.25, 0.205, 0.5, 22, m.steel, 0, 0.25, 0, g);
  cyl(0.255, 0.25, 0.05, 22, m.mintEnamel, 0, 0.475, 0, g);
  torus(0.25, 0.02, m.mintEnamel, 0, 0.5, 0, g, { rx: Math.PI / 2, rs: 8, ts: 28 });
  torus(0.238, 0.012, m.mintEnamel, 0, 0.14, 0, g, { rx: Math.PI / 2, rs: 6, ts: 28 });
  torus(0.232, 0.012, m.mintEnamel, 0, 0.36, 0, g, { rx: Math.PI / 2, rs: 6, ts: 28 });
  cyl(0.235, 0.235, 0.02, 22, m.ironDark, 0, 0.465, 0, g, { cast: false });
  // 桶身小牌「傘」
  const tex = canvasTexture(128, 96, (c, w, h) => {
    c.fillStyle = '#f7ecd0';
    rr(c, 4, 4, w - 8, h - 8, 12);
    c.fill();
    c.strokeStyle = '#5a3826';
    c.lineWidth = 6;
    rr(c, 8, 8, w - 16, h - 16, 9);
    c.stroke();
    c.fillStyle = '#5a3826';
    c.font = `800 58px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('傘', w / 2, h / 2 + 2);
  });
  const plateM = plane(0.17, 0.128, paperMat(tex, 0.3), 0, 0.3, 0.252, g, { cast: false, receive: false, noOutline: true });
  plateM.userData.noReflect = true;

  const navy = toon(0x24365f);
  const red = toon(0xd0382e);
  const yellow = toon(0xf0c23a);
  const mint = toon(0x3d9188);
  const woodH = m.trim;
  const specs = [
    { a: 0.3, lean: 0.1, dx: 0.06, dz: 0.04, mat: m.plasticClear, handleMat: m.ivory, clear: true },
    { a: 1.45, lean: 0.13, dx: 0.0, dz: 0.08, mat: navy, handleMat: woodH },
    { a: 2.55, lean: 0.16, dx: -0.07, dz: -0.02, mat: red, handleMat: m.ivory },
    { a: 3.7, lean: 0.11, dx: 0.01, dz: -0.08, mat: yellow, handleMat: navy },
    { a: 5.0, lean: 0.15, dx: 0.07, dz: -0.03, mat: mint, handleMat: woodH },
  ];
  const r = rng(17);
  for (const s of specs) {
    buildUmbrella(g, m, {
      dx: s.dx,
      dz: s.dz,
      rx: Math.cos(s.a) * s.lean,
      rz: -Math.sin(s.a) * s.lean,
      ry: s.a + 0.6 + (r() - 0.5) * 0.6,
      mat: s.mat,
      handleMat: s.handleMat,
      clear: !!s.clear,
    });
  }
  return g;
}

// ============================================================================
// 小书架、模型船、行李架与帽子挂钩
// ============================================================================
function buildBookshelf(parent, m) {
  const g = group(parent, 'bookshelf');
  const cx = -6.35;
  g.position.set(cx, FLOOR, LZ + 0.012);
  const w = 1.55;
  const h = 1.02;
  const d = 0.36;
  const wood = [];
  pushBox(wood, 0.05, h, d, -(w / 2 - 0.025), h / 2, d / 2);
  pushBox(wood, 0.05, h, d, w / 2 - 0.025, h / 2, d / 2);
  pushBox(wood, w, 0.05, d + 0.02, 0, h - 0.025, d / 2);
  pushBox(wood, w, 0.08, d + 0.02, 0, 0.04, d / 2);
  merged(wood, m.oak, g);
  const shelves = [];
  pushBox(shelves, w - 0.1, 0.035, d - 0.02, 0, 0.52, d / 2);
  pushBox(shelves, w - 0.1, 0.025, d - 0.02, 0, 0.092, d / 2);
  merged(shelves, m.honey, g);
  box(w - 0.1, h - 0.08, 0.02, m.plasterShade, 0, h / 2, 0.012, g, { cast: false });

  // 书脊
  const bookMats = [m.bookRed, m.bookNavy, m.bookMustard, m.bookTeal, m.bookCream, m.bookGreen, m.bookPink, m.bookOrange, m.bookSky];
  const r = rng(71);
  const addRow = (yBase, xStart, xEnd, maxH, seed) => {
    const rb = rng(seed);
    const buckets = new Map();
    let x = xStart;
    while (x < xEnd - 0.04) {
      const bw = 0.034 + rb() * 0.034;
      if (x + bw > xEnd) break;
      const bh = maxH * (0.72 + rb() * 0.28);
      const mat = bookMats[Math.floor(rb() * bookMats.length) % bookMats.length];
      if (!buckets.has(mat)) buckets.set(mat, []);
      pushBox(buckets.get(mat), bw - 0.004, bh, 0.2, x + bw / 2, yBase + bh / 2, d - 0.115, {
        rz: rb() > 0.88 ? (rb() - 0.5) * 0.3 : 0,
      });
      x += bw + 0.003;
      if (rb() > 0.86) x += 0.05 + rb() * 0.08; // 留缝
    }
    for (const [mat, geos] of buckets) merged(geos, mat, g);
  };
  addRow(0.105, -w / 2 + 0.08, w / 2 - 0.08, 0.29, 101);
  addRow(0.538, -w / 2 + 0.08, w / 2 - 0.36, 0.27, 202);
  // 上层右侧横放的两本书 + 小盆栽
  box(0.3, 0.045, 0.2, m.bookRed, w / 2 - 0.24, 0.562, d - 0.125, g, { ry: 0.05 });
  box(0.27, 0.04, 0.19, m.bookCream, w / 2 - 0.24, 0.605, d - 0.125, g, { ry: -0.08 });
  // 顶层：模型渡轮 + 小盆栽
  {
    const ship = group(g, 'modelShip');
    ship.position.set(-0.28, h, d / 2);
    ship.rotation.y = 0.25;
    roundedBox(0.62, 0.11, 0.17, 0.04, m.white, 0, 0.12, 0, ship);
    box(0.6, 0.035, 0.175, m.bookSky, 0, 0.12, 0, ship);
    box(0.3, 0.12, 0.13, m.cream, 0.02, 0.235, 0, ship);
    cyl(0.035, 0.04, 0.11, 10, m.redVinyl, 0.08, 0.32, 0, ship);
    cyl(0.036, 0.036, 0.025, 10, m.ironDark, 0.08, 0.385, 0, ship);
    rod([-0.09, 0.3, 0], [-0.09, 0.45, 0], 0.008, m.steel, ship, 5);
    // 支架
    box(0.5, 0.025, 0.14, m.trim, 0, 0.012, 0, ship, { cast: false });
  }
  makePlant(g, m, { x: 0.44, y: h, z: d / 2, scale: 0.38, seed: 9, tall: true });
  return g;
}

function buildLuggageRack(parent, m) {
  const g = group(parent, 'luggageRack');
  g.position.set(-20.02, FLOOR, -3.0);
  g.rotation.y = Math.PI / 2;
  // 本地：长轴沿 x（世界 z），正面朝 +z（世界 +x）
  const wood = [];
  // 四腿
  for (const sx of [-1, 1]) {
    pushBox(wood, 0.045, 0.54, 0.045, sx * 0.44, 0.27, 0.16, { rz: sx * -0.02 });
    pushBox(wood, 0.045, 0.54, 0.045, sx * 0.44, 0.27, -0.16, { rz: sx * 0.02 });
    pushBox(wood, 0.045, 0.04, 0.38, sx * 0.44, 0.535, 0);
  }
  pushBox(wood, 0.92, 0.035, 0.04, 0, 0.2, 0.16);
  pushBox(wood, 0.92, 0.035, 0.04, 0, 0.2, -0.16);
  merged(wood, m.oak, g);
  // 皮带
  for (const bx of [-0.3, 0, 0.3]) {
    box(0.055, 0.012, 0.38, m.trim, bx, 0.56, 0, g, { cast: false });
  }
  // 棕色旧皮箱
  const sc = group(g, 'suitcase');
  sc.position.set(0.02, 0.57, 0);
  sc.rotation.y = 0.06;
  roundedBox(0.72, 0.44, 0.2, 0.06, m.brownVinyl, 0, 0.25, 0, sc);
  for (const sx of [-0.19, 0.19]) {
    box(0.055, 0.455, 0.012, m.trimPale, sx, 0.25, 0.125, sc, { cast: false });
    box(0.055, 0.012, 0.23, m.trimPale, sx, 0.48, 0, sc, { cast: false });
  }
  for (const sx of [-0.33, 0.33]) {
    for (const sy of [0.05, 0.43]) {
      box(0.075, 0.07, 0.02, m.brass, sx, sy, 0.118, sc, { cast: false });
    }
  }
  tube(
    [
      [-0.1, 0.47, 0.0],
      [-0.095, 0.55, 0],
      [0, 0.575, 0],
      [0.095, 0.55, 0],
      [0.1, 0.47, 0],
    ],
    0.018,
    m.trim,
    sc,
    { seg: 14, radial: 6 }
  );
  // 旅行贴纸
  const st1 = canvasTexture(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#f7e3a8';
    c.beginPath();
    c.arc(64, 64, 54, 0, TAU);
    c.fill();
    c.strokeStyle = '#c23f2c';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = '#c23f2c';
    c.font = `800 34px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('日都', 64, 52);
    c.fillText('ヶ島', 64, 88);
  });
  // 在本地空间贴纸放在朝向 +z 的箱面上；贴合旋转后的箱子
  const stk1 = plane(0.17, 0.17, paperMat(st1, 0.25), -0.05, 0.3, 0.135, sc, { ry: 0.06, cast: false, receive: false, noOutline: true });
  stk1.userData.noReflect = true;
  const st2 = canvasTexture(160, 96, (c, w, h) => {
    c.fillStyle = '#1f5fa8';
    rr(c, 2, 2, w - 4, h - 4, 12);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = `800 30px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('FERRY', w / 2, 34);
    c.font = `700 20px ${JP_SANS}`;
    c.fillText('HITOGASHIMA', w / 2, 68);
  });
  const stk2 = plane(0.22, 0.13, paperMat(st2, 0.25), 0.14, 0.13, 0.138, sc, { rz: -0.08, ry: 0.06, cast: false, receive: false, noOutline: true });
  stk2.userData.noReflect = true;
  return g;
}

function buildHatHooks(parent, m) {
  const g = group(parent, 'hatHooks');
  const x = -2.3;
  const z = LZ + 0.012;
  box(0.9, 0.12, 0.035, m.oak, x, 2.16, z + 0.017, g);
  for (const hx of [-0.3, 0, 0.3]) {
    cyl(0.016, 0.02, 0.09, 8, m.brass, x + hx, 2.16, z + 0.07, g, { rx: Math.PI / 2 });
    sphere(0.028, m.brass, x + hx, 2.17, z + 0.115, g, 8, 6);
  }
  // 草帽挂在中间挂钩
  const hat = group(g, 'strawHat');
  hat.position.set(x - 0.01, 2.03, z + 0.13);
  hat.rotation.set(0.12, 0.0, 0.06);
  const brim = cyl(0.215, 0.215, 0.022, 22, toon(0xe6c684, { soft: true }), 0, 0, 0, hat, { rx: Math.PI / 2 });
  cyl(0.115, 0.125, 0.095, 18, toon(0xe9cc8c, { soft: true }), 0, 0.0, 0.04, hat, { rx: Math.PI / 2 });
  torus(0.118, 0.017, m.brick, 0, 0, 0.06, hat, { rs: 6, ts: 20 });
  // 左侧挂钩：帆布托特包
  const bag = group(g, 'tote');
  bag.position.set(x - 0.3, 2.08, z + 0.075);
  roundedBox(0.32, 0.3, 0.09, 0.035, m.creamPaint, 0, -0.23, 0, bag);
  tube(
    [
      [-0.09, -0.08, 0],
      [-0.1, 0.02, 0],
      [0, 0.05, 0],
      [0.1, 0.02, 0],
      [0.09, -0.08, 0],
    ],
    0.016,
    m.camel,
    bag,
    { seg: 12, radial: 5 }
  );
  return g;
}

function buildTeaTable(parent, m) {
  const g = group(parent, 'teaTable');
  const x = -11.55;
  const z = -3.05;
  g.position.set(x, FLOOR, z);
  // 桌腿与横撑
  const wood = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushBox(wood, 0.055, 0.46, 0.055, sx * 0.4, 0.23, sz * 0.21);
    }
    pushBox(wood, 0.045, 0.04, 0.42, sx * 0.4, 0.12, 0);
  }
  pushBox(wood, 0.8, 0.05, 0.04, 0, 0.12, 0.21);
  pushBox(wood, 0.8, 0.05, 0.04, 0, 0.12, -0.21);
  merged(wood, m.oak, g);
  roundedBox(0.95, 0.6, 0.05, 0.035, m.honey, 0, 0.485, 0, g, { rx: -Math.PI / 2 });
  // 下层搁板
  box(0.76, 0.025, 0.4, m.honey, 0, 0.17, 0, g);
  // 摊开的观光小册子
  {
    const tex = canvasTexture(256, 180, (c, w, h) => {
      c.fillStyle = '#fbf5e6';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#4aa6dc';
      c.fillRect(0, 0, w / 2 - 3, 74);
      c.fillStyle = '#7bc45c';
      c.beginPath();
      c.moveTo(0, 74);
      c.quadraticCurveTo(50, 40, 124, 74);
      c.fill();
      c.fillStyle = '#fbf5e6';
      c.fillRect(w / 2 + 3, 0, w / 2 - 3, h);
      c.fillStyle = '#1f3a66';
      c.font = `800 22px ${JP_SANS}`;
      c.textAlign = 'center';
      c.fillText('日都島', 64, 112);
      c.fillText('観光案内', 190, 34);
      c.fillStyle = 'rgba(40,50,70,0.55)';
      for (let i = 0; i < 6; i++) {
        c.fillRect(150, 54 + i * 17, 80 - (i % 3) * 14, 6);
        c.fillRect(20, 138 + (i % 2) * 0, 88, 0);
      }
      for (let i = 0; i < 3; i++) c.fillRect(20 + i * 22, 136, 16, 6);
      c.fillStyle = '#c23f2c';
      c.fillRect(0, 0, w, 4);
    });
    const book = plane(0.42, 0.29, paperMat(tex, 0.22), -0.12, 0.514, 0.06, g, { rx: -Math.PI / 2, ry: 0.0, rz: 0.3, cast: false, receive: false, noOutline: true });
    book.userData.noReflect = true;
  }
  // 两杯茶
  const cup = (cx, cz, teaMat) => {
    cyl(0.05, 0.04, 0.085, 12, m.ivory, cx, 0.553, cz, g);
    cyl(0.042, 0.042, 0.01, 12, teaMat, cx, 0.592, cz, g, { cast: false });
    cyl(0.06, 0.06, 0.012, 14, m.ivory, cx, 0.516, cz, g);
    torus(0.026, 0.01, m.ivory, cx + 0.055, 0.555, cz, g, { rs: 6, ts: 12 });
  };
  cup(0.18, 0.1, toon(0x8a5a2a));
  cup(0.28, -0.04, toon(0x6f9a5a));
  // 小点心碟
  cyl(0.085, 0.06, 0.018, 14, m.plateBlue, 0.05, 0.52, -0.14, g);
  sphere(0.032, toon(0xe9c07a), 0.02, 0.548, -0.14, g, 10, 8);
  sphere(0.03, m.pinkSoft, 0.09, 0.546, -0.125, g, 10, 8);
  return g;
}

function buildSuitcase(parent, m) {
  const g = group(parent, 'suitcase');
  g.position.set(-12.95, FLOOR, -4.12);
  g.rotation.y = 0.14;
  roundedBox(0.74, 0.46, 0.24, 0.06, m.creamPaint, 0, 0.28, 0, g);
  // 皮带
  const strap = [];
  for (const sx of [-0.2, 0.2]) {
    pushBox(strap, 0.06, 0.515, 0.012, sx, 0.28, 0.142);
    pushBox(strap, 0.06, 0.012, 0.3, sx, 0.54, 0);
    pushBox(strap, 0.06, 0.515, 0.012, sx, 0.28, -0.142);
  }
  merged(strap, m.camel, g);
  // 包角
  for (const sx of [-1, 1]) {
    for (const sy of [0.05, 0.51]) {
      box(0.1, 0.095, 0.03, m.brownVinyl, sx * 0.335, sy, 0.135, g);
    }
  }
  // 提手
  tube(
    [
      [-0.11, 0.54, 0],
      [-0.09, 0.63, 0],
      [0, 0.655, 0],
      [0.09, 0.63, 0],
      [0.11, 0.54, 0],
    ],
    0.02,
    m.trim,
    g,
    { seg: 14, radial: 6 }
  );
  // 铜锁扣
  box(0.07, 0.05, 0.02, m.brass, -0.08, 0.5, 0.152, g, { cast: false });
  box(0.07, 0.05, 0.02, m.brass, 0.08, 0.5, 0.152, g, { cast: false });
  // 贴纸：太阳与小船
  const tex = canvasTexture(160, 160, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#f6d77c';
    c.beginPath();
    c.arc(80, 80, 66, 0, TAU);
    c.fill();
    c.strokeStyle = '#d9542f';
    c.lineWidth = 8;
    c.stroke();
    c.fillStyle = '#c23f2c';
    c.beginPath();
    c.arc(80, 76, 26, 0, TAU);
    c.fill();
    c.fillStyle = '#1f5fa8';
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      c.moveTo(28, 108 + i * 12);
      for (let x = 28; x <= 132; x += 4) c.lineTo(x, 108 + i * 12 + Math.sin(x * 0.15) * 4);
    }
    c.lineWidth = 6;
    c.strokeStyle = '#1f5fa8';
    c.stroke();
  });
  const st = plane(0.2, 0.2, paperMat(tex, 0.24), 0.02, 0.29, 0.147, g, { rz: -0.12, cast: false, receive: false, noOutline: true });
  st.userData.noReflect = true;
  return g;
}

function buildLostBoard(parent, m) {
  const g = group(parent, 'lostBoard');
  g.position.set(-20.435, 2.28, -6.15);
  g.rotation.y = Math.PI / 2;
  const w = 1.1;
  const h = 0.83;
  // 本地：x 对应世界 -z，z 对应世界 +x
  box(w + 0.12, h + 0.12, 0.05, m.oak, 0, 0, -0.03, g);
  // 木框四条
  const fr = [];
  pushBox(fr, w + 0.16, 0.075, 0.035, 0, h / 2 + 0.03, 0.0);
  pushBox(fr, w + 0.16, 0.075, 0.035, 0, -h / 2 - 0.03, 0.0);
  pushBox(fr, 0.075, h, 0.035, -w / 2 - 0.03, 0, 0.0);
  pushBox(fr, 0.075, h, 0.035, w / 2 + 0.03, 0, 0.0);
  merged(fr, m.walnut, g);
  const face = plane(w, h, paperMat(makeLostBoardTex(), 0.32), 0, 0, 0.0, g, { cast: false, receive: false, noOutline: true });
  face.userData.noReflect = true;
  // 粉笔槽
  box(w * 0.7, 0.035, 0.07, m.walnut, 0, -h / 2 - 0.075, 0.035, g);
  for (const [cx, mat] of [
    [-0.18, m.ivory],
    [-0.05, m.lemon || m.mustard],
    [0.1, m.pinkSoft],
  ]) {
    cyl(0.012, 0.012, 0.1, 6, mat, cx, -h / 2 - 0.043, 0.045, g, { rz: Math.PI / 2, cast: false });
  }
  return g;
}

// ============================================================================
// 待合所总装
// ============================================================================
export function buildWaiting(ctx, m) {
  const g = group(null, 'interior-waiting');
  const updaters = [];

  // ---------- 靠墙室内内衬与木墙裙 ----------
  {
    // 分段以保持木板纹理比例（每段 UV 0..1，约 2.4m 六块竖板）
    const planks = (axis, a0, a1, y0, y1, fixed, thick, seg = 2.4) => {
      const len = a1 - a0;
      const n = Math.max(1, Math.ceil(len / seg));
      const sw = len / n;
      const yc = (y0 + y1) / 2;
      const hh = y1 - y0;
      for (let i = 0; i < n; i++) {
        const ac = a0 + sw * (i + 0.5);
        if (axis === 'x') box(sw - 0.004, hh, thick, m.honeyV, ac, yc, fixed, g, { cast: false });
        else box(thick, hh, sw - 0.004, m.honeyV, fixed, yc, ac, g, { cast: false });
      }
    };
    // 后墙
    box(19.0, 3.5, 0.03, m.plaster, -11.0, FLOOR + 1.75, BACK + 0.015, g, { cast: false });
    planks('x', -20.5, -1.5, FLOOR + 0.0, FLOOR + 0.83, BACK + 0.041, 0.022);
    box(19.0, 0.13, 0.04, m.trim, -11.0, FLOOR + 0.065, BACK + 0.045, g, { cast: false });
    box(19.0, 0.07, 0.055, m.trim, -11.0, FLOOR + 0.855, BACK + 0.05, g, { cast: false });
    // 左墙
    const dl = 10.9;
    const zc = -6.55;
    box(0.03, 3.5, dl, m.plaster, LEFT + 0.015, FLOOR + 1.75, zc, g, { cast: false });
    planks('z', -12.0, -1.1, FLOOR + 0.0, FLOOR + 0.83, LEFT + 0.041, 0.022);
    box(0.04, 0.13, dl, m.trim, LEFT + 0.045, FLOOR + 0.065, zc, g, { cast: false });
    box(0.055, 0.07, dl, m.trim, LEFT + 0.05, FLOOR + 0.855, zc, g, { cast: false });
    // 右墙实墙段（窗洞 z -10.2..-3.4）
    for (const seg of [
      { z0: -12.0, z1: -10.25 },
      { z0: -3.35, z1: -1.1 },
    ]) {
      const zc2 = (seg.z0 + seg.z1) / 2;
      const d2 = seg.z1 - seg.z0;
      box(0.03, 3.5, d2, m.plaster, RIGHT - 0.015, FLOOR + 1.75, zc2, g, { cast: false });
      planks('z', seg.z0, seg.z1, FLOOR + 0.0, FLOOR + 0.83, RIGHT - 0.041, 0.022);
      box(0.04, 0.13, d2, m.trim, RIGHT - 0.045, FLOOR + 0.065, zc2, g, { cast: false });
      box(0.055, 0.07, d2, m.trim, RIGHT - 0.05, FLOOR + 0.855, zc2, g, { cast: false });
    }
  }

  // ---------- 长椅 ----------
  buildBench(g, m, { x: -20.02, z: -6.15, ry: Math.PI / 2, len: 2.6, seats: 3 });
  buildBench(g, m, { x: -11.0, z: -4.36, ry: 0, len: 2.7, seats: 3 });
  buildBench(g, m, { x: -6.45, z: -8.55, ry: 0, len: 2.2, seats: 2 });

  buildTeaTable(g, m);
  buildSuitcase(g, m);

  // ---------- 售票窗口与时刻表 ----------
  buildTicketWindow(g, m);

  {
    // 时刻表
    const tw = 5.5;
    const th = 2.06;
    const tx = -9.9;
    const ty = 2.32;
    const board = group(g, 'timetable');
    board.position.set(tx, ty, LZ + 0.01);
    box(tw + 0.1, th + 0.1, 0.05, m.oak, 0, 0, 0.025, board);
    const frame = [];
    pushBox(frame, tw + 0.26, 0.12, 0.085, 0, th / 2 + 0.06, 0.06);
    pushBox(frame, tw + 0.26, 0.12, 0.085, 0, -th / 2 - 0.06, 0.06);
    pushBox(frame, 0.12, th + 0.02, 0.085, -tw / 2 - 0.07, 0, 0.06);
    pushBox(frame, 0.12, th + 0.02, 0.085, tw / 2 + 0.07, 0, 0.06);
    merged(frame, m.walnut, board);
    const face = plane(tw, th, paperMat(makeTimetableTex(), 0.32), 0, 0, 0.056, board, { cast: false, receive: false, noOutline: true });
    face.userData.noReflect = true;
    // 四角图钉
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        sphere(0.028, m.brass, sx * (tw / 2 - 0.07), sy * (th / 2 - 0.07), 0.075, board, 8, 6, { cast: false });
      }
    }
  }

  // ---------- 纸箱堆（左后角） ----------
  makeCardboardBox(g, m, { x: -19.82, y: FLOOR, z: -11.42, w: 0.74, h: 0.56, d: 0.6, ry: 0.05, label: '日都港\n取扱注意', labelColor: '#22385f', sub: 'FERRY OFFICE', seed: 3 });
  makeCardboardBox(g, m, { x: -19.02, y: FLOOR, z: -11.47, w: 0.64, h: 0.46, d: 0.52, ry: -0.07, label: '取扱注意', labelColor: '#a52f22', sub: 'われもの', emblem: true, seed: 8 });
  makeCardboardBox(g, m, { x: -19.86, y: FLOOR + 0.56, z: -11.45, w: 0.56, h: 0.4, d: 0.46, ry: 0.16, label: '書類', labelColor: '#22385f', sub: '日都港', seed: 13 });
  makeCardboardBox(g, m, { x: -19.0, y: FLOOR + 0.46, z: -11.46, w: 0.44, h: 0.3, d: 0.38, ry: -0.19, label: '日都港', labelColor: '#22385f', seed: 21 });

  // ---------- 落地电风扇 ----------
  const fan = buildFan(g, m);
  updaters.push((t) => fan.update(t));

  // ---------- 伞桶与门口地垫 ----------
  buildUmbrellaStand(g, m);
  {
    // 地垫
    const mat = group(g, 'doorMat');
    mat.position.set(-3.95, FLOOR, -2.15);
    mat.rotation.y = 0.025;
    box(1.55, 0.03, 0.9, m.trim, 0, 0.015, 0, mat);
    const tex = canvasTexture(768, 448, (c, w, h) => {
      c.fillStyle = '#24405f';
      c.fillRect(0, 0, w, h);
      const r = rng(66);
      // 编织纹理
      for (let y = 0; y < h; y += 5) {
        c.fillStyle = y % 10 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.08)';
        c.fillRect(0, y, w, 2.5);
      }
      for (let x = 0; x < w; x += 9) {
        c.fillStyle = 'rgba(0,0,0,0.06)';
        c.fillRect(x + (r() - 0.5) * 3, 0, 2, h);
      }
      c.strokeStyle = '#f2e3b8';
      c.lineWidth = 10;
      rr(c, 18, 18, w - 36, h - 36, 22);
      c.stroke();
      c.lineWidth = 3;
      rr(c, 36, 36, w - 72, h - 72, 14);
      c.stroke();
      c.fillStyle = '#f6e8bf';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 132px ${JP_DISPLAY}`;
      c.fillText('WELCOME', w / 2, 186);
      c.fillStyle = '#f2b45a';
      c.font = `800 50px ${JP_SANS}`;
      c.fillText('日都港フェリー待合所', w / 2, 318);
      // 小波浪
      c.strokeStyle = 'rgba(246,232,191,0.8)';
      c.lineWidth = 5;
      c.lineCap = 'round';
      for (const sx of [110, 384, 658]) {
        c.beginPath();
        for (let x = sx - 34; x <= sx + 34; x += 3) {
          const y = 390 + Math.sin((x - sx) * 0.22) * 6;
          if (x === sx - 34) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
    });
    const top = plane(1.5, 0.86, paperMat(tex, 0.18), 0, 0.033, 0, mat, { rx: -Math.PI / 2, cast: false, receive: false, noOutline: true });
    top.userData.noReflect = true;
  }

  // ---------- 书架 ----------
  buildBookshelf(g, m);
  buildLuggageRack(g, m);
  buildHatHooks(g, m);

  // ---------- 墙面：海报、挂钟、失物小黑板 ----------
  const posterAnims = [];
  const p1 = makePoster(g, m, { x: -3.92, y: 1.88, z: LZ + 0.005, w: 1.92, h: 1.4, tex: makePosterSummerTex(), curl: { a: 0.34, b: 0.27, phase: 0.4 } });
  const p2 = makePoster(g, m, { x: LEFT + 0.045, y: 2.2, z: -2.95, rotY: Math.PI / 2, w: 1.65, h: 2.24, tex: makePosterWelcomeTex(), curl: { a: 0.3, b: 0.24, phase: 1.9 } });
  const p3 = makePoster(g, m, { x: LEFT + 0.045, y: 2.06, z: -9.16, rotY: Math.PI / 2, w: 1.56, h: 1.22, tex: makePosterMatsuriTex(), curl: { a: 0.28, b: 0.22, phase: 3.2 } });
  for (const p of [p1, p2, p3]) posterAnims.push(...p.anims);
  updaters.push((t) => {
    for (const a of posterAnims) {
      if (a.kind === 'curl') a.pivot.rotation.x = a.base + Math.sin(t * a.speed + a.phase) * a.amp;
    }
  });

  const clock = makeClock(g, m, { x: -4.72, y: 3.06, z: LZ + 0.005, r: 0.34, hour: 2, minute: 40, rotZ: 0.09, label: '日都港' });
  updaters.push((t) => {
    if (clock.secondHand) clock.secondHand.rotation.z = -(frac((t + 9) / 60)) * TAU;
  });

  buildLostBoard(g, m);

  // ---------- 天花暖色吊灯与点光源 ----------
  makePendant(g, m, { x: -13.3, y: 2.74, z: -6.2, ceilingY: CEIL, r: 0.25 });
  makePendant(g, m, { x: -8.7, y: 2.74, z: -6.2, ceilingY: CEIL, r: 0.25 });

  const lightMain = new THREE.PointLight(0xffd7a2, 62, 19, 1.6);
  lightMain.name = 'light-waiting';
  lightMain.position.set(-11.0, 3.0, -6.3);
  g.add(lightMain);
  // 售票窗口与后墙补一盏很弱的暖光，让阴凉处的文字与售票台更清楚（不投影）
  const lightBack = new THREE.PointLight(0xffdcaa, 10, 8, 1.6);
  lightBack.name = 'light-waiting-ticket';
  lightBack.position.set(-15.3, 2.5, -10.4);
  g.add(lightBack);

  // ---------- 窗格暖光片（伏在室内地面上，很淡） ----------
  {
    const tex = canvasTexture(256, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const gv = c.createLinearGradient(0, 0, 0, h);
      gv.addColorStop(0, 'rgba(255,214,150,0.85)');
      gv.addColorStop(1, 'rgba(255,200,120,0.12)');
      c.fillStyle = gv;
      c.fillRect(10, 8, w - 20, h - 16);
      c.globalCompositeOperation = 'destination-in';
      const gh = c.createLinearGradient(0, 0, w, 0);
      gh.addColorStop(0, 'rgba(0,0,0,0)');
      gh.addColorStop(0.12, 'rgba(0,0,0,1)');
      gh.addColorStop(0.88, 'rgba(0,0,0,1)');
      gh.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gh;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = 'rgba(0,0,0,0.55)';
      c.fillRect(w * 0.48, 0, 7, h);
      c.fillRect(w * 0.72, 0, 7, h);
    });
    const lm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: true });
    for (const [px, pz, pw, ph, ry] of [
      [-15.3, -3.1, 3.6, 2.4, -0.22],
      [-8.1, -3.3, 3.8, 2.4, -0.2],
    ]) {
      const patch = plane(pw, ph, lm, px, FLOOR + 0.012, pz, g, { rx: -Math.PI / 2, rz: ry, cast: false, receive: false, noOutline: true, renderOrder: 1 });
      patch.userData.noReflect = true;
    }
  }

  return {
    group: g,
    update(t) {
      for (const u of updaters) u(t);
    },
  };
}
