// 防波堤与红白小灯塔：混凝土堤身、系船环、小梯、旧轮胎、灯室旋转光束与风向标。
import * as THREE from 'three';
import { BREAKWATER } from '../core/constants.js';
import { toon } from '../core/materials.js';
import {
  canvasTexture, concreteTexture, stoneTexture, rng, fillNoise, TAU, lerp, clamp,
  box, cyl, sphere, plane, mesh, group, tube, rod, torus, mergedMesh, xform,
  JP_SANS,
} from '../core/utils.js';
import {
  addGlow, noOutline, repeatToon, glassMat, gBox, gCyl, gTorus, gRod, foamMat, blobTexture,
} from './harbor-util.js';

export function buildBreakwater(ctx, parent, addUpdate) {
  const g = group(parent, 'harbor-breakwater');
  const M = ctx.mats;
  const B = BREAKWATER;
  const cx = (B.minX + B.maxX) / 2;
  const len = B.maxX - B.minX;
  const topY = B.topY;
  const zc = B.centerZ;
  const bw = B.width;

  // ------------------------------------------------------------------ 堤身（侧面带水线藻带）
  const bwTex = canvasTexture(512, 512, (c, w, h) => {
    const r = rng(1801);
    c.fillStyle = '#d6d2c4';
    c.fillRect(0, 0, w, h);
    // 上部混凝土色斑
    for (let i = 0; i < 30; i++) {
      const x = r() * w, y = r() * 215, rad = 20 + r() * 70;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? `rgba(255,252,240,${0.1 + r() * 0.12})` : `rgba(110,112,104,${0.06 + r() * 0.1})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    fillNoise(c, w, h, r, { alpha: 0.09, light: false, count: 4200, size: 2 });
    // 雨痕/盐析
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * 40, ln = 50 + r() * 150;
      const gr = c.createLinearGradient(0, y, 0, y + ln);
      const salt = r() > 0.4;
      gr.addColorStop(0, salt ? `rgba(255,255,250,${0.16 + r() * 0.16})` : `rgba(92,96,90,${0.1 + r() * 0.12})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 2 + r() * 7, ln);
    }
    // 裂缝
    c.strokeStyle = 'rgba(70,76,74,0.4)';
    c.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      let x = r() * w, y = r() * 190;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 26; y += 8 + r() * 16; c.lineTo(x, y); }
      c.stroke();
    }
    // 水线附近湿带与藻类（画布 y≈200~340 对应水面上下一带）
    const gr = c.createLinearGradient(0, 185, 0, h);
    gr.addColorStop(0, 'rgba(74,86,62,0)');
    gr.addColorStop(0.16, 'rgba(74,86,62,0.6)');
    gr.addColorStop(0.42, 'rgba(58,76,62,0.82)');
    gr.addColorStop(1, 'rgba(38,56,58,0.95)');
    c.fillStyle = gr;
    c.fillRect(0, 185, w, h - 185);
    // 藻斑与藤壶白点
    for (let i = 0; i < 60; i++) {
      const x = r() * w, y = 195 + r() * 110;
      c.fillStyle = r() > 0.45 ? `rgba(96,112,62,${0.2 + r() * 0.3})` : `rgba(190,192,164,${0.12 + r() * 0.2})`;
      c.beginPath();
      c.ellipse(x, y, 4 + r() * 16, 2 + r() * 7, r() * 3, 0, TAU);
      c.fill();
    }
  });
  const sideMat = repeatToon(bwTex, 4, 1);
  const topTex = canvasTexture(256, 256, (c, w, h) => {
    const r = rng(1805);
    c.fillStyle = '#e0dbcd';
    c.fillRect(0, 0, w, h);
    fillNoise(c, w, h, r, { alpha: 0.1, light: false, count: 1800, size: 2 });
    fillNoise(c, w, h, r, { alpha: 0.12, light: true, count: 1000, size: 1.5 });
    c.strokeStyle = 'rgba(84,88,84,0.4)';
    c.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      let x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; c.lineTo(x, y); }
      c.stroke();
    }
    // 分缝线
    c.fillStyle = 'rgba(90,94,88,0.4)';
    c.fillRect(w * 0.5 - 2, 0, 4, h);
  });
  const topMat = repeatToon(topTex, 3, 1);
  const darkMat = toon(0x4c5a5c);
  const bodyH = 6.1;
  const body = mesh(new THREE.BoxGeometry(len, bodyH, bw), [sideMat, sideMat, topMat, darkMat, sideMat, sideMat], g, cx, topY - bodyH / 2, zc, { name: 'breakwater-body' });
  // 水下基床
  box(len, 2.8, bw + 1.5, toon(0x5f6f70), cx, topY - bodyH - 1.25, zc, g, { name: 'breakwater-footing' });

  // 堤顶护边
  const kerb = [];
  for (const sz of [zc - bw / 2 + 0.13, zc + bw / 2 - 0.13]) {
    gBox(kerb, len - 0.3, 0.22, 0.24, cx, topY + 0.11, sz);
  }
  // 灯塔平台衔接段
  gBox(kerb, 0.9, 0.16, bw - 0.6, B.maxX - 0.25, topY + 0.08, zc);
  mergedMesh(kerb, toon(0xcfcabb, { soft: true }), g, { name: 'breakwater-kerbs' });

  // 南侧系船环、小梯、系缆桩、旧轮胎
  const iron = [];
  const rubber = [];
  const tires = [];
  for (const x of [-30.6, -24.2, -20.6]) {
    gBox(iron, 0.3, 0.36, 0.06, x, 0.55, zc + bw / 2 + 0.03);
    gTorus(iron, 0.15, 0.035, x, 0.47, zc + bw / 2 + 0.1, { rs: 8, ts: 18 });
    gBox(iron, 0.1, 0.1, 0.1, x, 0.64, zc + bw / 2 + 0.09);
  }
  // 小梯
  {
    const lx = -26.9, lz = zc + bw / 2 + 0.12;
    gRod(iron, [lx - 0.28, topY + 0.08, lz], [lx - 0.28, -1.55, lz], 0.035);
    gRod(iron, [lx + 0.28, topY + 0.08, lz], [lx + 0.28, -1.55, lz], 0.035);
    for (let y = -1.35; y <= topY - 0.05; y += 0.31) gRod(iron, [lx - 0.28, y, lz], [lx + 0.28, y, lz], 0.028);
    // 顶部弯把
    gRod(iron, [lx - 0.28, topY + 0.08, lz], [lx - 0.28, topY + 0.3, zc + bw / 2 - 0.2], 0.035);
    gRod(iron, [lx + 0.28, topY + 0.08, lz], [lx + 0.28, topY + 0.3, zc + bw / 2 - 0.2], 0.035);
  }
  // 堤顶系缆桩
  for (const x of [-31.6, -23.0, -20.0]) {
    gCyl(iron, 0.09, 0.11, 0.12, 10, x, topY + 0.06, zc + bw / 2 - 0.42);
    gCyl(iron, 0.06, 0.07, 0.36, 10, x, topY + 0.24, zc + bw / 2 - 0.42);
    gCyl(iron, 0.055, 0.055, 0.56, 10, x, topY + 0.42, zc + bw / 2 - 0.42, { rz: Math.PI / 2 });
  }
  mergedMesh(iron, toon(0x2a2e34), g, { name: 'breakwater-iron' });

  // 旧轮胎护舷
  for (const x of [-32.0, -22.2, -19.8]) {
    const tz = zc + bw / 2 + 0.22;
    const tire = torus(0.32, 0.11, toon(0x1d2025, { soft: true }), x, 0.18, tz, g, { rs: 8, ts: 18 });
    tire.name = 'fender-tire';
    tube([[x, topY + 0.2, zc + bw / 2 - 0.1], [x, topY - 0.05, tz], [x, 0.52, tz + 0.02]], 0.022, M.ropeWet, g, { seg: 10, radial: 5 });
  }
  // 救生圈
  {
    const lr = new THREE.Group();
    lr.position.set(-28.6, 0.68, zc + bw / 2 + 0.12);
    torus(0.25, 0.065, M.orange, 0, 0, 0, lr, { rs: 10, ts: 26 });
    for (let k = 0; k < 4; k++) {
      const band = torus(0.25, 0.07, M.white, 0, 0, 0, lr, { rs: 8, ts: 6, arc: 0.36 });
      band.rotation.z = k * (Math.PI / 2) + 0.32;
    }
    g.add(lr);
  }

  // 水线白沫
  plane(len + 0.4, 0.56, foamMat(1811, 0.72), cx, -1.79, zc + bw / 2 + 0.22, g, {
    rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 3,
  });
  plane(len + 0.4, 0.46, foamMat(1812, 0.6), cx, -1.79, zc - bw / 2 - 0.2, g, {
    rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 3,
  });

  // ------------------------------------------------------------------ 灯塔
  const L = B.lighthouse;
  const lx = L.x, lz = L.z;
  const lh = group(g, 'lighthouse');

  const stoneMat = repeatToon(stoneTexture(1711, { repeat: [1, 1] }), 3, 1.5);
  const concreteSide = repeatToon(concreteTexture(1713, { base: '#d8d4c6' }), 2, 1);
  const whiteTex = canvasTexture(256, 256, (c, w, h) => {
    const r = rng(1701);
    c.fillStyle = '#f0ece0';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = r() * w, y = r() * h, rad = 14 + r() * 44;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? `rgba(255,255,250,${0.16 + r() * 0.18})` : `rgba(120,112,96,${0.07 + r() * 0.1})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y = r() * h * 0.3, ln = 40 + r() * 120;
      const gr = c.createLinearGradient(0, y, 0, y + ln);
      gr.addColorStop(0, `rgba(110,104,90,${0.1 + r() * 0.12})`);
      gr.addColorStop(1, 'rgba(110,104,90,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 2 + r() * 5, ln);
    }
    fillNoise(c, w, h, r, { alpha: 0.05, light: false, count: 800, size: 2 });
  });
  const redTex = canvasTexture(256, 256, (c, w, h) => {
    const r = rng(1707);
    c.fillStyle = '#cf3b2c';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = r() * w, y = r() * h, rad = 12 + r() * 42;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.45 ? `rgba(255,190,150,${0.12 + r() * 0.16})` : `rgba(90,26,20,${0.12 + r() * 0.14})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 10; i++) {
      const x = r() * w, y = r() * h * 0.25, ln = 40 + r() * 120;
      const gr = c.createLinearGradient(0, y, 0, y + ln);
      gr.addColorStop(0, 'rgba(244,240,226,0.25)');
      gr.addColorStop(1, 'rgba(244,240,226,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 2 + r() * 6, ln);
    }
    fillNoise(c, w, h, r, { alpha: 0.06, light: false, count: 900, size: 2 });
  });
  const whiteMat = repeatToon(whiteTex, 2, 1);
  const redMat = repeatToon(redTex, 2, 1);
  const lhRed = toon(0xcb392b, { soft: true });
  const lhRedDark = toon(0x9e2c22, { soft: true });
  const lhIron = toon(0x262b32);

  // 八角形混凝土平台（堤端）
  {
    const oct = new THREE.CylinderGeometry(2.1, 2.25, 2.3, 8);
    mesh(oct, concreteSide, lh, lx, 0.1, lz, { ry: Math.PI / 8, name: 'lh-platform' });
    const skirt = new THREE.CylinderGeometry(2.3, 2.5, 1.5, 8);
    mesh(skirt, toon(0x67766e, { soft: true }), lh, lx, -1.55, lz, { ry: Math.PI / 8 });
    // 平台外圈压顶
    const rim = new THREE.CylinderGeometry(2.08, 2.1, 0.1, 8);
    mesh(rim, toon(0xd2cdbf, { soft: true }), lh, lx, 1.25, lz, { ry: Math.PI / 8 });
  }

  // 石基座
  cyl(1.9, 2.05, 0.8, 16, stoneMat, lx, 1.65, lz, lh, { name: 'lh-plinth' });
  cyl(1.94, 1.94, 0.08, 16, M.stonePlain, lx, 2.06, lz, lh);

  // 圆柱塔身：白红相间五段（y 2.05 → 10.7）
  const ty0 = 2.05, ty1 = 10.7;
  const rB = 1.55, rT = 1.05;
  const rAt = (y) => lerp(rB, rT, clamp((y - ty0) / (ty1 - ty0), 0, 1));
  const bands = [
    [1.7, whiteMat], [1.75, redMat], [1.75, whiteMat], [1.75, redMat], [1.7, whiteMat],
  ];
  let by = ty0;
  for (const [bh, mat] of bands) {
    const rb = rAt(by), rt = rAt(by + bh);
    const m = mesh(new THREE.CylinderGeometry(rt, rb, bh, 28), mat, lh, lx, by + bh / 2, lz, { name: 'lh-tower-band' });
    m.castShadow = true;
    by += bh;
  }
  // 色带分界细环
  {
    const rings = [];
    const ys = [2.07, 3.75, 5.5, 7.25, 9.0, 10.68];
    for (const y of ys) gTorus(rings, rAt(y) + 0.015, 0.04, lx, y, lz, { rx: Math.PI / 2, rs: 6, ts: 30 });
    mergedMesh(rings, toon(0xbfc0b8, { soft: true }), lh);
  }

  // 入口（朝 +z）：石拱框 + 木门
  {
    const arch = (w, straightH) => {
      const s = new THREE.Shape();
      const hw = w / 2;
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, straightH);
      s.absarc(0, straightH, hw, 0, Math.PI, false);
      s.lineTo(-hw, 0);
      return s;
    };
    const surGeo = new THREE.ExtrudeGeometry(arch(1.08, 0.9), { depth: 0.08, bevelEnabled: false });
    mesh(surGeo, M.stonePlain, lh, lx, 2.05, lz + 1.4, { name: 'lh-door-surround' });
    const doorGeo = new THREE.ExtrudeGeometry(arch(0.8, 0.9), { depth: 0.14, bevelEnabled: false });
    mesh(doorGeo, toon(0x4d3527, { soft: true }), lh, lx, 2.05, lz + 1.39, { name: 'lh-door' });
    // 门板竖条与把手
    for (const dx of [-0.2, 0, 0.2]) box(0.035, 0.86, 0.03, M.woodDark, lx + dx, 2.5, lz + 1.54, lh);
    box(0.05, 0.14, 0.05, M.brass, lx + 0.26, 2.48, lz + 1.55, lh);
    // 门上方小圆窗
    const port = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14), toon(0x16283a), lh, lx, 3.08, lz + 1.53, { rx: Math.PI / 2 });
    port.castShadow = false;
    torus(0.14, 0.022, M.brass, lx, 3.08, lz + 1.545, lh, { rs: 6, ts: 16 });
    // 台阶（平台顶 1.25 → 基座顶 2.05）
    box(1.25, 0.27, 0.22, M.concreteShade, lx, 1.385, lz + 2.13, lh);
    box(1.25, 0.54, 0.22, M.concreteShade, lx, 1.52, lz + 1.91, lh);
    // 台阶侧托架
    for (const sx of [-0.56, 0.56]) {
      box(0.07, 0.36, 0.5, M.concreteShade, lx + sx, 1.07, lz + 2.0, lh);
    }
    // 门上小壁灯
    box(0.07, 0.1, 0.18, lhIron, lx, 3.74, lz + 1.5, lh);
    sphere(0.075, new THREE.MeshBasicMaterial({ color: 0xffe9b4, toneMapped: false }), lx, 3.7, lz + 1.6, lh, 10, 8).userData.noOutline = true;
    addGlow(lh, lx, 3.7, lz + 1.62, 0.8, 0xffcf88, 0.45);
  }

  // 塔身小窗
  {
    const winTex = canvasTexture(128, 200, (c, w, h) => {
      c.fillStyle = '#ebe5d6';
      c.beginPath();
      c.moveTo(0, h); c.lineTo(w, h); c.lineTo(w, 70);
      c.arc(w / 2, 70, w / 2, 0, Math.PI, true);
      c.closePath(); c.fill();
      c.fillStyle = '#1c3247';
      c.beginPath();
      c.moveTo(14, h - 14); c.lineTo(w - 14, h - 14); c.lineTo(w - 14, 74);
      c.arc(w / 2, 74, w / 2 - 14, 0, Math.PI, true);
      c.closePath(); c.fill();
      c.strokeStyle = '#e6dfcd'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(w / 2, 18); c.lineTo(w / 2, h - 14); c.stroke();
      c.beginPath(); c.moveTo(14, 106); c.lineTo(w - 14, 106); c.stroke();
      c.fillStyle = 'rgba(140,200,230,0.3)';
      c.beginPath(); c.moveTo(22, 150); c.lineTo(58, 34); c.lineTo(74, 34); c.lineTo(38, 150); c.closePath(); c.fill();
    });
    const winMat = new THREE.MeshBasicMaterial({ map: winTex, transparent: true, toneMapped: false });
    const defs = [
      { y: 4.75, side: 'z' }, { y: 6.35, side: 'x' }, { y: 7.95, side: 'z' }, { y: 9.35, side: 'x' },
    ];
    for (const d of defs) {
      const rr = rAt(d.y) + 0.025;
      const m = plane(0.42, 0.66, winMat, d.side === 'z' ? lx : lx + rr, d.y, d.side === 'z' ? lz + rr : lz, lh, {
        ry: d.side === 'x' ? Math.PI / 2 : 0, cast: false, receive: false, noOutline: true,
      });
      m.userData.noReflect = true;
      // 小窗台
      if (d.side === 'z') box(0.5, 0.05, 0.12, M.stonePlain, lx, d.y - 0.36, lz + rr - 0.02, lh);
      else box(0.12, 0.05, 0.5, M.stonePlain, lx + rr - 0.02, d.y - 0.36, lz, lh);
    }
  }

  // 观景平台 + 红色栏杆
  {
    const gd = group(lh, 'lh-gallery');
    cyl(1.95, 1.95, 0.22, 28, lhRed, lx, 10.81, lz, gd);
    cyl(1.9, 1.9, 0.05, 28, lhIron, lx, 10.945, lz, gd);
    const red = [];
    // 托架
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU;
      const rr = 1.36;
      gBox(red, 0.16, 0.24, 0.34, lx + Math.cos(a) * rr, 10.6, lz + Math.sin(a) * rr, { ry: -a + Math.PI / 2 });
    }
    // 栏杆立柱
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const px = lx + Math.cos(a) * 1.84, pz = lz + Math.sin(a) * 1.84;
      gRod(red, [px, 10.97, pz], [px, 11.68, pz], 0.036);
    }
    gTorus(red, 1.84, 0.048, lx, 11.68, lz, { rx: Math.PI / 2, rs: 8, ts: 36 });
    gTorus(red, 1.84, 0.03, lx, 11.32, lz, { rx: Math.PI / 2, rs: 6, ts: 36 });
    mergedMesh(red, lhRed, gd, { name: 'lh-railing' });
  }

  // 灯室（玻璃 + 竖棂 + 发光灯）
  const lampY = 11.76;
  {
    cyl(1.1, 1.14, 0.2, 24, lhRed, lx, 11.06, lz, lh);
    const glassCyl = mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.22, 24, 1, true), glassMat(0.18, 0xd8f1f8), lh, lx, 11.76, lz, {
      name: 'lh-lantern-glass', cast: false, receive: false,
    });
    glassCyl.userData.noOutline = true;
    glassCyl.renderOrder = 5;
    const mull = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      gBox(mull, 0.05, 1.22, 0.05, lx + Math.cos(a) * 0.9, 11.76, lz + Math.sin(a) * 0.9, { ry: -a });
    }
    gTorus(mull, 0.9, 0.03, lx, 11.76, lz, { rx: Math.PI / 2, rs: 6, ts: 28 });
    cyl(1.0, 1.0, 0.1, 24, lhRedDark, lx, 12.41, lz, lh);
    mergedMesh(mull, lhRedDark, lh, { name: 'lh-lantern-mullions' });
    // 灯座与透镜
    cyl(0.3, 0.36, 0.34, 14, lhIron, lx, 11.29, lz, lh);
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xffe9a6, toneMapped: false });
    const lens = cyl(0.25, 0.27, 0.62, 16, lensMat, lx, 11.76, lz, lh);
    lens.userData.noOutline = true;
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfffbe6, toneMapped: false });
    const core = sphere(0.2, coreMat, lx, 11.78, lz, lh, 14, 10);
    core.userData.noOutline = true;
    const glow = addGlow(lh, lx, 11.78, lz, 2.7, 0xffdf9c, 0.5);
    glow.renderOrder = 8;
    // 透镜竖棱
    const ribs = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      gBox(ribs, 0.03, 0.6, 0.05, lx + Math.cos(a) * 0.26, 11.76, lz + Math.sin(a) * 0.26, { ry: -a });
    }
    mergedMesh(ribs, toon(0xe8c777, { soft: true }), lh);

    // 旋转光束（克制、低透明加法混合）
    const beamTex = canvasTexture(256, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const gr = c.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, 'rgba(255,238,186,0.95)');
      gr.addColorStop(0.22, 'rgba(255,228,160,0.5)');
      gr.addColorStop(1, 'rgba(255,220,140,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, w, h);
      const gv = c.createLinearGradient(0, 0, 0, h);
      gv.addColorStop(0, 'rgba(0,0,0,0)');
      gv.addColorStop(0.5, 'rgba(0,0,0,1)');
      gv.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = gv;
      c.fillRect(0, 0, w, h);
    });
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex, transparent: true, opacity: 0.2, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    const beamGroup = new THREE.Group();
    beamGroup.position.set(lx, lampY, lz);
    lh.add(beamGroup);
    for (const s of [1, -1]) {
      const geo = new THREE.PlaneGeometry(12, 2.5);
      geo.translate(6.9, 0, 0);
      geo.rotateX(-Math.PI / 2);
      const bm = mesh(geo, beamMat, beamGroup, 0, 0, 0, { cast: false, receive: false, noOutline: true, renderOrder: 6 });
      bm.rotation.y = s > 0 ? 0 : Math.PI;
      bm.userData.noReflect = true;
    }

    // 圆顶、顶珠、避雷针与风向标
    const domeGeo = new THREE.SphereGeometry(1.06, 26, 12, 0, TAU, 0, Math.PI / 2);
    domeGeo.scale(1, 0.95, 1);
    mesh(domeGeo, lhRed, lh, lx, 12.45, lz, { name: 'lh-dome' });
    sphere(0.13, M.brass, lx, 13.53, lz, lh, 12, 10);
    cyl(0.022, 0.022, 1.36, 8, lhIron, lx, 14.21, lz, lh);
    const vane = new THREE.Group();
    vane.position.set(lx, 14.3, lz);
    lh.add(vane);
    rod([-0.42, 0, 0], [0.46, 0, 0], 0.022, lhIron, vane, 8);
    // 箭头
    const head = mesh(new THREE.ConeGeometry(0.085, 0.2, 10), lhIron, vane, 0.56, 0, 0, { rz: -Math.PI / 2 });
    head.castShadow = true;
    // 尾翼
    box(0.22, 0.16, 0.016, lhIron, -0.34, 0.06, 0, vane, { rz: 0.35 });
    box(0.22, 0.16, 0.016, lhIron, -0.34, -0.06, 0, vane, { rz: -0.35 });
    // 十字方位杆
    rod([0, 0.08, -0.28], [0, 0.08, 0.28], 0.018, lhIron, vane, 6);
    rod([0, -0.02, 0], [0, 0.2, 0], 0.02, lhIron, vane, 6);

    if (addUpdate) {
      addUpdate((t) => {
        beamGroup.rotation.y = t * 0.5;
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
        beamMat.opacity = 0.15 + 0.07 * pulse;
        glow.material.opacity = 0.4 + 0.16 * pulse;
        glow.scale.setScalar(2.5 + 0.35 * pulse);
        vane.rotation.y = 0.55 + 0.3 * Math.sin(t * 0.35);
        core.scale.setScalar(1 + 0.06 * pulse);
      });
    }
  }

  return g;
}
