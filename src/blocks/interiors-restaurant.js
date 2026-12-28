// 区块 E：洋食コフネ 室内陈设
// 室内范围 x 10.35..24.65, z -22.7..-12.25，地板顶 y=0.2，吊顶 y=3.8；
// 正面橱窗 z=-12（x 11.4..18.7），玻璃门 x 20.6..23.3，右侧窗 x=25（z -19.2..-14.2）。
import * as THREE from 'three';
import { RESTAURANT } from '../core/constants.js';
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
  textPlateMat,
  handText,
  measureHand,
  rr,
  makePlant,
  makePoster,
  makeClock,
  makePendant,
  makeCeilingFan,
  makeCurtain,
  makeSteam,
  makeTablecloth,
  makeGlass,
  makeBottle,
  makeTableBase,
} from './interiors-common.js';

const CEIL = RESTAURANT.ceilingY; // 3.8
const BACK = RESTAURANT.interior.minZ; // -22.7
const LEFT = RESTAURANT.interior.minX; // 10.35
const RIGHT = RESTAURANT.interior.maxX; // 24.65
const FRONT = RESTAURANT.interior.maxZ; // -12.25
const LZ = BACK + 0.032; // 后墙内衬前表面 -22.67，再留 0.002 防止贴墙饰件被遮挡
const LX = LEFT + 0.025; // 左墙内衬前表面 10.375
const RX = RIGHT - 0.025; // 右墙内衬前表面 24.625

// ============================================================================
// 画布纹理：粉笔菜单、厨房、海报、桌牌等
// ============================================================================
function makeMenuBoardTex() {
  return canvasTexture(1536, 600, (c, w, h) => {
    const r = rng(1977);
    // 黑板底
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#253b34');
    bg.addColorStop(0.55, '#21352f');
    bg.addColorStop(1, '#1b2d28');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    // 粉笔灰擦拭痕
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 70 + r() * 180;
      const rg = c.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, r() > 0.45 ? 'rgba(255,255,255,0.055)' : 'rgba(255,255,255,0.025)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 16; i++) {
      const y = 60 + r() * (h - 120);
      c.strokeStyle = 'rgba(255,255,255,0.035)';
      c.lineWidth = 10 + r() * 16;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(r() * w * 0.4, y);
      c.quadraticCurveTo(w * 0.5, y + (r() - 0.5) * 30, w * (0.6 + r() * 0.4), y + (r() - 0.5) * 20);
      c.stroke();
    }
    fillNoise(c, w, h, r, { alpha: 0.05, light: true, count: 2400, size: 1.5 });

    // 标题
    handText(c, '洋食コフネ メニュー', 768, 70, {
      size: 74,
      weight: '800',
      font: JP_DISPLAY,
      color: '#fff1c2',
      seed: 7,
      jitter: 2.2,
      rot: 0.016,
      spacing: 2,
      shadow: 'rgba(0,0,0,0.35)',
    });
    // 标题两边的粉笔小星星
    for (const [sx, sy, ss] of [
      [270, 56, 20],
      [1262, 62, 22],
      [318, 92, 11],
      [1230, 96, 12],
    ]) {
      c.save();
      c.translate(sx, sy);
      c.strokeStyle = '#ffe27a';
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI;
        c.beginPath();
        c.moveTo(-Math.cos(a) * ss, -Math.sin(a) * ss);
        c.lineTo(Math.cos(a) * ss, Math.sin(a) * ss);
        c.stroke();
      }
      c.restore();
    }
    // 标题下的粉色波浪线
    c.strokeStyle = '#ff9fb6';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    for (let x = 400; x <= 1136; x += 6) {
      const y = 123 + Math.sin(x * 0.05) * 4;
      if (x === 400) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();

    // 菜单两列
    const cols = [
      {
        x0: 60,
        rows: [
          ['カツカレー', '850円', '#ffe27a'],
          ['オムライス', '750円', '#fbf6e8'],
          ['ハンバーグ', '900円', '#ffb3c7'],
          ['ナポリタン', '700円', '#ffd2a6'],
        ],
      },
      {
        x0: 816,
        rows: [
          ['クリームソーダ', '450円', '#9ff0dc'],
          ['ラムネ', '300円', '#a8dcff'],
          ['コーヒー', '380円', '#f8ead0'],
          ['メロンソーダ', '420円', '#bdf2a6'],
        ],
      },
    ];
    cols.forEach((col, ci) => {
      const rc = rng(300 + ci * 17);
      col.rows.forEach(([name, price, color], i) => {
        const y = 186 + i * 80;
        const xN = col.x0 + 14;
        const xP = col.x0 + 640 - 10;
        const wN = handText(c, name, xN, y, {
          size: 48,
          weight: '800',
          font: JP_SANS,
          color,
          align: 'left',
          seed: 10 + i * 5 + ci * 31,
          jitter: 1.8,
          rot: 0.02,
          shadow: 'rgba(0,0,0,0.3)',
        });
        const wp = measureHand(c, price, { size: 48, weight: '800', font: JP_SANS });
        const xpStart = xP - wp;
        handText(c, price, xP, y, {
          size: 48,
          weight: '800',
          font: JP_SANS,
          color: i % 2 === 0 ? '#fff6e0' : color,
          align: 'right',
          seed: 60 + i * 7 + ci * 19,
          jitter: 1.6,
          rot: 0.02,
          shadow: 'rgba(0,0,0,0.3)',
        });
        // 点线
        c.fillStyle = 'rgba(250,245,230,0.55)';
        const start = xN + wN + 18;
        const end = xpStart - 16;
        for (let x = start; x < end; x += 16) {
          c.beginPath();
          c.arc(x, y + 10 + (rc() - 0.5) * 3, 2.6, 0, TAU);
          c.fill();
        }
        // 行下彩色短划
        c.strokeStyle = color;
        c.globalAlpha = 0.5;
        c.lineWidth = 3.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(xN + 2, y + 34);
        c.quadraticCurveTo(xN + 90, y + 38 + (rc() - 0.5) * 4, xN + 180 + rc() * 60, y + 33);
        c.stroke();
        c.globalAlpha = 1;
      });
    });

    // 底部中间小字
    handText(c, 'お持ち帰りできます', 768, 552, {
      size: 30,
      weight: '700',
      font: JP_SANS,
      color: '#ffe27a',
      seed: 91,
      jitter: 1.4,
    });

    // 左下角：咖喱饭涂鸦
    {
      const cx = 330;
      const cy = 532;
      c.strokeStyle = '#fbf6e8';
      c.fillStyle = 'rgba(251,246,232,0.92)';
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(cx, cy + 6, 118, 38, 0, 0, TAU);
      c.stroke();
      c.fillStyle = '#ffe27a';
      c.beginPath();
      c.ellipse(cx - 40, cy - 2, 46, 26, -0.1, 0, TAU);
      c.fill();
      c.fillStyle = '#c98a45';
      c.beginPath();
      c.ellipse(cx + 34, cy + 4, 56, 24, 0.05, 0, TAU);
      c.fill();
      c.fillStyle = '#ffe9a8';
      for (let k = 0; k < 4; k++) {
        c.save();
        c.translate(cx + 10 + k * 14, cy - 8 - k * 2);
        c.rotate(-0.3 + k * 0.2);
        c.beginPath();
        c.roundRect(-22, -6, 44, 12, 5);
        c.fill();
        c.restore();
      }
      c.fillStyle = '#9fe38a';
      for (const [px, py] of [
        [cx - 56, cy - 12],
        [cx - 36, cy - 20],
        [cx - 72, cy + 0],
      ]) {
        c.beginPath();
        c.arc(px, py, 6, 0, TAU);
        c.fill();
      }
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 4;
      for (const sx of [cx - 20, cx + 10]) {
        c.beginPath();
        c.moveTo(sx, cy - 34);
        c.bezierCurveTo(sx - 10, cy - 44, sx + 10, cy - 52, sx, cy - 62);
        c.stroke();
      }
    }
    // 右下角：奶油苏打涂鸦
    {
      const cx = 1260;
      const cy = 520;
      c.strokeStyle = '#fbf6e8';
      c.lineWidth = 5;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(cx - 36, cy - 30);
      c.lineTo(cx - 28, cy + 42);
      c.lineTo(cx + 28, cy + 42);
      c.lineTo(cx + 36, cy - 30);
      c.closePath();
      c.stroke();
      c.fillStyle = 'rgba(110,220,195,0.8)';
      c.beginPath();
      c.moveTo(cx - 31, cy - 6);
      c.lineTo(cx - 26, cy + 38);
      c.lineTo(cx + 26, cy + 38);
      c.lineTo(cx + 31, cy - 6);
      c.closePath();
      c.fill();
      c.fillStyle = '#fbf6e8';
      c.beginPath();
      c.arc(cx - 8, cy - 34, 24, 0, TAU);
      c.arc(cx + 14, cy - 40, 20, 0, TAU);
      c.fill();
      c.fillStyle = '#ff7a8a';
      c.beginPath();
      c.arc(cx + 6, cy - 66, 10, 0, TAU);
      c.fill();
      c.strokeStyle = '#ff7a8a';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(cx + 6, cy - 76);
      c.lineTo(cx + 16, cy - 88);
      c.stroke();
      c.strokeStyle = '#ffe27a';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(cx + 6, cy - 36);
      c.lineTo(cx + 40, cy - 88);
      c.stroke();
      c.strokeStyle = '#fbf6e8';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(cx - 12, cy + 42);
      c.lineTo(cx - 12, cy + 52);
      c.moveTo(cx - 26, cy + 54);
      c.lineTo(cx + 26, cy + 54);
      c.stroke();
    }

    // 内圈细边
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 3;
    c.strokeRect(14, 14, w - 28, h - 28);
  });
}

function makeKitchenTex() {
  return canvasTexture(1040, 384, (c, w, h) => {
    // 暖橙色厨房背景
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#a85a2c');
    bg.addColorStop(0.5, '#d58543');
    bg.addColorStop(1, '#eeb068');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    // 瓷砖墙（下半部）
    for (let row = 0; row < 4; row++) {
      const y = 196 + row * 48;
      for (let x = -30 + (row % 2) * 48; x < w; x += 96) {
        c.fillStyle = `rgba(255,225,170,${0.05 + ((row * 7 + x) % 5) * 0.012})`;
        c.fillRect(x + 2, y + 2, 92, 44);
        c.strokeStyle = 'rgba(110,55,22,0.32)';
        c.lineWidth = 2.5;
        c.strokeRect(x + 2, y + 2, 92, 44);
      }
    }
    // 抽油烟罩（左上）
    c.fillStyle = '#4a2a1c';
    c.beginPath();
    c.moveTo(30, 0);
    c.lineTo(420, 0);
    c.lineTo(392, 78);
    c.lineTo(58, 78);
    c.closePath();
    c.fill();
    c.fillStyle = '#331b11';
    c.fillRect(58, 78, 334, 14);
    const hg = c.createLinearGradient(0, 92, 0, 130);
    hg.addColorStop(0, 'rgba(255,180,80,0.75)');
    hg.addColorStop(1, 'rgba(255,180,80,0)');
    c.fillStyle = hg;
    c.fillRect(84, 92, 282, 40);
    // 灶台后板
    c.fillStyle = '#7a4528';
    c.fillRect(96, 118, 258, 266);
    c.strokeStyle = '#5c2f1a';
    c.lineWidth = 6;
    c.strokeRect(96, 118, 258, 266);
    // 灶台区的暖光
    const glow = c.createRadialGradient(230, 270, 10, 230, 270, 220);
    glow.addColorStop(0, 'rgba(255,196,96,0.72)');
    glow.addColorStop(0.5, 'rgba(255,170,70,0.3)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    c.fillStyle = glow;
    c.fillRect(0, 100, 470, 284);
    // 炉架横杆
    c.fillStyle = '#3a2114';
    c.fillRect(110, 322, 230, 12);
    c.fillRect(130, 344, 190, 8);
    // 挂着的汤勺与锅铲
    c.strokeStyle = '#35201a';
    c.lineCap = 'round';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(486, 0);
    c.lineTo(486, 154);
    c.moveTo(540, 0);
    c.lineTo(540, 140);
    c.stroke();
    c.fillStyle = '#35201a';
    c.beginPath();
    c.ellipse(486, 172, 24, 30, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.roundRect(524, 136, 34, 56, 8);
    c.fill();
    // 右侧木搁板
    c.fillStyle = '#6b3c22';
    c.fillRect(592, 150, 420, 16);
    c.fillStyle = 'rgba(255,220,160,0.25)';
    c.fillRect(592, 150, 420, 4);
    // 搁板上的盘子与罐子
    for (const [px, pr] of [
      [650, 32],
      [716, 28],
      [774, 34],
    ]) {
      c.fillStyle = '#f5ead2';
      c.beginPath();
      c.arc(px, 150 - pr, pr, 0, TAU);
      c.fill();
      c.strokeStyle = '#c9a878';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(px, 150 - pr, pr - 9, 0, TAU);
      c.stroke();
      c.fillStyle = '#b98a5a';
      c.beginPath();
      c.arc(px, 150 - pr, 7, 0, TAU);
      c.fill();
    }
    const jar = (x, jw, jh, col, lid) => {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(x, 150 - jh, jw, jh, 8);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.fillRect(x + 6, 150 - jh + 8, 7, jh - 18);
      c.fillStyle = lid;
      c.fillRect(x - 3, 150 - jh - 10, jw + 6, 12);
    };
    jar(836, 46, 70, '#c98434', '#5a3826');
    jar(898, 40, 56, '#8f3b2a', '#e9d8b8');
    jar(954, 44, 78, '#4f7a45', '#5a3826');
    // 搁板下方挂的铜锅
    c.fillStyle = '#b96a3c';
    c.beginPath();
    c.arc(680, 214, 34, Math.PI, 0);
    c.lineTo(714, 240);
    c.lineTo(646, 240);
    c.closePath();
    c.fill();
    c.fillStyle = '#e09a5c';
    c.fillRect(656, 206, 10, 28);
    c.fillStyle = '#35201a';
    c.fillRect(672, 174, 8, 12);
    // 右上方吊灯
    const lg = c.createRadialGradient(900, 96, 4, 900, 96, 110);
    lg.addColorStop(0, 'rgba(255,236,170,0.95)');
    lg.addColorStop(0.35, 'rgba(255,214,120,0.45)');
    lg.addColorStop(1, 'rgba(255,200,90,0)');
    c.fillStyle = lg;
    c.fillRect(780, 0, 240, 210);
    c.fillStyle = '#3a2216';
    c.fillRect(896, 0, 8, 46);
    c.beginPath();
    c.moveTo(876, 46);
    c.lineTo(924, 46);
    c.lineTo(952, 86);
    c.lineTo(848, 86);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffe9b0';
    c.beginPath();
    c.ellipse(900, 90, 30, 12, 0, 0, TAU);
    c.fill();
    // 右下角蔬菜盆
    c.fillStyle = '#e8d2a8';
    c.beginPath();
    c.ellipse(840, 356, 82, 26, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#f5e6c4';
    c.beginPath();
    c.ellipse(840, 342, 80, 20, 0, 0, TAU);
    c.fill();
    for (const [vx, vy, vr, col] of [
      [800, 330, 22, '#d8452f'],
      [832, 322, 24, '#e0633a'],
      [864, 330, 21, '#d8452f'],
      [822, 314, 16, '#6fae4a'],
      [852, 312, 16, '#5a9a3e'],
      [882, 340, 15, '#f0c23a'],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(vx, vy, vr, 0, TAU);
      c.fill();
    }
    // 灶台蒸汽
    c.strokeStyle = 'rgba(255,245,225,0.5)';
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (const sx of [190, 250, 310]) {
      c.beginPath();
      c.moveTo(sx, 170);
      c.bezierCurveTo(sx - 20, 146, sx + 20, 128, sx, 104);
      c.bezierCurveTo(sx - 16, 84, sx + 10, 66, sx, 44);
      c.stroke();
    }
    // 左边缘暗角
    const vg = c.createLinearGradient(0, 0, 80, 0);
    vg.addColorStop(0, 'rgba(50,25,12,0.45)');
    vg.addColorStop(1, 'rgba(50,25,12,0)');
    c.fillStyle = vg;
    c.fillRect(0, 0, 80, h);
  });
}

function makeCreamSodaPosterTex() {
  return canvasTexture(512, 700, (c, w, h) => {
    c.fillStyle = '#7fd3c0';
    c.fillRect(0, 0, w, h);
    // 斜向浅色条纹
    c.save();
    c.globalAlpha = 0.16;
    c.fillStyle = '#ffffff';
    for (let i = -h; i < w + h; i += 74) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 30, 0);
      c.lineTo(i + 30 + h, h);
      c.lineTo(i + h, h);
      c.closePath();
      c.fill();
    }
    c.restore();
    // 顶部文字带
    c.fillStyle = '#faf2dd';
    c.fillRect(0, 0, w, 120);
    c.fillStyle = '#165247';
    c.fillRect(0, 118, w, 8);
    handText(c, 'クリームソーダ', 256, 62, {
      size: 56,
      weight: '800',
      font: JP_DISPLAY,
      color: '#165247',
      seed: 4,
      jitter: 1.6,
      spacing: 2,
    });
    // 背后圆形光晕
    c.fillStyle = '#fbf4e2';
    c.beginPath();
    c.ellipse(256, 372, 176, 196, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#165247';
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(256, 372, 176, 196, 0, 0, TAU);
    c.stroke();
    // 高脚杯
    c.strokeStyle = '#1d5f5a';
    c.lineWidth = 9;
    c.lineJoin = 'round';
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.beginPath();
    c.moveTo(178, 246);
    c.lineTo(202, 470);
    c.quadraticCurveTo(256, 488, 310, 470);
    c.lineTo(334, 246);
    c.closePath();
    c.fill();
    c.stroke();
    // 汽水
    c.fillStyle = '#35bfa8';
    c.beginPath();
    c.moveTo(188, 312);
    c.lineTo(206, 466);
    c.quadraticCurveTo(256, 480, 306, 466);
    c.lineTo(324, 312);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(20,110,100,0.35)';
    c.beginPath();
    c.ellipse(256, 466, 50, 10, 0, 0, TAU);
    c.fill();
    // 气泡
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [bx, by, br] of [
      [212, 420, 7],
      [236, 386, 5],
      [288, 430, 8],
      [302, 366, 5],
      [224, 340, 6],
      [274, 402, 4],
    ]) {
      c.beginPath();
      c.arc(bx, by, br, 0, TAU);
      c.fill();
    }
    // 冰淇淋球
    c.fillStyle = '#fdf6e4';
    c.beginPath();
    c.arc(216, 282, 48, 0, TAU);
    c.arc(288, 276, 46, 0, TAU);
    c.arc(254, 238, 44, 0, TAU);
    c.fill();
    c.strokeStyle = '#1d5f5a';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(254, 226, 42, Math.PI * 1.08, Math.PI * 1.92);
    c.stroke();
    c.beginPath();
    c.moveTo(172, 262);
    c.quadraticCurveTo(256, 232, 340, 262);
    c.stroke();
    // 樱桃
    c.fillStyle = '#d8302a';
    c.beginPath();
    c.arc(262, 180, 26, 0, TAU);
    c.fill();
    c.strokeStyle = '#165247';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(262, 156);
    c.quadraticCurveTo(282, 128, 312, 124);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.beginPath();
    c.arc(252, 170, 7, 0, TAU);
    c.fill();
    // 吸管
    c.strokeStyle = '#d8302a';
    c.lineWidth = 12;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(296, 320);
    c.lineTo(366, 150);
    c.stroke();
    c.strokeStyle = '#fdf6e4';
    c.lineWidth = 12;
    c.setLineDash([14, 22]);
    c.beginPath();
    c.moveTo(296, 320);
    c.lineTo(366, 150);
    c.stroke();
    c.setLineDash([]);
    // 杯脚
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.strokeStyle = '#1d5f5a';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(246, 482);
    c.lineTo(238, 560);
    c.lineTo(274, 560);
    c.lineTo(266, 482);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(256, 570, 78, 20, 0, 0, TAU);
    c.fill();
    c.stroke();
    // 价格圆牌
    c.fillStyle = '#cf4a35';
    c.beginPath();
    c.arc(404, 584, 62, 0, TAU);
    c.fill();
    c.strokeStyle = '#fbf4e2';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(404, 584, 54, 0, TAU);
    c.stroke();
    c.fillStyle = '#fff8e8';
    c.font = `800 40px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('450円', 404, 588);
    // 底部小字
    c.fillStyle = '#134a40';
    c.font = `800 30px ${JP_SANS}`;
    c.textAlign = 'center';
    c.fillText('つめたくて、しゅわしゅわ', 220, 654);
    // 白边
    c.strokeStyle = '#fbf4e2';
    c.lineWidth = 12;
    c.strokeRect(6, 6, w - 12, h - 12);
  });
}

function makeRamunePosterTex() {
  return canvasTexture(512, 680, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, 470);
    bg.addColorStop(0, '#2f8fe0');
    bg.addColorStop(1, '#c2ebfc');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    // 海
    const sea = c.createLinearGradient(0, 452, 0, h);
    sea.addColorStop(0, '#1f8fc9');
    sea.addColorStop(1, '#1268a8');
    c.fillStyle = sea;
    c.fillRect(0, 452, w, h - 452);
    // 太阳光晕
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.beginPath();
    c.arc(256, 320, 176, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(256, 320, 202, 0, TAU);
    c.stroke();
    // 云
    c.fillStyle = '#ffffff';
    for (const [cx, cy, cr] of [
      [84, 170, 34],
      [124, 158, 42],
      [164, 174, 30],
      [420, 210, 30],
      [456, 200, 38],
      [486, 216, 26],
    ]) {
      c.beginPath();
      c.arc(cx, cy, cr, 0, TAU);
      c.fill();
    }
    // 波普射线
    c.save();
    c.translate(256, 320);
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = 7;
    c.lineCap = 'round';
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + 0.2;
      c.beginPath();
      c.moveTo(Math.cos(a) * 214, Math.sin(a) * 214);
      c.lineTo(Math.cos(a) * 252, Math.sin(a) * 252);
      c.stroke();
    }
    c.restore();

    // 弹珠汽水瓶
    c.save();
    c.translate(256, 320);
    c.rotate(-0.06);
    c.strokeStyle = '#14538f';
    c.lineWidth = 10;
    c.lineJoin = 'round';
    c.fillStyle = 'rgba(196,238,255,0.92)';
    // 瓶身
    c.beginPath();
    c.moveTo(-38, -8);
    c.quadraticCurveTo(-78, 10, -82, 70);
    c.lineTo(-82, 250);
    c.quadraticCurveTo(-82, 286, -48, 286);
    c.lineTo(48, 286);
    c.quadraticCurveTo(82, 286, 82, 250);
    c.lineTo(82, 70);
    c.quadraticCurveTo(78, 10, 38, -8);
    c.lineTo(22, -34);
    c.lineTo(22, -78);
    c.quadraticCurveTo(40, -94, 36, -114);
    c.lineTo(-36, -114);
    c.quadraticCurveTo(-40, -94, -22, -78);
    c.lineTo(-22, -34);
    c.closePath();
    c.fill();
    c.stroke();
    // 瓶身高光
    c.fillStyle = 'rgba(255,255,255,0.65)';
    c.beginPath();
    c.roundRect(-64, 60, 16, 190, 8);
    c.fill();
    c.beginPath();
    c.roundRect(52, 90, 9, 140, 5);
    c.fill();
    // 瓶内弹珠
    c.fillStyle = '#8fd8ee';
    c.beginPath();
    c.arc(0, 6, 26, 0, TAU);
    c.fill();
    c.strokeStyle = '#14538f';
    c.lineWidth = 6;
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.beginPath();
    c.arc(-8, -3, 7, 0, TAU);
    c.fill();
    // 标签
    c.fillStyle = '#fdf4dc';
    c.beginPath();
    c.roundRect(-74, 120, 148, 96, 10);
    c.fill();
    c.strokeStyle = '#c23f2c';
    c.lineWidth = 7;
    c.beginPath();
    c.roundRect(-66, 128, 132, 80, 7);
    c.stroke();
    c.fillStyle = '#1b4b8a';
    c.font = `800 52px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('ラムネ', 0, 170);
    c.strokeStyle = '#14538f';
    c.lineWidth = 10;
    c.lineJoin = 'round';
    c.fillStyle = 'rgba(210,244,255,0.95)';
    c.beginPath();
    c.moveTo(-38, -8);
    c.quadraticCurveTo(-78, 10, -82, 70);
    c.lineTo(-82, 250);
    c.quadraticCurveTo(-82, 286, -48, 286);
    c.lineTo(48, 286);
    c.quadraticCurveTo(82, 286, 82, 250);
    c.lineTo(82, 70);
    c.quadraticCurveTo(78, 10, 38, -8);
    c.lineTo(22, -34);
    c.lineTo(22, -78);
    c.quadraticCurveTo(40, -94, 36, -114);
    c.lineTo(-36, -114);
    c.quadraticCurveTo(-40, -94, -22, -78);
    c.lineTo(-22, -34);
    c.closePath();
    c.stroke();
    // 瓶盖
    c.fillStyle = '#35b56a';
    c.beginPath();
    c.roundRect(-40, -136, 80, 24, 10);
    c.fill();
    c.strokeStyle = '#14538f';
    c.lineWidth = 8;
    c.stroke();
    c.restore();

    // 白色海浪
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 8;
    c.lineCap = 'round';
    for (const [wy, amp, ph] of [
      [520, 10, 0.0],
      [596, 12, 1.4],
      [648, 9, 2.6],
    ]) {
      c.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = wy + Math.sin(x * 0.035 + ph) * amp;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }

    // 标题
    handText(c, 'ラムネ', 256, 86, {
      size: 96,
      weight: '800',
      font: JP_DISPLAY,
      color: '#ffffff',
      stroke: '#14538f',
      strokeWidth: 16,
      seed: 5,
      jitter: 2,
      spacing: 4,
    });
    c.fillStyle = '#14538f';
    c.font = `800 30px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('ひんやり びんづめ', 256, 148);
    // 价格圆牌
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.arc(420, 578, 58, 0, TAU);
    c.fill();
    c.strokeStyle = '#17325e';
    c.lineWidth = 6;
    c.beginPath();
    c.arc(420, 578, 50, 0, TAU);
    c.stroke();
    c.fillStyle = '#17325e';
    c.font = `800 38px ${JP_SANS}`;
    c.fillText('300円', 420, 582);
    // 白边
    c.strokeStyle = '#ffffff';
    c.lineWidth = 12;
    c.strokeRect(6, 6, w - 12, h - 12);
  });
}

function makeKofunePosterTex() {
  return canvasTexture(640, 470, (c, w, h) => {
    c.fillStyle = '#f6ecd2';
    c.fillRect(0, 0, w, h);
    const r = rng(303);
    for (let i = 0; i < 16; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 40 + r() * 90;
      const rg = c.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, 'rgba(170,130,80,0.06)');
      rg.addColorStop(1, 'rgba(170,130,80,0)');
      c.fillStyle = rg;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    fillNoise(c, w, h, r, { alpha: 0.05, light: false, count: 900, size: 1.6 });
    // 砖红双线边框
    c.strokeStyle = '#a8442f';
    c.lineWidth = 12;
    c.strokeRect(16, 16, w - 32, h - 32);
    c.lineWidth = 4;
    c.strokeRect(32, 32, w - 64, h - 64);
    // 四角小菱形
    for (const [dx, dy] of [
      [48, 48],
      [w - 48, 48],
      [48, h - 48],
      [w - 48, h - 48],
    ]) {
      c.save();
      c.translate(dx, dy);
      c.rotate(Math.PI / 4);
      c.fillStyle = '#1f5548';
      c.fillRect(-7, -7, 14, 14);
      c.restore();
    }
    // 顶部小字
    c.fillStyle = '#1f5548';
    c.font = `800 24px ${JP_SANS}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('HITOGASHIMA DINING', w / 2, 66);
    // 主标题
    handText(c, '洋食コフネ', w / 2 + 3, 138, {
      size: 104,
      weight: '800',
      font: JP_DISPLAY,
      color: 'rgba(124,47,34,0.55)',
      seed: 3,
      jitter: 0,
      rot: 0,
      spacing: 8,
    });
    handText(c, '洋食コフネ', w / 2, 134, {
      size: 104,
      weight: '800',
      font: JP_DISPLAY,
      color: '#a8442f',
      seed: 3,
      jitter: 0,
      rot: 0,
      spacing: 8,
    });
    c.fillStyle = '#1f5548';
    c.font = `800 34px ${JP_SANS}`;
    c.fillText('港の洋食屋さん', w / 2, 212);

    // 盘子插画
    const cx = 320;
    const cy = 332;
    c.fillStyle = '#c9d9e2';
    c.beginPath();
    c.ellipse(cx, cy + 8, 200, 100, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#fdfaf2';
    c.beginPath();
    c.ellipse(cx, cy, 200, 98, 0, 0, TAU);
    c.fill();
    c.strokeStyle = '#3f74a8';
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(cx, cy, 180, 86, 0, 0, TAU);
    c.stroke();
    // 蛋包饭
    c.fillStyle = '#f3c63e';
    c.beginPath();
    c.ellipse(cx - 42, cy - 2, 96, 52, -0.06, 0, TAU);
    c.fill();
    c.fillStyle = '#ffd964';
    c.beginPath();
    c.ellipse(cx - 52, cy - 14, 62, 26, -0.1, 0, TAU);
    c.fill();
    // 番茄酱
    c.strokeStyle = '#d6402f';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const x = cx - 100 + u * 116;
      const y = cy - 4 + Math.sin(u * TAU * 2.25) * 20;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    // 沙拉
    for (const [gx, gy, gr, col] of [
      [cx + 96, cy - 8, 30, '#5da653'],
      [cx + 124, cy + 6, 26, '#3f8a4e'],
      [cx + 84, cy + 18, 24, '#7bc45c'],
      [cx + 150, cy - 10, 18, '#3f8a4e'],
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(gx, gy, gr, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#e23c2e';
    c.beginPath();
    c.arc(cx + 112, cy - 20, 15, 0, TAU);
    c.fill();
    c.fillStyle = '#f6c04a';
    c.beginPath();
    c.arc(cx + 138, cy + 16, 12, 0, TAU);
    c.fill();
    // 蒸汽
    c.strokeStyle = 'rgba(120,100,80,0.55)';
    c.lineWidth = 5;
    for (const sx of [cx - 70, cx - 30]) {
      c.beginPath();
      c.moveTo(sx, cy - 56);
      c.bezierCurveTo(sx - 12, cy - 72, sx + 12, cy - 82, sx, cy - 98);
      c.stroke();
    }
    // 底部绿带
    c.fillStyle = '#1f5548';
    c.beginPath();
    c.roundRect(150, 420, 340, 34, 17);
    c.fill();
    c.fillStyle = '#f6ecd2';
    c.font = `800 24px ${JP_SANS}`;
    c.fillText('洋食と喫茶 コフネ', w / 2, 439);
  });
}

function makeMiniMenuTex() {
  return canvasTexture(192, 256, (c, w, h) => {
    c.fillStyle = '#fbf4e2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#a8442f';
    c.fillRect(0, 0, w, 52);
    c.fillStyle = '#fff6e2';
    c.font = `800 30px ${JP_DISPLAY}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MENU', w / 2, 28);
    c.fillStyle = '#1f5548';
    c.font = `800 21px ${JP_SANS}`;
    c.fillText('本日のランチ', w / 2, 78);
    c.fillStyle = '#3a2a20';
    c.font = `700 17px ${JP_SANS}`;
    c.textAlign = 'left';
    c.fillText('カツカレー', 20, 112);
    c.fillText('オムライス', 20, 140);
    c.fillText('クリームソーダ', 20, 168);
    c.fillText('コーヒー', 20, 196);
    c.textAlign = 'right';
    c.fillStyle = '#a8442f';
    c.fillText('850', 172, 112);
    c.fillText('750', 172, 140);
    c.fillText('450', 172, 168);
    c.fillText('380', 172, 196);
    c.strokeStyle = 'rgba(90,60,40,0.35)';
    c.lineWidth = 2;
    for (const y of [124, 152, 180]) {
      c.beginPath();
      c.moveTo(20, y);
      c.lineTo(172, y);
      c.stroke();
    }
    c.strokeStyle = '#a8442f';
    c.lineWidth = 5;
    c.strokeRect(6, 6, w - 12, h - 12);
  });
}

// ============================================================================
// 家具构件
// ============================================================================
function buildChair(parent, m, o) {
  const { x, z, ry = 0, seat = null } = o;
  const g = group(parent, 'chair');
  g.position.set(x, FLOOR, z);
  g.rotation.y = ry;
  const wood = [];
  for (const sx of [-1, 1]) {
    pushCyl(wood, 0.022, 0.026, 0.45, 8, sx * 0.18, 0.225, 0.175);
    pushCyl(wood, 0.022, 0.027, 0.9, 8, sx * 0.185, 0.45, -0.175);
  }
  pushBox(wood, 0.43, 0.042, 0.4, 0, 0.45, 0.0);
  pushBox(wood, 0.4, 0.055, 0.028, 0, 0.4, 0.175);
  pushBox(wood, 0.4, 0.055, 0.028, 0, 0.4, -0.175);
  pushBox(wood, 0.028, 0.055, 0.38, 0.185, 0.4, 0.0);
  pushBox(wood, 0.028, 0.055, 0.38, -0.185, 0.4, 0.0);
  pushBox(wood, 0.34, 0.024, 0.024, 0, 0.17, 0.175);
  pushBox(wood, 0.34, 0.024, 0.024, 0, 0.17, -0.175);
  // 靠背竖条
  for (const sx of [-0.08, 0, 0.08]) {
    pushBox(wood, 0.032, 0.3, 0.02, sx, 0.68, -0.182);
  }
  merged(wood, m.oak, g);
  // 靠背横档（圆角）
  roundedBox(0.43, 0.1, 0.042, 0.03, m.honey, 0, 0.86, -0.187, g);
  roundedBox(0.4, 0.065, 0.032, 0.022, m.honey, 0, 0.545, -0.187, g);
  // 坐垫
  roundedBox(0.4, 0.375, 0.042, 0.03, seat || m.redVinyl, 0, 0.492, 0.0, g, { rx: -Math.PI / 2 });
  return g;
}

function buildBanquette(parent, m, o) {
  const { x, z, ry = 0, len = 2.2, ends = true } = o;
  const g = group(parent, 'banquette');
  g.position.set(x, FLOOR, z);
  g.rotation.y = ry;
  const wood = [];
  // 靠背木板与座箱
  pushBox(wood, len, 0.57, 0.065, 0, 0.705, -0.345);
  pushBox(wood, len, 0.2, 0.58, 0, 0.3, -0.01);
  merged(wood, m.honeyV, g);
  // 座箱前脸深木压条
  box(len - 0.04, 0.045, 0.028, m.walnut, 0, 0.385, 0.288, g, { cast: false });
  box(len - 0.04, 0.05, 0.03, m.trim, 0, 0.225, 0.288, g, { cast: false });
  // 靠背顶帽
  roundedBox(len + 0.03, 0.09, 0.105, 0.03, m.walnut, 0, 0.985, -0.335, g);
  // 红皮靠背垫
  roundedBox(len - 0.18, 0.44, 0.06, 0.035, m.redVinyl, 0, 0.69, -0.286, g);
  // 靠背拉扣
  const nBtn = Math.max(2, Math.round(len / 0.62));
  for (let i = 0; i < nBtn; i++) {
    const bx = -len / 2 + 0.34 + i * ((len - 0.68) / Math.max(1, nBtn - 1));
    sphere(0.02, m.redVinylDark, bx, 0.69, -0.252, g, 8, 6, { cast: false });
  }
  // 红皮坐垫
  roundedBox(len - 0.06, 0.54, 0.075, 0.04, m.redVinyl, 0, 0.44, -0.02, g, { rx: -Math.PI / 2 });
  // 端板
  if (ends) {
    for (const sx of [-1, 1]) {
      box(0.055, 0.68, 0.6, m.honeyV, sx * (len / 2 - 0.0275), 0.66, -0.02, g);
      roundedBox(0.075, 0.62, 0.05, 0.024, m.walnut, sx * (len / 2 - 0.0275), 1.01, -0.02, g, { rx: Math.PI / 2 });
    }
  }
  return g;
}

function buildDiningTable(parent, m, o) {
  const { x, z, w, d, drop = 0.24, seed = 1 } = o;
  const g = makeTableBase(parent, m, { x, y: FLOOR, z, w, d, h: 0.74, ry: 0 });
  const cloth = makeTablecloth(g, m, { w, d, drop, seed });
  cloth.position.set(0, 0.745, 0);
  return { group: g, topY: FLOOR + 0.745 + 0.014 };
}

function addFlower(parent, m, x, y, z, h, tiltX, tiltZ, petalMat) {
  const rg = group(parent, 'flower');
  rg.position.set(x, y, z);
  rg.rotation.set(tiltX, 0, tiltZ);
  cyl(0.007, 0.008, h, 5, m.stem, 0, h / 2, 0, rg, { cast: false });
  const head = group(rg, 'head');
  head.position.set(0, h, 0);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const p = sphere(0.024, petalMat, Math.sin(a) * 0.027, 0, Math.cos(a) * 0.027, head, 8, 6, { cast: false });
    p.scale.set(1, 0.55, 1);
  }
  sphere(0.018, m.lemon, 0, 0.008, 0, head, 8, 6, { cast: false });
  const lf = sphere(0.032, m.leafMid, 0.03, h * 0.45, 0, rg, 6, 5, { cast: false });
  lf.scale.set(1, 0.2, 0.55);
  return rg;
}

function makeCreamSoda(parent, m, x, y, z, ry = 0) {
  const g = group(parent, 'creamSoda');
  g.position.set(x, y, z);
  g.rotation.y = ry;
  // 杯脚
  const foot = cyl(0.055, 0.06, 0.016, 14, m.glass, 0, 0.008, 0, g, { cast: false, receive: false, noOutline: true });
  foot.renderOrder = 4;
  const stem = cyl(0.012, 0.014, 0.07, 8, m.glass, 0, 0.05, 0, g, { cast: false, receive: false, noOutline: true });
  stem.renderOrder = 4;
  // 杯身
  const bowl = cyl(0.052, 0.036, 0.23, 14, m.glass, 0, 0.2, 0, g, { cast: false, receive: false, noOutline: true, open: true });
  bowl.renderOrder = 5;
  // 绿色汽水
  cyl(0.047, 0.034, 0.15, 14, m.sodaGreen, 0, 0.16, 0, g, { cast: false });
  // 冰块
  box(0.03, 0.03, 0.03, m.sodaBlue, -0.015, 0.22, 0.012, g, { ry: 0.5, cast: false });
  box(0.026, 0.026, 0.026, m.sodaBlue, 0.018, 0.21, -0.012, g, { ry: 0.2, cast: false });
  // 冰淇淋球
  const s1 = sphere(0.056, m.iceCream, 0, 0.31, 0, g, 14, 10);
  s1.scale.set(1, 0.85, 1);
  const s2 = sphere(0.044, m.iceCream, 0.008, 0.36, 0.004, g, 12, 8);
  s2.scale.set(1, 0.85, 1);
  // 樱桃
  sphere(0.022, m.cherry, 0.008, 0.41, 0.006, g, 10, 8);
  cyl(0.005, 0.005, 0.05, 5, m.stem, 0.02, 0.44, 0.006, g, { rz: -0.45, cast: false });
  // 红白吸管
  const straw = cyl(0.009, 0.009, 0.3, 6, m.cherry, 0.05, 0.38, -0.01, g, { rz: -0.3, cast: false });
  straw.castShadow = false;
  cyl(0.0095, 0.0095, 0.035, 6, m.ivory, 0.063, 0.42, -0.01, g, { rz: -0.3, cast: false });
  return g;
}

function makeRamuneBottle(parent, m, x, y, z, ry = 0) {
  const g = group(parent, 'ramune');
  g.position.set(x, y, z);
  g.rotation.y = ry;
  // 瓶身（浅蓝玻璃）
  const bodyMat = toon(0x9adcf2, { soft: true, emissive: 0x2c86b8, emissiveIntensity: 0.2 });
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.04, 0.0),
    new THREE.Vector2(0.05, 0.02),
    new THREE.Vector2(0.05, 0.14),
    new THREE.Vector2(0.034, 0.19),
    new THREE.Vector2(0.017, 0.225),
    new THREE.Vector2(0.017, 0.255),
    new THREE.Vector2(0.029, 0.262),
    new THREE.Vector2(0.027, 0.272),
  ];
  mesh(new THREE.LatheGeometry(pts, 14), bodyMat, g, 0, 0, 0);
  // 弹珠
  sphere(0.019, toon(0xbfeaf7, { soft: true }), 0, 0.2, 0.016, g, 10, 8, { cast: false });
  // 标签
  cyl(0.0515, 0.0515, 0.075, 14, m.cream, 0, 0.085, 0, g, { open: true, cast: false });
  cyl(0.052, 0.052, 0.012, 14, m.brick, 0, 0.115, 0, g, { open: true, cast: false });
  // 绿色瓶盖
  cyl(0.022, 0.03, 0.02, 10, m.leafBright, 0, 0.279, 0, g);
  return g;
}

function decorateTable(parent, m, o) {
  const { x, z, topY, variant = 'std', seed = 1, mirror = 1 } = o;
  const g = group(parent, 'tableItems');
  g.position.set(x, topY, z);
  const r = rng(seed * 11 + 3);
  // 盐与胡椒
  const sx = -0.3 * mirror;
  cyl(0.024, 0.028, 0.068, 10, m.ivory, sx, 0.034, 0.24, g);
  cyl(0.026, 0.026, 0.018, 10, m.chrome, sx, 0.076, 0.24, g);
  const sc = sphere(0.026, m.chrome, sx, 0.086, 0.24, g, 10, 6);
  sc.scale.y = 0.55;
  cyl(0.024, 0.03, 0.075, 10, m.walnut, sx + 0.065, 0.0375, 0.2, g);
  sphere(0.017, m.brass, sx + 0.065, 0.083, 0.2, g, 8, 6);
  // 菜单立牌
  {
    const mg = group(g, 'menuStand');
    mg.position.set(0.24 * mirror, 0, 0.22);
    mg.rotation.y = -0.32 * mirror;
    box(0.17, 0.022, 0.08, m.walnut, 0, 0.011, 0, mg);
    const card = group(mg, 'card');
    card.position.set(0, 0.13, -0.012);
    card.rotation.x = -0.16;
    box(0.178, 0.232, 0.02, m.oak, 0, 0, 0, card);
    const face = plane(0.156, 0.208, paperMat(makeMiniMenuTex(), 0.28), 0, 0, 0.011, card, { cast: false, receive: false, noOutline: true });
    face.userData.noReflect = true;
  }
  // 水杯
  makeGlass(g, m, -0.02 * mirror, 0, 0.3, { water: true });
  makeGlass(g, m, 0.12 * mirror, 0, 0.12, { water: false });
  // 小花瓶
  {
    const vx = -0.18 * mirror;
    const vz = -0.14;
    cyl(0.038, 0.052, 0.13, 12, m.tealVinyl, vx, 0.065, vz, g);
    torus(0.036, 0.011, m.tealVinyl, vx, 0.128, vz, g, { rx: Math.PI / 2, rs: 6, ts: 14 });
    addFlower(g, m, vx, 0.12, vz, 0.17, 0.12, 0.16, m.pinkSoft);
    addFlower(g, m, vx + 0.01, 0.12, vz, 0.2, -0.2, -0.1, m.ivory);
    addFlower(g, m, vx - 0.005, 0.12, vz, 0.13, 0.05, -0.3, m.mustard);
  }
  // 酱汁瓶
  cyl(0.022, 0.026, 0.095, 10, m.brick, 0.3 * mirror, 0.0475, -0.08, g);
  cyl(0.014, 0.02, 0.03, 10, m.mustard, 0.3 * mirror, 0.108, -0.08, g);
  // 特色饮品
  if (variant === 'soda') {
    makeCreamSoda(g, m, -0.04, 0, 0.06, 0.3);
  } else if (variant === 'ramune') {
    makeRamuneBottle(g, m, 0.02, 0, 0.08, -0.3);
    makeGlass(g, m, 0.15, 0, 0.02, { water: true });
  }
  return g;
}

function buildStool(parent, m, x, z, ry = 0) {
  const g = group(parent, 'barStool');
  g.position.set(x, FLOOR, z);
  g.rotation.y = ry;
  const wood = [];
  for (const a of [0, 1, 2, 3]) {
    const ang = a * (TAU / 4) + Math.PI / 4;
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    // 腿略外撇
    const geo = new THREE.CylinderGeometry(0.024, 0.028, 0.64, 8);
    pushGeom(wood, geo, dx * 0.145, 0.32, dz * 0.145, { rz: dx * 0.045, rx: -dz * 0.045 });
  }
  pushCyl(wood, 0.2, 0.19, 0.05, 22, 0, 0.635, 0);
  merged(wood, m.walnut, g);
  // 黄铜脚踏环与连接件
  torus(0.168, 0.015, m.brass, 0, 0.24, 0, g, { rx: Math.PI / 2, rs: 8, ts: 26 });
  const links = [];
  for (let a = 0; a < 4; a++) {
    const ang = a * (TAU / 4) + Math.PI / 4;
    pushBox(links, 0.022, 0.02, 0.055, Math.sin(ang) * 0.185, 0.24, Math.cos(ang) * 0.185, { ry: ang });
  }
  merged(links, m.brass, g);
  // 红皮圆坐垫
  const cushion = [];
  pushSphere(cushion, 0.205, 0, 0.668, 0, { ws: 22, hs: 12, sy: 0.24 });
  merged(cushion, m.redVinyl, g);
  torus(0.186, 0.018, m.redVinylDark, 0, 0.68, 0, g, { rx: Math.PI / 2, rs: 8, ts: 26, cast: false });
  return g;
}

// ============================================================================
// 收银机（黄铜 + 深绿珐琅）
// ============================================================================
function buildRegister(parent, m, x, y, z, ry = -0.12) {
  const g = group(parent, 'cashRegister');
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const body = group(g, 'body');
  // 底座与抽屉
  box(0.5, 0.032, 0.42, m.brass, 0, 0.016, 0, body);
  box(0.46, 0.15, 0.39, m.regGreen, 0, 0.107, 0, body);
  // 抽屉面板与把手
  box(0.36, 0.085, 0.02, m.brassLight, 0, 0.102, 0.2, body);
  rod([-0.1, 0.102, 0.226], [0.1, 0.102, 0.226], 0.013, m.brass, body, 8);
  cyl(0.012, 0.012, 0.036, 6, m.brass, -0.09, 0.102, 0.214, body, { rx: Math.PI / 2 });
  cyl(0.012, 0.012, 0.036, 6, m.brass, 0.09, 0.102, 0.214, body, { rx: Math.PI / 2 });
  // 抽屉上的小牌
  {
    const tex = canvasTexture(192, 64, (c, w, h) => {
      c.fillStyle = '#f7ecd2';
      rr(c, 2, 2, w - 4, h - 4, 8);
      c.fill();
      c.strokeStyle = '#5a3826';
      c.lineWidth = 4;
      rr(c, 4, 4, w - 8, h - 8, 6);
      c.stroke();
      c.fillStyle = '#5a3826';
      c.font = `800 36px ${JP_SANS}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('KOFUNE', w / 2, h / 2 + 2);
    });
    const lab = plane(0.15, 0.05, paperMat(tex, 0.3), 0, 0.155, 0.206, body, { cast: false, receive: false, noOutline: true });
    lab.userData.noReflect = true;
  }
  // 黄铜腰线
  box(0.48, 0.032, 0.41, m.brass, 0, 0.2, 0, body);
  // 上部机身
  box(0.44, 0.12, 0.37, m.regGreen, 0, 0.276, -0.005, body);
  // 斜置按键台（朝前上方）
  const tiltX = 0.55;
  const cS = Math.cos(tiltX);
  const sS = Math.sin(tiltX);
  const dc = [0, 0.36, 0.055];
  box(0.42, 0.03, 0.22, m.brassLight, dc[0], dc[1], dc[2], body, { rx: tiltX });
  // 按键阵列 3 行 × 4 列
  const keyStems = [];
  const keyCaps = [];
  const localToWorld = (lx, ly, lz) => [dc[0] + lx, dc[1] + ly * cS - lz * sS, dc[2] + ly * sS + lz * cS];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const lx = -0.138 + col * 0.092;
      const lz = 0.062 - row * 0.06;
      const p = localToWorld(lx, 0.022, lz);
      // 键柱（沿按键台法线）
      pushCyl(keyStems, 0.011, 0.013, 0.034, 7, p[0], p[1], p[2], { rx: tiltX });
      const p2 = localToWorld(lx, 0.042, lz);
      pushCyl(keyCaps, 0.027, 0.029, 0.018, 12, p2[0], p2[1], p2[2], { rx: tiltX });
    }
  }
  merged(keyStems, m.brass, body);
  merged(keyCaps, m.cream, body);
  // 顶部数字显示窗
  box(0.32, 0.1, 0.16, m.regGreen, 0, 0.42, -0.115, body);
  box(0.34, 0.022, 0.18, m.brass, 0, 0.476, -0.115, body);
  {
    const tex = canvasTexture(256, 80, (c, w, h) => {
      c.fillStyle = '#f6ecd2';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#2a2420';
      for (let i = 0; i < 4; i++) {
        c.fillRect(30 + i * 52, 14, 38, 52);
      }
      c.fillStyle = '#fff6e2';
      c.font = `800 46px ${JP_DISPLAY}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      ['¥', '8', '5', '0'].forEach((ch, i) => c.fillText(ch, 49 + i * 52, 42));
    });
    const disp = plane(0.26, 0.078, paperMat(tex, 0.42), 0, 0.42, -0.033, body, { cast: false, receive: false, noOutline: true });
    disp.userData.noReflect = true;
    // 显示窗外框
    box(0.03, 0.095, 0.02, m.brass, -0.14, 0.42, -0.036, body, { cast: false });
    box(0.03, 0.095, 0.02, m.brass, 0.14, 0.42, -0.036, body, { cast: false });
    box(0.31, 0.022, 0.02, m.brass, 0, 0.475, -0.036, body, { cast: false });
    box(0.31, 0.022, 0.02, m.brass, 0, 0.365, -0.036, body, { cast: false });
  }
  // 顶部小铜铃
  const bell = sphere(0.04, m.brassLight, -0.11, 0.5, -0.115, body, 12, 8);
  bell.scale.set(1, 0.72, 1);
  cyl(0.02, 0.02, 0.02, 8, m.brass, -0.11, 0.49, -0.115, body);
  // 侧面摇把
  cyl(0.03, 0.03, 0.05, 10, m.brass, 0.235, 0.21, -0.02, body, { rz: Math.PI / 2 });
  rod([0.26, 0.21, -0.02], [0.335, 0.4, 0.055], 0.018, m.brass, body, 8);
  sphere(0.043, m.trim, 0.345, 0.415, 0.063, body, 12, 9);
  // 背后大机壳
  box(0.4, 0.2, 0.22, m.regGreen, 0, 0.27, -0.225, body);
  box(0.42, 0.025, 0.24, m.brass, 0, 0.38, -0.225, body);
  return g;
}

// ============================================================================
// 咖喱猪排饭与热气
// ============================================================================
function buildCurryPlate(parent, m, x, y, z, o = {}) {
  const g = group(parent, 'curryPlate');
  g.position.set(x, y, z);
  g.rotation.y = o.ry || 0;
  // 白盘
  cyl(0.195, 0.15, 0.018, 28, m.plate, 0, 0.01, 0, g);
  torus(0.185, 0.016, m.plate, 0, 0.018, 0, g, { rx: Math.PI / 2, rs: 8, ts: 30, cast: false });
  torus(0.152, 0.007, m.bookSky, 0, 0.02, 0, g, { rx: Math.PI / 2, rs: 6, ts: 28, cast: false });
  // 米饭（左后）
  const rice = [];
  pushSphere(rice, 0.09, -0.062, 0.052, -0.02, { ws: 14, hs: 10, sx: 1, sy: 0.62, sz: 0.9 });
  pushSphere(rice, 0.06, -0.088, 0.078, -0.035, { ws: 12, hs: 8, sy: 0.62 });
  merged(rice, m.rice, g);
  // 咖喱酱（右前）
  const curry = [];
  pushSphere(curry, 0.108, 0.048, 0.03, 0.028, { ws: 16, hs: 10, sx: 1.06, sy: 0.3, sz: 1.0 });
  pushSphere(curry, 0.06, -0.02, 0.03, 0.075, { ws: 12, hs: 8, sy: 0.32, sz: 1.0 });
  pushSphere(curry, 0.055, 0.088, 0.03, -0.03, { ws: 12, hs: 8, sy: 0.32, sz: 1.0 });
  merged(curry, m.curry, g);
  // 咖喱里的料
  sphere(0.02, m.iceCream, 0.03, 0.064, 0.072, g, 8, 6);
  sphere(0.016, toon(0xe88a3a), 0.1, 0.06, 0.035, g, 8, 6);
  sphere(0.018, m.curryDark, 0.0, 0.062, 0.005, g, 8, 6);
  // 炸猪排条（金黄）
  const katsu = [];
  const katsuD = [];
  for (let i = 0; i < 5; i++) {
    const ang = -0.55 + i * 0.27;
    const ox = 0.045 + (i - 2) * 0.012 + 0.05 * Math.cos(ang);
    const oz = 0.012 + (i - 2) * 0.03 - 0.025 * Math.sin(ang) * 2;
    pushBox(katsu, 0.125, 0.026, 0.036, ox, 0.078 + (i % 2) * 0.008, oz, { ry: ang });
    pushBox(katsuD, 0.127, 0.01, 0.038, ox, 0.064 + (i % 2) * 0.004, oz, { ry: ang });
  }
  merged(katsu, m.katsu, g);
  merged(katsuD, m.katsuDark, g);
  // 绿豌豆
  const peas = [];
  pushSphere(peas, 0.017, -0.03, 0.098, 0.0, { ws: 8, hs: 6, sy: 0.85 });
  pushSphere(peas, 0.016, -0.004, 0.096, 0.03, { ws: 8, hs: 6, sy: 0.85 });
  pushSphere(peas, 0.015, -0.055, 0.092, 0.035, { ws: 8, hs: 6, sy: 0.85 });
  merged(peas, m.pea, g);
  // 福神渍
  const fk = [];
  for (const [fx, fz, fa] of [
    [0.128, -0.075, 0.3],
    [0.148, -0.045, -0.2],
    [0.105, -0.1, 0.7],
  ]) {
    pushBox(fk, 0.036, 0.018, 0.024, fx, 0.036, fz, { ry: fa });
  }
  merged(fk, m.fukujin, g);
  return g;
}

// ============================================================================
// 吧台、后吧台与酒架
// ============================================================================
function buildBar(parent, m) {
  const g = group(parent, 'bar');
  const cx = 21.675;
  // 柜体
  box(5.15, 0.92, 1.14, m.walnutV, cx, FLOOR + 0.48, -20.28, g);
  // 正面竖木条（两种木色交替）
  {
    const a = [];
    const b = [];
    const n = 26;
    const sw = 0.175;
    const gap = (5.08 - n * sw) / (n - 1);
    const x0 = cx - 5.08 / 2 + sw / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (sw + gap);
      const list = i % 2 === 0 ? a : b;
      pushBox(list, sw, 0.78, 0.04, x, FLOOR + 0.53, -19.71);
    }
    merged(a, m.honeyV, g);
    merged(b, m.oakV, g);
  }
  // 踢脚与腰线
  box(5.25, 0.14, 0.07, m.trim, cx, FLOOR + 0.07, -19.7, g);
  box(5.22, 0.04, 0.05, m.brass, cx, 1.135, -19.705, g);
  // 台面（深色圆角厚板）
  roundedBox(5.48, 1.38, 0.09, 0.035, m.mahogany, cx, FLOOR + 1.05 - 0.045, -20.2, g, { rx: Math.PI / 2 });
  box(5.48, 0.025, 0.025, m.brass, cx, 1.235, -19.51, g, { cast: false });

  // 黄铜脚踏杆
  rod([19.15, 0.62, -19.43], [24.3, 0.62, -19.43], 0.026, m.brass, g, 10);
  for (const bx of [19.55, 20.95, 22.35, 23.9]) {
    rod([bx, 0.62, -19.43], [bx, 0.62, -19.69], 0.018, m.brass, g, 8);
    cyl(0.04, 0.04, 0.03, 10, m.brass, bx, 0.62, -19.69, g, { rx: Math.PI / 2 });
  }

  // 吧台前高脚凳
  for (const sx of [19.75, 20.83, 21.91, 22.99]) {
    buildStool(g, m, sx, -19.02, (sx * 7) % 1.2);
  }

  // 台面上的收银机、外带盒、小盆栽
  buildRegister(g, m, 21.35, 1.262, -20.24, -0.1);
  // 外带盒堆（左端）
  {
    const bx = 19.4;
    const bz = -20.42;
    for (let i = 0; i < 3; i++) {
      roundedBox(0.36, 0.26, 0.11, 0.03, i % 2 ? m.creamPaint : m.kraft, bx + (i - 1) * 0.015, 1.262 + 0.12 + i * 0.115, bz + (i - 1) * 0.01, g, { rx: -Math.PI / 2, ry: (i - 1) * 0.14 });
    }
    // 纸袋
    roundedBox(0.24, 0.32, 0.11, 0.025, m.kraft, bx + 0.32, 1.262 + 0.16, bz + 0.16, g, { ry: 0.35 });
    tube(
      [
        [bx + 0.32 - 0.07, 1.262 + 0.31, bz + 0.16],
        [bx + 0.32 - 0.06, 1.262 + 0.4, bz + 0.16],
        [bx + 0.32 + 0.06, 1.262 + 0.4, bz + 0.16],
        [bx + 0.32 + 0.07, 1.262 + 0.31, bz + 0.16],
      ],
      0.012,
      m.rope,
      g,
      { seg: 12, radial: 5 }
    );
  }
  // 订单一小叠与铅笔筒
  box(0.2, 0.14, 0.025, m.ivory, 20.35, 1.262 + 0.07, -20.52, g, { ry: 0.2 });
  box(0.2, 0.012, 0.16, m.ivory, 20.35, 1.262 + 0.006, -20.52, g, { ry: 0.2, cast: false });
  // 抽纸盒/餐巾架
  box(0.16, 0.1, 0.12, m.chrome, 22.25, 1.262 + 0.05, -20.45, g);
  box(0.1, 0.07, 0.02, m.ivory, 22.25, 1.262 + 0.135, -20.45, g, { rx: 0.2, cast: false });

  // 后吧台柜（靠后墙）
  {
    const bx = 21.8;
    box(5.5, 0.88, 0.42, m.honeyV, bx, FLOOR + 0.46, LZ + 0.22, g);
    roundedBox(5.58, 0.46, 0.07, 0.03, m.walnut, bx, FLOOR + 0.92 + 0.035, LZ + 0.225, g, { rx: Math.PI / 2 });
    // 柜门线条
    const tr = [];
    for (const px of [-2.1, -0.7, 0.7, 2.1]) {
      pushBox(tr, 1.22, 0.045, 0.02, bx + px, FLOOR + 0.78, LZ + 0.44);
      pushBox(tr, 1.22, 0.045, 0.02, bx + px, FLOOR + 0.27, LZ + 0.44);
      pushBox(tr, 0.045, 0.53, 0.02, bx + px - 0.61, FLOOR + 0.525, LZ + 0.44);
      pushBox(tr, 0.045, 0.53, 0.02, bx + px + 0.61, FLOOR + 0.525, LZ + 0.44);
    }
    merged(tr, m.walnut, g);
    // 黄铜拉手
    for (const px of [-1.4, -0.7, 0.7, 1.4]) {
      sphere(0.028, m.brass, bx + px, FLOOR + 0.66, LZ + 0.465, g, 10, 8);
    }
    const bbTop = FLOOR + 0.92 + 0.07 + 0.01; // ≈ 1.20
    // 后吧台台面物件：一排玻璃杯、调味瓶、小盆栽、叠盘
    for (let i = 0; i < 5; i++) makeGlass(g, m, 20.0 + i * 0.115, bbTop, LZ + 0.25, { water: false, h: 0.12, r: 0.038 });
    makeBottle(g, m, m.bookGreen, 20.75, bbTop, LZ + 0.26, { h: 0.3, r: 0.042, scale: 1 });
    makeBottle(g, m, m.whisky, 20.87, bbTop, LZ + 0.24, { h: 0.27, r: 0.04, scale: 1 });
    makeBottle(g, m, m.bookRed, 20.98, bbTop, LZ + 0.26, { h: 0.32, r: 0.04, scale: 1 });
    for (let i = 0; i < 4; i++) cyl(0.095, 0.08, 0.016, 18, m.plate, 21.55, bbTop + 0.01 + i * 0.018, LZ + 0.24, g, { cast: false });
    // 小盆栽
    makePlant(g, m, { x: 22.85, y: bbTop, z: LZ + 0.24, scale: 0.34, seed: 23, tall: true, pot: m.potTerra });
    // 糖浆瓶与小罐
    makeBottle(g, m, m.whisky, 22.45, bbTop, LZ + 0.26, { h: 0.25, r: 0.042 });
    makeBottle(g, m, m.cherry, 22.56, bbTop, LZ + 0.25, { h: 0.24, r: 0.038 });
    // 餐巾盒
    box(0.22, 0.09, 0.14, m.chrome, 21.2, bbTop + 0.045, LZ + 0.24, g);
  }

  // 右后角高置物架（靠后墙右侧，放虹吸壶/咖啡磨/玻璃杯）
  {
    const sx0 = 23.76;
    const sx1 = 24.52;
    const scx = (sx0 + sx1) / 2;
    const sz = LZ + 0.22;
    const sd = 0.44;
    const wood = [];
    pushBox(wood, 0.045, 1.66, sd, sx0 + 0.0225, 1.2 + 0.83, sz);
    pushBox(wood, 0.045, 1.66, sd, sx1 - 0.0225, 1.2 + 0.83, sz);
    pushBox(wood, sx1 - sx0, 0.045, sd, scx, 2.85, sz);
    pushBox(wood, sx1 - sx0, 0.04, sd - 0.04, scx, 1.84, sz);
    pushBox(wood, sx1 - sx0, 0.04, sd - 0.04, scx, 2.38, sz);
    merged(wood, m.walnut, g);
    box(sx1 - sx0 - 0.05, 1.6, 0.02, m.plasterShade, scx, 1.2 + 0.82, LZ + 0.03, g, { cast: false });
    // 底层：虹吸壶 + 小杯
    {
      const hx = scx - 0.06;
      const hy = 1.2;
      const hz = sz + 0.04;
      cyl(0.07, 0.08, 0.025, 14, m.brass, hx, hy + 0.0125, hz, g);
      cyl(0.014, 0.014, 0.3, 8, m.brass, hx + 0.085, hy + 0.16, hz, g);
      const upper = sphere(0.062, m.glass, hx, hy + 0.34, hz, g, 12, 10, { cast: false, receive: false, noOutline: true });
      upper.scale.set(1, 1.25, 1);
      upper.renderOrder = 4;
      cyl(0.045, 0.055, 0.14, 12, m.whisky, hx, hy + 0.15, hz, g, { cast: false });
      const lower = sphere(0.085, m.glass, hx, hy + 0.17, hz, g, 14, 10, { cast: false, receive: false, noOutline: true });
      lower.scale.set(1, 1.05, 1);
      lower.renderOrder = 4;
      cyl(0.05, 0.055, 0.02, 12, m.brass, hx, hy + 0.26, hz, g);
      // 小酒精灯火焰
      const flame = sphere(0.022, m.bulbWarm, hx, hy + 0.065, hz, g, 8, 6, { cast: false, receive: false, noOutline: true });
      flame.scale.set(0.8, 1.5, 0.8);
      flame.userData.noReflect = true;
      // 叠放的小杯
      for (let i = 0; i < 2; i++) {
        cyl(0.045, 0.035, 0.07, 12, m.ivory, sx1 - 0.14, hy + 0.035 + i * 0.074, hz + 0.02, g);
      }
    }
    // 中层：玻璃杯与瓶子
    makeGlass(g, m, scx - 0.08, 1.86, sz + 0.06, { h: 0.12, r: 0.04 });
    makeGlass(g, m, scx + 0.06, 1.86, sz + 0.04, { h: 0.12, r: 0.04 });
    makeBottle(g, m, m.bookGreen, scx - 0.05, 2.4, sz + 0.04, { h: 0.3, r: 0.042 });
    makeBottle(g, m, m.whisky, scx + 0.07, 2.4, sz + 0.04, { h: 0.26, r: 0.04 });
    // 架顶：复古手摇咖啡磨 + 小盆栽
    {
      const gx = scx - 0.08;
      const gy = 2.872;
      box(0.2, 0.18, 0.2, m.walnut, gx, gy + 0.09, sz, g);
      box(0.09, 0.07, 0.09, m.trim, gx, gy + 0.215, sz, g);
      cyl(0.075, 0.03, 0.07, 12, m.brass, gx, gy + 0.285, sz, g);
      rod([gx, gy + 0.31, sz], [gx + 0.1, gy + 0.35, sz + 0.05], 0.012, m.ironDark, g, 6);
      sphere(0.032, m.trim, gx + 0.105, gy + 0.355, sz + 0.055, g, 10, 8);
      // 抽屉小把手
      sphere(0.02, m.brass, gx, gy + 0.09, sz + 0.105, g, 8, 6);
      makePlant(g, m, { x: scx + 0.12, y: gy, z: sz + 0.02, scale: 0.26, seed: 41, tall: true, pot: m.potCream });
    }
  }
  return g;
}

// ============================================================================
// 厨房半开放出餐窗口
// ============================================================================
function buildKitchenPass(parent, m) {
  const g = group(parent, 'kitchenPass');
  const cx = 15.2;
  const zF = LZ + 0.06; // 框体中心线
  const x0 = 13.25;
  const x1 = 17.15;
  const yTop = 2.64;
  // 背景画（紧贴后墙内衬）
  {
    const bg = plane(3.9, 1.44, new THREE.MeshBasicMaterial({ map: makeKitchenTex(), toneMapped: true }), cx, 1.2 + 0.72, LZ + 0.004, g, {
      cast: false,
      receive: false,
      noOutline: true,
    });
    bg.userData.noReflect = true;
  }
  // 木框：左右立柱 + 顶梁
  box(0.22, 1.62, 0.12, m.walnut, x0 - 0.11, 2.01, zF, g);
  box(0.22, 1.62, 0.12, m.walnut, x1 + 0.11, 2.01, zF, g);
  box(4.52, 0.28, 0.13, m.walnut, cx, 2.78, zF, g);
  box(4.6, 0.045, 0.16, m.oak, cx, 2.93, zF, g);
  // 内侧细边
  box(0.045, 1.44, 0.06, m.oak, x0 + 0.022, 1.92, zF + 0.04, g);
  box(0.045, 1.44, 0.06, m.oak, x1 - 0.022, 1.92, zF + 0.04, g);
  box(3.9, 0.045, 0.06, m.oak, cx, yTop - 0.022, zF + 0.04, g);

  // 出餐台面（深木色圆角厚板）
  roundedBox(4.56, 0.52, 0.078, 0.03, m.mahogany, cx, 1.2 - 0.039, LZ + 0.26, g, { rx: Math.PI / 2 });
  // 台面下托架
  for (const bx of [x0 + 0.12, x1 - 0.12]) {
    box(0.07, 0.24, 0.36, m.walnut, bx, 1.06, LZ + 0.2, g);
    box(0.16, 0.06, 0.42, m.walnut, bx, 1.11, LZ + 0.21, g);
  }

  // 长条小招牌「厨房」
  signBoard(g, '厨房', {
    x: cx,
    y: 2.78,
    z: zF + 0.075,
    width: 0.98,
    height: 0.25,
    bg: '#f3e5c4',
    color: '#5a3826',
    border: '#5a3826',
    borderWidth: 6,
    font: JP_DISPLAY,
    size: 150,
    texW: 512,
    texH: 124,
    boardColor: 0x2f1c12,
    depth: 0.035,
    name: 'sign-kitchen',
  });
  // 招牌两侧的小铜钩/挂牌
  for (const sx of [-1.1, 1.1]) {
    cyl(0.025, 0.025, 0.02, 10, m.brass, cx + sx, 2.78, zF + 0.072, g, { rx: Math.PI / 2, cast: false });
  }

  const shelfTop = 1.203;
  // 铜锅（带盖微开、咖喱）
  {
    const pot = group(g, 'copperPot');
    pot.position.set(14.95, shelfTop, -22.4);
    // 炉架
    cyl(0.27, 0.29, 0.03, 20, m.ironDark, 0, 0.015, 0, pot);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      box(0.04, 0.02, 0.3, m.ironDark, Math.sin(a) * 0.1, 0.035, Math.cos(a) * 0.1, pot, { ry: a });
    }
    // 锅身（旋转体）
    const bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.215, 0.025),
      new THREE.Vector2(0.246, 0.1),
      new THREE.Vector2(0.248, 0.18),
      new THREE.Vector2(0.232, 0.255),
      new THREE.Vector2(0.242, 0.285),
      new THREE.Vector2(0.252, 0.305),
    ];
    const potBody = mesh(new THREE.LatheGeometry(bodyPts, 26), m.copper, pot, 0, 0.045, 0);
    potBody.castShadow = true;
    // 锅底高光边
    torus(0.25, 0.016, m.copperHi, 0, 0.045 + 0.305, 0, pot, { rx: Math.PI / 2, rs: 8, ts: 28, cast: false });
    // 双耳
    const hl = torus(0.062, 0.02, m.copperDark, -0.255, 0.045 + 0.24, 0, pot, { arc: Math.PI, rs: 8, ts: 14, rz: Math.PI / 2 });
    hl.castShadow = false;
    const hr = torus(0.062, 0.02, m.copperDark, 0.255, 0.045 + 0.24, 0, pot, { arc: Math.PI, rs: 8, ts: 14, rz: -Math.PI / 2 });
    hr.castShadow = false;
    for (const sx of [-1, 1]) {
      sphere(0.028, m.brass, sx * 0.248, 0.045 + 0.29, 0, pot, 8, 6);
    }
    // 咖喱液面与气泡
    cyl(0.222, 0.222, 0.02, 24, m.curry, 0, 0.045 + 0.282, 0, pot, { cast: false });
    const bubbles = [];
    for (const [bx, bz, br] of [
      [0.08, 0.05, 0.03],
      [-0.06, 0.09, 0.024],
      [0.02, -0.09, 0.026],
      [-0.1, -0.03, 0.02],
      [0.12, -0.04, 0.018],
    ]) {
      pushSphere(bubbles, br, bx, 0.045 + 0.295, bz, { ws: 8, hs: 6, sy: 0.5 });
    }
    merged(bubbles, m.curryDark, pot);
    // 半开的锅盖
    const lid = group(pot, 'lid');
    lid.position.set(0.045, 0.045 + 0.345, -0.015);
    lid.rotation.set(-0.1, 0.15, 0.24);
    const lidPts = [
      new THREE.Vector2(0.0, 0.06),
      new THREE.Vector2(0.07, 0.055),
      new THREE.Vector2(0.16, 0.032),
      new THREE.Vector2(0.226, 0.008),
      new THREE.Vector2(0.238, 0.0),
    ];
    mesh(new THREE.LatheGeometry(lidPts, 26), m.copper, lid, 0, 0, 0);
    torus(0.236, 0.014, m.copperHi, 0, 0.004, 0, lid, { rx: Math.PI / 2, rs: 6, ts: 28, cast: false });
    cyl(0.032, 0.04, 0.035, 10, m.brass, 0, 0.07, 0, lid);
    sphere(0.04, m.brass, 0, 0.105, 0, lid, 12, 8);
  }
  // 两盘金黄猪排咖喱
  buildCurryPlate(g, m, 14.2, shelfTop, -22.37, { ry: 0.12 });
  buildCurryPlate(g, m, 16.1, shelfTop, -22.36, { ry: -0.18 });

  // 厨房暖光点光源
  const kl = new THREE.PointLight(0xff9b55, 13, 5.5, 1.6);
  kl.name = 'light-restaurant-kitchen';
  kl.position.set(15.15, 2.25, -21.65);
  g.add(kl);

  return g;
}

// ============================================================================
// 后左角餐边柜与海报
// ============================================================================
function buildSideboard(parent, m) {
  const g = group(parent, 'sideboard');
  const cx = 11.5;
  // 柜体
  box(1.9, 0.9, 0.42, m.honeyV, cx, FLOOR + 0.49, LZ + 0.225, g);
  roundedBox(1.98, 0.46, 0.065, 0.025, m.walnut, cx, FLOOR + 0.94 + 0.032, LZ + 0.23, g, { rx: Math.PI / 2 });
  box(1.94, 0.1, 0.05, m.trim, cx, FLOOR + 0.07, LZ + 0.43, g);
  // 两扇柜门
  for (const px of [-0.46, 0.46]) {
    box(0.82, 0.62, 0.025, m.oakV, cx + px, FLOOR + 0.52, LZ + 0.442, g);
    const tr = [];
    pushBox(tr, 0.7, 0.035, 0.016, cx + px, FLOOR + 0.52 + 0.26, LZ + 0.46);
    pushBox(tr, 0.7, 0.035, 0.016, cx + px, FLOOR + 0.52 - 0.26, LZ + 0.46);
    pushBox(tr, 0.035, 0.5, 0.016, cx + px - 0.35, FLOOR + 0.52, LZ + 0.46);
    pushBox(tr, 0.035, 0.5, 0.016, cx + px + 0.35, FLOOR + 0.52, LZ + 0.46);
    merged(tr, m.walnut, g);
    sphere(0.03, m.brass, cx + px * 0.18, FLOOR + 0.54, LZ + 0.475, g, 10, 8);
  }
  const top = FLOOR + 0.94 + 0.065 + 0.006; // ≈ 1.211
  // 复古收音机
  {
    const rg = group(g, 'radio');
    rg.position.set(cx - 0.5, top, LZ + 0.22);
    rg.rotation.y = 0.1;
    roundedBox(0.38, 0.23, 0.15, 0.045, toon(0x7c4a2c, { soft: true }), 0, 0.115, 0, rg);
    const tex = canvasTexture(256, 160, (c, w, h) => {
      c.fillStyle = '#d9b98a';
      c.fillRect(0, 0, w, h);
      // 喇叭网
      c.fillStyle = '#6a452a';
      rr(c, 14, 16, 130, 128, 12);
      c.fill();
      c.strokeStyle = 'rgba(255,225,170,0.4)';
      c.lineWidth = 3;
      for (let x = 26; x < 140; x += 12) {
        c.beginPath();
        c.moveTo(x, 22);
        c.lineTo(x, 138);
        c.stroke();
      }
      // 调频窗
      c.fillStyle = '#f7ecd0';
      rr(c, 158, 22, 82, 48, 8);
      c.fill();
      c.strokeStyle = '#7a4a2c';
      c.lineWidth = 4;
      c.stroke();
      c.fillStyle = '#c23f2c';
      c.fillRect(196, 28, 5, 36);
      c.fillStyle = '#5a3826';
      c.font = `800 18px ${JP_SANS}`;
      c.textAlign = 'center';
      c.fillText('FM', 176, 82);
      c.fillText('AM', 220, 82);
      // 旋钮
      c.fillStyle = '#4a2e1c';
      c.beginPath();
      c.arc(180, 124, 18, 0, TAU);
      c.arc(226, 124, 14, 0, TAU);
      c.fill();
      c.fillStyle = '#e0b96a';
      c.beginPath();
      c.arc(180, 124, 6, 0, TAU);
      c.arc(226, 124, 5, 0, TAU);
      c.fill();
    });
    const face = plane(0.3, 0.185, paperMat(tex, 0.28), 0, 0.115, 0.079, rg, { cast: false, receive: false, noOutline: true });
    face.userData.noReflect = true;
    // 提手
    tube(
      [
        [-0.12, 0.22, 0],
        [-0.1, 0.28, 0],
        [0.1, 0.28, 0],
        [0.12, 0.22, 0],
      ],
      0.014,
      m.trim,
      rg,
      { seg: 10, radial: 5 }
    );
  }
  // 叠盘
  for (let i = 0; i < 5; i++) {
    cyl(0.098, 0.08, 0.016, 18, m.plate, cx - 0.1, top + 0.01 + i * 0.019, LZ + 0.22, g, { cast: false });
  }
  torus(0.093, 0.012, m.plateBlue, cx - 0.1, top + 0.098 + 0.008, LZ + 0.22, g, { rx: Math.PI / 2, rs: 6, ts: 20, cast: false });
  // 糖浆瓶
  makeBottle(g, m, m.whisky, cx + 0.25, top, LZ + 0.2, { h: 0.26, r: 0.042 });
  makeBottle(g, m, m.cherry, cx + 0.37, top, LZ + 0.24, { h: 0.24, r: 0.038 });
  makeBottle(g, m, m.leaf, cx + 0.48, top, LZ + 0.2, { h: 0.27, r: 0.04 });
  // 小盆栽
  makePlant(g, m, { x: cx + 0.74, y: top, z: LZ + 0.23, scale: 0.34, seed: 33, tall: true, pot: m.potTerra });

  // 墙上海报「洋食コフネ」
  const poster = makePoster(g, m, {
    x: cx,
    y: 2.32,
    z: LZ + 0.004,
    w: 1.56,
    h: 1.15,
    tex: makeKofunePosterTex(),
    curl: { a: 0.26, b: 0.2, phase: 2.3 },
  });
  return { poster: poster.anims };
}

// ============================================================================
// 门口地垫、迎宾小牌
// ============================================================================
function buildEntrance(parent, m) {
  // 地垫
  {
    const mat = group(parent, 'doorMat');
    mat.position.set(21.95, FLOOR, -13.1);
    mat.rotation.y = -0.02;
    box(1.56, 0.03, 0.9, m.trim, 0, 0.015, 0, mat);
    const tex = canvasTexture(768, 448, (c, w, h) => {
      // 红白格纹边
      const n = 28;
      const cs = 16;
      for (let i = 0; i < w / cs; i++) {
        for (let j = 0; j < h / cs; j++) {
          const cc = (i % 2) + (j % 2);
          c.fillStyle = cc === 0 ? '#f3e8d2' : cc === 1 ? '#d97666' : '#b63c2e';
          c.fillRect(i * cs, j * cs, cs + 0.5, cs + 0.5);
        }
      }
      // 中心奶油底
      c.fillStyle = '#f8efdb';
      rr(c, 64, 54, w - 128, h - 108, 26);
      c.fill();
      c.strokeStyle = '#1f5548';
      c.lineWidth = 8;
      rr(c, 78, 68, w - 156, h - 136, 18);
      c.stroke();
      c.fillStyle = '#1f5548';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 78px ${JP_DISPLAY}`;
      c.fillText('洋食コフネ', w / 2, 170);
      c.fillStyle = '#a8442f';
      c.font = `800 62px ${JP_DISPLAY}`;
      c.fillText('WELCOME', w / 2, 264);
      c.fillStyle = '#5a3826';
      c.font = `800 34px ${JP_SANS}`;
      c.fillText('ごゆっくりどうぞ', w / 2, 334);
      // 编织纹
      const r = rng(51);
      for (let y = 0; y < h; y += 5) {
        c.fillStyle = y % 10 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
        c.fillRect(0, y, w, 2);
      }
      for (let x = 0; x < w; x += 11) {
        c.fillStyle = 'rgba(0,0,0,0.05)';
        c.fillRect(x + (r() - 0.5) * 3, 0, 2, h);
      }
    });
    const top = plane(1.5, 0.86, paperMat(tex, 0.16), 0, 0.033, 0, mat, { rx: -Math.PI / 2, cast: false, receive: false, noOutline: true });
    top.userData.noReflect = true;
  }
  // 迎宾小牌（木架 + 卡片）
  {
    const g = group(parent, 'welcomeSign');
    g.position.set(23.65, FLOOR, -12.95);
    g.rotation.y = 0.3;
    // 前腿
    for (const sx of [-0.25, 0.25]) {
      box(0.035, 0.86, 0.035, m.oak, sx, 0.43, 0.1, g, { rx: -0.16 });
      box(0.035, 0.7, 0.035, m.oak, sx, 0.34, -0.1, g, { rx: 0.1 });
    }
    box(0.56, 0.035, 0.04, m.oak, 0, 0.24, 0.155, g);
    const card = group(g, 'card');
    card.position.set(0, 0.5, 0.075);
    card.rotation.x = -0.16;
    box(0.56, 0.74, 0.028, m.oak, 0, 0, 0, card);
    const tex = canvasTexture(256, 340, (c, w, h) => {
      c.fillStyle = '#253c35';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#f6ecd2';
      c.lineWidth = 5;
      rr(c, 10, 10, w - 20, h - 20, 12);
      c.stroke();
      c.fillStyle = '#fff1c2';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 34px ${JP_SANS}`;
      c.fillText('いらっしゃい', w / 2, 70);
      c.fillText('ませ', w / 2, 110);
      // 小花
      c.fillStyle = '#ffb3c7';
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        c.beginPath();
        c.ellipse(128 + Math.cos(a) * 26, 176 + Math.sin(a) * 26, 18, 12, a, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#ffe27a';
      c.beginPath();
      c.arc(128, 176, 14, 0, TAU);
      c.fill();
      c.fillStyle = '#9ff0dc';
      c.font = `800 40px ${JP_DISPLAY}`;
      c.fillText('OPEN', w / 2, 254);
      c.fillStyle = '#fbf6e8';
      c.font = `700 22px ${JP_SANS}`;
      c.fillText('洋食コフネ', w / 2, 302);
    });
    const face = plane(0.48, 0.64, paperMat(tex, 0.34), 0, 0, 0.016, card, { cast: false, receive: false, noOutline: true });
    face.userData.noReflect = true;
  }
  // 门边小盆栽
  makePlant(parent, m, { x: 20.2, y: FLOOR, z: -12.85, scale: 0.62, seed: 53, tall: false, pot: m.potTerra });
}

// ============================================================================
// 餐厅总装
// ============================================================================
export function buildRestaurant(ctx, m) {
  const g = group(null, 'interior-restaurant');
  const updaters = [];

  // ---------- 内衬与木墙裙 ----------
  {
    const planks = (axis, a0, a1, y0, y1, fixed, thick, seg = 2.3) => {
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
    const wallTop = FLOOR + 0.92;
    // 后墙
    box(14.3, 3.6, 0.03, m.plaster, 17.5, FLOOR + 1.8, BACK + 0.015, g, { cast: false });
    planks('x', 10.35, 24.65, FLOOR, wallTop, BACK + 0.041, 0.022);
    box(14.3, 0.13, 0.04, m.trim, 17.5, FLOOR + 0.065, BACK + 0.045, g, { cast: false });
    box(14.3, 0.075, 0.06, m.trim, 17.5, wallTop + 0.03, BACK + 0.052, g, { cast: false });
    // 左墙
    const zc = (BACK + FRONT) / 2;
    const dl = FRONT - BACK;
    box(0.03, 3.6, dl, m.plaster, LEFT + 0.015, FLOOR + 1.8, zc, g, { cast: false });
    planks('z', BACK, FRONT, FLOOR, wallTop, LEFT + 0.041, 0.022);
    box(0.04, 0.13, dl, m.trim, LEFT + 0.045, FLOOR + 0.065, zc, g, { cast: false });
    box(0.06, 0.075, dl, m.trim, LEFT + 0.052, wallTop + 0.03, zc, g, { cast: false });
    // 右墙实墙段（窗洞 z -19.2..-14.2）
    for (const seg of [
      { z0: BACK, z1: -19.25 },
      { z0: -14.15, z1: FRONT },
    ]) {
      const zc2 = (seg.z0 + seg.z1) / 2;
      const d2 = seg.z1 - seg.z0;
      box(0.03, 3.6, d2, m.plaster, RIGHT - 0.015, FLOOR + 1.8, zc2, g, { cast: false });
      planks('z', seg.z0, seg.z1, FLOOR, wallTop, RIGHT - 0.041, 0.022);
      box(0.04, 0.13, d2, m.trim, RIGHT - 0.045, FLOOR + 0.065, zc2, g, { cast: false });
      box(0.06, 0.075, d2, m.trim, RIGHT - 0.052, wallTop + 0.03, zc2, g, { cast: false });
    }
  }

  // ---------- 卡座与餐桌 ----------
  // A 组：左墙卡座 + 红白格桌 + 两把木椅
  buildBanquette(g, m, { x: 10.77, z: -14.7, ry: Math.PI / 2, len: 2.1, ends: false });
  const tA = buildDiningTable(g, m, { x: 11.66, z: -14.7, w: 1.04, d: 1.26, drop: 0.25, seed: 3 });
  decorateTable(g, m, { x: 11.66, z: -14.7, topY: tA.topY, seed: 3 });
  buildChair(g, m, { x: 12.84, z: -15.12, ry: -Math.PI / 2 });
  buildChair(g, m, { x: 12.84, z: -14.28, ry: -Math.PI / 2 });

  // B 组：靠窗独立卡座（背朝窗内）+ 红白格桌 + 两把木椅
  buildBanquette(g, m, { x: 15.85, z: -16.08, ry: 0, len: 2.3, ends: true });
  const tB = buildDiningTable(g, m, { x: 15.85, z: -15.12, w: 1.12, d: 0.86, drop: 0.25, seed: 7 });
  decorateTable(g, m, { x: 15.85, z: -15.12, topY: tB.topY, seed: 7, variant: 'soda' });
  buildChair(g, m, { x: 15.2, z: -14.27, ry: Math.PI, seat: m.brownVinyl });
  buildChair(g, m, { x: 16.5, z: -14.27, ry: Math.PI, seat: m.brownVinyl });

  // C 组：左后卡座 + 红白格桌 + 两把木椅
  buildBanquette(g, m, { x: 10.77, z: -18.45, ry: Math.PI / 2, len: 2.4, ends: false });
  const tC = buildDiningTable(g, m, { x: 11.68, z: -18.45, w: 1.06, d: 1.3, drop: 0.25, seed: 11 });
  decorateTable(g, m, { x: 11.68, z: -18.45, topY: tC.topY, seed: 11, mirror: -1 });
  buildChair(g, m, { x: 12.86, z: -18.88, ry: -Math.PI / 2 });
  buildChair(g, m, { x: 12.86, z: -18.02, ry: -Math.PI / 2 });

  // D 组：门内右侧独立小方桌（从玻璃门可见）
  const tD = buildDiningTable(g, m, { x: 19.1, z: -16.95, w: 0.82, d: 0.82, drop: 0.23, seed: 15 });
  decorateTable(g, m, { x: 19.1, z: -16.95, topY: tD.topY, seed: 15 });
  buildChair(g, m, { x: 18.4, z: -16.95, ry: Math.PI / 2, seat: m.brownVinyl });
  buildChair(g, m, { x: 19.8, z: -16.95, ry: -Math.PI / 2, seat: m.brownVinyl });

  // E 组：右侧窗边小方桌（拉姆内）
  const tE = buildDiningTable(g, m, { x: 23.46, z: -14.75, w: 0.8, d: 0.8, drop: 0.23, seed: 19 });
  decorateTable(g, m, { x: 23.46, z: -14.75, topY: tE.topY, seed: 19, variant: 'ramune' });
  buildChair(g, m, { x: 23.46, z: -15.48, ry: Math.PI, seat: m.brownVinyl });
  buildChair(g, m, { x: 23.46, z: -14.02, ry: 0, seat: m.brownVinyl });

  // ---------- 吧台与后吧台 ----------
  buildBar(g, m);

  // ---------- 粉笔菜单黑板（后墙） ----------
  {
    const tw = 4.35;
    const th = 1.7;
    const cxm = 21.48;
    const cym = 2.24;
    const board = group(g, 'menuBoard');
    board.position.set(cxm, cym, LZ + 0.012);
    box(tw + 0.06, th + 0.06, 0.05, m.oak, 0, 0, 0.025, board);
    const frame = [];
    pushBox(frame, tw + 0.26, 0.12, 0.085, 0, th / 2 + 0.06, 0.06);
    pushBox(frame, tw + 0.26, 0.12, 0.085, 0, -th / 2 - 0.06, 0.06);
    pushBox(frame, 0.12, th + 0.02, 0.085, -tw / 2 - 0.07, 0, 0.06);
    pushBox(frame, 0.12, th + 0.02, 0.085, tw / 2 + 0.07, 0, 0.06);
    merged(frame, m.walnut, board);
    const face = plane(tw, th, paperMat(makeMenuBoardTex(), 0.36), 0, 0, 0.056, board, { cast: false, receive: false, noOutline: true });
    face.userData.noReflect = true;
    // 粉笔槽与粉笔、黑板擦
    box(tw * 0.86, 0.045, 0.11, m.walnut, 0, -th / 2 - 0.085, 0.1, board);
    for (const [cxk, mat, rzk] of [
      [-0.9, m.ivory, 0.05],
      [-0.72, m.lemon, -0.08],
      [0.78, m.pinkSoft, 0.03],
    ]) {
      cyl(0.014, 0.014, 0.095, 6, mat, cxk, -th / 2 - 0.052, 0.115, board, { rz: Math.PI / 2 + rzk, cast: false });
    }
    box(0.16, 0.045, 0.06, m.oak, 0.5, -th / 2 - 0.05, 0.115, board, { ry: 0.18 });
    box(0.15, 0.022, 0.055, m.trim, 0.5, -th / 2 - 0.08, 0.115, board, { ry: 0.18 });
  }

  // ---------- 厨房半开放出餐窗口 ----------
  buildKitchenPass(g, m);

  // ---------- 咖喱热气与铜锅热气 ----------
  {
    const s1 = makeSteam(g, m, { x: 14.2, y: 1.36, z: -22.34, count: 3, rise: 0.44, spread: 0.06, size: 0.2, speed: 0.3, opacity: 0.42, phase: 0.0, seed: 5 });
    const s2 = makeSteam(g, m, { x: 16.1, y: 1.36, z: -22.33, count: 3, rise: 0.44, spread: 0.06, size: 0.2, speed: 0.27, opacity: 0.42, phase: 0.37, seed: 9 });
    const s3 = makeSteam(g, m, { x: 14.97, y: 1.68, z: -22.37, count: 4, rise: 0.55, spread: 0.08, size: 0.22, speed: 0.22, opacity: 0.24, phase: 0.6, seed: 13 });
    updaters.push((t) => {
      s1.update(t);
      s2.update(t);
      s3.update(t);
    });
  }

  // ---------- 餐边柜与墙角装饰 ----------
  const side = buildSideboard(g, m);
  const posterAnims = [...side.poster];

  // 左墙两张复古海报
  const p1 = makePoster(g, m, { x: LX + 0.012, y: 2.52, z: -15.55, rotY: Math.PI / 2, w: 1.06, h: 1.45, tex: makeCreamSodaPosterTex(), curl: { a: 0.24, b: 0.19, phase: 0.8 } });
  const p2 = makePoster(g, m, { x: LX + 0.012, y: 2.46, z: -20.85, rotY: Math.PI / 2, w: 1.04, h: 1.38, tex: makeRamunePosterTex(), curl: { a: 0.24, b: 0.19, phase: 2.6 } });
  posterAnims.push(...p1.anims, ...p2.anims);
  updaters.push((t) => {
    for (const a of posterAnims) {
      if (a.kind === 'curl') a.pivot.rotation.x = a.base + Math.sin(t * a.speed + a.phase) * a.amp;
    }
  });

  // 右墙挂钟（3:10）
  const clock = makeClock(g, m, { x: RX - 0.012, y: 2.9, z: -20.7, rotY: -Math.PI / 2, r: 0.32, hour: 3, minute: 10, rotZ: 0.075, label: 'KOFUNE' });
  updaters.push((t) => {
    if (clock.secondHand) clock.secondHand.rotation.z = -(frac((t + 21) / 60)) * TAU;
  });

  // ---------- 红白格纹半截窗帘 ----------
  const cur1 = makeCurtain(g, m, { x: 15.05, y: 3.12, z: -12.19, rotY: 0, w: 7.25, h: 0.74, scallops: 16, phase: 0.3 });
  const cur2 = makeCurtain(g, m, { x: 24.56, y: 3.06, z: -16.7, rotY: -Math.PI / 2, w: 4.95, h: 0.7, scallops: 11, phase: 1.5 });
  updaters.push((t) => {
    cur1.update(t);
    cur2.update(t);
  });

  // ---------- 木叶吊扇 ----------
  const fan1 = makeCeilingFan(g, m, { x: 14.2, y: 3.42, z: -16.2, ceilingY: CEIL, speed: 1.15, phase: 0.4, blades: 5, bladeLen: 0.84 });
  const fan2 = makeCeilingFan(g, m, { x: 20.6, y: 3.45, z: -17.5, ceilingY: CEIL, speed: 1.35, phase: 1.3, blades: 4, bladeLen: 0.82 });
  updaters.push((t) => {
    fan1.spin.rotation.y = fan1.phase + t * fan1.speed;
    fan2.spin.rotation.y = fan2.phase + t * fan2.speed;
  });

  // ---------- 暖色吊灯与点光源 ----------
  makePendant(g, m, { x: 11.66, y: 2.46, z: -14.7, ceilingY: CEIL, r: 0.24 });
  makePendant(g, m, { x: 15.85, y: 2.46, z: -15.1, ceilingY: CEIL, r: 0.24 });
  makePendant(g, m, { x: 11.68, y: 2.46, z: -18.45, ceilingY: CEIL, r: 0.24 });
  makePendant(g, m, { x: 19.1, y: 2.48, z: -16.95, ceilingY: CEIL, r: 0.22 });
  makePendant(g, m, { x: 18.2, y: 2.5, z: -17.6, ceilingY: CEIL, r: 0.22 });
  makePendant(g, m, { x: 21.55, y: 2.36, z: -19.95, ceilingY: CEIL, r: 0.2 });

  const lMain = new THREE.PointLight(0xffd7a0, 72, 17, 1.6);
  lMain.name = 'light-restaurant-main';
  lMain.position.set(15.4, 3.0, -16.3);
  g.add(lMain);
  const lBar = new THREE.PointLight(0xffcf96, 58, 14, 1.6);
  lBar.name = 'light-restaurant-bar';
  lBar.position.set(21.4, 2.95, -18.9);
  g.add(lBar);

  // ---------- 门口 ----------
  buildEntrance(g, m);
  // 角落高大绿植（左前窗角）
  makePlant(g, m, { x: 10.95, y: FLOOR, z: -12.9, scale: 0.95, seed: 67, tall: true, pot: m.potCream });

  return {
    group: g,
    update(t) {
      for (const u of updaters) u(t);
    },
  };
}
