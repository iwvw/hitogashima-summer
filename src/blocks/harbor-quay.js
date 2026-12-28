// 码头前沿：护轮坎、系船柱与缆绳、港口灯柱、警示牌、社区告示栏、低台阶与人物痕迹、旅行袋与手机。
import * as THREE from 'three';
import { QUAY_EDGE, TRACES, ANOMALY } from '../core/constants.js';
import { toon } from '../core/materials.js';
import {
  canvasTexture, concreteTexture, rng, fillNoise, TAU, deg, clamp,
  box, sphere, ico, plane, mesh, group, tube, rod, torus, roundedBox, mergedMesh, xform, signBoard, cable,
  JP_SANS, JP_SERIF, JP_DISPLAY,
} from '../core/utils.js';
import {
  addGlow, noOutline, repeatToon, glassMat, gBox, gCyl, gTorus, rustMat, foamMat, blobTexture,
} from './harbor-util.js';

export function buildQuay(ctx, parent, addUpdate) {
  const g = group(parent, 'harbor-quay');
  const M = ctx.mats;

  buildCurbs(ctx, g);
  buildBollards(ctx, g);
  buildLamps(ctx, g);
  buildWarningSign(ctx, g);
  buildStandingSign(ctx, g);
  buildNoticeBoard(ctx, g, addUpdate);
  buildSteps(ctx, g, addUpdate);
  buildTraces(ctx, g);
  buildWallProps(ctx, g);
  return g;
}

// ====================================================================== 护轮坎
function curbMaterial(len, seed) {
  const tex = canvasTexture(256, 128, (c, w, h) => {
    const r = rng(seed);
    c.fillStyle = '#cfc8b6';
    c.fillRect(0, 0, w, h);
    fillNoise(c, w, h, r, { alpha: 0.1, light: false, count: 900, size: 2 });
    fillNoise(c, w, h, r, { alpha: 0.1, light: true, count: 500, size: 1.5 });
    // 顶部 2/3 刷黄黑斜纹
    c.save();
    c.beginPath();
    c.rect(0, 0, w, 82);
    c.clip();
    const period = 64;
    for (let i = -3; i < w / period + 3; i++) {
      c.fillStyle = i % 2 === 0 ? '#e2b023' : '#25272c';
      c.beginPath();
      const x = i * period;
      c.moveTo(x, 0);
      c.lineTo(x + period / 2, 0);
      c.lineTo(x + period / 2 - 82, 82);
      c.lineTo(x - 82, 82);
      c.closePath();
      c.fill();
    }
    // 掉漆露出混凝土
    for (let i = 0; i < 30; i++) {
      const x = r() * w, y = r() * 82, rad = 4 + r() * 13;
      c.fillStyle = `rgba(198,192,176,${0.6 + r() * 0.38})`;
      c.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU;
        const rr = rad * (0.5 + r() * 0.7);
        const xx = x + Math.cos(a) * rr * 1.6, yy = y + Math.sin(a) * rr * 0.8;
        if (k === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
      }
      c.closePath();
      c.fill();
    }
    c.restore();
    // 底部水渍与盐霜
    const gr = c.createLinearGradient(0, 78, 0, h);
    gr.addColorStop(0, 'rgba(88,92,84,0)');
    gr.addColorStop(1, 'rgba(70,78,70,0.55)');
    c.fillStyle = gr;
    c.fillRect(0, 78, w, h - 78);
    for (let i = 0; i < 10; i++) {
      const x = r() * w, y = 68 + r() * 24, len = 20 + r() * 34;
      const g2 = c.createLinearGradient(0, y, 0, y + len);
      g2.addColorStop(0, 'rgba(250,248,236,0.34)');
      g2.addColorStop(1, 'rgba(250,248,236,0)');
      c.fillStyle = g2;
      c.fillRect(x, y, 2 + r() * 5, len);
    }
    // 细裂纹
    c.strokeStyle = 'rgba(70,74,72,0.35)';
    c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      let x = r() * w, y = 30 + r() * 60;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 22; y += 6 + r() * 10; c.lineTo(x, y); }
      c.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(len / 1.35, 1);
  return toon(0xffffff, { map: tex, soft: true });
}

function buildCurbs(ctx, g) {
  const H = 0.27, Wd = 0.42;
  const segs = [
    // 前岸壁 z≈7.72：避让左臂台阶入口（x -33.4..-26.3）与渡轮舷梯（x -14.35..-12.45）
    { along: 'x', a: -26.3, b: -14.35, c: 7.72, seed: 801 },
    { along: 'x', a: -12.45, b: 31.51, c: 7.72, seed: 802 },
    // 右岸壁 x≈31.72（z -25..7.51）
    { along: 'z', a: -25.0, b: 7.51, c: 31.72, seed: 803 },
    // 码头臂内侧 x≈-33.72（z 14..60，避开低台阶与坡道口 z 28.9..33.3）
    { along: 'z', a: 14.0, b: 28.9, c: -33.72, seed: 804 },
    { along: 'z', a: 33.3, b: 60.0, c: -33.72, seed: 805 },
  ];
  const grp = group(g, 'quay-curbs');
  for (const s of segs) {
    const len = s.b - s.a;
    const mat = curbMaterial(len, s.seed);
    const mid = (s.a + s.b) / 2;
    if (s.along === 'x') box(len, H, Wd, mat, mid, H / 2, s.c, grp, { name: 'curb-front' });
    else box(Wd, H, len, mat, s.c, H / 2, mid, grp, { name: 'curb-side' });
  }
}

// ====================================================================== 系船柱与缆绳
function buildBollards(ctx, g) {
  const M = ctx.mats;
  const grp = group(g, 'bollards');
  const iron = [];
  const hi = [];
  // 单个系船柱几何（原点在柱底中心）
  const addBollardGeos = (listMain, listHi, x, y, z, s = 1) => {
    gCyl(listMain, 0.27 * s, 0.3 * s, 0.07 * s, 16, x, y + 0.035 * s, z);
    gCyl(listMain, 0.19 * s, 0.23 * s, 0.08 * s, 16, x, y + 0.11 * s, z);
    gCyl(listMain, 0.15 * s, 0.18 * s, 0.36 * s, 16, x, y + 0.33 * s, z);
    gCyl(listMain, 0.135 * s, 0.16 * s, 0.1 * s, 16, x, y + 0.56 * s, z);
    const dome = new THREE.SphereGeometry(0.2 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 0.75, 1);
    listMain.push(xform(dome, { x, y: y + 0.63 * s, z }));
    // 高光腰线与帽檐
    gTorus(listHi, 0.178 * s, 0.034 * s, x, y + 0.46 * s, z, { rx: Math.PI / 2, rs: 8, ts: 18 });
    gCyl(listHi, 0.218 * s, 0.195 * s, 0.065 * s, 16, x, y + 0.615 * s, z);
    // 底座四颗螺栓
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + Math.PI / 4;
      gCyl(listHi, 0.032 * s, 0.032 * s, 0.05 * s, 8, x + Math.cos(a) * 0.235 * s, y + 0.085 * s, z + Math.sin(a) * 0.235 * s);
    }
  };

  const wraps = [];
  const wrapAt = (x, z, seed, y0 = 0.2) => {
    const r = rng(seed);
    for (let k = 0; k < 4; k++) {
      gTorus(wraps, 0.2, 0.044, x, y0 + k * 0.072, z, {
        rx: Math.PI / 2 + (r() - 0.5) * 0.08, rz: (r() - 0.5) * 0.12, rs: 8, ts: 18,
      });
    }
  };
  // 垂入水中的缆绳：先搭在护轮坎上再落水
  const waterRope = (bx, bz, tx, tz, seed, rad = 0.045) => {
    const r = rng(seed);
    const pts = [
      [bx + (tx - bx) * 0.05, 0.4, bz + 0.17],
      [bx + (tx - bx) * 0.1, 0.345, 7.74],
      [bx + (tx - bx) * 0.2, 0.16, 7.98],
      [tx - (tx - bx) * 0.12, -0.9, tz - 0.4],
      [tx, -1.95, tz],
    ];
    tube(pts, rad, M.ropeWet, grp, { seg: 30, radial: 6 });
    // 绳头落水处小水花环
    const ring = torus(0.2, 0.025, new THREE.MeshBasicMaterial({
      color: 0xf4fbff, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false,
    }), tx, -1.79, tz, grp, { rx: Math.PI / 2, rs: 6, ts: 16 });
    ring.userData.noOutline = true;
  };

  // 前岸壁系船柱
  const frontX = QUAY_EDGE.bollards;
  const frontZ = QUAY_EDGE.bollardZ;
  for (const x of frontX) {
    addBollardGeos(iron, hi, x, 0, frontZ);
    wrapAt(x, frontZ, Math.round(x * 13 + 500));
  }
  // 右岸壁系船柱（T0 岸壁 z -25..8 范围内）
  const rightZ = [-5.0, -16.0, -24.3];
  for (const z of rightZ) {
    addBollardGeos(iron, hi, 31.2, 0, z);
    wrapAt(31.2, z, Math.round(-z * 17 + 300));
  }
  mergedMesh(iron, toon(0x1e2228), grp, { name: 'bollards-iron' });
  mergedMesh(hi, toon(0x3a4049), grp, { name: 'bollards-highlight' });
  mergedMesh(wraps, M.ropeWet, grp, { name: 'bollard-wraps' });

  // 缆绳：前岸壁
  waterRope(-28.5, frontZ, -28.3, 8.95, 11);
  cable([-19.0, 0.42, frontZ + 0.2], [-18.5, 0.82, 9.46], 0.1, 0.043, M.ropeWet, grp, { seg: 24, radial: 6 });
  cable([-8.0, 0.42, frontZ + 0.2], [-7.6, 0.82, 9.46], 0.1, 0.043, M.ropeWet, grp, { seg: 24, radial: 6 });
  cable([3.5, 0.42, frontZ + 0.2], [3.85, 0.82, 9.46], 0.1, 0.043, M.ropeWet, grp, { seg: 24, radial: 6 });
  cable([12.5, 0.42, frontZ + 0.2], [12.15, 0.82, 9.46], 0.1, 0.043, M.ropeWet, grp, { seg: 24, radial: 6 });
  waterRope(21.5, frontZ, 21.75, 8.95, 12);
  waterRope(28.5, frontZ, 28.25, 8.95, 13);

  // 缆绳：右岸壁系向渔船（船近舷 x≈35.55）
  cable([31.42, 0.42, -5.0], [35.55, 0.5, -6.2], 0.2, 0.043, M.ropeWet, grp, { seg: 26, radial: 6 });
  cable([31.42, 0.42, -16.0], [35.55, 0.5, -13.2], 0.2, 0.043, M.ropeWet, grp, { seg: 26, radial: 6 });
  cable([31.42, 0.42, -24.3], [35.6, 0.5, -23.7], 0.2, 0.043, M.ropeWet, grp, { seg: 26, radial: 6 });

  // 盘好的备用缆绳
  const coil = (x, z, mat, seed) => {
    const r = rng(seed);
    const parts = [];
    for (let k = 0; k < 3; k++) {
      gTorus(parts, 0.3 - k * 0.035, 0.052, (r() - 0.5) * 0.04, 0.052 + k * 0.075, (r() - 0.5) * 0.04, {
        rx: Math.PI / 2, rz: (r() - 0.5) * 0.2, rs: 8, ts: 22,
      });
    }
    const cm = mergedMesh(parts, mat, grp);
    cm.position.set(x, 0, z);
    tube([[x + 0.2, 0.07, z + 0.18], [x + 0.38, 0.04, z + 0.3], [x + 0.55, 0.035, z + 0.22], [x + 0.66, 0.035, z + 0.32]], 0.038, mat, grp, { seg: 14, radial: 6 });
  };
  coil(-26.85, 6.15, M.rope, 21);
  coil(30.2, -6.55, M.rope, 22);
  coil(29.3, 2.1, M.ropeWet, 23);
}

// ====================================================================== 港口灯柱（圆环形灯罩）
function buildLamps(ctx, g) {
  const M = ctx.mats;
  const grp = group(g, 'harbor-lamps');
  const green = [];
  const white = [];
  const bulbs = [];
  const defs = [
    [-30.3, 6.0], [-1.0, 6.0], [20.0, 6.0], [29.7, 6.0],
    [30.65, -11.0], [-35.35, 21.0],
  ];
  for (const [x, z] of defs) {
    // 深绿铸铁底座与顶盖
    gCyl(green, 0.21, 0.28, 0.46, 12, x, 0.23, z);
    gCyl(green, 0.13, 0.21, 0.15, 12, x, 0.535, z);
    gCyl(green, 0.115, 0.115, 0.07, 12, x, 1.18, z);
    gCyl(green, 0.13, 0.09, 0.16, 12, x, 3.58, z);
    gCyl(green, 0.03, 0.03, 0.46, 8, x, 3.86, z);
    // 顶盖小伞与顶珠
    gCyl(green, 0.055, 0.27, 0.16, 14, x, 4.02, z);
    const fin = new THREE.SphereGeometry(0.058, 10, 8);
    green.push(xform(fin, { x, y: 4.13, z }));
    // 白色灯柱
    gCyl(white, 0.065, 0.095, 2.9, 10, x, 2.06, z);
    // 圆环形灯罩（水平圆环，白色搪瓷）
    gTorus(white, 0.4, 0.088, x, 3.82, z, { rx: Math.PI / 2, rs: 10, ts: 28 });
    gCyl(white, 0.33, 0.33, 0.035, 18, x, 3.74, z);
    // 环形灯罩外圈深绿细边
    gTorus(green, 0.475, 0.022, x, 3.82, z, { rx: Math.PI / 2, rs: 6, ts: 28 });
    // 灯泡
    const b = new THREE.SphereGeometry(0.185, 14, 10);
    b.scale(1, 0.86, 1);
    bulbs.push(xform(b, { x, y: 3.74, z }));
    addGlow(grp, x, 3.74, z, 1.75, 0xffd08a, 0.52);
  }
  mergedMesh(green, toon(0x21483a, { soft: true }), grp, { name: 'lamp-green' });
  mergedMesh(white, toon(0xf2eee2, { soft: true }), grp, { name: 'lamp-white' });
  mergedMesh(bulbs, new THREE.MeshBasicMaterial({ color: 0xfff0c2, toneMapped: false }), grp, { name: 'lamp-bulbs' });
}

// ====================================================================== 警示牌「立入禁止・足元注意」
function buildWarningSign(ctx, g) {
  const M = ctx.mats;
  const grp = group(g, 'warning-sign');
  grp.position.set(25.5, 0, 6.2);
  grp.rotation.y = -0.16;
  const tex = canvasTexture(512, 384, (c, w, h) => {
    c.fillStyle = '#f0ebdc';
    c.fillRect(0, 0, w, h);
    // 红白边框
    c.strokeStyle = '#c22f25';
    c.lineWidth = 12;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.strokeStyle = 'rgba(194,47,37,0.55)';
    c.lineWidth = 3;
    c.strokeRect(24, 24, w - 48, h - 48);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    // 立入禁止
    c.font = `400 108px ${JP_DISPLAY}`;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 10;
    c.strokeText('立入禁止', w / 2, 112);
    c.fillStyle = '#c22b21';
    c.fillText('立入禁止', w / 2, 112);
    // 黄底黑字 足元注意
    c.fillStyle = '#efc12c';
    c.beginPath();
    c.roundRect(44, 196, w - 88, 104, 10);
    c.fill();
    c.strokeStyle = '#26282c';
    c.lineWidth = 5;
    c.beginPath();
    c.roundRect(44, 196, w - 88, 104, 10);
    c.stroke();
    c.font = `400 82px ${JP_DISPLAY}`;
    c.fillStyle = '#22252a';
    c.fillText('足元注意', w / 2, 251);
    // 落款
    c.font = `700 27px ${JP_SANS}`;
    c.fillStyle = '#33404f';
    c.fillText('日都港管理事務所', w / 2, 340);
    // 风化剥落、锈水与褪色
    const r = rng(818);
    for (let i = 0; i < 22; i++) {
      const x = r() * w, y = r() * h, rad = 5 + r() * 18;
      c.fillStyle = `rgba(188,182,166,${0.35 + r() * 0.5})`;
      c.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU;
        const rr = rad * (0.5 + r() * 0.7);
        const xx = x + Math.cos(a) * rr * 1.4, yy = y + Math.sin(a) * rr * 0.8;
        if (k === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
      }
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 8; i++) {
      const x = r() * w, y = h - 60 - r() * 80, len = 40 + r() * 70;
      const gr = c.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, 'rgba(150,84,44,0.38)');
      gr.addColorStop(1, 'rgba(150,84,44,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 3 + r() * 5, len);
    }
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(250,248,236,${0.18 + r() * 0.25})`;
      c.lineWidth = 1 + r() * 2;
      const x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 8);
      c.stroke();
    }
  });
  const rust = rustMat(821, { base: '#5c6266', patches: 22 });
  // 铁脚与底座
  const posts = [];
  for (const sx of [-0.38, 0.38]) {
    gCyl(posts, 0.04, 0.045, 1.96, 10, sx, 0.98, -0.03);
  }
  gBox(posts, 1.0, 0.04, 0.04, 0, 1.12, -0.05);
  gBox(posts, 1.0, 0.04, 0.04, 0, 1.88, -0.05);
  gBox(posts, 0.04, 0.04, 0.34, -0.38, 0.45, -0.18, { rx: -0.6 });
  gBox(posts, 0.04, 0.04, 0.34, 0.38, 0.45, -0.18, { rx: -0.6 });
  mergedMesh(posts, rust, grp);
  box(0.24, 0.14, 0.24, M.concreteShade, -0.38, 0.07, -0.03, grp);
  box(0.24, 0.14, 0.24, M.concreteShade, 0.38, 0.07, -0.03, grp);
  // 牌面
  box(1.08, 0.82, 0.035, rust, 0, 1.55, 0, grp);
  const face = plane(1.02, 0.76, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 1.55, 0.021, grp, {
    cast: false, receive: false, noOutline: true,
  });
  face.userData.noReflect = true;
}

// ====================================================================== 小立牌「定期船のりば」
function buildStandingSign(ctx, g) {
  const grp = group(g, 'noriba-sign');
  grp.position.set(-15.9, 0, 5.25);
  grp.rotation.y = 0.14;
  box(0.34, 0.09, 0.34, ctx.mats.concreteShade, 0, 0.045, -0.06, grp);
  box(0.1, 1.6, 0.1, ctx.mats.woodDark, 0, 0.8, -0.06, grp);
  // 柱顶小帽
  box(0.16, 0.05, 0.16, ctx.mats.woodBeam, 0, 1.65, -0.06, grp);
  signBoard(grp, '定期船のりば', {
    name: 'noriba-board',
    x: 0, y: 1.4, z: 0.02, width: 1.3, height: 0.52,
    bg: '#f3eee0', color: '#173f7c', border: '#173f7c', borderWidth: 8, borderInset: 6,
    font: JP_SANS, weight: '700', weathering: true, seed: 44,
    boardColor: 0x5a4130, depth: 0.08, borderW: 0.09, texW: 1024, texH: 410, maxWidth: 0.88,
  });
  // 下方小字木片
  box(1.05, 0.05, 0.06, ctx.mats.woodDark, 0, 1.02, 0.02, grp);
}

// ====================================================================== 社区告示栏（海报 + 黑框启事 + 掀角轻颤）
function drawBurst(c, cx, cy, R, color, rays, r) {
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU + (r() - 0.5) * 0.14;
    const r0 = R * (0.24 + r() * 0.1);
    const r1 = R * (0.78 + r() * 0.22);
    const gr = c.createLinearGradient(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    gr.addColorStop(0, color);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.strokeStyle = gr;
    c.lineWidth = 3.4;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.stroke();
    c.fillStyle = color;
    c.beginPath();
    c.arc(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, 2.2 + r() * 2.4, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(cx + Math.cos(a + 0.07) * r0 * 0.88, cy + Math.sin(a + 0.07) * r0 * 0.88, 1.7, 0, TAU);
    c.fill();
  }
  c.restore();
}

function drawLantern(c, x, y, rx, ry, body, txtCol, txt) {
  c.fillStyle = '#2a1d18';
  c.fillRect(x - rx * 0.5, y - ry - 5, rx, 6);
  c.fillRect(x - rx * 0.5, y + ry - 1, rx, 6);
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(70,26,18,0.32)';
  c.lineWidth = 1.8;
  for (let k = 1; k <= 2; k++) {
    c.beginPath();
    c.ellipse(x, y, rx * (1 - k * 0.22), ry, 0, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.beginPath();
    c.ellipse(x, y, rx * (1 - k * 0.22), ry, 0, Math.PI / 2, Math.PI * 1.5);
    c.stroke();
  }
  c.fillStyle = txtCol;
  c.font = `700 ${Math.round(rx * 0.95)}px ${JP_SERIF}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(txt, x, y + 1);
}

function drawTorii(c, cx, baseY, w, h, color) {
  c.fillStyle = color;
  const pw = w * 0.09;
  c.beginPath();
  c.moveTo(cx - w * 0.34, baseY);
  c.lineTo(cx - w * 0.34 + pw, baseY);
  c.lineTo(cx - w * 0.25 + pw, baseY - h * 0.78);
  c.lineTo(cx - w * 0.25, baseY - h * 0.78);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(cx + w * 0.34, baseY);
  c.lineTo(cx + w * 0.34 - pw, baseY);
  c.lineTo(cx + w * 0.25 - pw, baseY - h * 0.78);
  c.lineTo(cx + w * 0.25, baseY - h * 0.78);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(cx - w * 0.5, baseY - h * 0.86);
  c.quadraticCurveTo(cx, baseY - h * 0.76, cx + w * 0.5, baseY - h * 0.86);
  c.lineTo(cx + w * 0.46, baseY - h * 0.77);
  c.quadraticCurveTo(cx, baseY - h * 0.69, cx - w * 0.46, baseY - h * 0.77);
  c.closePath();
  c.fill();
  c.fillRect(cx - w * 0.4, baseY - h * 0.64, w * 0.8, h * 0.07);
  c.fillRect(cx - w * 0.035, baseY - h * 0.77, w * 0.07, h * 0.15);
}

function festivalPosterTexture(variant) {
  const r = rng(900 + variant * 7);
  return canvasTexture(512, 768, (c, w, h) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const palettes = [
      { bg: ['#16234f', '#5a2340', '#c0432b'], top: '#fff2c8', title: '#ffe45c', titleStroke: '#7c1c1c', date: '#fff6dc', dateStroke: '#7c1c1c', footerBg: '#5c1815', torii: '#3a1210', accent: '#ffd35a' },
      { bg: ['#ffe27a', '#f7b93e', '#ef8d35'], top: '#1b2f66', title: '#c62e22', titleStroke: '#fff5da', date: '#1b2f66', dateStroke: '#fff5da', footerBg: '#1b2f66', torii: '#b5291f', accent: '#c62e22' },
      { bg: ['#0e2a63', '#15558f', '#0d2a5c'], top: '#fdf6de', title: '#fff0a0', titleStroke: '#0d2a5c', date: '#ffffff', dateStroke: '#0d2a5c', footerBg: '#081b40', torii: '#c33125', accent: '#8ff0ff' },
    ];
    const p = palettes[variant];
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, p.bg[0]);
    gr.addColorStop(0.55, p.bg[1]);
    gr.addColorStop(1, p.bg[2]);
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);

    // 放射底纹（祭典感）
    if (variant === 1) {
      c.save();
      c.globalAlpha = 0.16;
      c.fillStyle = '#fff8dc';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        c.beginPath();
        c.moveTo(256, 350);
        c.lineTo(256 + Math.cos(a) * 620, 350 + Math.sin(a) * 620);
        c.lineTo(256 + Math.cos(a + 0.14) * 620, 350 + Math.sin(a + 0.14) * 620);
        c.closePath();
        c.fill();
      }
      c.restore();
      c.fillStyle = '#d63a2a';
      c.beginPath();
      c.arc(256, 232, 92, 0, TAU);
      c.fill();
    }

    // 烟花
    const fwCols = variant === 1 ? ['#fff7e0', '#e04a2f', '#ffffff'] : variant === 0 ? ['#ffd35a', '#ff9a5c', '#ffe9f0'] : ['#9ff3ff', '#ffd35a', '#ff9ec4'];
    drawBurst(c, 118, 232, 96, fwCols[0], 20, r);
    drawBurst(c, 394, 206, 106, fwCols[1], 22, r);
    drawBurst(c, 270, 286, 70, fwCols[2], 16, r);

    // 灯笼串
    c.strokeStyle = variant === 1 ? '#3a2414' : 'rgba(255,240,210,0.8)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(10, 100);
    c.quadraticCurveTo(256, 142, 502, 100);
    c.stroke();
    const lx = [78, 164, 256, 348, 434];
    const ly = [116, 126, 130, 126, 116];
    for (let i = 0; i < 5; i++) {
      const body = variant === 1 ? (i % 2 ? '#f6f0dc' : '#d3382a') : (i % 2 ? '#f5edd8' : '#e0432e');
      const tc = body === '#f6f0dc' || body === '#f5edd8' ? '#b8291f' : '#2a1a14';
      drawLantern(c, lx[i], ly[i], 30, 36, body, tc, '祭');
    }

    // 顶部「日都神社」
    c.font = `700 50px ${JP_SERIF}`;
    c.strokeStyle = variant === 1 ? 'rgba(255,248,220,0.85)' : 'rgba(10,15,40,0.45)';
    c.lineWidth = 8;
    c.strokeText('日都神社', 256, 52);
    c.fillStyle = p.top;
    c.fillText('日都神社', 256, 52);
    // 两侧小菱形
    c.fillStyle = p.accent;
    for (const sx of [104, 408]) {
      c.beginPath();
      c.moveTo(sx, 44); c.lineTo(sx + 10, 54); c.lineTo(sx, 64); c.lineTo(sx - 10, 54);
      c.closePath(); c.fill();
    }

    // 主标题「夏祭り」
    c.font = `400 150px ${JP_DISPLAY}`;
    c.strokeStyle = p.titleStroke;
    c.lineWidth = 16;
    c.strokeText('夏祭り', 256, 424);
    c.fillStyle = p.title;
    c.fillText('夏祭り', 256, 424);

    // 日期条
    c.fillStyle = variant === 1 ? 'rgba(255,247,224,0.9)' : 'rgba(12,18,48,0.72)';
    c.beginPath();
    c.roundRect(54, 516, 404, 92, 18);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(54, 516, 404, 92, 18);
    c.stroke();
    c.font = `400 84px ${JP_DISPLAY}`;
    c.strokeStyle = variant === 1 ? 'rgba(255,247,224,0.9)' : 'rgba(12,18,48,0.72)';
    c.lineWidth = 10;
    c.strokeText('7月24日', 256, 564);
    c.fillStyle = p.date;
    c.fillText('7月24日', 256, 564);

    // 鸟居剪影
    c.save();
    c.globalAlpha = variant === 1 ? 0.95 : 0.88;
    drawTorii(c, 256, 716, 230, 106, p.torii);
    c.restore();

    // 底部横条与文字
    c.fillStyle = p.footerBg;
    c.fillRect(0, 724, w, 44);
    c.fillStyle = '#fff3d6';
    c.font = `700 27px ${JP_SANS}`;
    c.fillText('奉納花火　日都ヶ島', 256, 747);

    // 做旧：轻微折痕与纸边阴影
    c.fillStyle = 'rgba(0,0,0,0.12)';
    c.fillRect(0, 0, 8, h);
    c.fillRect(w - 8, 0, 8, h);
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.fillRect(0, 0, w, 6);
  });
}

function noticeTexture() {
  return canvasTexture(512, 744, (c, w, h) => {
    const r = rng(977);
    c.fillStyle = '#f0ecdf';
    c.fillRect(0, 0, w, h);
    // 纸纤维
    for (let i = 0; i < 600; i++) {
      c.fillStyle = `rgba(${r() > 0.5 ? '255,255,250' : '110,104,92'},${0.04 + r() * 0.05})`;
      c.fillRect(r() * w, r() * h, 2 + r() * 8, 1);
    }
    // 内框
    c.strokeStyle = '#1d1e22';
    c.lineWidth = 5;
    c.strokeRect(20, 20, w - 40, h - 40);
    c.lineWidth = 2;
    c.strokeRect(30, 30, w - 60, h - 60);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#191a1e';
    // 标题
    c.font = `700 76px ${JP_SERIF}`;
    c.fillText('捜索願', w / 2, 88);
    c.fillRect(56, 136, w - 112, 4);
    c.fillRect(56, 145, w - 112, 1.5);
    // 行方不明
    c.font = `700 62px ${JP_SERIF}`;
    c.fillText('行方不明', w / 2, 204);
    // 照片剪影
    c.fillStyle = '#c9c6bc';
    c.fillRect(52, 252, 158, 206);
    c.strokeStyle = '#8e8c85';
    c.lineWidth = 3;
    c.strokeRect(52, 252, 158, 206);
    c.fillStyle = '#5c6066';
    c.beginPath();
    c.arc(131, 326, 34, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(70, 458);
    c.quadraticCurveTo(74, 380, 131, 372);
    c.quadraticCurveTo(188, 380, 192, 458);
    c.closePath();
    c.fill();
    // 右侧信息
    c.textAlign = 'left';
    c.fillStyle = '#1b1c20';
    c.font = `700 42px ${JP_SERIF}`;
    c.fillText('日都島', 232, 286);
    c.fillText('八月一日', 232, 342);
    c.font = `700 24px ${JP_SANS}`;
    c.fillStyle = '#3a3c42';
    c.fillText('島の皆さまへ', 232, 394);
    c.fillText('情報を', 232, 424);
    c.fillText('お寄せください', 232, 452);
    // 下部正文
    c.textAlign = 'center';
    c.fillStyle = '#1b1c20';
    c.font = `700 34px ${JP_SERIF}`;
    c.fillText('心当たりのある方は', w / 2, 520);
    c.fillText('港の掲示板まで', w / 2, 572);
    c.fillRect(80, 612, w - 160, 2);
    c.font = `700 30px ${JP_SERIF}`;
    c.fillText('日都島駐在所', w / 2, 660);
    // 轻微旧化
    for (let i = 0; i < 10; i++) {
      const x = r() * w, y = r() * h, rad = 12 + r() * 36;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(140,124,94,0.08)');
      gr.addColorStop(1, 'rgba(140,124,94,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

function buildNoticeBoard(ctx, g, addUpdate) {
  const grp = group(g, 'notice-board');
  grp.position.set(8.6, 0, -1.0);
  const M = ctx.mats;

  // 双木柱与石脚
  for (const sx of [-1.82, 1.82]) {
    box(0.28, 0.16, 0.28, M.concreteShade, sx, 0.08, -0.03, grp);
    box(0.16, 2.72, 0.16, M.woodDark, sx, 1.44, -0.03, grp);
  }
  // 告示板背板与软木面
  box(3.72, 1.98, 0.1, M.woodDark, 0, 1.56, -0.02, grp);
  const corkTex = canvasTexture(512, 256, (c, w, h) => {
    const r = rng(933);
    c.fillStyle = '#c49860';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      const x = r() * w, y = r() * h, rad = 1 + r() * 5;
      c.fillStyle = r() > 0.5 ? `rgba(120,80,40,${0.08 + r() * 0.14})` : `rgba(240,208,150,${0.08 + r() * 0.12})`;
      c.beginPath();
      c.arc(x, y, rad, 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 18; i++) {
      c.fillStyle = 'rgba(80,54,30,0.12)';
      c.beginPath();
      c.ellipse(r() * w, r() * h, 14 + r() * 34, 6 + r() * 14, r() * 3, 0, TAU);
      c.fill();
    }
    // 四边压暗
    const g1 = c.createLinearGradient(0, 0, 0, 26);
    g1.addColorStop(0, 'rgba(60,38,18,0.4)');
    g1.addColorStop(1, 'rgba(60,38,18,0)');
    c.fillStyle = g1;
    c.fillRect(0, 0, w, 26);
    const g2 = c.createLinearGradient(0, h, 0, h - 26);
    g2.addColorStop(0, 'rgba(60,38,18,0.4)');
    g2.addColorStop(1, 'rgba(60,38,18,0)');
    c.fillStyle = g2;
    c.fillRect(0, h - 26, w, 26);
  });
  box(3.48, 1.74, 0.04, toon(0xffffff, { map: corkTex, soft: true }), 0, 1.56, 0.035, grp);
  // 木框
  const fr = [];
  gBox(fr, 3.86, 0.11, 0.13, 0, 2.53, 0.055);
  gBox(fr, 3.86, 0.11, 0.13, 0, 0.59, 0.055);
  gBox(fr, 0.11, 2.05, 0.13, -1.86, 1.56, 0.055);
  gBox(fr, 0.11, 2.05, 0.13, 1.86, 1.56, 0.055);
  mergedMesh(fr, M.woodMid, grp, { name: 'board-frame' });

  // 小遮雨檐（铁皮波纹 + 木椽）
  const roofTex = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#58635f';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      c.fillStyle = 'rgba(28,36,38,0.4)';
      c.fillRect(x, 0, 3, h);
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.fillRect(x + 4, 0, 3, h);
    }
    const r = rng(941);
    for (let i = 0; i < 30; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 28;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(152,86,46,${0.28 + r() * 0.3})`);
      gr.addColorStop(1, 'rgba(152,86,46,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 8; i++) {
      const x = r() * w, y = r() * h * 0.3, len = 50 + r() * 100;
      const gr = c.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, 'rgba(166,94,50,0.42)');
      gr.addColorStop(1, 'rgba(166,94,50,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 3 + r() * 5, len);
    }
  });
  const roofM = toon(0xffffff, { map: roofTex, soft: true });
  box(4.2, 0.06, 0.86, roofM, 0, 2.84, 0.08, grp, { rx: 0.24, name: 'board-roof' });
  box(4.22, 0.06, 0.12, toon(0x4a5552, { soft: true }), 0, 2.955, -0.34, grp);
  box(4.22, 0.09, 0.05, toon(0x4a5552, { soft: true }), 0, 2.705, 0.515, grp);
  const raf = [];
  for (const rx of [-1.35, 1.35]) gBox(raf, 0.07, 0.09, 0.84, rx, 2.765, 0.08, { rx: 0.24 });
  gBox(raf, 3.9, 0.08, 0.09, 0, 2.69, 0.0);
  mergedMesh(raf, M.woodDark, grp);

  // 三张祭典海报
  const posterDefs = [
    { v: 0, x: -1.25, y: 1.62, rz: -0.02 },
    { v: 1, x: -0.35, y: 1.60, rz: 0.014 },
    { v: 2, x: 0.55, y: 1.63, rz: -0.012 },
  ];
  const pinCols = [0xe23c2e, 0xffcf33, 0x3a82d6, 0xf5f2e8];
  for (let i = 0; i < posterDefs.length; i++) {
    const p = posterDefs[i];
    const tex = festivalPosterTexture(p.v);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const pl = plane(0.8, 1.2, mat, p.x, p.y, 0.06, grp, { rz: p.rz, cast: false, receive: false, noOutline: true });
    pl.userData.noReflect = true;
    pl.name = `festival-poster-${i}`;
    // 图钉
    const cols = [pinCols[i % 4], pinCols[(i + 2) % 4]];
    [-0.32, 0.32].forEach((dx, k) => {
      sphere(0.026, toon(cols[k], { soft: true }), p.x + dx, p.y + 0.55, 0.072, grp, 10, 8);
    });
  }

  // 公告栏底部小通知
  {
    const tex = canvasTexture(512, 104, (c, w, h) => {
      c.fillStyle = '#f4f0e2';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#3d5a86';
      c.lineWidth = 4;
      c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#223a62';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 40px ${JP_SANS}`;
      c.fillText('定期船 運航予定', w / 2, 40);
      c.font = `700 24px ${JP_SANS}`;
      c.fillStyle = '#4a5566';
      c.fillText('日都港　毎日運航', w / 2, 78);
    });
    const pl = plane(1.28, 0.26, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), -0.78, 0.86, 0.059, grp, {
      rz: 0.012, cast: false, receive: false, noOutline: true,
    });
    pl.userData.noReflect = true;
    sphere(0.024, toon(0xe23c2e), -1.38, 0.965, 0.07, grp, 8, 6);
    sphere(0.024, toon(0xe23c2e), -0.18, 0.975, 0.07, grp, 8, 6);
  }

  // 黑框启事（纸面切去右下角，折角单独做三角面片）
  const nx = 1.42, ny = 1.54;
  const pw = 0.62, ph = 0.9;
  const px0 = nx - pw / 2, px1 = nx + pw / 2;
  const py0 = ny - ph / 2, py1 = ny + ph / 2;
  const cut = 0.16;
  // 纸面多边形（不含右下角三角）
  {
    const zP = 0.066;
    const A = [px1 - cut, py0];
    const B = [px1, py0 + cut];
    const verts = [
      [px0, py0], A, B, [px1, py1], [px0, py1],
    ];
    const uvs = verts.map(([x, y]) => [(x - px0) / pw, (y - py0) / ph]);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(verts.flatMap(([x, y]) => [x, y, zP]));
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.flat(), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
    geo.computeVertexNormals();
    const nTex = noticeTexture();
    const paper = mesh(geo, new THREE.MeshBasicMaterial({ map: nTex, toneMapped: false, side: THREE.DoubleSide }), grp, 0, 0, 0, {
      cast: false, receive: false, noOutline: true,
    });
    paper.userData.noReflect = true;
    paper.name = 'search-notice-paper';
  }
  // 黑框
  const hw = 0.345, hh = 0.485, bw = 0.035;
  const black = toon(0x17181c, { soft: true });
  box(hw * 2, bw, 0.05, black, nx, ny + hh - bw / 2, 0.075, grp);
  box(hw * 2, bw, 0.05, black, nx, ny - hh + bw / 2, 0.075, grp);
  box(bw, hh * 2, 0.05, black, nx - hw + bw / 2, ny, 0.075, grp);
  box(bw, hh * 2, 0.05, black, nx + hw - bw / 2, ny, 0.075, grp);
  // 黑丝带蝴蝶结（右上角）
  {
    const rx = nx + hw - 0.02, ry = ny + hh - 0.03;
    const rib = toon(0x131418, { soft: true });
    box(0.1, 0.05, 0.018, rib, rx - 0.065, ry + 0.015, 0.108, grp, { rz: 0.5 });
    box(0.1, 0.05, 0.018, rib, rx + 0.065, ry + 0.015, 0.108, grp, { rz: -0.5 });
    box(0.05, 0.055, 0.024, rib, rx, ry, 0.112, grp);
    box(0.034, 0.2, 0.012, rib, rx - 0.03, ry - 0.1, 0.108, grp, { rz: 0.24 });
    box(0.034, 0.17, 0.012, rib, rx + 0.035, ry - 0.09, 0.108, grp, { rz: -0.2 });
  }
  // 被海风掀起的折角（绕折痕轻颤）
  {
    const Mx = px1 - cut / 2, My = py0 + cut / 2;
    const pivot = new THREE.Group();
    pivot.position.set(Mx, My, 0.071);
    pivot.rotation.z = -Math.PI / 4;
    grp.add(pivot);
    const hl = (cut * Math.SQRT1_2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      -hl, 0, 0, hl, 0, 0, 0, hl, 0,
    ], 3));
    geo.setIndex([0, 1, 2]);
    geo.computeVertexNormals();
    const flapMat = toon(0xe9e4d5, { side: THREE.DoubleSide, soft: true });
    const flap = mesh(geo, flapMat, pivot, 0, 0, 0, { name: 'notice-flap', receive: false });
    flap.userData.noReflect = true;
    pivot.rotation.x = 0.46;
    if (addUpdate) {
      addUpdate((t) => {
        pivot.rotation.x = 0.42 + 0.11 * Math.sin(t * 2.6) + 0.05 * Math.sin(t * 6.7 + 1.1);
      });
    }
  }
}

// ====================================================================== 低混凝土台阶 + 凉鞋 + 草帽
function stepTopAt(z) {
  if (z < 8.75) return 0.0;
  if (z < 9.7) return -0.4;
  if (z < 10.65) return -0.8;
  if (z < 11.6) return -1.2;
  if (z < 12.55) return -1.5;
  return -1.85;
}

function buildSteps(ctx, g, addUpdate) {
  const M = ctx.mats;
  const grp = group(g, 'low-steps');
  const topM = repeatToon(concreteTexture(701, { base: '#dbd6c7' }), 3, 1);
  const midM = repeatToon(concreteTexture(703, { base: '#c1beae' }), 3, 1);
  const mossM = repeatToon(concreteTexture(705, { base: '#98a28c' }), 3, 1);
  const defs = [
    [8.0, 8.75, 0.0, topM],
    [8.75, 9.7, -0.4, topM],
    [9.7, 10.65, -0.8, midM],
    [10.65, 11.6, -1.2, mossM],
    [11.6, 12.55, -1.5, mossM],
    [12.55, 13.6, -1.85, mossM],
  ];
  const bottomY = -3.2;
  for (const [z0, z1, top, mat] of defs) {
    const h = top - bottomY;
    box(6.7, h, z1 - z0, mat, -29.85, bottomY + h / 2, (z0 + z1) / 2, grp, { name: 'step' });
  }
  // 台阶边缘青苔与水渍贴条
  const mossStrip = new THREE.MeshBasicMaterial({
    map: blobTexture('rgba(54,78,50,0.6)', 'rgba(54,78,50,0)'), transparent: true, opacity: 0.85,
    depthWrite: false, toneMapped: false,
  });
  const strips = [
    [8.76, 0.0], [9.71, -0.4], [10.66, -0.8], [11.61, -1.2],
  ];
  for (const [z, y] of strips) {
    plane(6.4, 0.26, mossStrip, -29.85, y + 0.006, z + 0.1, grp, {
      rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 2,
    });
    plane(6.4, 0.2, mossStrip, -29.85, y + 0.006, z + 0.7, grp, {
      rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 2,
    });
  }
  // 水线浪花
  plane(6.8, 0.42, foamMat(71, 0.8), -29.85, -1.79, 12.62, grp, {
    rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 3,
  });
  plane(0.36, 3.4, foamMat(72, 0.6), -33.28, -1.79, 10.8, grp, {
    rx: -Math.PI / 2, rz: 0.02, cast: false, receive: false, noOutline: true, renderOrder: 3,
  });

  // 一双整齐并排的白色凉鞋
  {
    const s = group(grp, 'sandals');
    const sx = TRACES.sandals.x, sz = TRACES.sandals.z;
    s.position.set(sx, stepTopAt(sz) + 0.002, sz);
    s.rotation.y = TRACES.sandals.rotY;
    const soleMat = toon(0xf4f2ea, { soft: true });
    const footMat = toon(0xe4ddc9, { soft: true });
    const strapMat = toon(0xf7f5ee, { soft: true });
    for (const side of [-1, 1]) {
      const one = new THREE.Group();
      one.position.set(side * 0.088, 0, 0);
      one.rotation.y = side * -0.025;
      s.add(one);
      // 鞋底（圆角，沿 z 方向）
      roundedBox(0.108, 0.272, 0.032, 0.046, soleMat, 0, 0.018, 0, one, { rx: -Math.PI / 2 });
      // 脚床
      roundedBox(0.088, 0.24, 0.008, 0.034, footMat, 0, 0.037, 0, one, { rx: -Math.PI / 2 });
      // 人字形鞋带 + 后跟带
      const yS = 0.05;
      tube([[0, yS + 0.012, 0.085], [-0.02, yS + 0.03, 0.058], [-0.052, yS + 0.005, 0.022]], 0.0085, strapMat, one, { seg: 10, radial: 6 });
      tube([[0, yS + 0.012, 0.085], [0.02, yS + 0.03, 0.058], [0.052, yS + 0.005, 0.022]], 0.0085, strapMat, one, { seg: 10, radial: 6 });
      tube([[-0.052, yS, 0.01], [-0.054, yS + 0.025, -0.055], [0, yS + 0.045, -0.108], [0.054, yS + 0.025, -0.055], [0.052, yS, 0.01]], 0.0085, strapMat, one, { seg: 16, radial: 6 });
      box(0.022, 0.018, 0.022, M.brass, side * 0.052, yS + 0.006, -0.03, one);
      // 鞋带小圆扣
      sphere(0.014, M.brass, 0, yS + 0.022, 0.082, one, 8, 6);
    }
  }

  // 被海风吹歪的丝带草帽
  {
    const hx = TRACES.strawHat.x, hz = TRACES.strawHat.z;
    const hat = group(grp, 'straw-hat');
    hat.position.set(hx, stepTopAt(hz) + 0.062, hz);
    hat.rotation.order = 'YXZ';
    hat.rotation.y = TRACES.strawHat.rotY;
    hat.rotation.x = -0.05;
    hat.rotation.z = 0.17;
    const strawTex = canvasTexture(256, 128, (c, w, h) => {
      c.fillStyle = '#d9b25c';
      c.fillRect(0, 0, w, h);
      const r = rng(733);
      for (let y = 0; y < h; y += 5) {
        c.fillStyle = y % 10 === 0 ? 'rgba(120,84,28,0.34)' : 'rgba(255,236,170,0.3)';
        c.fillRect(0, y, w, 2);
      }
      for (let i = 0; i < 900; i++) {
        const x = r() * w, y = r() * h;
        c.fillStyle = r() > 0.5 ? 'rgba(255,240,190,0.22)' : 'rgba(110,76,26,0.22)';
        c.fillRect(x, y, 2 + r() * 5, 1.5);
      }
      // 使用旧痕
      for (let i = 0; i < 8; i++) {
        const x = r() * w, y = r() * h, rad = 8 + r() * 22;
        const gr = c.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(110,80,36,0.2)');
        gr.addColorStop(1, 'rgba(110,80,36,0)');
        c.fillStyle = gr;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    });
    const pts = [
      [0.0, 0.012], [0.16, 0.012], [0.3, 0.018], [0.362, 0.036], [0.372, 0.052],
      [0.335, 0.062], [0.22, 0.078], [0.182, 0.098], [0.172, 0.185], [0.142, 0.242],
      [0.082, 0.272], [0.0, 0.28],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const lathe = new THREE.LatheGeometry(pts, 32);
    const hatMat = toon(0xffffff, { map: strawTex, soft: true, side: THREE.DoubleSide });
    mesh(lathe, hatMat, hat, 0, 0, 0, { name: 'hat-body' });
    // 缎带
    const ribbonMat = toon(0xa62b33, { soft: true, side: THREE.DoubleSide });
    const band = mesh(new THREE.CylinderGeometry(0.178, 0.183, 0.058, 28, 1, true), ribbonMat, hat, 0, 0.112, 0);
    band.castShadow = false;
    // 蝴蝶结与飘带（朝向 +x 侧）
    const bow = new THREE.Group();
    bow.position.set(0.172, 0.115, 0.06);
    bow.rotation.y = 0.35;
    bow.rotation.z = -0.18;
    hat.add(bow);
    box(0.085, 0.052, 0.02, ribbonMat, 0.04, 0.012, 0, bow, { rz: 0.45 });
    box(0.085, 0.052, 0.02, ribbonMat, -0.035, 0.016, 0.012, bow, { rz: -0.5 });
    box(0.036, 0.04, 0.026, ribbonMat, 0.004, 0.004, 0.014, bow);
    box(0.036, 0.18, 0.012, ribbonMat, -0.03, -0.095, 0.02, bow, { rz: 0.3, rx: 0.18 });
    box(0.034, 0.15, 0.012, ribbonMat, 0.032, -0.08, 0.026, bow, { rz: -0.22, rx: 0.22 });
  }
}

// ====================================================================== 人物痕迹：旅行袋与手机
function buildTraces(ctx, g) {
  const M = ctx.mats;
  // ---------- 深色帆布旅行袋
  {
    const bag = group(g, 'travel-bag');
    bag.position.set(TRACES.bag.x, 0, TRACES.bag.z);
    bag.rotation.y = TRACES.bag.rotY;
    const canvasTex = canvasTexture(256, 256, (c, w, h) => {
      const r = rng(611);
      c.fillStyle = '#28313d';
      c.fillRect(0, 0, w, h);
      // 帆布织纹
      for (let i = 0; i < 260; i++) {
        c.strokeStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + r() * 0.06})`;
        c.lineWidth = 1;
        const y = r() * h;
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (r() - 0.5) * 4); c.stroke();
        const x = r() * w;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 4, h); c.stroke();
      }
      // 磨白与旧痕
      for (let i = 0; i < 14; i++) {
        const x = r() * w, y = r() * h, rad = 10 + r() * 30;
        const gr = c.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(150,160,170,${0.08 + r() * 0.1})`);
        gr.addColorStop(1, 'rgba(150,160,170,0)');
        c.fillStyle = gr;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      // 缝线
      c.strokeStyle = 'rgba(200,190,160,0.35)';
      c.lineWidth = 1.5;
      c.setLineDash([5, 4]);
      c.beginPath(); c.moveTo(10, 28); c.lineTo(w - 10, 28); c.stroke();
      c.beginPath(); c.moveTo(10, h - 28); c.lineTo(w - 10, h - 28); c.stroke();
      c.setLineDash([]);
    });
    const bagMat = toon(0xffffff, { map: canvasTex, soft: true });
    const leather = toon(0x9a6a3c, { soft: true });
    const leatherDark = toon(0x6d4827, { soft: true });
    const darkTrim = toon(0x1a2028);
    const body = roundedBox(0.76, 0.36, 0.3, 0.1, bagMat, 0, 0.19, 0, bag, { name: 'bag-body' });
    // 顶部拉链
    box(0.58, 0.022, 0.045, darkTrim, 0, 0.365, 0.0, bag);
    box(0.56, 0.014, 0.014, M.steel, 0, 0.379, 0.006, bag);
    box(0.035, 0.016, 0.075, M.brass, 0.2, 0.385, 0.035, bag);
    // 前口袋
    roundedBox(0.38, 0.2, 0.055, 0.045, bagMat, 0, 0.185, 0.16, bag);
    box(0.32, 0.018, 0.02, darkTrim, 0, 0.265, 0.188, bag);
    box(0.035, 0.02, 0.055, M.brass, 0.1, 0.262, 0.2, bag);
    // 前口袋皮带扣
    for (const sx of [-0.12, 0.12]) box(0.035, 0.11, 0.012, leather, sx, 0.2, 0.194, bag);
    // 侧口袋
    roundedBox(0.14, 0.2, 0.055, 0.04, bagMat, -0.39, 0.17, 0, bag, { ry: Math.PI / 2 });
    // 提手（两条皮革带）
    for (const dz of [-0.075, 0.075]) {
      tube([
        [-0.2, 0.345, dz], [-0.17, 0.48, dz], [-0.07, 0.56, dz], [0.07, 0.56, dz], [0.17, 0.48, dz], [0.2, 0.345, dz],
      ], 0.021, leather, bag, { seg: 22, radial: 6 });
      // 握把皮套
      const grip = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.15, 10), leatherDark, bag, 0, 0.56, dz, { rz: Math.PI / 2 });
      grip.castShadow = true;
      // 固定皮耳
      box(0.055, 0.075, 0.04, leatherDark, -0.2, 0.35, dz, bag);
      box(0.055, 0.075, 0.04, leatherDark, 0.2, 0.35, dz, bag);
      box(0.02, 0.05, 0.045, M.brass, -0.2, 0.36, dz, bag);
      box(0.02, 0.05, 0.045, M.brass, 0.2, 0.36, dz, bag);
    }
    // 斜挎肩带（垂到地面再绕回）
    tube([
      [0.36, 0.33, -0.04], [0.44, 0.27, 0.0], [0.52, 0.08, 0.1], [0.5, 0.03, 0.24],
      [0.36, 0.028, 0.34], [0.18, 0.028, 0.38], [0.02, 0.028, 0.34], [-0.08, 0.05, 0.26],
    ], 0.019, leather, bag, { seg: 30, radial: 6 });
    box(0.06, 0.045, 0.03, M.brass, 0.47, 0.14, 0.08, bag, { rz: 0.7 });
    // 行李牌
    tube([[0.2, 0.45, 0.03], [0.25, 0.43, 0.06], [0.27, 0.38, 0.07]], 0.006, darkTrim, bag, { seg: 8, radial: 4 });
    roundedBox(0.085, 0.125, 0.014, 0.022, toon(0xdcc48f, { soft: true }), 0.27, 0.315, 0.075, bag, { rz: -0.12 });
    box(0.05, 0.012, 0.018, toon(0xb43a2c), 0.27, 0.33, 0.08, bag, { rz: -0.12 });
  }

  // ---------- 手机（屏幕朝上，深色玻璃反光）
  {
    const ph = group(g, 'smartphone');
    ph.position.set(TRACES.phone.x, 0.002, TRACES.phone.z);
    ph.rotation.y = TRACES.phone.rotY;
    const caseMat = toon(0x2b3340, { soft: true });
    const screenMat = new THREE.MeshPhysicalMaterial({
      color: 0x070c15, roughness: 0.06, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.6,
    });
    // 保护壳
    roundedBox(0.098, 0.192, 0.014, 0.026, caseMat, 0, 0.009, 0, ph, { rx: -Math.PI / 2, name: 'phone-case' });
    // 屏幕玻璃
    roundedBox(0.086, 0.176, 0.006, 0.02, screenMat, 0, 0.0175, 0, ph, { rx: -Math.PI / 2, name: 'phone-screen' });
    // 屏幕反光条
    const reflMat = new THREE.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const reflMat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const r1 = plane(0.018, 0.15, reflMat, -0.012, 0.0212, 0.0, ph, { rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 6 });
    r1.rotateZ(0.5);
    const r2 = plane(0.008, 0.13, reflMat2, 0.012, 0.0212, 0.0, ph, { rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 6 });
    r2.rotateZ(0.5);
    // 听筒与前置摄像头
    box(0.03, 0.002, 0.004, toon(0x11151c), 0, 0.021, -0.078, ph);
    sphere(0.0045, toon(0x0d1016), 0.02, 0.0205, -0.078, ph, 8, 6);
    // 侧键
    box(0.004, 0.006, 0.03, caseMat, 0.051, 0.009, -0.025, ph);
    box(0.004, 0.006, 0.022, caseMat, 0.051, 0.009, 0.02, ph);
    // 底部轻微投影（透明）
    plane(0.13, 0.22, new THREE.MeshBasicMaterial({
      map: blobTexture('rgba(10,14,24,0.4)', 'rgba(10,14,24,0)'), transparent: true, depthWrite: false, toneMapped: false,
    }), 0, 0.0015, 0.004, ph, { rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 1 });
  }
}

// ====================================================================== 靠墙长柄网兜、水桶
function buildWallProps(ctx, g) {
  const M = ctx.mats;
  const grp = group(g, 'wall-props');
  // 水桶（蓝色塑料桶）
  {
    const bx = -0.58, bz = -11.2;
    const blue = toon(0x2f6cb5, { soft: true, side: THREE.DoubleSide });
    const bucket = group(grp, 'bucket');
    bucket.position.set(bx, 0, bz);
    mesh(new THREE.CylinderGeometry(0.18, 0.135, 0.34, 18, 1, true), blue, bucket, 0, 0.17, 0);
    mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.025, 18), blue, bucket, 0, 0.012, 0);
    torus(0.18, 0.02, toon(0x3d80cc, { soft: true }), 0, 0.34, 0, bucket, { rx: Math.PI / 2, rs: 8, ts: 22 });
    tube([[-0.18, 0.33, 0], [-0.16, 0.5, 0.04], [-0.04, 0.58, 0.06], [0.08, 0.56, 0.05], [0.18, 0.33, 0]], 0.012, M.iron, bucket, { seg: 18, radial: 6 });
  }
  // 长柄网兜（斜靠右墙）
  {
    const netGrp = group(grp, 'long-net');
    const a = [-0.56, 0.02, -11.72], b = [-0.93, 2.02, -11.52];
    rod(a, b, 0.022, toon(0xb8985a, { soft: true }), netGrp, 8);
    // 握把缠布
    rod([-0.57, 0.16, -11.71], [-0.59, 0.42, -11.7], 0.028, M.navy, netGrp, 8);
    const top = new THREE.Group();
    top.position.set(b[0] - 0.03, b[1] + 0.06, b[2] + 0.04);
    top.rotation.y = 1.1;
    top.rotation.x = 0.18;
    netGrp.add(top);
    torus(0.2, 0.018, toon(0x8a6a3a, { soft: true }), 0, 0, 0, top, { rs: 8, ts: 22 });
    // 网袋
    const netTex = canvasTexture(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(54,120,104,0.95)';
      c.lineWidth = 3;
      for (let i = -h; i < w + h; i += 16) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke();
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i - h, h); c.stroke();
      }
    }, { repeat: [2.5, 1.5] });
    const bagGeo = new THREE.SphereGeometry(0.195, 14, 8, 0, TAU, Math.PI / 2, Math.PI / 2);
    bagGeo.scale(1, 1.35, 1);
    const bagMesh = mesh(bagGeo, new THREE.MeshBasicMaterial({
      map: netTex, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    }), top, 0, 0.0, 0, { cast: false, receive: false, noOutline: true });
    bagMesh.userData.noReflect = true;
  }
}
