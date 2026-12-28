// 码头臂与前岸壁的渔业设施：鱼箱、周转筐、木托盘、晾网架与浮球串、绞盘、吊杆、浮标、坡道与倒扣舢板。
import * as THREE from 'three';
import { toon } from '../core/materials.js';
import {
  canvasTexture, concreteTexture, woodTexture, rng, fillNoise, TAU, deg, clamp, lerp, smoothstep,
  box, sphere, cyl, ico, plane, mesh, group, tube, rod, torus, mergedMesh, xform, signBoard, signTexture, cable,
  JP_SANS, JP_SERIF, JP_DISPLAY,
} from '../core/utils.js';
import {
  addGlow, noOutline, repeatToon, glassMat, gBox, gCyl, gTorus, gRod, rustMat, foamMat, blobTexture,
} from './harbor-util.js';

export function buildArm(ctx, parent, addUpdate) {
  const g = group(parent, 'harbor-arm');
  const M = ctx.mats;
  buildCrates(ctx, g);
  buildPallets(ctx, g);
  buildNetRack(ctx, g, addUpdate);
  buildWinch(ctx, g);
  buildCrane(ctx, g, addUpdate);
  buildBuoys(ctx, g, addUpdate);
  buildRampAndBoat(ctx, g, addUpdate);
  buildArmYard(ctx, g, addUpdate);
  return g;
}

// ====================================================================== 白色泡沫鱼箱 + 蓝色周转筐
function buildCrates(ctx, g) {
  const M = ctx.mats;
  const grp = group(g, 'crates');
  const foamTex = canvasTexture(256, 256, (c, w, h) => {
    const r = rng(1401);
    c.fillStyle = '#f1efe6';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      const x = r() * w, y = r() * h, rad = 14 + r() * 46;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? `rgba(255,255,250,${0.2 + r() * 0.2})` : `rgba(186,176,150,${0.1 + r() * 0.14})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${0.2 + r() * 0.25})` : `rgba(140,134,116,${0.08 + r() * 0.12})`;
      c.beginPath();
      c.arc(r() * w, r() * h, 0.8 + r() * 1.8, 0, TAU);
      c.fill();
    }
    // 盐渍与污痕
    for (let i = 0; i < 7; i++) {
      const x = r() * w, y = h * 0.55 + r() * h * 0.4, rad = 10 + r() * 26;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(158,142,106,${0.14 + r() * 0.14})`);
      gr.addColorStop(1, 'rgba(158,142,106,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
  const foamMat = toon(0xffffff, { map: foamTex, soft: true });
  const foamGeos = [];
  const handleGeos = [];
  const labelGeos = { A: [], B: [], C: [] };
  const labelDefs = {
    A: { text: '日都港', color: 'rgba(40,96,160,0.78)' },
    B: { text: '鮮魚', color: 'rgba(178,56,42,0.78)' },
    C: { text: '日都漁協', color: 'rgba(34,72,126,0.76)' },
  };

  const addCrate = (x, y, z, rotY, label) => {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const wx = (dx, dz) => x + dx * cy + dz * sy;
    const wz = (dx, dz) => z - dx * sy + dz * cy;
    const put = (list, w, h, d, dx, dy, dz) => {
      list.push(xform(new THREE.BoxGeometry(w, h, d), { x: wx(dx, dz), y: y + dy, z: wz(dx, dz), ry: rotY }));
    };
    put(foamGeos, 0.62, 0.26, 0.36, 0, 0.13, 0);
    put(foamGeos, 0.65, 0.045, 0.39, 0, 0.2825, 0);
    put(foamGeos, 0.6, 0.03, 0.34, 0, 0.015, 0);
    for (const sx of [-0.2, 0.2]) for (const sz of [-1, 1]) put(foamGeos, 0.035, 0.25, 0.018, sx, 0.13, sz * 0.187);
    for (const sx of [-0.17, 0.17]) for (const sz of [-1, 1]) put(handleGeos, 0.11, 0.045, 0.016, sx, 0.205, sz * 0.186);
    if (label) {
      labelGeos[label].push(xform(new THREE.PlaneGeometry(0.34, 0.115), {
        x: wx(0, 0.199), y: y + 0.11, z: wz(0, 0.199), ry: rotY,
      }));
      labelGeos[label].push(xform(new THREE.PlaneGeometry(0.21, 0.105), {
        x: wx(0.313, 0), y: y + 0.11, z: wz(0.313, 0), ry: rotY + Math.PI / 2,
      }));
    }
  };
  const stack = (cx, cz, levels, baseRot) => {
    levels.forEach((arr, li) => {
      arr.forEach((c) => addCrate(cx + c[0], li * 0.305, cz + c[1], baseRot + c[2], c[3]));
    });
  };

  // 码头臂上的鱼箱堆
  stack(-51.7, 17.5, [
    [[-0.33, 0.02, 0.04, 'A'], [0.33, -0.02, -0.06, 'B']],
    [[0.0, 0.02, 0.1, 'C']],
    [[0.04, -0.02, -0.08, 'A']],
  ], 0.06);
  stack(-52.3, 22.6, [
    [[0, 0, 0.08, 'B']],
    [[0.02, 0.01, -0.05, 'A']],
  ], -0.05);
  addCrate(-51.3, 0, 23.35, 0.6, 'C');
  stack(-52.0, 28.2, [
    [[-0.33, 0, 0.03, 'A'], [0.33, 0, -0.04, 'C']],
    [[-0.32, 0.02, 0.08, 'B'], [0.33, -0.01, -0.03, 'A']],
    [[0.02, 0, 0.12, 'C']],
    [[0.0, 0.02, -0.1, 'B']],
  ], 0.04);
  stack(-50.4, 35.6, [
    [[-0.32, 0, 0.05, 'C'], [0.33, 0.01, -0.04, 'A']],
    [[0.02, 0, 0.09, 'B']],
  ], -0.06);
  stack(-47.6, 39.4, [
    [[0, 0, -0.06, 'A']],
    [[0.03, 0.02, 0.1, 'C']],
  ], 0.12);
  addCrate(-46.15, 0, 38.65, 0.38, 'B');
  addCrate(-44.4, 0, 34.7, 0.3, 'A');
  addCrate(-45.7, 0, 26.3, -0.22, 'B');
  // 待合所右侧与后方的鱼箱
  stack(2.0, -7.2, [
    [[0, -0.34, 0.04, 'A'], [0.02, 0.34, -0.05, 'B']],
    [[0.0, 0.0, 0.1, 'C']],
    [[-0.03, 0.02, -0.08, 'A']],
  ], 0.03);
  stack(3.25, -9.55, [
    [[0, 0, 0.06, 'B']],
    [[0.02, 0.01, -0.07, 'C']],
  ], -0.04);
  addCrate(0.95, 0, -9.75, 0.45, 'A');
  stack(-17.2, -13.9, [
    [[-0.33, 0, 0.05, 'C'], [0.33, 0.01, -0.04, 'A']],
    [[0.0, 0, 0.08, 'B']],
  ], 0.05);
  stack(-14.6, -14.3, [
    [[0, 0, -0.05, 'A']],
    [[0.02, 0, 0.09, 'C']],
  ], -0.08);

  mergedMesh(foamGeos, foamMat, grp, { name: 'fish-crates-foam' });
  mergedMesh(handleGeos, toon(0x2b3036), grp, { name: 'fish-crate-handles' });
  for (const k of Object.keys(labelGeos)) {
    const tex = signTexture(labelDefs[k].text, {
      color: labelDefs[k].color, font: JP_DISPLAY, weight: '400', size: 92, w: 512, h: 160, maxWidth: 0.86,
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const m = mergedMesh(labelGeos[k], mat, grp, { name: `crate-label-${k}` });
    if (m) {
      m.userData.noOutline = true;
      m.userData.noReflect = true;
      m.renderOrder = 2;
    }
  }

  // ---------------- 蓝色塑料周转筐（可套叠）
  const blueShell = [];
  const blueRim = [];
  const blueDark = [];
  const blueLabel = [];
  const addBlueStack = (x, y, z, count, rotY) => {
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const wx = (dx, dz) => x + dx * cy + dz * sy;
    const wz = (dx, dz) => z - dx * sy + dz * cy;
    const put = (list, w, h, d, dx, dy, dz) => {
      list.push(xform(new THREE.BoxGeometry(w, h, d), { x: wx(dx, dz), y: y + dy, z: wz(dx, dz), ry: rotY }));
    };
    for (let i = 0; i < count; i++) {
      const oy = i * 0.1;
      put(blueShell, 0.54, 0.3, 0.36, 0, oy + 0.15, 0);
      for (const sx of [-0.17, 0, 0.17]) for (const sz of [-1, 1]) put(blueShell, 0.03, 0.24, 0.02, sx, oy + 0.14, sz * 0.186);
      put(blueRim, 0.6, 0.04, 0.045, 0, oy + 0.3, 0.1875);
      put(blueRim, 0.6, 0.04, 0.045, 0, oy + 0.3, -0.1875);
      put(blueRim, 0.045, 0.04, 0.42, 0.2775, oy + 0.3, 0);
      put(blueRim, 0.045, 0.04, 0.42, -0.2775, oy + 0.3, 0);
    }
    const topY = y + (count - 1) * 0.1 + 0.3;
    put(blueDark, 0.5, 0.02, 0.32, 0, topY - 0.008, 0);
    blueLabel.push(xform(new THREE.PlaneGeometry(0.33, 0.1), {
      x: wx(0, 0.199), y: y + (count - 1) * 0.1 + 0.165, z: wz(0, 0.199), ry: rotY,
    }));
  };
  addBlueStack(-49.8, 0, 19.8, 3, 0.12);
  addBlueStack(-47.8, 0, 35.3, 2, -0.1);
  addBlueStack(3.25, 0.61, -9.55, 2, 0.05);
  addBlueStack(2.75, 0, -5.9, 3, -0.15);
  addBlueStack(-43.8, 0, 36.6, 2, 0.2);
  mergedMesh(blueShell, toon(0x2b67b8, { soft: true }), grp, { name: 'blue-crates' });
  mergedMesh(blueRim, toon(0x3f84d6, { soft: true }), grp, { name: 'blue-crate-rims' });
  mergedMesh(blueDark, toon(0x14243c), grp, { name: 'blue-crate-inner' });
  {
    const tex = signTexture('日都港', { color: 'rgba(238,244,252,0.84)', font: JP_SANS, weight: '700', size: 68, w: 384, h: 124, maxWidth: 0.82 });
    const m = mergedMesh(blueLabel, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }), grp);
    if (m) {
      m.userData.noOutline = true;
      m.userData.noReflect = true;
      m.renderOrder = 2;
    }
  }
}

// ====================================================================== 木托盘
function buildPallets(ctx, g) {
  const geos = [];
  const addPallet = (x, y, z, rotY) => {
    const put = (w, h, d, dx, dy, dz) => geos.push(xform(new THREE.BoxGeometry(w, h, d), { x: x + dx, y: y + dy, z: z + dz, ry: rotY }));
    for (const sx of [-0.5, 0, 0.5]) put(0.1, 0.085, 1.0, sx, 0.0425, 0);
    for (const sx of [-0.5, 0, 0.5]) for (const sz of [-0.42, 0, 0.42]) put(0.12, 0.07, 0.12, sx, 0.12, sz);
    for (let k = 0; k < 5; k++) put(1.2, 0.03, 0.11, 0, 0.17, -0.44 + k * 0.22);
  };
  addPallet(-53.3, 0, 20.35, 0.06);
  addPallet(-53.05, 0, 31.6, -0.08);
  addPallet(-53.0, 0.185, 31.65, 0.04);
  addPallet(-49.1, 0, 38.3, 0.2);
  const mat = toon(0xffffff, { map: woodTexture(1451, { base: '#b08a5c', vertical: false, planks: 4 }), soft: true });
  mergedMesh(geos, mat, g, { name: 'pallets' });
}

// ====================================================================== 晾网架 + 浮球串
function makeNetGeo(zSign, w = 5.3, h = 1.72) {
  const geo = new THREE.PlaneGeometry(w, h, 20, 6);
  geo.translate(0, -h / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const d = -y / h;
    const billow = Math.sin((x + w / 2) * 1.35) * 0.07 * d + Math.sin((x + w / 2) * 0.7 + 1.2) * 0.09 * d;
    pos.setZ(i, zSign * (0.05 + d * 0.26) + billow * zSign);
    pos.setX(i, x * (1 - 0.03 * d));
  }
  geo.computeVertexNormals();
  return geo;
}

function buildNetRack(ctx, g, addUpdate) {
  const M = ctx.mats;
  const grp = group(g, 'net-rack');
  const xA = -47.8, xB = -42.0, zc = 20.0, apex = 2.15;
  const pipes = [];
  for (const x of [xA, xB]) {
    gRod(pipes, [x, 0.02, zc - 0.82], [x, apex - 0.03, zc - 0.05], 0.045);
    gRod(pipes, [x, 0.02, zc + 0.82], [x, apex - 0.03, zc + 0.05], 0.045);
    gRod(pipes, [x, 0.06, zc - 0.82], [x, 0.06, zc + 0.82], 0.04);
    gRod(pipes, [x, 1.06, zc - 0.44], [x, 1.06, zc + 0.44], 0.028);
    gRod(pipes, [x, 0.5, zc - 0.64], [x, 0.5, zc + 0.64], 0.025);
    // 斜撑
    gRod(pipes, [x, 0.06, zc - 0.82], [x, 1.0, zc - 0.44], 0.022);
    gRod(pipes, [x, 0.06, zc + 0.82], [x, 1.0, zc + 0.44], 0.022);
  }
  gRod(pipes, [xA - 0.15, apex, zc], [xB + 0.15, apex, zc], 0.05);
  // 前伸浮球杆
  gRod(pipes, [xA, apex - 0.02, zc + 0.03], [xA, apex - 0.07, zc + 1.0], 0.035);
  gRod(pipes, [xB, apex - 0.02, zc + 0.03], [xB, apex - 0.07, zc + 1.0], 0.035);
  gRod(pipes, [xA, apex - 0.07, zc + 1.0], [xB, apex - 0.07, zc + 1.0], 0.04);
  gRod(pipes, [xA + 0.5, apex - 0.07, zc + 1.0], [xA + 0.5, apex, zc], 0.024);
  gRod(pipes, [xB - 0.5, apex - 0.07, zc + 1.0], [xB - 0.5, apex, zc], 0.024);
  mergedMesh(pipes, rustMat(1201, { base: '#555a5d', patches: 28 }), grp, { name: 'rack-pipes' });

  // 渔网贴图（菱形网格 + 结点，透明底）
  const netTex = canvasTexture(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round';
    const step = 32;
    for (let i = -h; i < w + h; i += step) {
      c.strokeStyle = 'rgba(44,106,92,0.96)';
      c.lineWidth = 4.6;
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke();
      c.strokeStyle = 'rgba(64,140,120,0.92)';
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke();
    }
    c.fillStyle = 'rgba(28,78,68,0.96)';
    for (let y = 0; y <= h; y += step) for (let x = 0; x <= w; x += step) {
      c.beginPath(); c.arc(x, y, 4.6, 0, TAU); c.fill();
    }
  }, { repeat: [5, 2] });
  const netMat = new THREE.MeshBasicMaterial({
    map: netTex, alphaTest: 0.3, side: THREE.DoubleSide, toneMapped: false,
  });
  const xc = (xA + xB) / 2;
  const frontPivot = new THREE.Group();
  frontPivot.position.set(xc, 2.14, 20.05);
  grp.add(frontPivot);
  const backPivot = new THREE.Group();
  backPivot.position.set(xc, 2.14, 19.95);
  grp.add(backPivot);
  const netF = mesh(makeNetGeo(1), netMat, frontPivot, 0, 0, 0, { name: 'net-front' });
  netF.userData.noOutline = true;
  netF.userData.noReflect = true;
  const netB = mesh(makeNetGeo(-1), netMat, backPivot, 0, 0, 0, { name: 'net-back' });
  netB.userData.noOutline = true;
  netB.userData.noReflect = true;
  // 网顶捆扎绳
  const lash = [];
  for (let i = 0; i < 9; i++) {
    const lx = xc - 2.5 + i * 0.625;
    gTorus(lash, 0.065, 0.02, lx, 2.14, 20.0, { ry: Math.PI / 2, rs: 6, ts: 12 });
  }
  mergedMesh(lash, M.rope, grp);
  // 前网下缘软木浮子
  const floatCork = [toon(0xf26a2b, { soft: true }), toon(0xf3f0e4, { soft: true })];
  for (let k = 0; k < 5; k++) {
    const dx = -2.2 + k * 1.1;
    const billow = Math.sin((dx + 2.65) * 1.35) * 0.07 + Math.sin((dx + 2.65) * 0.7 + 1.2) * 0.09;
    const f = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 10), floatCork[k % 2], frontPivot, dx, -1.66, 0.31 + billow, { rz: Math.PI / 2 });
    f.castShadow = true;
  }

  // 浮球串（挂在前面横杆，随风摆动）
  const floatMats = {
    orange: toon(0xf26a2b, { soft: true }),
    yellow: toon(0xffcf33, { soft: true }),
    white: toon(0xf3f0e4, { soft: true }),
  };
  const ropeMat = toon(0x7a6444);
  const stringDefs = [
    { x: -46.9, phase: 0.0, cols: ['orange', 'yellow', 'white', 'orange', 'white'] },
    { x: -45.25, phase: 1.7, cols: ['white', 'orange', 'yellow', 'white', 'orange'] },
    { x: -43.55, phase: 3.1, cols: ['yellow', 'white', 'orange', 'yellow', 'white'] },
  ];
  const pivots = [];
  for (const sd of stringDefs) {
    const pv = new THREE.Group();
    pv.position.set(sd.x, apex - 0.075, zc + 1.0);
    grp.add(pv);
    const rope = mesh(new THREE.CylinderGeometry(0.017, 0.017, 1.34, 6), ropeMat, pv, 0, -0.67, 0);
    rope.castShadow = true;
    torus(0.035, 0.018, ropeMat, 0, 0.0, 0, pv, { rx: Math.PI / 2, rs: 6, ts: 10 });
    sd.cols.forEach((cn, k) => {
      const s = sphere(0.112, floatMats[cn], 0, -0.2 - k * 0.245, 0, pv, 14, 10);
      s.castShadow = true;
    });
    // 底部坠子
    const wt = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.09, 8), toon(0x3b4046), pv, 0, -1.36, 0);
    wt.castShadow = true;
    pivots.push({ pv, phase: sd.phase });
  }

  if (addUpdate) {
    addUpdate((t) => {
      const s = Math.sin(t * 0.85 + 0.2);
      frontPivot.rotation.x = -0.022 - 0.024 * s;
      backPivot.rotation.x = 0.022 + 0.024 * s;
      for (const { pv, phase } of pivots) {
        pv.rotation.z = 0.075 * Math.sin(t * 1.0 + phase) + 0.025 * Math.sin(t * 2.4 + phase * 0.7);
        pv.rotation.x = 0.06 * Math.sin(t * 0.8 + phase * 1.6);
      }
    });
  }
}

// ====================================================================== 手摇绞盘
function buildWinch(ctx, g) {
  const grp = group(g, 'winch');
  grp.position.set(-45.0, 0, 24.6);
  grp.rotation.y = 0.32;
  box(1.05, 0.06, 0.95, ctx.mats.concreteShade, 0, 0.03, 0, grp);
  const rust = [];
  const dark = [];
  const rope = [];
  const wood = [];
  // 底座滑橇与侧板
  for (const sz of [-0.24, 0.24]) gBox(rust, 1.0, 0.1, 0.12, 0, 0.11, sz);
  for (const sx of [-0.36, 0.36]) {
    gBox(rust, 0.07, 0.66, 0.46, sx, 0.43, 0);
    gBox(dark, 0.12, 0.12, 0.22, sx, 0.78, 0);
    gBox(rust, 0.05, 0.34, 0.05, sx + (sx < 0 ? -0.04 : 0.04), 0.34, 0.26, { rx: -0.55 });
  }
  gBox(rust, 0.74, 0.06, 0.06, 0, 0.24, 0.24);
  gBox(rust, 0.74, 0.06, 0.06, 0, 0.24, -0.24);
  // 卷筒、法兰、棘轮
  gCyl(dark, 0.15, 0.15, 0.58, 16, 0, 0.6, 0, { rz: Math.PI / 2 });
  for (const sx of [-0.27, 0.27]) gCyl(dark, 0.25, 0.25, 0.035, 18, sx, 0.6, 0, { rz: Math.PI / 2 });
  gCyl(dark, 0.21, 0.21, 0.045, 18, 0.405, 0.6, 0, { rz: Math.PI / 2 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    gBox(dark, 0.05, 0.06, 0.07, 0.405, 0.6 + Math.cos(a) * 0.235, Math.sin(a) * 0.235, { rx: a });
  }
  // 摇把
  gRod(dark, [0.45, 0.6, 0], [0.45, 0.92, 0], 0.032);
  gCyl(dark, 0.045, 0.045, 0.07, 10, 0.45, 0.6, 0, { rz: Math.PI / 2 });
  gCyl(wood, 0.036, 0.036, 0.25, 10, 0.58, 0.92, 0, { rz: Math.PI / 2 });
  // 缠在卷筒上的湿缆绳
  for (let k = 0; k < 5; k++) gTorus(rope, 0.185, 0.042, -0.18 + k * 0.09, 0.6, 0, { ry: Math.PI / 2, rs: 8, ts: 18 });
  mergedMesh(rust, rustMat(1501, { base: '#56595c', patches: 30 }), grp, { name: 'winch-frame' });
  mergedMesh(dark, ctx.mats.iron, grp, { name: 'winch-drum' });
  mergedMesh(rope, ctx.mats.ropeWet, grp, { name: 'winch-rope' });
  mergedMesh(wood, toon(0x9c7044, { soft: true }), grp, { name: 'winch-handle' });
  // 拖到地上的绳尾
  tube([[0.0, 0.78, 0.04], [0.12, 0.56, 0.34], [0.28, 0.1, 0.56], [0.22, 0.05, 0.82], [0.02, 0.05, 0.9]], 0.036, ctx.mats.ropeWet, grp, { seg: 20, radial: 6 });
}

// ====================================================================== 小型吊杆（铁架 + 滑轮 + 吊钩）
function buildCrane(ctx, g, addUpdate) {
  const grp = group(g, 'jib-crane');
  grp.position.set(-42.2, 0, 26.8);
  grp.rotation.y = 0.55;
  box(1.18, 0.1, 1.18, ctx.mats.concreteShade, 0, 0.05, 0, grp);
  const rust = [];
  gBox(rust, 0.9, 0.08, 0.9, 0, 0.15, 0);
  for (const sx of [-0.37, 0.37]) for (const sz of [-0.37, 0.37]) gCyl(rust, 0.035, 0.035, 0.1, 8, sx, 0.23, sz);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const hAt = (y) => lerp(0.2, 0.17, clamp((y - 0.19) / (3.75 - 0.19), 0, 1));
  for (const [sx, sz] of corners) gRod(rust, [sx * 0.2, 0.19, sz * 0.2], [sx * 0.17, 3.75, sz * 0.17], 0.04);
  const levels = [0.95, 1.65, 2.35, 3.05, 3.72];
  for (const y of levels) {
    const h = hAt(y);
    gRod(rust, [-h, y, -h], [h, y, -h], 0.024);
    gRod(rust, [-h, y, h], [h, y, h], 0.024);
    gRod(rust, [-h, y, -h], [-h, y, h], 0.024);
    gRod(rust, [h, y, -h], [h, y, h], 0.024);
  }
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i], y1 = levels[i + 1];
    const h0 = hAt(y0), h1 = hAt(y1);
    const flip = i % 2 === 0 ? 1 : -1;
    gRod(rust, [-h0 * flip, y0, h0], [h1 * flip, y1, h1], 0.02);
    gRod(rust, [-h0 * flip, y0, -h0], [h1 * flip, y1, -h1], 0.02);
    gRod(rust, [h0, y0, -h0 * flip], [h1, y1, h1 * flip], 0.02);
    gRod(rust, [-h0, y0, -h0 * flip], [-h1, y1, h1 * flip], 0.02);
  }
  gBox(rust, 0.62, 0.07, 0.62, 0, 3.79, 0);
  // 塔顶延伸与滑轮架
  for (const sx of [-1, 1]) {
    gRod(rust, [sx * 0.15, 3.82, 0], [sx * 0.09, 4.56, 0], 0.035);
  }
  gRod(rust, [-0.14, 4.1, 0], [0.14, 4.1, 0], 0.026);
  gRod(rust, [-0.1, 4.53, 0], [0.1, 4.53, 0], 0.03);
  gBox(rust, 0.12, 0.14, 0.26, 0, 4.48, 0);
  // 吊臂（双弦杆 + 之字腹杆）
  const tip = [3.3, 4.22];
  const root = [-0.35, 3.52];
  for (const sz of [-0.11, 0.11]) gRod(rust, [root[0], root[1], sz], [tip[0], tip[1], sz], 0.042);
  for (let k = 0; k < 8; k++) {
    const t0 = k / 8, t1 = (k + 1) / 8;
    const p0 = [lerp(root[0], tip[0], t0), lerp(root[1], tip[1], t0)];
    const p1 = [lerp(root[0], tip[0], t1), lerp(root[1], tip[1], t1)];
    gRod(rust, [p0[0], p0[1], k % 2 ? -0.11 : 0.11], [p1[0], p1[1], k % 2 ? 0.11 : -0.11], 0.02);
  }
  // 拉杆与斜撑
  gRod(rust, [0, 4.56, 0], [2.9, 4.15, 0], 0.026);
  gRod(rust, [0, 4.1, 0], [1.5, 3.8, 0], 0.024);
  gRod(rust, [0.17, 3.0, 0], [1.1, 3.56, 0], 0.032);
  gBox(rust, 0.16, 0.3, 0.3, 3.27, 4.16, 0);
  mergedMesh(rust, rustMat(1551, { base: '#575a5c', patches: 34 }), grp, { name: 'crane-frame' });
  // 吊臂端滑轮
  const wheel = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16), ctx.mats.iron, grp, 3.3, 4.1, 0, { rx: Math.PI / 2 });
  wheel.castShadow = true;
  cyl(0.04, 0.04, 0.16, 8, ctx.mats.steel, 3.3, 4.1, 0, grp, { rx: Math.PI / 2 });
  // 吊钩（悬挂在滑轮下方，缓慢轻摆）
  const hookPivot = new THREE.Group();
  hookPivot.position.set(3.3, 4.08, 0);
  grp.add(hookPivot);
  const cable = mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.28, 6), ctx.mats.iron, hookPivot, 0, -1.14, 0);
  cable.castShadow = true;
  box(0.17, 0.26, 0.11, ctx.mats.iron, 0, -2.36, 0, hookPivot);
  const blk = cyl(0.085, 0.085, 0.13, 12, ctx.mats.steel, 0, -2.36, 0, hookPivot, { rx: Math.PI / 2 });
  blk.castShadow = true;
  tube([[0, -2.48, 0], [0.03, -2.58, 0], [0.11, -2.64, 0], [0.155, -2.54, 0], [0.115, -2.44, 0]], 0.028, ctx.mats.iron, hookPivot, { seg: 16, radial: 6 });
  // 从滑轮绕回塔顶的固定钢索
  tube([[3.22, 4.16, 0], [2.4, 4.36, 0], [1.2, 4.5, 0.04], [0.1, 4.52, 0.06]], 0.016, ctx.mats.iron, grp, { seg: 20, radial: 5 });

  if (addUpdate) {
    addUpdate((t) => {
      hookPivot.rotation.z = 0.055 * Math.sin(t * 0.8 + 0.4);
      hookPivot.rotation.x = 0.04 * Math.sin(t * 0.62 + 0.1);
    });
  }
}

// ====================================================================== 系船浮标
function buoyTexture(seed, base, band, textColor, label) {
  return canvasTexture(512, 256, (c, w, h) => {
    const r = rng(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    c.fillStyle = band;
    c.fillRect(0, 138, w, 34);
    // 褪色斑块
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 12 + r() * 44;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      const light = r() > 0.45;
      gr.addColorStop(0, light ? `rgba(255,246,228,${0.1 + r() * 0.16})` : `rgba(60,36,24,${0.1 + r() * 0.16})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 水线藻渍（画布底部 = 浮标下部）
    const gr = c.createLinearGradient(0, 196, 0, h);
    gr.addColorStop(0, 'rgba(40,58,44,0)');
    gr.addColorStop(1, 'rgba(40,58,44,0.8)');
    c.fillStyle = gr;
    c.fillRect(0, 196, w, h - 196);
    // 锈水垂痕
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y = 30 + r() * 80, len = 50 + r() * 100;
      const g2 = c.createLinearGradient(0, y, 0, y + len);
      g2.addColorStop(0, `rgba(120,66,36,${0.24 + r() * 0.22})`);
      g2.addColorStop(1, 'rgba(120,66,36,0)');
      c.fillStyle = g2;
      c.fillRect(x, y, 2 + r() * 5, len);
    }
    // 褪色编号（前后两侧各一处）
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const fs = label.length > 5 ? 34 : 46;
    c.font = `700 ${fs}px ${JP_SANS}`;
    for (const cx of [98, 354]) {
      c.fillStyle = 'rgba(30,26,22,0.18)';
      c.fillText(label, cx + 2, 104);
      c.fillStyle = textColor;
      c.fillText(label, cx, 102);
      // 漆面剥落
      for (let k = 0; k < 7; k++) {
        c.fillStyle = base;
        c.fillRect(cx - fs * label.length * 0.25 + r() * fs * label.length * 0.5, 86 + r() * 34, 4 + r() * 10, 3 + r() * 5);
      }
    }
    // 盐霜
    for (let i = 0; i < 20; i++) {
      c.fillStyle = `rgba(250,248,236,${0.1 + r() * 0.16})`;
      c.beginPath();
      c.ellipse(r() * w, r() * h, 6 + r() * 26, 2 + r() * 6, r() * 3, 0, TAU);
      c.fill();
    }
  });
}

function buildBuoys(ctx, g, addUpdate) {
  const grp = group(g, 'buoys');
  const defs = [
    { x: -30.6, z: 41.2, phase: 0.3, base: '#c63a2c', band: '#f1ede0', text: '#f4f0e4', label: '日都 12', seed: 1611, lamp: 0xffd35a },
    { x: -31.2, z: 37.0, phase: 2.1, base: '#e2ae36', band: '#f3efe2', text: '#5c2618', label: '第七日都丸', seed: 1617, lamp: 0xff6a4a },
  ];
  const profile = [
    [0.0, -0.38], [0.3, -0.38], [0.44, -0.3], [0.52, -0.1], [0.55, 0.15],
    [0.52, 0.42], [0.42, 0.66], [0.3, 0.86], [0.22, 1.02], [0.2, 1.12],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const lathe = new THREE.LatheGeometry(profile, 26);
  const items = [];
  for (const d of defs) {
    const b = group(grp, `buoy-${d.label}`);
    b.position.set(d.x, -1.74, d.z);
    const mat = toon(0xffffff, { map: buoyTexture(d.seed, d.base, d.band, d.text, d.label), soft: true });
    const body = mesh(lathe, mat, b, 0, 0, 0, { name: 'buoy-body' });
    body.castShadow = true;
    // 顶部颈环、桅杆与顶标灯
    cyl(0.24, 0.24, 0.09, 14, ctx.mats.iron, 0, 1.14, 0, b);
    cyl(0.035, 0.035, 0.64, 8, ctx.mats.iron, 0, 1.5, 0, b);
    torus(0.13, 0.018, ctx.mats.iron, 0, 1.72, 0, b, { rx: Math.PI / 2, rs: 6, ts: 14 });
    const lamp = sphere(0.085, new THREE.MeshBasicMaterial({ color: d.lamp, toneMapped: false }), 0, 1.86, 0, b, 12, 8);
    lamp.userData.noOutline = true;
    addGlow(b, 0, 1.86, 0, 0.7, d.lamp, 0.35);
    // 侧环
    torus(0.09, 0.022, ctx.mats.iron, 0.54, 0.3, 0, b, { ry: Math.PI / 2, rs: 6, ts: 14 });
    // 水线白沫环
    const ring = torus(0.72, 0.028, new THREE.MeshBasicMaterial({
      color: 0xf4fbff, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false,
    }), 0, -0.04, 0, b, { rx: Math.PI / 2, rs: 6, ts: 26 });
    ring.userData.noOutline = true;
    ring.renderOrder = 4;
    items.push({ b, phase: d.phase });
  }
  if (addUpdate) {
    addUpdate((t) => {
      for (const { b, phase } of items) {
        b.position.y = -1.74 + 0.05 * Math.sin(t * 0.9 + phase);
        b.rotation.z = 0.06 * Math.sin(t * 0.7 + phase);
        b.rotation.x = 0.045 * Math.sin(t * 0.83 + phase * 1.3);
        b.rotation.y = 0.16 * Math.sin(t * 0.31 + phase * 0.6);
      }
    });
  }
}

// ====================================================================== 坡道（スロープ）+ 倒扣小木舢板
function boatHullTexture() {
  const r = rng(1301);
  const tex = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#8d6c4e';
    c.fillRect(0, 0, w, h);
    const strakes = 7;
    const sh = h / strakes;
    for (let i = 0; i < strakes; i++) {
      const tone = 0.84 + r() * 0.28;
      c.fillStyle = `rgb(${Math.floor(142 * tone)},${Math.floor(109 * tone)},${Math.floor(79 * tone)})`;
      c.fillRect(0, i * sh, w, sh);
      for (let k = 0; k < 16; k++) {
        c.strokeStyle = `rgba(${r() > 0.5 ? '40,24,14' : '240,220,190'},${0.05 + r() * 0.09})`;
        c.lineWidth = 1 + r() * 1.5;
        const y = i * sh + r() * sh;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 8, w * 0.7, y + (r() - 0.5) * 8, w, y + (r() - 0.5) * 6);
        c.stroke();
      }
      c.fillStyle = 'rgba(26,18,12,0.7)';
      c.fillRect(0, i * sh - 2, w, 4);
      c.fillStyle = 'rgba(30,24,20,0.5)';
      for (let x = 20 + r() * 30; x < w; x += 60 + r() * 20) c.fillRect(x, i * sh + sh * 0.5, 4, 4);
    }
    // 靠舷侧残存白漆
    const grT = c.createLinearGradient(0, 0, 0, 28);
    grT.addColorStop(0, 'rgba(236,232,218,0.85)');
    grT.addColorStop(1, 'rgba(236,232,218,0)');
    c.fillStyle = grT;
    c.fillRect(0, 0, w, 28);
    const grB = c.createLinearGradient(0, h, 0, h - 28);
    grB.addColorStop(0, 'rgba(236,232,218,0.85)');
    grB.addColorStop(1, 'rgba(236,232,218,0)');
    c.fillStyle = grB;
    c.fillRect(0, h - 28, w, 28);
    // 青苔与盐渍
    for (let i = 0; i < 18; i++) {
      const x = r() * w, y = r() * h, rad = 14 + r() * 48;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      const moss = r() > 0.42;
      gr.addColorStop(0, moss ? `rgba(62,86,52,${0.24 + r() * 0.3})` : `rgba(238,234,222,${0.18 + r() * 0.24})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 裂缝
    c.strokeStyle = 'rgba(24,16,10,0.55)';
    c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      let x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 22; c.lineTo(x, y); }
      c.stroke();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 1);
  return tex;
}

function makeBoatHullGeo() {
  const L = 4.5, halfBeam = 0.8, depth = 0.62;
  const N = 28, M = 12;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = (t - 0.5) * L;
    const w = halfBeam * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.55) * (0.78 + 0.22 * smoothstep(0, 0.18, t));
    const d = depth * (0.9 + 0.1 * smoothstep(0, 0.25, t)) * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.62);
    for (let j = 0; j <= M; j++) {
      const s = -1 + (2 * j) / M;
      const y = d * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.2)), 1 / 2.2);
      pos.push(x, y, w * s);
      uv.push(t, (s + 1) / 2);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      const b = a + 1;
      const c = a + (M + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildRampAndBoat(ctx, g, addUpdate) {
  const M = ctx.mats;
  const grp = group(g, 'ramp');
  const rx0 = -34.0, rx1 = -30.6, drop = 2.1;
  const run = rx0 - rx1;
  const slope = drop / run;
  const ang = Math.atan(slope);
  const cosA = Math.cos(ang), sinA = Math.sin(ang);
  const yTop = (x) => -slope * (x - rx0);
  const zc = 31.1, rw = 3.8;
  const thick = 0.28;

  const upperM = repeatToon(concreteTexture(741, { base: '#d8d3c4', cracks: 6 }), 1, 1);
  const lowerM = repeatToon(concreteTexture(743, { base: '#97a28b', cracks: 5 }), 1, 1);
  const segs = [
    [-34.0, -32.3, upperM],
    [-32.3, -30.6, lowerM],
  ];
  for (const [xa, xb, mat] of segs) {
    const xm = (xa + xb) / 2;
    const lenS = (xb - xa) / cosA;
    const topY = yTop(xm);
    box(lenS, thick, rw, mat, xm - sinA * thick / 2, topY - cosA * thick / 2, zc, grp, { rz: -ang, name: 'ramp-slab' });
    // 两侧护边
    for (const sz of [zc - rw / 2 + 0.09, zc + rw / 2 - 0.09]) {
      box(lenS, 0.16, 0.18, M.concreteShade, xm + sinA * 0.08, topY + cosA * 0.08, sz, grp, { rz: -ang });
    }
  }
  // 坡顶收边条
  box(0.36, 0.04, rw + 0.1, M.concreteShade, -34.16, 0.02, zc, grp);

  // 横向防滑槽
  const grooves = [];
  for (const x of [-33.82, -33.55, -33.28, -33.01, -32.74, -32.47, -32.16, -31.86, -31.56]) {
    gBox(grooves, 0.055, 0.022, rw - 0.5, x, yTop(x) + 0.012, zc, { rz: -ang });
  }
  mergedMesh(grooves, toon(0x666c60, { soft: true }), grp);

  // 坡面青苔与水线白沫
  const flatGeo = new THREE.PlaneGeometry(1, 1);
  flatGeo.rotateX(-Math.PI / 2);
  const mossMat = new THREE.MeshBasicMaterial({
    map: blobTexture('rgba(56,80,50,0.6)', 'rgba(56,80,50,0)'), transparent: true, opacity: 0.9,
    depthWrite: false, toneMapped: false,
  });
  const mossSpots = [[-32.15, 0.95, 3.4], [-31.45, 1.1, 3.6], [-30.85, 0.9, 3.5]];
  for (const [x, len, wid] of mossSpots) {
    const m = mesh(flatGeo, mossMat, grp, x, yTop(x) + 0.016, zc, {
      rz: -ang, cast: false, receive: false, noOutline: true, renderOrder: 2,
    });
    m.scale.set(len, 1, wid);
    m.userData.noReflect = true;
  }
  {
    const m = mesh(flatGeo, foamMat(77, 0.85), grp, -31.09, yTop(-31.09) + 0.02, zc, {
      rz: -ang, cast: false, receive: false, noOutline: true, renderOrder: 3,
    });
    m.scale.set(0.42, 1, rw + 0.08);
  }
  plane(1.4, 0.42, foamMat(78, 0.72), -31.3, -1.79, zc - rw / 2 - 0.08, grp, {
    rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 3,
  });
  plane(1.4, 0.42, foamMat(79, 0.72), -31.3, -1.79, zc + rw / 2 + 0.08, grp, {
    rx: -Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 3,
  });

  // 坡道小牌「スロープ / 足元注意」
  {
    const sg = group(grp, 'slope-sign');
    sg.position.set(-35.5, 0, 28.42);
    sg.rotation.y = 0.06;
    for (const sx of [-0.43, 0.43]) {
      box(0.075, 1.0, 0.075, M.woodDark, sx, 0.5, -0.04, sg);
      box(0.16, 0.08, 0.16, M.concreteShade, sx, 0.04, -0.04, sg);
    }
    signBoard(sg, 'スロープ', {
      name: 'slope-board',
      x: 0, y: 0.9, z: 0.02, width: 1.1, height: 0.48,
      bg: '#f2eee2', color: '#173a6e', border: '#173a6e', borderWidth: 8, borderInset: 6,
      sub: '足元注意', subColor: '#b32a20', font: JP_DISPLAY, weight: '400',
      weathering: true, seed: 55, boardColor: 0x5a4332, depth: 0.07, borderW: 0.08, texW: 1024, texH: 447, maxWidth: 0.86,
    });
  }

  // ---------------- 倒扣的小木舢板（船底朝上，半拖在坡道上端）
  const boat = group(g, 'overturned-boat');
  boat.position.set(-37.0, 0.12, 30.9);
  boat.rotation.y = 0.12;
  const hullMat = toon(0xffffff, { map: boatHullTexture(), soft: true, side: THREE.DoubleSide });
  const hull = mesh(makeBoatHullGeo(), hullMat, boat, 0, 0, 0, { name: 'boat-hull' });
  hull.castShadow = true;
  // 龙骨、艏柱、艉板
  box(3.55, 0.1, 0.12, M.woodDark, -0.06, 0.655, 0, boat);
  rod([2.02, 0.54, 0], [2.3, 0.07, 0], 0.055, M.woodDark, boat, 8);
  box(0.1, 0.36, 0.12, M.woodDark, -2.1, 0.3, 0, boat, { rz: -0.22 });
  // 舷边护木（左右两条）
  const beamPts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = (t - 0.5) * 4.5;
    const w = 0.8 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.55) * (0.78 + 0.22 * smoothstep(0, 0.18, t));
    beamPts.push([x, 0.025, w]);
  }
  tube(beamPts, 0.042, M.woodDark, boat, { seg: 26, radial: 6 });
  tube(beamPts.map(([x, y, z]) => [x, y, -z]), 0.042, M.woodDark, boat, { seg: 26, radial: 6 });
  // 船底横肋（在船底外侧的几道浅木条）
  for (const bx of [-1.35, -0.3, 0.75, 1.55]) {
    const t = (bx + 2.25) / 4.5;
    const w = 0.8 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.55) * (0.78 + 0.22 * smoothstep(0, 0.18, t));
    const d = 0.62 * (0.9 + 0.1 * smoothstep(0, 0.25, t)) * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 0.62);
    // 贴在船底弧面上的窄木条（略高出）
    const pts = [];
    for (let j = -3; j <= 3; j++) {
      const s = j / 3.6;
      const y = d * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.2)), 1 / 2.2);
      pts.push([bx, y + 0.028, w * s]);
    }
    tube(pts, 0.032, toon(0x6f5138, { soft: true }), boat, { seg: 10, radial: 5 });
  }
  // 船底垫木
  for (const sx of [-1.25, 1.2]) box(0.16, 0.095, 1.5, M.woodDark, sx, -0.0725, 0, boat);
  // 拖向水边的缆绳
  tube([
    [-34.87, 0.4, 30.78], [-34.05, 0.1, 30.96], [-33.0, -0.52, 31.05], [-32.2, -1.0, 31.1], [-31.4, -1.5, 31.12], [-30.95, -1.86, 31.16],
  ], 0.036, M.ropeWet, grp, { seg: 30, radial: 6 });
}

// ====================================================================== 码头臂前段：地面漆字与渔协作业角
// 主代理补景：让靠近镜头的码头臂前段不再是空白水泥地，增加褪色港口漆字、鱼箱、蓝桶、蟹笼、工作台与告示。
function buildArmYard(ctx, g, addUpdate) {
  const M = ctx.mats;
  const grp = group(g, 'arm-yard');
  const rnd = rng(7724);

  // ---------- 地面褪色漆字：锚标 + 「日都港」 ----------
  const markTex = canvasTexture(1024, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    // 磨损的黄色外框
    c.strokeStyle = 'rgba(245, 206, 86, 0.78)';
    c.lineWidth = 14;
    c.setLineDash([34, 14]);
    c.strokeRect(24, 24, w - 48, h - 48);
    c.setLineDash([]);
    // 锚标
    c.save();
    c.translate(150, 250);
    c.strokeStyle = 'rgba(240, 243, 236, 0.86)';
    c.fillStyle = 'rgba(240, 243, 236, 0.86)';
    c.lineWidth = 15;
    c.lineCap = 'round';
    c.beginPath(); c.arc(0, -96, 24, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(0, -70); c.lineTo(0, 122); c.stroke();
    c.beginPath(); c.moveTo(-58, -38); c.lineTo(58, -38); c.stroke();
    c.beginPath(); c.arc(0, 26, 98, 0.18 * Math.PI, 0.82 * Math.PI); c.stroke();
    c.beginPath(); c.moveTo(-94, 34); c.lineTo(-116, 6); c.moveTo(94, 34); c.lineTo(116, 6); c.stroke();
    c.restore();
    // 大字「日都港」
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 178px ' + JP_DISPLAY;
    c.fillStyle = 'rgba(246, 247, 238, 0.9)';
    c.fillText('日都港', 610, 222);
    c.font = '700 48px ' + JP_SANS;
    c.fillStyle = 'rgba(245, 206, 86, 0.88)';
    c.fillText('DAITO FISHING PORT', 610, 384);
    // 风化剥落：用擦除方式挖出细小缺口
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) {
      const x = rnd() * w, y = rnd() * h, s = 2 + rnd() * 16;
      c.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.6})`;
      c.beginPath();
      c.ellipse(x, y, s * (1.5 + rnd() * 2), s * 0.55, rnd() * 3, 0, TAU);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  });
  const markGroup = group(grp, 'painted-port-mark');
  markGroup.position.set(-48.0, 0.022, 49.6);
  markGroup.rotation.y = 0.16;
  const markMat = new THREE.MeshBasicMaterial({
    map: markTex, transparent: true, opacity: 0.9, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: true,
  });
  const markMesh = plane(16.4, 8.2, markMat, 0, 0, 0, markGroup, { rx: -Math.PI / 2, cast: false, receive: false, noOutline: true });
  markMesh.renderOrder = 1;

  // ---------- 白蓝塑料桶 ----------
  const bluePlastic = toon(0x2f6fc0, { soft: true });
  const blueDark = toon(0x1e4f93, { soft: true });
  for (const [bx, bz, bh] of [[-51.4, 44.8, 1.02], [-50.25, 45.15, 0.95], [-55.1, 44.4, 0.9]]) {
    const b = group(grp, 'blue-drum');
    b.position.set(bx, 0, bz);
    cyl(0.43, 0.47, bh, 16, bluePlastic, 0, bh / 2, 0, b, { name: 'drum-body' });
    cyl(0.45, 0.45, 0.05, 16, blueDark, 0, bh + 0.025, 0, b);
    torus(0.47, 0.035, blueDark, 0, bh * 0.36, 0, b, { rx: Math.PI / 2, ts: 20, rs: 6 });
    torus(0.47, 0.035, blueDark, 0, bh * 0.7, 0, b, { rx: Math.PI / 2, ts: 20, rs: 6 });
    b.rotation.y = rnd() * 2;
  }

  // ---------- 白色泡沫鱼箱 + 蓝筐（前段新堆） ----------
  const crateFace = canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#f3f0e4';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(70,92,110,0.55)';
    c.lineWidth = 7;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = 'rgba(31,78,128,0.82)';
    c.font = '700 54px ' + JP_SANS;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('日都港', w / 2, 50);
    c.font = '700 24px ' + JP_SANS;
    c.fillStyle = 'rgba(40,86,120,0.7)';
    c.fillText('鮮魚 ・ 直送', w / 2, 94);
    fillNoise(c, w, h, rng(910), { alpha: 0.06, light: false, count: 260, size: 3 });
  });
  const crateMat = toon(0xf1eee2, { soft: true });
  const crateFaceMat = toon(0xffffff, { map: crateFace, soft: true });
  function newCrate(x, y, z, ry = 0, tint = 0xf0ede0) {
    const c = group(grp, 'foam-crate');
    c.position.set(x, y, z);
    c.rotation.y = ry;
    const mat = tint === 0xf0ede0 ? crateMat : toon(tint, { soft: true });
    box(1.45, 0.48, 0.95, mat, 0, 0.24, 0, c, { name: 'crate-box' });
    box(1.5, 0.07, 1.0, mat, 0, 0.5, 0, c);
    // 侧面印刷面（两面）
    plane(1.18, 0.38, crateFaceMat, 0, 0.26, 0.481, c, { noOutline: true, cast: false, receive: false });
    plane(1.18, 0.38, crateFaceMat, 0, 0.26, -0.481, c, { ry: Math.PI, noOutline: true, cast: false, receive: false });
    // 两侧提手孔
    box(0.2, 0.1, 0.97, toon(0x9ca6a8, { soft: true }), -0.45, 0.36, 0, c);
    box(0.2, 0.1, 0.97, toon(0x9ca6a8, { soft: true }), 0.45, 0.36, 0, c);
    return c;
  }
  newCrate(-55.6, 0.0, 47.3, 0.1);
  newCrate(-54.05, 0.0, 47.38, -0.06, 0xe8e4d5);
  newCrate(-54.85, 0.57, 47.34, 0.04);
  newCrate(-55.4, 0.0, 48.38, -0.08, 0xdfe6e6);
  newCrate(-54.9, 1.14, 47.36, -0.1, 0xf3f0e5);

  // 蓝筐两只
  const basketMat = toon(0x2e6fbe, { soft: true });
  for (const [bx, bz, ry, stacked] of [[-52.1, 47.1, 0.2, 0], [-52.12, 47.05, -0.1, 1]]) {
    const c = group(grp, 'blue-basket');
    c.position.set(bx, stacked * 0.37, bz);
    c.rotation.y = ry;
    const body = box(1.15, 0.46, 0.8, basketMat, 0, 0.24, 0, c);
    body.scale.set(0.9, 1, 0.88);
    box(1.18, 0.06, 0.84, blueDark, 0, 0.47, 0, c);
    for (let k = -2; k <= 2; k++) {
      box(0.04, 0.36, 0.86, blueDark, k * 0.22, 0.25, 0, c);
    }
  }

  // ---------- 叠放的木蟹笼（渔笼） ----------
  const trapWood = toon(0x8f6b45, { soft: true });
  const trapWoodDark = toon(0x5f4630, { soft: true });
  const trapNet = new THREE.MeshBasicMaterial({ color: 0x2b4a46, wireframe: true, transparent: true, opacity: 0.55 });
  for (const [tx, ty, tz, ry] of [[-46.8, 0.0, 45.9, 0.18], [-46.75, 0.62, 45.92, 0.1], [-46.82, 1.24, 45.88, 0.24]]) {
    const t = group(grp, 'crab-trap');
    t.position.set(tx, ty, tz);
    t.rotation.y = ry;
    const w = 1.7, h = 0.58, d = 1.05;
    // 框架
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.08, h, 0.08, trapWoodDark, sx * w / 2, h / 2, sz * d / 2, t);
    for (const sz of [-1, 1]) {
      box(w + 0.08, 0.08, 0.08, trapWood, 0, 0.04, sz * d / 2, t);
      box(w + 0.08, 0.08, 0.08, trapWood, 0, h - 0.04, sz * d / 2, t);
    }
    for (const sx of [-1, 1]) {
      box(0.08, 0.08, d + 0.08, trapWood, sx * w / 2, 0.04, 0, t);
      box(0.08, 0.08, d + 0.08, trapWood, sx * w / 2, h - 0.04, 0, t);
    }
    // 木条
    for (let k = -3; k <= 3; k++) {
      box(0.07, h - 0.08, 0.06, trapWood, k * 0.22, h / 2, d / 2, t);
      box(0.07, h - 0.08, 0.06, trapWood, k * 0.22, h / 2, -d / 2, t);
    }
    box(w, 0.06, d, trapWood, 0, h + 0.01, 0, t);
    // 网衣示意（线框）
    const net = mesh(new THREE.BoxGeometry(w - 0.08, h - 0.12, d - 0.08), trapNet, t, 0, h / 2, 0, { cast: false, receive: false, noOutline: true });
    net.renderOrder = 2;
  }

  // ---------- 渔协作业台 + 油漆桶 ----------
  const bench = group(grp, 'work-bench');
  bench.position.set(-42.2, 0, 46.0);
  bench.rotation.y = -0.16;
  box(2.3, 0.1, 0.85, M.woodPale, 0, 0.84, 0, bench);
  for (const sx of [-0.95, 0.95]) for (const sz of [-0.3, 0.3]) box(0.1, 0.82, 0.1, M.woodDark, sx, 0.41, sz, bench);
  box(2.0, 0.06, 0.6, M.woodMid, 0, 0.3, 0, bench);
  // 台面上的工具与漆桶
  cyl(0.17, 0.18, 0.32, 14, toon(0x3e8f84, { soft: true }), -0.72, 1.05, 0.1, bench);
  cyl(0.175, 0.175, 0.04, 14, M.steel, -0.72, 1.23, 0.1, bench);
  torus(0.12, 0.018, M.steel, -0.72, 1.28, 0.1, bench, { rx: Math.PI / 2, arc: Math.PI });
  cyl(0.14, 0.15, 0.24, 14, toon(0xe9e4d6, { soft: true }), -0.3, 1.01, -0.14, bench);
  // 刷子
  rod([0.15, 0.92, 0.18], [0.55, 0.94, 0.26], 0.025, M.woodDark, bench, 6);
  box(0.16, 0.05, 0.22, toon(0x6b4a33, { soft: true }), 0.63, 0.94, 0.27, bench);
  // 台下木箱
  box(0.7, 0.45, 0.55, M.woodMid, 0.55, 0.56, 0.0, bench);
  // 靠在桌腿上的长柄刷/网兜杆
  rod([-1.05, 0.05, 0.55], [-0.62, 1.55, 0.35], 0.032, M.woodLight, bench, 7);

  // 缆绳盘两卷
  for (const [rx, rz, rr] of [[-44.3, 48.6, 0.52], [-43.2, 48.95, 0.42]]) {
    const coil = group(grp, 'rope-coil');
    coil.position.set(rx, 0.05, rz);
    for (let k = 0; k < 4; k++) {
      torus(rr - k * 0.035, 0.065, k % 2 ? M.rope : M.ropeWet, 0, k * 0.105, 0, coil, { rx: Math.PI / 2, ts: 22, rs: 6 });
    }
  }

  // 散放的橙色浮球与黄色浮子
  for (const [bx, by, bz, r, col] of [[-41.0, 0.22, 48.4, 0.23, 0xf0782f], [-40.45, 0.19, 48.7, 0.2, 0xffcf3a], [-47.9, 0.2, 48.7, 0.22, 0xf0782f], [-45.6, 0.2, 44.7, 0.21, 0xf5f1e6]]) {
    sphere(r, toon(col, { soft: true }), bx, by, bz, grp, 12, 9);
    torus(r * 0.42, 0.03, M.ropeWet, bx, by + r * 0.95, bz, grp, { rx: Math.PI / 2, ts: 12, rs: 5 });
  }

  // ---------- 小木牌「日都漁協 荷捌場」 ----------
  const sign = signBoard(grp, ['日都漁協', '荷捌場'], {
    x: -39.2, y: 1.28, z: 43.4, rotY: -0.28, width: 1.95, height: 1.05,
    texW: 640, texH: 360, bg: '#f1ead9', color: '#1e3a5c', border: '#1e3a5c', borderWidth: 9,
    font: JP_SERIF, weathering: true, seed: 44, depth: 0.09, boardColor: 0x6a4a32, borderW: 0.13, size: 104,
  });
  // 两根木脚
  box(0.11, 1.0, 0.11, M.woodDark, -39.2 - 0.8 * Math.cos(0.28), 0.5, 43.4 - 0.8 * Math.sin(0.28) - 0.08, grp);
  box(0.11, 1.0, 0.11, M.woodDark, -39.2 + 0.8 * Math.cos(0.28), 0.5, 43.4 + 0.8 * Math.sin(0.28) - 0.08, grp);

  // 微小的浮标绳串在风里轻摆（与鱼箱区呼应）
  const hanging = group(grp, 'buoy-string');
  hanging.position.set(-38.4, 0, 46.4);
  const postH = 2.4;
  cyl(0.06, 0.08, postH, 8, M.woodDark, 0, postH / 2, 0, hanging);
  rod([0, postH - 0.15, 0], [1.8, postH - 0.32, 0.35], 0.045, M.woodDark, hanging, 7);
  const string = group(hanging, 'float-string');
  const ballCols = [0xf0782f, 0xffcf3a, 0xf6f1e6, 0x49b6d8, 0xf0782f, 0xffcf3a, 0xf6f1e6];
  for (let i = 0; i < 7; i++) {
    const tt = (i + 0.6) / 8;
    const px = lerp(0.2, 1.7, tt);
    const py = lerp(postH - 0.18, postH - 0.33, tt) - 0.55 - Math.sin(tt * Math.PI) * 0.2;
    const pz = lerp(0.04, 0.33, tt);
    sphere(0.115, toon(ballCols[i], { soft: true }), px, py, pz, string, 10, 8);
  }
  tube([[0.18, postH - 0.18, 0.04], [0.9, postH - 0.62, 0.18], [1.72, postH - 0.32, 0.34]], 0.022, M.rope, string, { seg: 12, radial: 5 });
  addUpdate((t) => {
    string.rotation.x = Math.sin(t * 1.35) * 0.055 + Math.sin(t * 2.3 + 0.8) * 0.02;
    string.rotation.z = Math.sin(t * 1.05 + 0.5) * 0.035;
  });

  // ---------- 轻卡（日都漁協工作车）：填满码头臂前段，增加生活与色彩 ----------
  const truck = group(grp, 'kei-truck');
  truck.position.set(-37.15, 0, 41.9);
  truck.rotation.y = 0.14;
  const paintW = toon(0xf2efe3, { soft: true });
  const paintB = toon(0x2f6fc0, { soft: true });
  const rubber = toon(0x20242d, { soft: true });
  const glassD = toon(0x284b78, { soft: true });
  // 底盘与大梁
  box(1.36, 0.16, 3.05, toon(0x2b3344, { soft: true }), 0, 0.6, 0, truck);
  // 驾驶室
  box(1.38, 0.9, 1.16, paintW, 0, 1.16, 0.86, truck, { name: 'kei-cab' });
  box(1.32, 0.08, 1.08, toon(0xe4dfd0, { soft: true }), 0, 1.65, 0.86, truck);
  // 前挡风与侧窗
  plane(1.16, 0.5, glassD, 0, 1.3, 1.447, truck, { noOutline: true, cast: false, receive: false });
  box(0.05, 0.54, 0.62, glassD, 0.7, 1.3, 0.96, truck);
  box(0.05, 0.54, 0.62, glassD, -0.7, 1.3, 0.96, truck);
  // 车门分缝与把手
  for (const sx of [-1, 1]) {
    box(0.012, 0.72, 0.02, toon(0xb9b4a6, { soft: true }), sx * 0.7, 1.13, 0.42, truck);
    box(0.03, 0.05, 0.16, M.steel, sx * 0.71, 1.12, 0.66, truck);
  }
  // 前脸：保险杠、格栅、圆灯、转向灯
  box(1.44, 0.16, 0.14, toon(0xc9cdd2, { soft: true }), 0, 0.62, 1.5, truck);
  box(0.56, 0.14, 0.05, toon(0x222a3a, { soft: true }), 0, 0.94, 1.46, truck);
  for (const sx of [-0.48, 0.48]) {
    cyl(0.115, 0.115, 0.06, 14, toon(0xfff3c4, { soft: true }), sx, 0.95, 1.47, truck, { rx: Math.PI / 2 });
    cyl(0.06, 0.06, 0.065, 10, M.steel, sx, 0.95, 1.475, truck, { rx: Math.PI / 2 });
    box(0.12, 0.07, 0.04, toon(0xf59b2c, { soft: true }), sx * 1.32, 0.78, 1.455, truck);
  }
  // 后视镜
  for (const sx of [-1, 1]) {
    rod([sx * 0.7, 1.38, 1.28], [sx * 0.86, 1.42, 1.32], 0.02, M.steel, truck, 5);
    box(0.05, 0.2, 0.12, toon(0x2d3648, { soft: true }), sx * 0.88, 1.44, 1.33, truck);
  }
  // 货斗
  box(1.42, 0.1, 1.92, paintW, 0, 0.86, -0.62, truck);
  box(0.07, 0.42, 1.92, paintW, 0.69, 1.1, -0.62, truck);
  box(0.07, 0.42, 1.92, paintW, -0.69, 1.1, -0.62, truck);
  box(1.42, 0.42, 0.07, paintW, 0, 1.1, -1.56, truck);
  box(1.42, 0.42, 0.07, paintW, 0, 1.1, 0.3, truck);
  // 货斗上的蓝色篷布包与鱼箱
  box(1.18, 0.26, 1.1, paintB, 0, 1.04, -0.8, truck, { name: 'kei-tarp' });
  box(1.22, 0.08, 0.12, toon(0x1d4f95, { soft: true }), 0, 1.18, -0.5, truck);
  box(1.22, 0.08, 0.12, toon(0x1d4f95, { soft: true }), 0, 1.18, -1.08, truck);
  box(0.98, 0.32, 0.62, toon(0xf0ede0, { soft: true }), 0, 1.13, 0.02, truck);
  // 尾灯与牌照
  for (const sx of [-0.54, 0.54]) box(0.16, 0.1, 0.04, toon(0xd9412f, { soft: true }), sx, 0.96, -1.6, truck);
  box(0.42, 0.2, 0.03, toon(0xf7f3d8, { soft: true }), 0, 0.7, -1.59, truck);

  // 车轮（前后各两只）
  for (const sx of [-0.68, 0.68]) for (const wz of [-0.98, 0.98]) {
    cyl(0.34, 0.34, 0.22, 18, rubber, sx, 0.34, wz, truck, { rz: Math.PI / 2 });
    cyl(0.17, 0.17, 0.235, 12, toon(0xd6d9dc, { soft: true }), sx, 0.34, wz, truck, { rz: Math.PI / 2 });
    cyl(0.07, 0.07, 0.25, 8, M.chrome, sx, 0.34, wz, truck, { rz: Math.PI / 2 });
  }
  // 挡泥板
  for (const sx of [-0.68, 0.68]) for (const wz of [-0.98, 0.98]) box(0.14, 0.06, 0.86, toon(0x2b3344, { soft: true }), sx, 0.72, wz, truck);

  // 车门「日都漁協」标识
  const doorTex = canvasTexture(256, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 68px ' + JP_DISPLAY;
    c.fillStyle = '#1c4f9c';
    c.fillText('日都漁協', w / 2, h / 2 + 4);
  });
  const doorMat = new THREE.MeshBasicMaterial({ map: doorTex, transparent: true, depthWrite: false, toneMapped: true });
  plane(0.56, 0.28, doorMat, 0.697, 1.16, 0.88, truck, { ry: Math.PI / 2, noOutline: true, cast: false, receive: false });
  plane(0.56, 0.28, doorMat, -0.697, 1.16, 0.88, truck, { ry: -Math.PI / 2, noOutline: true, cast: false, receive: false });

  return grp;
}
