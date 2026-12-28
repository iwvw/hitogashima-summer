import * as THREE from 'three';
import {
  mesh,
  canvasTexture,
  rng,
  range,
  clamp,
  lerp,
  TAU,
  fillNoise,
  signBoard,
  JP_SERIF,
  concreteTexture,
} from '../core/utils.js';
import { toon } from '../core/materials.js';
import { WORLD, LAND, TERRACES, BREAKWATER, ISLAND_TITLE, ANOMALY } from '../core/constants.js';
import {
  SEA_Y,
  LAND_BOTTOM,
  lin,
  quadGeo,
  groundGeo,
  wallZGeo,
  wallXGeo,
  worldUVBox,
  boxGeoAt,
  mergeAll,
  buildBladesGeometry,
  makeSwayMaterial,
  rockGeo,
} from './base-water-util.js';

// 岸壁贴图纵向范围：世界 y ∈ [-10, 0.1]，水线 -1.8 落在 v≈0.812
const WALL_Y0 = -16.6;
const WALL_Y1 = 0.1;
const WALL_H = WALL_Y1 - WALL_Y0;

// ---------------------------------------------------------------------------
// 画布纹理
// ---------------------------------------------------------------------------
function blob(g, x, y, rx, ry, color, rot = 0) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
}
function wrappedBlob(g, w, h, x, y, rx, ry, color, rot = 0) {
  for (let dx = -w; dx <= w; dx += w) {
    for (let dy = -h; dy <= h; dy += h) {
      const px = x + dx;
      const py = y + dy;
      if (px + rx < 0 || px - rx > w || py + ry < 0 || py - ry > h) continue;
      blob(g, px, py, rx, ry, color, rot);
    }
  }
}

// 一行可水平无缝平铺的砌块
function blockRow(g, r, y, rh, W, offset, draw) {
  const bounds = [0];
  let x = 0;
  while (x < W - 76) {
    x += 92 + r() * 78;
    if (x > W - 62) break;
    bounds.push(x);
  }
  bounds.push(W);
  for (let k = 0; k < bounds.length - 1; k++) {
    const a = bounds[k];
    const bw = bounds[k + 1] - a;
    for (const sh of [-W, 0, W]) {
      const x0 = a + offset + sh;
      if (x0 + bw < 0 || x0 > W) continue;
      draw(g, x0, y, bw, rh);
    }
  }
}

// 粗糙混凝土岸壁：层砌块 + 水线湿润带 + 盐渍白线 + 青苔带 + 水下偏色
function makeQuayWallTexture() {
  const W = 1024;
  const H = 512;
  const r = rng(9001);
  const yPx = (wy) => (1 - (wy - WALL_Y0) / WALL_H) * H;
  const waterPx = yPx(SEA_Y); // ≈ 96
  return canvasTexture(
    W,
    H,
    (g) => {
      g.fillStyle = '#6f746f';
      g.fillRect(0, 0, W, H);
      const rows = 16;
      const rh = H / rows;
      for (let row = 0; row < rows; row++) {
        const y = row * rh;
        const off = (row % 2 ? 52 : 0) + r() * 26;
        blockRow(g, r, y, rh, W, off, (gg, x, bw) => {
          const pad = 2.4;
          const tone = 148 + r() * 42;
          const warm = r() * 10;
          const rad = 4 + r() * 3;
          gg.fillStyle = `rgb(${tone + warm},${tone + 3},${tone - 7})`;
          gg.beginPath();
          gg.roundRect(x + pad, y + pad, bw - pad * 2, rh - pad * 2, rad);
          gg.fill();
          gg.save();
          gg.beginPath();
          gg.roundRect(x + pad, y + pad, bw - pad * 2, rh - pad * 2, rad);
          gg.clip();
          for (let k = 0; k < 5; k++) {
            const c = r() > 0.5 ? `rgba(255,252,240,${0.05 + r() * 0.08})` : `rgba(48,56,62,${0.04 + r() * 0.09})`;
            blob(gg, x + r() * bw, y + r() * rh, 8 + r() * 30, 4 + r() * 11, c, r() * 3);
          }
          // 气孔/麻面
          for (let k = 0; k < 10; k++) {
            gg.fillStyle = `rgba(40,46,52,${0.12 + r() * 0.16})`;
            gg.fillRect(x + r() * bw, y + r() * rh, 1 + r() * 2, 1 + r() * 2);
          }
          gg.restore();
          // 上缘受光 / 下缘阴影 / 右缘阴影
          gg.fillStyle = 'rgba(255,253,242,0.24)';
          gg.fillRect(x + pad + 3, y + pad + 1.4, bw - pad * 2 - 6, 2.2);
          gg.fillStyle = 'rgba(32,40,46,0.34)';
          gg.fillRect(x + pad + 3, y + rh - pad - 3.6, bw - pad * 2 - 6, 2.6);
          gg.fillStyle = 'rgba(32,40,46,0.2)';
          gg.fillRect(x + bw - pad - 3.4, y + pad + 3, 2.4, rh - pad * 2 - 6);
        });
      }

      // 整体色斑与雨痕
      for (let i = 0; i < 26; i++) {
        const x = r() * W;
        const y = r() * H;
        const rad = 40 + r() * 120;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        const dark = r() > 0.45;
        gr.addColorStop(0, dark ? `rgba(46,58,62,${0.06 + r() * 0.08})` : `rgba(255,250,236,${0.06 + r() * 0.08})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      // 顶部向下流淌的污痕
      for (let i = 0; i < 34; i++) {
        const x = r() * W;
        const len = 30 + r() * 150;
        const gr = g.createLinearGradient(0, 0, 0, len);
        const rust = r() < 0.22;
        gr.addColorStop(0, rust ? `rgba(140,86,48,${0.2 + r() * 0.14})` : `rgba(54,62,66,${0.16 + r() * 0.16})`);
        gr.addColorStop(1, 'rgba(54,62,66,0)');
        g.fillStyle = gr;
        g.fillRect(x, 0, 2 + r() * 6, len);
      }
      // 细裂纹
      g.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        let x = r() * W;
        let y = r() * H;
        g.strokeStyle = `rgba(40,46,52,${0.25 + r() * 0.2})`;
        g.lineWidth = 0.8 + r() * 1.2;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (r() - 0.5) * 46;
          y += 8 + r() * 26;
          g.lineTo(x, y);
        }
        g.stroke();
      }

      // 水下段：冷色加深
      const uw = g.createLinearGradient(0, waterPx, 0, H);
      uw.addColorStop(0, 'rgba(46,100,100,0.22)');
      uw.addColorStop(0.3, 'rgba(28,80,92,0.38)');
      uw.addColorStop(0.65, 'rgba(16,60,82,0.48)');
      uw.addColorStop(1, 'rgba(10,44,70,0.56)');
      g.fillStyle = uw;
      g.fillRect(0, waterPx, W, H - waterPx);

      // 水下大块色斑（让长墙不至于单调）
      for (let i = 0; i < 34; i++) {
        const x = r() * W;
        const y = waterPx + 40 + r() * (H - waterPx - 40);
        const rad = 30 + r() * 80;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, r() > 0.5 ? 'rgba(160,175,168,0.10)' : 'rgba(8,32,48,0.18)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }

      // 水下青苔斑块
      for (let i = 0; i < 46; i++) {
        const x = r() * W;
        const y = waterPx + 8 + r() * 170;
        const a = 0.16 + r() * 0.22 * (1 - (y - waterPx) / 200);
        wrappedBlob(g, W, H, x, y, 12 + r() * 34, 6 + r() * 16, `rgba(${44 + r() * 30},${104 + r() * 34},${78 + r() * 22},${a.toFixed(3)})`, r());
      }

      // 水线湿润深色带（上下渐隐）
      const wb = g.createLinearGradient(0, waterPx - 30, 0, waterPx + 170);
      wb.addColorStop(0, 'rgba(34,52,54,0)');
      wb.addColorStop(0.14, 'rgba(34,54,56,0.3)');
      wb.addColorStop(0.24, 'rgba(20,42,46,0.64)');
      wb.addColorStop(0.42, 'rgba(20,44,46,0.5)');
      wb.addColorStop(1, 'rgba(20,44,46,0)');
      g.fillStyle = wb;
      g.fillRect(0, waterPx - 30, W, 200);

      // 水线附近的绿苔带
      for (let i = 0; i < 130; i++) {
        const x = r() * W;
        const yy = waterPx - 10 + r() * 70;
        const gcol = r() < 0.5 ? '86,140,80' : r() < 0.5 ? '60,112,76' : '118,158,88';
        wrappedBlob(g, W, H, x, yy, 8 + r() * 22, 4 + r() * 10, `rgba(${gcol},${0.28 + r() * 0.34})`, r() * 3);
      }

      // 盐渍白线（两条，断续起伏）
      for (let line = 0; line < 2; line++) {
        const baseY = waterPx - (line === 0 ? 24 : 40);
        for (let seg = 0; seg < 3; seg++) {
          const sh = seg === 0 ? 0 : seg === 1 ? -W : W;
          g.save();
          g.translate(sh, 0);
          g.lineCap = 'round';
          let drawing = false;
          for (let x = -20; x <= W + 20; x += 7) {
            const y = baseY + Math.sin(x * 0.035 + line * 2.1) * 4 + Math.sin(x * 0.11 + line) * 2.2 + (r() - 0.5) * 2;
            const on = Math.sin(x * 0.021 + line * 1.7) > -0.35 && r() > 0.1;
            if (on && !drawing) {
              g.beginPath();
              g.moveTo(x, y);
              drawing = true;
            } else if (on) {
              g.lineTo(x, y);
            }
            if (!on && drawing) {
              g.strokeStyle = line === 0 ? `rgba(250,248,236,${0.7 + r() * 0.2})` : 'rgba(238,238,226,0.5)';
              g.lineWidth = line === 0 ? 4.2 + r() * 1.6 : 2.2 + r();
              g.stroke();
              drawing = false;
            }
          }
          if (drawing) g.stroke();
          g.restore();
        }
      }

      // 水线附近附着的藤壶白点（贴图烘焙，3D 实例再叠一层）
      for (let c = 0; c < 70; c++) {
        const cx = r() * W;
        const cy = waterPx - 10 + r() * 58;
        const n = 3 + Math.floor(r() * 5);
        for (let k = 0; k < n; k++) {
          const x = cx + (r() - 0.5) * 26;
          const y = cy + (r() - 0.5) * 16;
          const rad = 1.2 + r() * 2.6;
          wrappedBlob(g, W, H, x, y, rad, rad * 0.9, `rgba(${226 + r() * 20},${222 + r() * 18},${206 + r() * 18},${0.55 + r() * 0.35})`);
          wrappedBlob(g, W, H, x, y + rad * 0.4, rad * 0.5, rad * 0.4, 'rgba(70,74,72,0.5)');
        }
      }

      fillNoise(g, W, H, r, { alpha: 0.07, light: false, count: 5200, size: 2 });
      fillNoise(g, W, H, r, { alpha: 0.08, light: true, count: 3200, size: 1.6 });

      // 顶缘受光
      g.fillStyle = 'rgba(255,252,240,0.2)';
      g.fillRect(0, 0, W, 4);
    },
    { repeat: [1, 1] }
  );
}

// 台地/外沿的层叠石墙（可双向平铺）
function makeStoneBlockTexture(seed, opts = {}) {
  const W = 512;
  const H = 512;
  const rows = opts.rows || 6;
  const rh = H / rows;
  const r = rng(seed);
  return canvasTexture(
    W,
    H,
    (g) => {
      g.fillStyle = opts.mortar || '#5d6660';
      g.fillRect(0, 0, W, H);
      for (let row = 0; row < rows; row++) {
        const y = row * rh;
        const off = (row % 2 ? 0.44 : 0.04) * W + r() * 24;
        blockRow(g, r, y, rh, W, off, (gg, x, bw) => {
          const pad = 3;
          const tone = 146 + r() * 34;
          const rad = 5 + r() * 3;
          gg.fillStyle = `rgb(${tone + 8},${tone + 5},${tone - 7})`;
          gg.beginPath();
          gg.roundRect(x + pad, y + pad, bw - pad * 2, rh - pad * 2, rad);
          gg.fill();
          gg.save();
          gg.beginPath();
          gg.roundRect(x + pad, y + pad, bw - pad * 2, rh - pad * 2, rad);
          gg.clip();
          for (let k = 0; k < 4; k++) {
            const c = r() > 0.5 ? `rgba(255,252,240,${0.06 + r() * 0.08})` : `rgba(44,52,56,${0.05 + r() * 0.09})`;
            blob(gg, x + r() * bw, y + r() * rh, 8 + r() * 28, 5 + r() * 14, c, r() * 3);
          }
          // 苔藓
          if (r() < 0.42) {
            for (let k = 0; k < 3; k++) {
              blob(gg, x + r() * bw, y + rh - r() * 22, 8 + r() * 18, 4 + r() * 9, `rgba(${66 + r() * 24},${112 + r() * 28},${70 + r() * 18},${0.28 + r() * 0.26})`, r() * 3);
            }
          }
          gg.restore();
          gg.fillStyle = 'rgba(255,252,240,0.24)';
          gg.fillRect(x + pad + 3, y + pad + 1.6, bw - pad * 2 - 6, 2.4);
          gg.fillStyle = 'rgba(30,38,44,0.36)';
          gg.fillRect(x + pad + 3, y + rh - pad - 4, bw - pad * 2 - 6, 2.8);
          gg.fillStyle = 'rgba(30,38,44,0.2)';
          gg.fillRect(x + bw - pad - 3.6, y + pad + 3, 2.4, rh - pad * 2 - 6);
        });
      }
      // 苔藓渗色与水渍
      for (let i = 0; i < 60; i++) {
        const x = r() * W;
        const y = r() * H;
        wrappedBlob(g, W, H, x, y, 10 + r() * 28, 6 + r() * 18, `rgba(${60 + r() * 26},${104 + r() * 30},${68 + r() * 20},${0.12 + r() * 0.16})`, r() * 3);
      }
      for (let i = 0; i < 18; i++) {
        const x = r() * W;
        const len = 30 + r() * 90;
        const gr = g.createLinearGradient(0, 0, 0, len);
        gr.addColorStop(0, `rgba(44,54,58,${0.14 + r() * 0.12})`);
        gr.addColorStop(1, 'rgba(44,54,58,0)');
        g.fillStyle = gr;
        g.fillRect(x, r() * H * 0.6, 2 + r() * 5, len);
      }
      fillNoise(g, W, H, r, { alpha: 0.08, light: false, count: 4200, size: 2 });
      fillNoise(g, W, H, r, { alpha: 0.08, light: true, count: 2600, size: 1.5 });
    },
    { repeat: [1, 1] }
  );
}

// 被晒白的混凝土大板甲板（独立整幅贴图，带分缝、伸缩缝、水渍、排水口、裂纹）
function makeDeckTexture(seed, x0, x1, z0, z1, W, H, opts = {}) {
  const r = rng(seed);
  const px = (x) => ((x - x0) / (x1 - x0)) * W;
  const py = (z) => ((z1 - z) / (z1 - z0)) * H; // 画布顶 = z1（前缘）
  const cols = opts.cols || 10;
  const rows = opts.rows || 6;
  return canvasTexture(W, H, (g) => {
    g.fillStyle = opts.base || '#d8d2c3';
    g.fillRect(0, 0, W, H);
    // 大块晒白 / 泛灰 / 潮气色斑
    for (let i = 0; i < 54; i++) {
      const x = r() * W;
      const y = r() * H;
      const rad = 50 + r() * 190;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const k = r();
      if (k < 0.46) gr.addColorStop(0, `rgba(255,253,244,${0.14 + r() * 0.16})`);
      else if (k < 0.8) gr.addColorStop(0, `rgba(118,128,136,${0.05 + r() * 0.09})`);
      else gr.addColorStop(0, `rgba(84,122,138,${0.05 + r() * 0.08})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 每块板轻微色差
    const cw = W / cols;
    const rh = H / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const t = r() - 0.5;
        g.fillStyle = t > 0 ? `rgba(255,252,240,${(t * 0.1).toFixed(3)})` : `rgba(86,96,104,${(-t * 0.1).toFixed(3)})`;
        g.fillRect(i * cw, j * rh, cw, rh);
      }
    }
    // 分缝与伸缩缝
    for (let i = 0; i <= cols; i++) {
      const x = i * cw;
      const big = i % 3 === 0;
      g.fillStyle = big ? 'rgba(44,50,58,0.82)' : 'rgba(66,72,80,0.58)';
      g.fillRect(x - (big ? 2.8 : 1.5), 0, big ? 5.6 : 3.0, H);
      g.fillStyle = 'rgba(255,253,244,0.46)';
      g.fillRect(x + (big ? 2.8 : 1.5), 0, 2.0, H);
    }
    for (let j = 0; j <= rows; j++) {
      const y = j * rh;
      const big = j % 2 === 0;
      g.fillStyle = big ? 'rgba(44,50,58,0.8)' : 'rgba(66,72,80,0.58)';
      g.fillRect(0, y - (big ? 2.8 : 1.5), W, big ? 5.6 : 3.0);
      g.fillStyle = 'rgba(255,253,244,0.44)';
      g.fillRect(0, y + (big ? 2.8 : 1.5), W, 2.0);
    }
    // 局部修补块（更深更平）
    for (const p of opts.patches || []) {
      const x = px(p.x);
      const y = py(p.z);
      const w = p.w * (W / (x1 - x0));
      const h = p.d * (H / (z1 - z0));
      g.fillStyle = 'rgba(126,132,132,0.36)';
      g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(60,66,70,0.5)';
      g.lineWidth = 2;
      g.strokeRect(x, y, w, h);
    }
    // 靠水边的湿痕/水渍
    if (opts.wetEdge === 'front') {
      const gr = g.createLinearGradient(0, 0, 0, H * 0.2);
      gr.addColorStop(0, 'rgba(96,128,140,0.34)');
      gr.addColorStop(1, 'rgba(96,128,140,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H * 0.2);
      for (let i = 0; i < 26; i++) {
        blob(g, r() * W, r() * H * 0.12, 20 + r() * 70, 6 + r() * 18, `rgba(104,138,148,${0.08 + r() * 0.12})`, r());
      }
    } else if (opts.wetEdge === 'right') {
      const gr = g.createLinearGradient(W, 0, W * 0.82, 0);
      gr.addColorStop(0, 'rgba(96,128,140,0.34)');
      gr.addColorStop(1, 'rgba(96,128,140,0)');
      g.fillStyle = gr;
      g.fillRect(W * 0.82, 0, W * 0.18, H);
      for (let i = 0; i < 30; i++) {
        blob(g, W - r() * W * 0.12, r() * H, 8 + r() * 20, 24 + r() * 70, `rgba(104,138,148,${0.08 + r() * 0.12})`, r());
      }
    }
    // 细裂纹
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < (opts.cracks || 10); i++) {
      let x = r() * W;
      let y = r() * H;
      const pts = [[x, y]];
      let ang = r() * TAU;
      for (let k = 0; k < 9; k++) {
        ang += (r() - 0.5) * 1.1;
        const step = 16 + r() * 46;
        x += Math.cos(ang) * step;
        y += Math.sin(ang) * step;
        pts.push([x, y]);
      }
      g.strokeStyle = `rgba(52,60,68,${0.32 + r() * 0.26})`;
      g.lineWidth = 1.1 + r() * 1.3;
      g.beginPath();
      pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
      g.strokeStyle = 'rgba(255,253,244,0.3)';
      g.lineWidth = 1;
      g.beginPath();
      pts.forEach((p, k) => (k ? g.lineTo(p[0] + 1.8, p[1] + 1.6) : g.moveTo(p[0] + 1.8, p[1] + 1.6)));
      g.stroke();
    }
    // 排水口
    for (const d of opts.drains || []) {
      const x = px(d.x);
      const y = py(d.z);
      const gw = 0.95 * (W / (x1 - x0));
      const gh = 0.62 * (H / (z1 - z0));
      // 锈水渍
      const gr = g.createRadialGradient(x, y, 0, x, y, gw * 1.9);
      gr.addColorStop(0, 'rgba(128,96,62,0.28)');
      gr.addColorStop(1, 'rgba(128,96,62,0)');
      g.fillStyle = gr;
      g.fillRect(x - gw * 2, y - gw * 2, gw * 4, gw * 4);
      // 混凝土围边
      g.fillStyle = 'rgba(150,150,140,0.9)';
      g.fillRect(x - gw / 2 - 4, y - gh / 2 - 4, gw + 8, gh + 8);
      g.fillStyle = 'rgba(40,46,52,0.95)';
      g.fillRect(x - gw / 2, y - gh / 2, gw, gh);
      g.fillStyle = 'rgba(120,132,140,0.85)';
      for (let k = 1; k < 6; k++) {
        g.fillRect(x - gw / 2 + (gw * k) / 6 - 1.5, y - gh / 2 + 3, 3, gh - 6);
      }
      g.fillStyle = 'rgba(255,250,236,0.4)';
      g.fillRect(x - gw / 2 - 4, y + gh / 2 + 2, gw + 8, 2);
    }
    // 轮胎擦痕 / 污迹
    for (let i = 0; i < 6; i++) {
      const x = r() * W;
      const y = r() * H;
      g.strokeStyle = `rgba(50,56,64,${0.06 + r() * 0.06})`;
      g.lineWidth = 8 + r() * 10;
      g.beginPath();
      g.arc(x, y, 60 + r() * 90, r() * TAU, r() * TAU + 0.6 + r() * 0.7);
      g.stroke();
    }
    fillNoise(g, W, H, r, { alpha: 0.07, light: false, count: 9000, size: 2 });
    fillNoise(g, W, H, r, { alpha: 0.09, light: true, count: 6000, size: 1.6 });
  });
}

// 台地顶面：泥土/石铺/草色拼块（可平铺）
function makeTerraceTopTexture(kind = 'grass') {
  const W = 512;
  const H = 512;
  const r = rng(kind === 'earth' ? 311 : 317);
  const palettes = {
    earth: ['#a99b74', '#b9a57c', '#93835f', '#c4b78f', '#7f9a5f', '#5f8c56', '#9cb265', '#c8bea3'],
    grass: ['#6f9f58', '#5a8d52', '#83b05e', '#a3ba66', '#4d7f4c', '#9a8a64', '#b0a074', '#74a35c'],
    moss: ['#6f8f60', '#5a7d56', '#89a06a', '#a39a78', '#bdb495', '#4f7350', '#c7c0a8', '#7f9a62'],
  };
  const pal = palettes[kind] || palettes.grass;
  return canvasTexture(
    W,
    H,
    (g) => {
      g.fillStyle = pal[0];
      g.fillRect(0, 0, W, H);
      // 大块色斑（色块分明）
      for (let i = 0; i < 46; i++) {
        const x = r() * W;
        const y = r() * H;
        const rx = 26 + r() * 64;
        const ry = 18 + r() * 44;
        const col = pal[1 + Math.floor(r() * (pal.length - 1))];
        const rot = r() * Math.PI;
        wrappedBlob(g, W, H, x, y, rx, ry, col, rot);
        // 叠一小块亮/暗，形成层次
        wrappedBlob(g, W, H, x + (r() - 0.5) * rx, y + (r() - 0.5) * ry, rx * 0.55, ry * 0.5, r() > 0.5 ? 'rgba(255,250,220,0.14)' : 'rgba(30,52,40,0.14)', rot);
      }
      // 石板/碎石点缀
      for (let i = 0; i < 12; i++) {
        const x = r() * W;
        const y = r() * H;
        const s = 5 + r() * 10;
        wrappedBlob(g, W, H, x, y, s, s * (0.55 + r() * 0.3), 'rgba(206,200,180,0.75)', r() * Math.PI);
        wrappedBlob(g, W, H, x + 2, y + 2, s * 0.8, s * 0.4, 'rgba(60,66,62,0.25)', r() * Math.PI);
      }
      // 草叶短线
      for (let i = 0; i < 260; i++) {
        const x = r() * W;
        const y = r() * H;
        const len = 4 + r() * 9;
        g.strokeStyle = r() > 0.5 ? 'rgba(170,204,120,0.5)' : 'rgba(40,76,46,0.4)';
        g.lineWidth = 1.2 + r();
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 5, y - len);
        g.stroke();
      }
      fillNoise(g, W, H, r, { alpha: 0.09, light: false, count: 4200, size: 2 });
      fillNoise(g, W, H, r, { alpha: 0.08, light: true, count: 2600, size: 1.6 });
    },
    { repeat: [1, 1] }
  );
}

// 海床切面（z=60 / x=60 / z=-60 下方的沙层断面）
function makeStrataTexture() {
  const W = 512;
  const H = 256;
  const r = rng(733);
  return canvasTexture(
    W,
    H,
    (g) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#f0e2bf');
      gr.addColorStop(0.3, '#e2cfa6');
      gr.addColorStop(0.34, '#c9ae7f');
      gr.addColorStop(0.62, '#b99a6c');
      gr.addColorStop(0.66, '#8d7a62');
      gr.addColorStop(1, '#6d6156');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
      // 起伏层理线
      for (let k = 0; k < 5; k++) {
        const baseY = H * (0.26 + k * 0.13);
        g.strokeStyle = k % 2 ? 'rgba(70,56,44,0.4)' : 'rgba(255,246,220,0.35)';
        g.lineWidth = 2.5;
        g.beginPath();
        for (let x = 0; x <= W; x += 16) {
          const y = baseY + Math.sin(x * 0.03 + k * 1.7) * 7 + Math.sin(x * 0.09 + k) * 3;
          if (x === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      // 小石子
      for (let i = 0; i < 70; i++) {
        const x = r() * W;
        const y = r() * H * 0.9;
        blob(g, x, y, 2 + r() * 5, 1.5 + r() * 3, r() > 0.5 ? 'rgba(90,80,66,0.5)' : 'rgba(245,236,212,0.5)', r() * 3);
      }
      fillNoise(g, W, H, r, { alpha: 0.1, light: false, count: 2600, size: 2 });
    },
    { repeat: [1, 1] }
  );
}

// ---------------------------------------------------------------------------
// 主构建
// ---------------------------------------------------------------------------
export function buildBase(ctx) {
  const group = new THREE.Group();
  group.name = 'bw-base';
  const swayMats = [];

  // ---- 材质 ----
  const wallTex = makeQuayWallTexture();
  wallTex.wrapT = THREE.ClampToEdgeWrapping;
  const wallMat = toon(0xffffff, { map: wallTex, soft: true });

  const stoneTex = makeStoneBlockTexture(4101);
  const stoneMat = toon(0xffffff, { map: stoneTex, soft: true });

  const deckTex = makeDeckTexture(5101, -60, 32, -25, 8, 2048, 1024, {
    cols: 12,
    rows: 6,
    cracks: 13,
    wetEdge: 'front',
    drains: [
      { x: 27.6, z: 5.3 },
      { x: -27.2, z: 4.9 },
      { x: 3.6, z: 4.6 },
      { x: 29.2, z: -19.5 },
    ],
    patches: [
      { x: 6.5, z: -9.2, w: 6.0, d: 3.6 },
      { x: -24.5, z: -14.5, w: 4.4, d: 4.4 },
    ],
  });
  const deckMat = toon(0xffffff, { map: deckTex, soft: true });

  const armTex = makeDeckTexture(5203, -60, -34, 8, 60, 768, 1536, {
    cols: 3,
    rows: 8,
    cracks: 9,
    wetEdge: 'right',
    drains: [{ x: -36.2, z: 30.0 }, { x: -37.2, z: 51.5 }],
    patches: [{ x: -52, z: 22, w: 6.5, d: 5.0 }],
  });
  const armMat = toon(0xffffff, { map: armTex, soft: true });

  const topEarthTex = makeTerraceTopTexture('earth');
  const topGrassTex = makeTerraceTopTexture('grass');
  const topMossTex = makeTerraceTopTexture('moss');
  const topEarthMat = toon(0xffffff, { map: topEarthTex, soft: true });
  const topGrassMat = toon(0xffffff, { map: topGrassTex, soft: true });
  const topMossMat = toon(0xffffff, { map: topMossTex, soft: true });

  const concreteGrain = concreteTexture(77, { base: '#e6e2d6', repeat: [1, 1], cracks: 2, streaks: 3 });
  const reliefMat = toon(0xbdb8ab, { map: concreteGrain, soft: true });
  const copingMat = ctx.mats.concreteRough || toon(0xe8e4d8, { soft: true });

  const ironMat = toon(0x3b4048, { soft: true });
  const rustMat = toon(0x8a4c33, { soft: true });
  const rustLightMat = toon(0xa65c36, { soft: true });
  const ringMat = toon(0x4a4f55, { soft: true });
  const barnacleMat = toon(0xe7e1d1, { soft: true });
  const oysterMat = toon(0xb1a897, { soft: true });

  // ---- 1. 深色底座收边 + 基座 ----
  const plinthMat = toon(0x243245, { soft: true });
  const plinthLipMat = toon(0x17202e, { soft: true });
  mesh(new THREE.BoxGeometry(120, 2.1, 120), plinthMat, group, 0, -20.85, 0, { name: 'plinth-core' });
  mesh(new THREE.BoxGeometry(120.6, 1.1, 120.6), plinthLipMat, group, 0, -22.45, 0, { name: 'plinth-lip' });
  // 收边顶部细亮线
  mesh(new THREE.BoxGeometry(120.2, 0.12, 120.2), toon(0x3b4d63, { soft: true }), group, 0, -19.74, 0, { name: 'plinth-rim', cast: false });

  // ---- 2. 层叠实心台地 ----
  const terrGeo = [];
  const terrDefs = [
    { x0: -60, x1: 32, z0: -25, z1: 8, y: 0 },
    { x0: -60, x1: 32, z0: -35, z1: -25, y: 4.2 },
    { x0: -60, x1: 32, z0: -44, z1: -35, y: 8.8 },
    { x0: -60, x1: 32, z0: -52, z1: -44, y: 13.8 },
    { x0: -60, x1: 32, z0: -60, z1: -52, y: 19.5 },
  ];
  const t0 = terrDefs[0];
  // T0 主体
  mesh(
    worldUVBox(92, 0 - LAND_BOTTOM, 33, 6, 6),
    stoneMat,
    group,
    -14,
    (0 + LAND_BOTTOM) / 2,
    -8.5,
    { name: 'terrace-T0' }
  );
  // T1..T4 主体
  for (let i = 1; i < terrDefs.length; i++) {
    const d = terrDefs[i];
    const w = d.x1 - d.x0;
    const dep = d.z1 - d.z0;
    const h = d.y - LAND_BOTTOM;
    mesh(
      worldUVBox(w, h, dep, 6, 6),
      stoneMat,
      group,
      (d.x0 + d.x1) / 2,
      (d.y + LAND_BOTTOM) / 2,
      (d.z0 + d.z1) / 2,
      { name: `terrace-T${i}` }
    );
  }
  // 码头臂主体
  mesh(
    worldUVBox(26, 0 - LAND_BOTTOM, 52, 6, 6),
    stoneMat,
    group,
    -47,
    LAND_BOTTOM / 2,
    34,
    { name: 'terrace-arm' }
  );

  // ---- 3. 顶面：T0 大板混凝土 / 码头臂 / T1~T4 石铺·泥土·草色 ----
  const deckGeo = groundGeo(-60, 32, -25, 8, 0.016, (x, z) => [(x + 60) / 92, (z + 25) / 33]);
  mesh(deckGeo, deckMat, group, 0, 0, 0, { name: 'deck-T0', cast: false });

  const armGeo = groundGeo(-60, -34, 8, 60, 0.016, (x, z) => [(x + 60) / 26, (z - 8) / 52]);
  mesh(armGeo, armMat, group, 0, 0, 0, { name: 'deck-arm', cast: false });

  const topMats = [null, topEarthMat, topGrassMat, topGrassMat, topMossMat];
  for (let i = 1; i < terrDefs.length; i++) {
    const d = terrDefs[i];
    const geo = groundGeo(d.x0, d.x1, d.z0, d.z1, d.y + 0.018, (x, z) => [x / 8, z / 8]);
    mesh(geo, topMats[i], group, 0, 0, 0, { name: `terrace-top-T${i}`, cast: false });
  }

  // ---- 4. 岸壁贴面（前岸壁 / 码头臂内侧 / 右岸壁 / 码头臂前端断面） ----
  const cladding = [];
  // 前岸壁 z=8, x∈[-34,32]
  cladding.push(
    wallZGeo(-34, 32, WALL_Y0, WALL_Y1, 8.02, (x, y) => [(x + 34) / 16, (y - WALL_Y0) / WALL_H])
  );
  // 码头臂内侧 x=-34, z∈[8,60]
  cladding.push(
    wallXGeo(-33.98, 8, 60, WALL_Y0, WALL_Y1, (z, y) => [(z - 8) / 16, (y - WALL_Y0) / WALL_H])
  );
  // 右岸壁 x=32, z∈[-25,8]
  cladding.push(
    wallXGeo(32.02, -25, 8, WALL_Y0, WALL_Y1, (z, y) => [(z + 25) / 16, (y - WALL_Y0) / WALL_H])
  );
  // 底座前侧 z=60 的陆地断面 x∈[-60,-34]
  cladding.push(
    wallZGeo(-60, -34, WALL_Y0, WALL_Y1, 60.02, (x, y) => [(x + 60) / 16, (y - WALL_Y0) / WALL_H])
  );
  for (const geo of cladding) {
    mesh(geo, wallMat, group, 0, 0, 0, { name: 'quay-cladding', cast: false, receive: true });
  }

  // ---- 5. 岸壁压顶与凸出砌块（合并） ----
  const coping = [];
  coping.push(boxGeoAt(66.2, 0.36, 0.2, -1, -0.36, 8.08, 4)); // 前岸壁压顶
  coping.push(boxGeoAt(0.2, 0.36, 52.2, -34.08, -0.36, 34, 4)); // 码头臂内侧压顶
  coping.push(boxGeoAt(0.2, 0.36, 33.2, 32.08, -0.36, -8.5, 4)); // 右岸壁压顶
  coping.push(boxGeoAt(26.2, 0.36, 0.2, -47, -0.36, 60.08, 4)); // 陆地断面上沿压顶
  mesh(mergeAll(coping), copingMat, group, 0, 0, 0, { name: 'quay-coping' });

  // 台地前缘压顶（T1~T4）与 T1~T4 临水立面压顶（x=32）
  const terrCoping = [];
  const tCope = [
    { y: 4.2, z: -25, x0: -60, x1: 32, ry: 0, wall: 'front' },
    { y: 8.8, z: -35, x0: -60, x1: 32, ry: 0, wall: 'front' },
    { y: 13.8, z: -44, x0: -60, x1: 32, ry: 0, wall: 'front' },
    { y: 19.5, z: -52, x0: -60, x1: 32, ry: 0, wall: 'front' },
  ];
  for (const c of tCope) {
    const w = c.x1 - c.x0;
    terrCoping.push(boxGeoAt(w, 0.34, 0.26, (c.x0 + c.x1) / 2, c.y - 0.34, c.z + 0.1, 4));
  }
  // x=32 阶梯立面压顶
  const rightTops = [
    { z0: -35, z1: -25, y: 4.2 },
    { z0: -44, z1: -35, y: 8.8 },
    { z0: -52, z1: -44, y: 13.8 },
    { z0: -60, z1: -52, y: 19.5 },
  ];
  for (const rt of rightTops) {
    terrCoping.push(boxGeoAt(0.26, 0.34, rt.z1 - rt.z0, 32.1, rt.y - 0.34, (rt.z0 + rt.z1) / 2, 4));
  }
  mesh(mergeAll(terrCoping), copingMat, group, 0, 0, 0, { name: 'terrace-coping' });

  // 凸出的粗糙混凝土砌块（岸壁 + 台地挡土墙），合并成一个网格
  const rBlk = rng(8123);
  const relief = [];
  const addReliefWall = (wall, a0, a1, y0, y1, count, depthMax = 0.16) => {
    for (let i = 0; i < count; i++) {
      const along = lerp(a0 + 1.5, a1 - 1.5, rBlk());
      const bw = 1.1 + rBlk() * 1.7;
      const bh = 0.42 + rBlk() * 0.34;
      const yy = lerp(y0, y1 - bh, rBlk());
      const dep = 0.04 + rBlk() * depthMax;
      const wGeo = worldUVBox(bw, bh, dep, 3.2, 3.2);
      if (wall === 'front') {
        wGeo.translate(along, yy + bh / 2, 8.02 + dep / 2 - 0.02);
      } else if (wall === 'arm') {
        wGeo.translate(-34.02 + dep / 2, yy + bh / 2, along);
      } else if (wall === 'right') {
        wGeo.translate(32.02 + dep / 2, yy + bh / 2, along);
      } else if (wall === 'cut') {
        wGeo.translate(along, yy + bh / 2, 60.02 + dep / 2 - 0.02);
      }
      relief.push(wGeo);
    }
  };
  addReliefWall('front', -33, 31.5, -4.6, -0.5, 20, 0.1);
  addReliefWall('arm', 9, 59.5, -4.6, -0.5, 18, 0.1);
  addReliefWall('right', -24.5, 7.5, -4.6, -0.5, 11, 0.1);
  addReliefWall('cut', -59.5, -34.5, -4.6, -0.5, 8, 0.09);
  // 台地前缘挡土墙凸出石块
  for (const c of tCope) {
    const baseY = c.y === 4.2 ? 0.1 : c.y === 8.8 ? 4.3 : c.y === 13.8 ? 8.9 : 14.0;
    for (let i = 0; i < 18; i++) {
      const bw = 1.0 + rBlk() * 1.5;
      const bh = 0.4 + rBlk() * 0.32;
      const along = lerp(c.x0 + 1.5, c.x1 - 1.5, rBlk());
      const yy = lerp(baseY + 0.1, c.y - 0.55 - bh, rBlk());
      const dep = 0.06 + rBlk() * 0.14;
      const wGeo = worldUVBox(bw, bh, dep, 3.2, 3.2);
      wGeo.translate(along, yy + bh / 2, c.z + dep / 2);
      relief.push(wGeo);
    }
  }
  // x=32 阶梯立面凸出石块
  for (const rt of rightTops) {
    const baseY = rt.y === 4.2 ? 0.2 : rt.y === 8.8 ? 4.3 : rt.y === 13.8 ? 8.9 : 14.0;
    for (let i = 0; i < 8; i++) {
      const bw = 1.0 + rBlk() * 1.4;
      const bh = 0.4 + rBlk() * 0.32;
      const along = lerp(rt.z0 + 1.0, rt.z1 - 1.0, rBlk());
      const yy = lerp(baseY + 0.1, rt.y - 0.55 - bh, rBlk());
      const dep = 0.06 + rBlk() * 0.14;
      const wGeo = worldUVBox(dep, bh, bw, 3.2, 3.2);
      wGeo.translate(32 + dep / 2, yy + bh / 2, along);
      relief.push(wGeo);
    }
  }
  mesh(mergeAll(relief), reliefMat, group, 0, 0, 0, { name: 'wall-relief-blocks' });

  // ---- 6. 铁梯（前岸壁 x≈24.5，码头臂内侧 z≈24.5）与系船环 ----
  const ironGeos = [];
  const rustGeos = [];
  const rustLightGeos = [];
  const addCyl = (list, r0, r1, h, x, y, z, rx = 0, ry = 0, rz = 0, seg = 8) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, seg);
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    list.push(g);
  };
  const addBox = (list, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    list.push(g);
  };
  // 铁梯：front 在 z=8.48，arm 在 x=-33.52
  const buildLadder = (kind, along) => {
    const topY = 1.05;
    const botY = -4.8;
    const len = topY - botY;
    const cy = (topY + botY) / 2;
    const gap = 0.25;
    if (kind === 'front') {
      const z = 8.48;
      for (const s of [-1, 1]) {
        addCyl(ironGeos, 0.06, 0.06, len, along + s * gap, cy, z, 0, 0, 0, 8);
        // 顶部弯钩伸向码头
        addCyl(ironGeos, 0.06, 0.06, 0.52, along + s * gap, topY, z - 0.2, Math.PI / 2, 0, 0, 8);
        addCyl(ironGeos, 0.06, 0.06, 0.34, along + s * gap, topY - 0.15, 8.16, 0, 0, 0, 8);
      }
      addCyl(ironGeos, 0.055, 0.055, gap * 2 + 0.12, along, topY, z, 0, 0, Math.PI / 2, 8);
      // 与墙连接的支架
      for (const y of [0.5, -1.6, -3.8]) {
        for (const s of [-1, 1]) {
          addCyl(rustGeos, 0.05, 0.05, 0.48, along + s * gap, y, z - 0.24, Math.PI / 2, 0, 0, 6);
        }
      }
      // 踏棍（每隔三根一根锈色）
      let k = 0;
      for (let y = 0.55; y > botY + 0.2; y -= 0.44) {
        const target = k % 3 === 1 ? rustGeos : k % 5 === 3 ? rustLightGeos : ironGeos;
        addCyl(target, 0.042, 0.042, gap * 2 + 0.06, along, y, z, 0, 0, Math.PI / 2, 6);
        k++;
      }
    } else {
      const x = -33.52;
      for (const s of [-1, 1]) {
        addCyl(ironGeos, 0.06, 0.06, len, x, cy, along + s * gap, 0, 0, 0, 8);
        addCyl(ironGeos, 0.06, 0.06, 0.52, x - 0.2, topY, along + s * gap, 0, 0, Math.PI / 2, 8);
        addCyl(ironGeos, 0.06, 0.06, 0.34, -33.84, topY - 0.15, along + s * gap, 0, 0, 0, 8);
      }
      addCyl(ironGeos, 0.055, 0.055, gap * 2 + 0.12, x, topY, along, Math.PI / 2, 0, 0, 8);
      for (const y of [0.5, -1.6, -3.8]) {
        for (const s of [-1, 1]) {
          addCyl(rustGeos, 0.05, 0.05, 0.48, x - 0.24, y, along + s * gap, 0, 0, Math.PI / 2, 6);
        }
      }
      let k = 0;
      for (let y = 0.55; y > botY + 0.2; y -= 0.44) {
        const target = k % 3 === 2 ? rustGeos : k % 5 === 3 ? rustLightGeos : ironGeos;
        addCyl(target, 0.042, 0.042, gap * 2 + 0.06, x, y, along, Math.PI / 2, 0, 0, 6);
        k++;
      }
    }
  };
  buildLadder('front', 24.6);
  buildLadder('arm', 24.6);

  // 系船环：贴在岸壁上的铁板 + 圆环（略微下垂倾斜）
  const addRing = (kind, along, y) => {
    const plateT = 0.07;
    const ringR = 0.27;
    const ringTube = 0.055;
    if (kind === 'front' || kind === 'cut') {
      const z = kind === 'front' ? 8.02 : 60.02;
      addBox(rustGeos, 0.44, 0.58, plateT, along, y + 0.06, z + plateT / 2);
      const tg = new THREE.TorusGeometry(ringR, ringTube, 7, 18);
      tg.rotateX(0.28);
      tg.translate(along, y - 0.12, z + plateT + 0.12);
      ringGeosPush(tg);
      addCyl(ironGeos, 0.075, 0.075, 0.16, along, y + 0.1, z + plateT + 0.08, Math.PI / 2, 0, 0, 6);
    } else {
      const x = kind === 'arm' ? -33.98 : 32.02;
      addBox(rustGeos, plateT, 0.58, 0.44, x + plateT / 2, y + 0.06, along);
      const tg = new THREE.TorusGeometry(ringR, ringTube, 7, 18);
      tg.rotateZ(0.28);
      tg.rotateY(Math.PI / 2);
      tg.translate(x + plateT + 0.12, y - 0.12, along);
      ringGeosPush(tg);
      addCyl(ironGeos, 0.075, 0.075, 0.16, x + plateT + 0.08, y + 0.1, along, 0, 0, Math.PI / 2, 6);
    }
  };
  const ringGeos = [];
  const ringGeosPush = (g) => ringGeos.push(g);
  // 前岸壁（避开渡轮 x -19..15 与舷梯 -13.4）
  for (const x of [-31.2, -26.8, -21.5, 20.4, 29.2]) {
    addRing('front', x, -0.42);
  }
  for (const x of [-29.0, -23.6, 27.0]) addRing('front', x, -1.12);
  // 码头臂内侧（避开防波堤 z 49.8..54.2）
  for (const z of [14.2, 19.6, 29.0, 37.5, 44.0, 58.0]) addRing('arm', z, -0.42);
  for (const z of [16.8, 34.0]) addRing('arm', z, -1.12);
  // 右岸壁（渔船停在 x≈37.6，z=-8/-23.5 外侧，不挡）
  for (const z of [-20.0, -13.5, -3.0, 4.2]) addRing('right', z, -0.42);

  if (ringGeos.length) mesh(mergeAll(ringGeos), ringMat, group, 0, 0, 0, { name: 'mooring-rings' });
  if (ironGeos.length) mesh(mergeAll(ironGeos), ironMat, group, 0, 0, 0, { name: 'ironwork' });
  if (rustGeos.length) mesh(mergeAll(rustGeos), rustMat, group, 0, 0, 0, { name: 'ironwork-rust' });
  if (rustLightGeos.length) mesh(mergeAll(rustLightGeos), rustLightMat, group, 0, 0, 0, { name: 'ironwork-rust-light' });

  // ---- 7. 藤壶 / 牡蛎（实例化，贴着水线） ----
  const rB = rng(6677);
  const barnGeo = new THREE.CylinderGeometry(0.052, 0.115, 0.13, 6, 1);
  barnGeo.translate(0, 0.06, 0);
  // 顶部小孔用深色小圆片表现（合并进几何，顶点色不需要，靠明暗）
  const capGeo = new THREE.CylinderGeometry(0.03, 0.036, 0.02, 6, 1);
  capGeo.translate(0, 0.135, 0);
  const oysterGeo = rockGeo(0.2, 5, 1, { jitter: 0.26, sx: 1.0, sy: 0.36, sz: 0.85 });
  oysterGeo.translate(0, 0.035, 0);

  const barnItems = [];
  const oysterItems = [];
  const qBaseZ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); // +Y → +Z
  const qBaseX = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)); // +Y → +X
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const wallsDef = [
    { kind: 'front', q: qBaseZ, a0: -33.4, a1: 31.4, pos: (a, off) => [a, 0, 8 + off], skip: null },
    { kind: 'arm', q: qBaseX, a0: 8.6, a1: 59.4, pos: (a, off) => [-34 + off, 0, a], skip: [48.8, 55.2] },
    { kind: 'right', q: qBaseX, a0: -24.6, a1: 7.4, pos: (a, off) => [32 + off, 0, a], skip: null },
    { kind: 'cut', q: qBaseZ, a0: -59.4, a1: -34.6, pos: (a, off) => [a, 0, 60 + off], skip: null },
  ];
  for (const w of wallsDef) {
    // 藤壶簇
    const clusters = Math.floor((w.a1 - w.a0) * 0.75);
    for (let c = 0; c < clusters; c++) {
      const ca = lerp(w.a0, w.a1, rB());
      if (w.skip && ca > w.skip[0] && ca < w.skip[1]) continue;
      const cy = -2.35 + rB() * 1.15;
      const n = 2 + Math.floor(rB() * 5);
      for (let k = 0; k < n; k++) {
        const a = ca + (rB() - 0.5) * 0.9;
        const y = cy + (rB() - 0.5) * 0.42;
        const p = w.pos(a, 0.015);
        tmpE.set((rB() - 0.5) * 0.5, rB() * TAU, (rB() - 0.5) * 0.5);
        tmpQ.copy(w.q).multiply(new THREE.Quaternion().setFromEuler(tmpE));
        const s = 0.65 + rB() * 0.85;
        barnItems.push({ x: p[0], y, z: p[2], q: tmpQ.clone(), sx: s, sy: s * (0.8 + rB() * 0.5), sz: s });
      }
    }
    // 牡蛎壳
    const oClusters = Math.floor((w.a1 - w.a0) * 0.26);
    for (let c = 0; c < oClusters; c++) {
      const ca = lerp(w.a0, w.a1, rB());
      if (w.skip && ca > w.skip[0] - 0.5 && ca < w.skip[1] + 0.5) continue;
      const cy = -3.3 + rB() * 2.1;
      const n = 1 + Math.floor(rB() * 3);
      for (let k = 0; k < n; k++) {
        const a = ca + (rB() - 0.5) * 0.8;
        const y = cy + (rB() - 0.5) * 0.45;
        const p = w.pos(a, 0.02);
        tmpE.set((rB() - 0.5) * 0.6, rB() * TAU, (rB() - 0.5) * 0.6);
        tmpQ.copy(w.q).multiply(new THREE.Quaternion().setFromEuler(tmpE));
        const s = 0.75 + rB() * 0.85;
        oysterItems.push({ x: p[0], y, z: p[2], q: tmpQ.clone(), sx: s, sy: s, sz: s * (0.8 + rB() * 0.5) });
      }
    }
  }
  const buildInstanced = (geo, mat, items, name) => {
    const inst = new THREE.InstancedMesh(geo, mat, items.length);
    const dummy = new THREE.Object3D();
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z);
      dummy.quaternion.copy(it.q);
      dummy.scale.set(it.sx, it.sy, it.sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    inst.name = name;
    group.add(inst);
    return inst;
  };
  buildInstanced(barnGeo, barnacleMat, barnItems, 'barnacles');
  buildInstanced(oysterGeo, oysterMat, oysterItems, 'oysters');

  // ---- 8. 岸壁海藻（顶点着色器摆动，随水流的绿带） ----
  const rA = rng(4455);
  const blades = [];
  const addAlgaeCluster = (wall, along, count) => {
    const baseY = -0.85 - rA() * 0.9;
    for (let i = 0; i < count; i++) {
      const a = along + (rA() - 0.5) * 1.1;
      const yb = baseY - rA() * 0.7;
      const len = 1.0 + rA() * 1.7;
      const ph = rA() * TAU;
      if (wall === 'front') {
        blades.push({
          base: [a, yb, 8.14],
          dir: [0, -1, 0.26 + rA() * 0.2],
          len,
          w: 0.12 + rA() * 0.08,
          side: [1, 0, 0],
          bend: [(rA() - 0.5) * 0.35, 0, 0.26],
          phase: ph,
          twist: (rA() - 0.5) * 0.8,
        });
      } else {
        const xb = wall === 'arm' ? -33.86 : 32.12;
        blades.push({
          base: [xb, yb, a],
          dir: [0.26 + rA() * 0.2, -1, 0],
          len,
          w: 0.12 + rA() * 0.08,
          side: [0, 0, 1],
          bend: [0.26, 0, (rA() - 0.5) * 0.35],
          phase: ph,
          twist: (rA() - 0.5) * 0.8,
        });
      }
    }
  };
  for (const x of [-32.2, -28.4, -24.6, -21.2, -17.5, 17.2, 19.8, 22.0, 27.4, 30.6]) {
    addAlgaeCluster('front', x, 6 + Math.floor(rA() * 4));
  }
  for (const z of [10.6, 12.8, 16.4, 20.5, 23.0, 27.5, 31.5, 35.0, 39.5, 43.0, 46.5, 57.6]) {
    addAlgaeCluster('arm', z, 6 + Math.floor(rA() * 4));
  }
  for (const z of [-23.2, -19.5, -16.0, -11.5, -7.2, -3.0, 1.0, 5.4]) {
    addAlgaeCluster('right', z, 6 + Math.floor(rA() * 4));
  }
  const algaeGeo = buildBladesGeometry(blades, 5);
  const algaeMat = makeSwayMaterial({ deep: 0x0e4638, bright: 0x4fbf74, amp: 0.3, speed: 1.15 });
  const algae = mesh(algaeGeo, algaeMat, group, 0, 0, 0, {
    name: 'wall-algae',
    cast: false,
    receive: false,
    noOutline: true,
  });
  algae.userData.noReflect = true;
  algae.frustumCulled = false;
  swayMats.push(algaeMat);

  // ---- 9. 铜铭牌「盛夏離島・日都ヶ島」 ----
  const plaque = new THREE.Group();
  plaque.name = 'plaque';
  group.add(plaque);
  const bronzeMat = toon(0x8a6a38, { soft: true });
  const bronzeDark = toon(0x4a3820, { soft: true });
  // 厚实的安装底座
  mesh(new THREE.BoxGeometry(7.6, 1.5, 0.36), bronzeDark, plaque, -47, -22.05, 60.2, { cast: false });
  // 铭牌边框
  mesh(new THREE.BoxGeometry(7.3, 1.28, 0.1), bronzeMat, plaque, -47, -22.05, 60.4, { cast: false });
  // 四颗铆钉
  const rivets = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const rg = new THREE.SphereGeometry(0.065, 8, 6);
    rg.translate(-47 + sx * 3.42, -22.05 + sy * 0.52, 60.46);
    rivets.push(rg);
  }
  mesh(mergeAll(rivets), toon(0xc79a4b, { soft: true }), plaque, 0, 0, 0, { cast: false });
  signBoard(plaque, ISLAND_TITLE, {
    x: -47,
    y: -22.05,
    z: 60.455,
    width: 6.6,
    height: 1.02,
    gradient: ['#d7b068', '#a5783c'],
    color: '#2a1a0a',
    border: '#6b4c22',
    borderWidth: 12,
    borderInset: 6,
    font: JP_SERIF,
    weight: '700',
    weathering: true,
    seed: 11,
    maxWidth: 0.88,
    depth: 0.05,
    boardColor: 0x6b5230,
    name: 'plaque-face',
  });

  return {
    group,
    update(t) {
      for (const m of swayMats) m.uniforms.uTime.value = t;
    },
  };
}
