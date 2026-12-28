// 日都港フェリー待合所：昭和离岛木造公共建筑外观壳体 + 门窗 + 屋顶 + 招牌 + 自动贩卖机 + 外部小物。
import * as THREE from 'three';
import { WAITING } from '../core/constants.js';
import { PALETTE, toon } from '../core/materials.js';
import {
  canvasTexture, woodTexture, concreteTexture, tileTexture, stoneTexture, rng, fillNoise, TAU,
  box, sphere, ico, plane, mesh, group, tube, rod, torus, mergedMesh, xform, signBoard,
  JP_SANS, JP_SERIF, JP_DISPLAY, deg, lerp, clamp,
} from '../core/utils.js';
import {
  addGlow, noOutline, repeatTex, repeatToon, glassMat, gBox, gCyl, gTorus, blobTexture,
} from './harbor-util.js';

export function buildStation(ctx, parent) {
  const g = group(parent, 'harbor-station');
  const M = ctx.mats;
  const W = WAITING;
  const x0 = W.minX, x1 = W.maxX, zF = W.frontZ, zB = W.backZ;
  const T = 0.24;
  const zFc = zF - T / 2;
  const zBc = zB + T / 2;
  const xLc = x0 + T / 2;
  const xRc = x1 - T / 2;
  const cx = (x0 + x1) / 2;

  // ------------------------------------------------------------------ 材质与贴图
  const plasterTex = canvasTexture(512, 512, (c, w, h) => {
    const r = rng(101);
    c.fillStyle = '#ece3cd';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 30 + r() * 90;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      const tone = r();
      gr.addColorStop(0, tone < 0.55 ? `rgba(255,250,235,${0.1 + r() * 0.12})` : `rgba(150,140,115,${0.06 + r() * 0.09})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 雨痕与盐析白斑
    for (let i = 0; i < 24; i++) {
      const x = r() * w, y = r() * h * 0.25, len = 60 + r() * 220;
      const gr = c.createLinearGradient(0, y, 0, y + len);
      const salt = r() > 0.42;
      gr.addColorStop(0, salt ? `rgba(255,255,250,${0.16 + r() * 0.14})` : `rgba(108,100,84,${0.1 + r() * 0.12})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 2 + r() * 6, len);
    }
    // 灰泥剥落露出底灰
    for (let i = 0; i < 6; i++) {
      const px = r() * w, py = h * 0.55 + r() * h * 0.4, rad = 10 + r() * 26;
      c.fillStyle = `rgba(168,152,126,${0.35 + r() * 0.3})`;
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const rr = rad * (0.6 + r() * 0.6);
        const xx = px + Math.cos(a) * rr, yy = py + Math.sin(a) * rr * 0.7;
        if (k === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(90,80,65,0.25)';
      c.lineWidth = 1.5;
      c.stroke();
    }
    fillNoise(c, w, h, r, { alpha: 0.05, light: false, count: 2600, size: 2 });
    fillNoise(c, w, h, r, { alpha: 0.08, light: true, count: 1600, size: 1.5 });
  });
  const plasterMat = toon(0xffffff, { map: plasterTex, soft: true });
  const plasterWide = repeatToon(plasterTex, 4, 1);
  const plasterSide = repeatToon(plasterTex, 2.4, 1);

  const sidingTex = woodTexture(111, { base: '#6d5745', vertical: false, planks: 9 });
  const sidingMat = toon(0xf0ebe2, { map: sidingTex });
  const sidingSide = toon(0xf0ebe2, { map: repeatTex(sidingTex, 2, 1) });
  const beamMat = M.woodDark;

  const roofTex = tileTexture(121, { base: '#33424f' });
  const roofMat = repeatToon(roofTex, 10, 3.6);
  const roofTrimMat = toon(0x26323d);

  const floorTex = woodTexture(131, { base: '#b07a49', vertical: false, planks: 10 });
  const floorMat = repeatToon(floorTex, 4, 6);
  const liningTex = woodTexture(141, { base: '#dcc39a', vertical: true, planks: 8 });
  const liningMat = repeatToon(liningTex, 8, 1);
  const liningSide = repeatToon(liningTex, 5, 1);
  const ceilTex = woodTexture(151, { base: '#d6bd93', vertical: false, planks: 7 });
  const ceilMat = repeatToon(ceilTex, 5, 4);

  const stoneTex = stoneTexture(163, { repeat: [1, 1] });
  const plinthMat = repeatToon(stoneTex, 6, 1);
  const landingMat = repeatToon(concreteTexture(203, { base: '#ded9cb' }), 2, 1);

  const frameMat = M.woodBeam;
  const glass = glassMat(0.15, 0xcfefff);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });

  // ------------------------------------------------------------------ 石基座与门口台阶
  box(20.36, 0.2, 12.36, plinthMat, cx, 0.1, (zF + zB) / 2, g, { name: 'plinth' });
  // 门口石平台与下级台阶（与码头 y=0 衔接）
  box(3.7, 0.2, 1.3, landingMat, -3.95, 0.1, 0.3, g, { name: 'door-landing' });
  box(4.1, 0.1, 0.5, landingMat, -3.95, 0.05, 1.2, g, { name: 'door-step' });

  // ------------------------------------------------------------------ 墙体（严格按开洞坐标）
  const wallX = (xa, xb, ya, yb, zc, mat, thick = T) =>
    box(xb - xa, yb - ya, thick, mat, (xa + xb) / 2, (ya + yb) / 2, zc, g);
  const wallZ = (za, zb, ya, yb, xc, mat, thick = T) =>
    box(thick, yb - ya, zb - za, mat, xc, (ya + yb) / 2, (za + zb) / 2, g);

  // 正面（朝 +z）
  wallX(x0, -5.25, 0, 1.0, zFc, sidingMat);
  wallX(-2.65, x1, 0, 1.0, zFc, sidingMat);
  wallX(x0, -20.2, 1.0, 3.3, zFc, plasterMat);
  wallX(-13.8, -12.6, 1.0, 3.3, zFc, plasterMat);
  wallX(-6.4, -5.25, 1.0, 3.3, zFc, plasterMat);
  wallX(-2.65, x1, 1.0, 3.3, zFc, plasterMat);
  wallX(x0, x1, 3.3, 4.35, zFc, plasterWide);
  // 窗顶 3.25~3.30 木过梁
  wallX(-20.2, -13.8, 3.25, 3.3, zFc, beamMat);
  wallX(-12.6, -6.4, 3.25, 3.3, zFc, beamMat);
  // 门槛下部
  box(2.6, 0.2, T, landingMat, -3.95, 0.1, zFc);

  // 左墙（实心）
  wallZ(zB, zF, 0, 1.0, xLc, sidingSide);
  wallZ(zB, zF, 1.0, 4.35, xLc, plasterSide);
  // 后墙（实心）
  wallX(x0, x1, 0, 1.0, zBc, sidingMat);
  wallX(x0, x1, 1.0, 4.35, zBc, plasterWide);
  // 右墙（带侧窗洞 z -10.2..-3.4, y 1.0..3.25）
  wallZ(zB, zF, 0, 1.0, xRc, sidingSide);
  wallZ(zB, -10.2, 1.0, 4.35, xRc, plasterSide);
  wallZ(-3.4, zF, 1.0, 4.35, xRc, plasterSide);
  wallZ(-10.2, -3.4, 3.25, 4.35, xRc, plasterSide);

  // 山墙三角（左右两端，屋脊沿 x）
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-zF, 4.35);
  gableShape.lineTo(-zB, 4.35);
  gableShape.lineTo(6.5, W.ridgeY);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: T, bevelEnabled: false });
  const gLeft = mesh(gableGeo, plasterMat, g, x0, 0, 0, { ry: Math.PI / 2 });
  const gRight = mesh(gableGeo, plasterMat, g, x1 - T, 0, 0, { ry: Math.PI / 2 });
  gLeft.name = 'gable-left';
  gRight.name = 'gable-right';

  // ------------------------------------------------------------------ 外露木构架（合并）
  const timber = [];
  // 正面角柱与中柱
  gBox(timber, 0.28, 4.42, 0.28, x0 + 0.07, 2.21, zFc + 0.1);
  gBox(timber, 0.28, 4.42, 0.28, x1 - 0.07, 2.21, zFc + 0.1);
  gBox(timber, 0.18, 2.35, 0.17, -13.2, 2.15, zFc + 0.15);
  gBox(timber, 0.18, 3.35, 0.17, -5.825, 1.675, zFc + 0.15);
  // 正面横梁
  gBox(timber, 15.6, 0.15, 0.2, -13.08, 1.0, zFc + 0.18);
  gBox(timber, 1.6, 0.15, 0.2, -1.85, 1.0, zFc + 0.18);
  gBox(timber, 20.2, 0.2, 0.22, cx, 3.36, zFc + 0.17);
  gBox(timber, 20.3, 0.22, 0.26, cx, 4.24, zFc + 0.16);
  // 左墙木架
  gBox(timber, 0.28, 4.42, 0.28, xLc - 0.02, 2.21, -0.64);
  gBox(timber, 0.28, 4.42, 0.28, xLc - 0.02, 2.21, -12.36);
  for (const z of [-3.6, -6.5, -9.4]) gBox(timber, 0.16, 3.24, 0.18, xLc - 0.07, 2.62, z);
  gBox(timber, 0.2, 0.15, 12.1, xLc - 0.08, 1.0, -6.5);
  gBox(timber, 0.24, 0.2, 12.3, xLc - 0.08, 4.24, -6.5);
  gBox(timber, 0.2, 0.16, 12.1, xLc - 0.08, 3.36, -6.5);
  // 后墙木架
  gBox(timber, 0.28, 4.42, 0.28, x0 + 0.07, 2.21, zBc - 0.1);
  gBox(timber, 0.28, 4.42, 0.28, x1 - 0.07, 2.21, zBc - 0.1);
  for (const x of [-16.2, -11.0, -5.8]) gBox(timber, 0.18, 3.24, 0.16, x, 2.62, zBc - 0.08);
  gBox(timber, 20.2, 0.15, 0.2, cx, 1.0, zBc - 0.08);
  gBox(timber, 20.3, 0.2, 0.24, cx, 4.24, zBc - 0.08);
  // 右墙木架
  gBox(timber, 0.28, 4.42, 0.28, xRc + 0.02, 2.21, -0.64);
  gBox(timber, 0.28, 4.42, 0.28, xRc + 0.02, 2.21, -12.36);
  for (const z of [-11.35, -1.95]) gBox(timber, 0.17, 3.24, 0.18, xRc + 0.07, 2.62, z);
  gBox(timber, 0.2, 0.15, 12.1, xRc + 0.08, 1.0, -6.5);
  gBox(timber, 0.2, 0.16, 12.1, xRc + 0.08, 3.33, -6.5);
  gBox(timber, 0.24, 0.2, 12.3, xRc + 0.08, 4.24, -6.5);
  // 山墙木饰（竖向板条 + 通风百叶）
  for (const s of [-1, 1]) {
    const fx = s < 0 ? x0 - 0.04 : x1 + 0.04;
    const out = s < 0 ? -0.045 : 0.045;
    gBox(timber, 0.13, 2.2, 0.16, fx, 5.45, -6.5);
    gBox(timber, 0.09, 0.95, 0.14, fx, 4.85, -4.0);
    gBox(timber, 0.09, 0.95, 0.14, fx, 4.85, -9.0);
    gBox(timber, 0.09, 1.48, 0.14, fx, 5.08, -5.2);
    gBox(timber, 0.09, 1.48, 0.14, fx, 5.08, -7.8);
    // 百叶通风口
    gBox(timber, 0.07, 0.62, 0.74, fx + out * 0.3, 5.62, -6.5);
  }
  mergedMesh(timber, beamMat, g, { name: 'timber-frame' });

  // 山墙通风百叶格栅（浅色木条）
  const louver = [];
  for (const s of [-1, 1]) {
    const sx = s < 0 ? x0 - 0.04 - 0.045 * 0.3 - 0.045 : x1 + 0.04 + 0.045 * 0.3 + 0.045;
    for (let i = 0; i < 5; i++) gBox(louver, 0.03, 0.05, 0.62, sx, 5.42 + i * 0.1, -6.5);
  }
  mergedMesh(louver, M.woodPale, g);

  // ------------------------------------------------------------------ 室内地板、天花板、内衬墙板
  box(19.52, 0.16, 11.56, floorMat, cx, 0.12, (zF + zB) / 2, g, { name: 'interior-floor' });
  box(19.5, 0.07, 11.54, ceilMat, cx, 3.735, (zF + zB) / 2, g, { name: 'interior-ceiling' });

  const beams = [];
  for (let k = 0; k <= 10; k++) {
    const bx = -19.9 + k * 1.78;
    gBox(beams, 0.15, 0.2, 11.3, bx, 3.56, -6.5);
  }
  for (const bz of [-4.2, -8.8]) gBox(beams, 19.4, 0.24, 0.18, cx, 3.5, bz);
  // 四周圈梁
  gBox(beams, 19.4, 0.18, 0.16, cx, 3.56, -0.86);
  gBox(beams, 19.4, 0.18, 0.16, cx, 3.56, -12.14);
  gBox(beams, 0.16, 0.18, 11.2, -20.62, 3.56, -6.5);
  gBox(beams, 0.16, 0.18, 11.2, -1.38, 3.56, -6.5);
  mergedMesh(beams, M.woodDark, g, { name: 'ceiling-beams' });

  const liF = []; // 前后内衬（淡色竖木板）
  const liS = []; // 左右内衬
  const zLiF = zF - T + 0.015;
  const zLiB = zB + T - 0.015;
  // 正面内衬（留窗洞与门洞）
  gBox(liF, 15.5, 0.8, 0.03, -13.0, 0.6, zLiF);
  gBox(liF, 1.5, 0.8, 0.03, -1.95, 0.6, zLiF);
  gBox(liF, 0.55, 2.7, 0.03, -20.475, 2.35, zLiF);
  gBox(liF, 1.2, 2.7, 0.03, -13.2, 2.35, zLiF);
  gBox(liF, 1.15, 2.7, 0.03, -5.825, 2.35, zLiF);
  gBox(liF, 1.5, 2.7, 0.03, -1.95, 2.35, zLiF);
  gBox(liF, 6.4, 0.45, 0.03, -17.0, 3.475, zLiF);
  gBox(liF, 6.2, 0.45, 0.03, -9.5, 3.475, zLiF);
  gBox(liF, 2.6, 0.4, 0.03, -3.95, 3.5, zLiF);
  // 后内衬
  gBox(liF, 19.5, 3.5, 0.03, cx, 1.95, zLiB);
  mergedMesh(liF, liningMat, g, { name: 'lining-front-back' });

  // 左内衬
  gBox(liS, 0.03, 3.5, 11.5, x0 + T - 0.015, 1.95, -6.5 - 0.0);
  // 右内衬（留侧窗）
  gBox(liS, 0.03, 0.8, 11.5, x1 - T + 0.015, 0.6, -6.5);
  gBox(liS, 0.03, 0.45, 11.5, x1 - T + 0.015, 3.475, -6.5);
  gBox(liS, 0.03, 2.25, 2.04, x1 - T + 0.015, 2.125, -11.18);
  gBox(liS, 0.03, 2.25, 2.74, x1 - T + 0.015, 2.125, -2.03);
  mergedMesh(liS, liningSide, g, { name: 'lining-sides' });

  // ------------------------------------------------------------------ 门窗木框（合并）+ 玻璃
  const frames = []; // 深木色窗框/门框
  const glassMeshes = [];
  const streaks = [];

  function addFrontWindow(op, mullions) {
    const { x0: a, x1: b, y0: c, y1: d } = op;
    const w = b - a, h = d - c, mx = (a + b) / 2, my = (c + d) / 2;
    const fz = -0.62;
    // 外框
    gBox(frames, w, 0.1, 0.18, mx, d - 0.05, fz);
    gBox(frames, w, 0.12, 0.2, mx, c + 0.06, fz);
    gBox(frames, 0.1, h, 0.18, a + 0.05, my, fz);
    gBox(frames, 0.1, h, 0.18, b - 0.05, my, fz);
    // 竖棂
    for (const x of mullions) gBox(frames, 0.065, h - 0.12, 0.12, x, my, fz);
    // 横档
    gBox(frames, w - 0.2, 0.065, 0.12, mx, 2.72, fz);
    // 玻璃
    const gl = plane(w - 0.06, h - 0.06, glass, mx, my, fz - 0.02, g, {
      cast: false, receive: false, noOutline: true, renderOrder: 5,
    });
    glassMeshes.push(gl);
    // 反光条
    streaks.push(plane(0.16, 1.35, streakMat, mx - w * 0.22, my + 0.12, fz + 0.005, g, { rz: -0.5, cast: false, receive: false, noOutline: true, renderOrder: 6 }));
    streaks.push(plane(0.07, 1.2, streakMat, mx - w * 0.1, my + 0.05, fz + 0.005, g, { rz: -0.5, cast: false, receive: false, noOutline: true, renderOrder: 6 }));
    // 外窗台板
    box(w + 0.42, 0.09, 0.26, M.woodMid, mx, 0.985, -0.4, g);
  }
  addFrontWindow(W.windows[0], [-18.6, -17.0, -15.4]);
  addFrontWindow(W.windows[1], [-11.05, -9.5, -7.95]);

  // 右侧窗
  {
    const { z0: a, z1: b, y0: c, y1: d } = W.sideWindow;
    const w = b - a, h = d - c, mz = (a + b) / 2, my = (c + d) / 2;
    const fx = xRc;
    gBox(frames, 0.18, 0.1, w, fx, d - 0.05, mz);
    gBox(frames, 0.2, 0.12, w, fx, c + 0.06, mz);
    gBox(frames, 0.18, h, 0.1, fx, my, a + 0.05);
    gBox(frames, 0.18, h, 0.1, fx, my, b - 0.05);
    for (const z of [-8.5, -6.8, -5.1]) gBox(frames, 0.12, h - 0.12, 0.065, fx, my, z);
    gBox(frames, 0.12, 0.065, w - 0.2, fx, 2.72, mz);
    const gl = plane(w - 0.06, h - 0.06, glass, fx - 0.02, my, mz, g, {
      ry: Math.PI / 2, cast: false, receive: false, noOutline: true, renderOrder: 5,
    });
    glassMeshes.push(gl);
    streaks.push(plane(0.16, 1.4, streakMat, fx + 0.005, my + 0.1, mz - 1.0, g, { rx: 0, ry: Math.PI / 2, rz: 0.5, cast: false, receive: false, noOutline: true, renderOrder: 6 }));
    streaks.push(plane(0.07, 1.2, streakMat, fx + 0.005, my + 0.05, mz - 0.4, g, { ry: Math.PI / 2, rz: 0.5, cast: false, receive: false, noOutline: true, renderOrder: 6 }));
    box(0.26, 0.09, w + 0.42, M.woodMid, -0.91, 0.985, mz, g);
  }

  // 门框
  {
    const d = W.door;
    gBox(frames, 0.12, 3.1, 0.22, d.x0 + 0.06, 1.75, zFc);
    gBox(frames, 0.12, 3.1, 0.22, d.x1 - 0.06, 1.75, zFc);
    gBox(frames, 2.6, 0.12, 0.22, (d.x0 + d.x1) / 2, 3.24, zFc);
  }
  mergedMesh(frames, frameMat, g, { name: 'window-door-frames' });

  // ------------------------------------------------------------------ 木框玻璃门（一扇向内半开约 70°）
  const doorFrames = [];
  const doorGlass = [];
  const doorHinges = [];
  const leafW = 1.18;
  const leafH = 2.78;
  function buildDoorLeaf(dir) {
    const grp = new THREE.Group();
    // dir=+1 门扇从合页向 +x 延伸；dir=-1 向 -x
    const xAt = (dx) => (dx - leafW / 2) * dir; // dx: 0..leafW
    const stiles = [];
    gBox(stiles, 0.11, leafH, 0.055, xAt(0.055), leafH / 2, 0);
    gBox(stiles, 0.11, leafH, 0.055, xAt(leafW - 0.055), leafH / 2, 0);
    gBox(stiles, leafW - 0.22, 0.14, 0.055, xAt(leafW / 2), leafH - 0.07, 0);
    gBox(stiles, leafW - 0.22, 0.07, 0.055, xAt(leafW / 2), 0.59, 0);
    gBox(stiles, leafW - 0.22, 0.05, 0.04, xAt(leafW / 2), 1.58, 0);
    // 下部木裙板
    gBox(stiles, leafW - 0.22, 0.5, 0.045, xAt(leafW / 2), 0.31, 0);
    mergedMesh(stiles, M.woodMid, grp);
    doorFrames.push(...[]);
    // 玻璃
    const gTop = leafH - 0.14, gBot = 0.63;
    const gl = plane(leafW - 0.22, gTop - gBot, glass, xAt(leafW / 2), (gTop + gBot) / 2, 0, grp, {
      cast: false, receive: false, noOutline: true, renderOrder: 5,
    });
    doorGlass.push(gl);
    // 踢脚板饰条
    box(leafW - 0.28, 0.04, 0.02, M.woodDark, xAt(leafW / 2), 0.11, 0.036, grp);
    // 黄铜推拉把手（内外两侧）
    for (const s of [-1, 1]) {
      box(0.035, 0.52, 0.035, M.brass, xAt(leafW - 0.17), 1.15, s * 0.055, grp);
      box(0.035, 0.035, 0.08, M.brass, xAt(leafW - 0.17), 1.4, s * 0.03, grp);
      box(0.035, 0.035, 0.08, M.brass, xAt(leafW - 0.17), 0.9, s * 0.03, grp);
    }
    // 合页
    for (const hy of [0.28, leafH / 2, leafH - 0.28]) {
      box(0.035, 0.12, 0.085, M.brass, 0, hy, 0, grp);
    }
    return grp;
  }
  // 左扇：合页在 x=-5.13，向内（-z）旋开 70°
  const leftLeaf = buildDoorLeaf(1);
  leftLeaf.position.set(-5.13, 0.2, -0.63);
  leftLeaf.rotation.y = deg(70);
  g.add(leftLeaf);
  // 右扇：合页在 x=-2.77，关闭
  const rightLeaf = buildDoorLeaf(-1);
  rightLeaf.position.set(-2.77, 0.2, -0.63);
  g.add(rightLeaf);
  // 门上亮子横档与玻璃
  box(2.36, 0.08, 0.12, M.woodDark, -3.95, 3.02, -0.63, g);
  plane(2.36, 0.115, glass, -3.95, 3.12, -0.63, g, {
    cast: false, receive: false, noOutline: true, renderOrder: 5,
  });
  // 门槛铜条
  box(2.36, 0.025, 0.16, M.brass, -3.95, 0.212, -0.63, g, { receive: true });

  // 门口地垫
  {
    const matTex = canvasTexture(512, 256, (c, w, h) => {
      c.fillStyle = '#2e3a39';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(226,216,188,0.75)';
      c.lineWidth = 8;
      c.strokeRect(16, 16, w - 32, h - 32);
      c.strokeStyle = 'rgba(226,216,188,0.35)';
      c.lineWidth = 3;
      c.strokeRect(30, 30, w - 60, h - 60);
      c.fillStyle = '#e6dcc2';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 34px ${JP_SANS}`;
      c.fillText('ようこそ 日都ヶ島へ', w / 2, 62);
      c.font = `400 104px ${JP_DISPLAY}`;
      c.fillText('日都港', w / 2, 150);
      // 使用磨损
      const r = rng(77);
      for (let i = 0; i < 150; i++) {
        c.fillStyle = `rgba(120,125,115,${0.04 + r() * 0.08})`;
        c.fillRect(r() * w, r() * h, 4 + r() * 26, 1 + r() * 3);
      }
    });
    const matTop = toon(0xffffff, { map: matTex });
    const matSide = toon(0x1f2727);
    const matMats = [matSide, matSide, matTop, matSide, matSide, matSide];
    const mMesh = mesh(new THREE.BoxGeometry(1.76, 0.02, 0.8), matMats, g, -3.95, 0.211, 0.31, { name: 'door-mat' });
    mMesh.userData.noOutline = false;
  }

  // ------------------------------------------------------------------ 屋顶（切妻，屋脊沿 x）
  const ridgeZ = -6.5;
  const slope = (W.ridgeY - W.eaveY) / 6.0;
  const theta = Math.atan(slope);
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  const overZ = 0.95, overX = 0.7;
  const runEave = 6.0 + overZ;
  const yEaveEdge = W.ridgeY - runEave * slope;
  const Lslope = runEave / cosT;
  const roofW = x1 - x0 + overX * 2;
  const halfL = Lslope / 2;
  const slabY = W.ridgeY - halfL * sinT;
  const slabZF = ridgeZ + halfL * cosT;
  const slabZB = ridgeZ - halfL * cosT;
  const thickness = 0.16;

  const slabF = box(roofW, thickness, Lslope, roofMat, cx, slabY, slabZF, g, { rx: theta, name: 'roof-front' });
  const slabB = box(roofW, thickness, Lslope, roofMat, cx, slabY, slabZB, g, { rx: -theta, name: 'roof-back' });
  // 屋脊瓦与鬼瓦
  const ridge = [];
  gCyl(ridge, 0.17, 0.17, roofW + 0.1, 12, cx, W.ridgeY + 0.1, ridgeZ, { rz: Math.PI / 2 });
  gBox(ridge, roofW + 0.16, 0.14, 0.42, cx, W.ridgeY + 0.13, ridgeZ);
  gBox(ridge, roofW + 0.16, 0.1, 0.56, cx, W.ridgeY + 0.02, ridgeZ);
  for (const ex of [x0 - overX - 0.02, x1 + overX + 0.02]) {
    gBox(ridge, 0.22, 0.52, 0.5, ex, W.ridgeY + 0.24, ridgeZ);
    gBox(ridge, 0.3, 0.2, 0.34, ex, W.ridgeY + 0.56, ridgeZ);
  }
  mergedMesh(ridge, roofTrimMat, g, { name: 'ridge-cap' });

  // 檐口椽木（前后各一排，合并）
  const rafters = [];
  const rafLen = 1.12;
  const sMid = runEave / cosT - 0.62;
  const rafRun = sMid * cosT;
  const rafDrop = sMid * sinT;
  for (let rx = x0 - overX + 0.25; rx <= x1 + overX - 0.2; rx += 0.6) {
    // 前檐
    gBox(rafters, 0.075, 0.095, rafLen, rx, W.ridgeY - rafDrop - 0.13 * cosT, ridgeZ + rafRun - 0.13 * sinT, { rx: theta });
    // 后檐
    gBox(rafters, 0.075, 0.095, rafLen, rx, W.ridgeY - rafDrop - 0.13 * cosT, ridgeZ - rafRun + 0.13 * sinT, { rx: -theta });
  }
  mergedMesh(rafters, M.woodDark, g, { name: 'eave-rafters' });

  // 封檐板、博风板
  const fascia = [];
  gBox(fascia, roofW + 0.08, 0.2, 0.07, cx, yEaveEdge - 0.03, ridgeZ + runEave + 0.03);
  gBox(fascia, roofW + 0.08, 0.2, 0.07, cx, yEaveEdge - 0.03, ridgeZ - runEave - 0.03);
  for (const bx of [x0 - overX - 0.04, x1 + overX + 0.04]) {
    gBox(fascia, 0.1, 0.28, Lslope + 0.06, bx, slabY - 0.12, slabZF, { rx: theta });
    gBox(fascia, 0.1, 0.28, Lslope + 0.06, bx, slabY - 0.12, slabZB, { rx: -theta });
  }
  mergedMesh(fascia, M.woodDark, g, { name: 'eave-fascia' });

  // 屋顶青苔/盐渍贴片
  {
    const mossMat = new THREE.MeshBasicMaterial({
      map: blobTexture('rgba(74,98,64,0.5)', 'rgba(74,98,64,0)'), transparent: true, opacity: 0.8,
      depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    });
    const saltMat = new THREE.MeshBasicMaterial({
      map: blobTexture('rgba(242,240,226,0.5)', 'rgba(242,240,226,0)'), transparent: true, opacity: 0.75,
      depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    });
    const putOnRoof = (mat, x, run, w, h, rot) => {
      const rr = run * cosT + 0.085;
      plane(w, h, mat, x, W.ridgeY - rr * sinT + 0.004, ridgeZ + rr * cosT, g, {
        rx: theta - Math.PI / 2, rz: rot || 0, cast: false, receive: false, noOutline: true, renderOrder: 2,
      });
    };
    putOnRoof(mossMat, -19.2, 5.9, 2.2, 1.1, 0.2);
    putOnRoof(mossMat, -2.6, 6.0, 1.8, 0.9, -0.15);
    putOnRoof(mossMat, -9.0, 6.5, 1.2, 0.5, 0.1);
    putOnRoof(saltMat, -14.5, 2.6, 2.6, 1.1, 0.1);
    putOnRoof(saltMat, -4.2, 3.2, 2.0, 0.9, -0.2);
    putOnRoof(saltMat, -18.6, 1.6, 1.5, 0.7, 0.3);
  }

  // 檐沟与落水管
  const gutterMat = toon(0x5d6660, { soft: true });
  {
    const gut = [];
    gCyl(gut, 0.088, 0.088, 20.5, 12, cx, yEaveEdge - 0.2, ridgeZ + runEave + 0.13, { rz: Math.PI / 2, open: false });
    for (let bx = x0 + 0.4; bx <= x1 - 0.3; bx += 2.05) {
      gBox(gut, 0.06, 0.08, 0.2, bx, yEaveEdge - 0.12, ridgeZ + runEave + 0.05);
    }
    mergedMesh(gut, gutterMat, g, { name: 'rain-gutter' });
    // 落水管（沿两端墙角下到地面）
    const pipes = [];
    const pipeR = 0.058;
    for (const s of [-1, 1]) {
      const px = s < 0 ? x0 - 0.11 : x1 + 0.11;
      const gx = s < 0 ? x0 - 0.2 : x1 + 0.2;
      // 弯头引到墙角
      const a = new THREE.Vector3(gx, yEaveEdge - 0.2, ridgeZ + runEave + 0.13);
      const b = new THREE.Vector3(px, 3.45, zF + 0.17);
      const dir = b.clone().sub(a);
      const len = dir.length();
      const m = mesh(new THREE.CylinderGeometry(pipeR, pipeR, len, 10), gutterMat, g, 0, 0, 0);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      // 竖管
      const vg = new THREE.CylinderGeometry(pipeR, pipeR, 3.35, 10);
      pipes.push(xform(vg, { x: px, y: 1.78, z: zF + 0.17 }));
      // 底部出水弯
      const shoe = new THREE.CylinderGeometry(pipeR, pipeR * 1.1, 0.42, 10);
      pipes.push(xform(shoe, { x: px, y: 0.17, z: zF + 0.34, rx: 1.05 }));
      // 管卡
      gBox(pipes, 0.14, 0.05, 0.16, px + s * -0.03, 1.1, zF + 0.1);
      gBox(pipes, 0.14, 0.05, 0.16, px + s * -0.03, 2.3, zF + 0.1);
    }
    mergedMesh(pipes, gutterMat, g, { name: 'downpipes' });
  }

  // ------------------------------------------------------------------ 大招牌「日都港フェリー待合所」
  {
    const signY = 4.8;
    const s = signBoard(g, '日都港フェリー待合所', {
      name: 'main-sign',
      x: W.sign.x, y: signY, z: W.sign.z,
      width: W.sign.w, height: W.sign.h,
      bg: '#16509e', color: '#ffffff', border: '#f3efe0', borderWidth: 12, borderInset: 10,
      font: JP_SANS, weight: '700', weathering: true, seed: 21,
      boardColor: 0x12386e, depth: 0.14, borderW: 0.1, texW: 3100, texH: 250, maxWidth: 0.9,
    });
    // 木框
    const sf = [];
    gBox(sf, 15.95, 0.13, 0.2, -11, signY + 0.725, 0.0);
    gBox(sf, 15.95, 0.13, 0.2, -11, signY - 0.725, 0.0);
    gBox(sf, 0.13, 1.58, 0.2, -11 - 7.91, signY, 0.0);
    gBox(sf, 0.13, 1.58, 0.2, -11 + 7.91, signY, 0.0);
    // 招牌下横梁与斜撑
    gBox(sf, 15.7, 0.16, 0.24, -11, 4.08, 0.02);
    for (const bx of [-18.4, -3.6]) {
      gBox(sf, 0.12, 1.25, 0.12, bx, 4.72, -0.13, { rx: 0.28 });
      gBox(sf, 0.12, 0.5, 0.12, bx, 4.02, 0.26, { rx: 0.5 });
    }
    gBox(sf, 0.1, 0.1, 0.95, -18.9, 4.06, 0.22);
    gBox(sf, 0.1, 0.1, 0.95, -3.1, 4.06, 0.22);
    mergedMesh(sf, M.woodBeam, g, { name: 'sign-frame' });

    // 角部螺栓
    const bolts = [];
    for (const bx of [-18.78, -3.22]) {
      for (const by of [signY - 0.66, signY + 0.66]) {
        gCyl(bolts, 0.045, 0.045, 0.04, 10, bx, by, 0.105, { rx: Math.PI / 2 });
      }
    }
    mergedMesh(bolts, M.steel, g);

    // 盐渍/风化覆盖层（透明，不遮字）
    const saltTex = canvasTexture(1024, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      const r = rng(404);
      for (let i = 0; i < 70; i++) {
        const x = r() * w, y = r() < 0.6 ? h * (0.72 + r() * 0.26) : r() * h;
        c.fillStyle = `rgba(240,245,250,${0.08 + r() * 0.16})`;
        c.beginPath();
        c.ellipse(x, y, 6 + r() * 30, 2 + r() * 7, 0, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 10; i++) {
        const x = r() * w;
        const gr = c.createLinearGradient(0, h * 0.55, 0, h);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(1, `rgba(255,255,255,${0.14 + r() * 0.12})`);
        c.fillStyle = gr;
        c.fillRect(x, h * 0.55, 4 + r() * 12, h * 0.45);
      }
    });
    const saltOverlay = plane(15.45, 1.22, new THREE.MeshBasicMaterial({
      map: saltTex, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false,
    }), -11, signY, 0.063, g, { cast: false, receive: false, noOutline: true, renderOrder: 6 });
    saltOverlay.name = 'sign-salt';

    // 副牌「定期船 のりば」
    signBoard(g, '定期船 のりば', {
      name: 'sub-sign',
      x: -8.2, y: 3.72, z: -0.42, width: 2.5, height: 0.46,
      bg: '#f1ead4', color: '#1c3f7c', border: '#1c3f7c', borderWidth: 8, borderInset: 6,
      font: JP_SANS, weight: '700', weathering: true, seed: 9,
      boardColor: 0x4f3a2b, depth: 0.08, borderW: 0.08, texW: 1024, texH: 188, maxWidth: 0.88,
    });
  }

  // ------------------------------------------------------------------ 壁挂潮汐牌（正面中柱）
  {
    const tideTex = canvasTexture(384, 512, (c, w, h) => {
      c.fillStyle = '#f3eedd';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#1c3f7c';
      c.lineWidth = 10;
      c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = '#1c3f7c';
      c.fillRect(14, 14, w - 28, 86);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 46px ${JP_SANS}`;
      c.fillText('本日の潮汐', w / 2, 58);
      const rows = [['満潮', '06:12'], ['干潮', '12:48'], ['満潮', '18:35']];
      rows.forEach(([k, v], i) => {
        const y = 168 + i * 82;
        c.fillStyle = '#16305f';
        c.font = `700 36px ${JP_SANS}`;
        c.textAlign = 'left';
        c.fillText(k, 46, y);
        c.textAlign = 'right';
        c.fillStyle = i === 1 ? '#a8362a' : '#1f5ba8';
        c.fillText(v, w - 46, y);
        c.strokeStyle = 'rgba(28,63,124,0.35)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(40, y + 36);
        c.lineTo(w - 40, y + 36);
        c.stroke();
      });
      // 波浪小图标
      c.strokeStyle = '#3f86c9';
      c.lineWidth = 5;
      for (let k = 0; k < 2; k++) {
        c.beginPath();
        for (let x = 50; x <= 250; x += 4) {
          const y = 438 + k * 18 + Math.sin(x * 0.09 + k) * 7;
          if (x === 50) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
      // 落款印章
      c.fillStyle = '#b8352b';
      c.beginPath();
      c.arc(302, 446, 34, 0, TAU);
      c.fill();
      c.fillStyle = '#fff6ea';
      c.font = `700 32px ${JP_SERIF}`;
      c.textAlign = 'center';
      c.fillText('港', 302, 448);
    });
    box(1.0, 1.34, 0.06, M.woodMid, -13.2, 2.14, -0.46, g);
    plane(0.9, 1.24, new THREE.MeshBasicMaterial({ map: tideTex, toneMapped: false }), -13.2, 2.14, -0.427, g, {
      cast: false, receive: false, noOutline: true,
    }).userData.noReflect = true;
    // 小顶檐
    box(1.08, 0.05, 0.14, M.woodDark, -13.2, 2.85, -0.4, g, { rx: 0.2 });
  }

  // ------------------------------------------------------------------ 自动贩卖机（红白机身，发光橱窗）
  buildVending(ctx, g, W.vending.x + 0.18, W.vending.z + 0.12);

  // ------------------------------------------------------------------ 窗台花盆
  const planters = [];
  const foliage = [];
  const flowersByColor = { red: [], yellow: [], pink: [], white: [], orange: [] };
  {
    const r = rng(515);
    const defs = [
      [-18.3, 1.9], [-15.5, 1.9], [-11.2, 1.8], [-8.0, 1.5],
    ];
    for (const [px, pw] of defs) {
      gBox(planters, pw, 0.24, 0.26, px, 1.15, -0.4);
      gBox(planters, pw + 0.06, 0.05, 0.3, px, 1.275, -0.4);
      const n = Math.round(pw * 5);
      for (let i = 0; i < n; i++) {
        const fx = px - pw / 2 + 0.15 + (i + 0.5) * ((pw - 0.3) / n) + (r() - 0.5) * 0.08;
        const rad = 0.1 + r() * 0.06;
        foliage.push(xform(new THREE.IcosahedronGeometry(rad, 1), {
          x: fx, y: 1.33 + r() * 0.06, z: -0.4 + (r() - 0.5) * 0.08,
          sx: 1, sy: 0.9 + r() * 0.3, sz: 0.9,
        }));
        // 小花
        const cols = ['red', 'yellow', 'pink', 'white', 'orange'];
        const count = 1 + Math.floor(r() * 2);
        for (let k = 0; k < count; k++) {
          const col = cols[Math.floor(r() * cols.length)];
          const fr = 0.036 + r() * 0.018;
          flowersByColor[col].push(xform(new THREE.IcosahedronGeometry(fr, 0), {
            x: fx + (r() - 0.5) * 0.18, y: 1.43 + r() * 0.1, z: -0.4 + (r() - 0.5) * 0.18,
          }));
        }
      }
    }
  }
  mergedMesh(planters, toon(0x8f5a40, { soft: true }), g, { name: 'planters' });
  mergedMesh(foliage, toon(0x4f8a48, { soft: true }), g, { name: 'planter-foliage' });
  const flowerCols = { red: 0xe0433a, yellow: 0xffd23f, pink: 0xf28ba8, white: 0xf6f2e6, orange: 0xf27a33 };
  for (const k of Object.keys(flowersByColor)) {
    if (flowersByColor[k].length) mergedMesh(flowersByColor[k], toon(flowerCols[k], { soft: true }), g);
  }

  // ------------------------------------------------------------------ 靠墙长椅（窗下低位，不挡室内视线）
  const benchWood = [];
  const benchIron = [];
  {
    // 正面窗下长椅
    const bx = -16.9, bz = -0.08;
    for (const dz of [-0.14, 0, 0.14]) gBox(benchWood, 2.3, 0.045, 0.115, bx, 0.43, bz + dz);
    for (const dx of [-0.95, 0.95]) {
      gBox(benchIron, 0.055, 0.42, 0.36, bx + dx, 0.21, bz);
      gBox(benchIron, 0.09, 0.03, 0.42, bx + dx, 0.015, bz);
    }
    gBox(benchIron, 1.9, 0.045, 0.05, bx, 0.14, bz);
    // 右侧窗下长椅（沿 z 向）
    const sx = -0.5, sz = -6.9;
    for (const dx of [-0.14, 0, 0.14]) gBox(benchWood, 0.115, 0.045, 2.4, sx + dx, 0.43, sz);
    for (const dz of [-1.0, 1.0]) {
      gBox(benchIron, 0.36, 0.42, 0.055, sx, 0.21, sz + dz);
      gBox(benchIron, 0.42, 0.03, 0.09, sx, 0.015, sz + dz);
    }
    gBox(benchIron, 0.05, 0.045, 2.0, sx, 0.14, sz);
  }
  mergedMesh(benchWood, toon(0x9b6a43, { map: woodTexture(311, { base: '#a87448', vertical: false, planks: 3 }) }), g, { name: 'benches-wood' });
  mergedMesh(benchIron, M.iron, g, { name: 'benches-iron' });

  // ------------------------------------------------------------------ 壁灯（正面两盏 + 右侧一盏）
  buildWallLamp(g, -13.2, 3.0, zF, 0);
  buildWallLamp(g, -5.825, 3.0, zF, 0);
  buildWallLamp(g, x1, 3.0, -1.95, Math.PI / 2);

  // ------------------------------------------------------------------ 左墙救生圈
  {
    const ring = new THREE.Group();
    ring.position.set(x0 - 0.06, 2.15, -2.2);
    ring.rotation.y = -Math.PI / 2;
    torus(0.3, 0.075, M.orange, 0, 0, 0, ring, { rs: 10, ts: 28 });
    for (let k = 0; k < 4; k++) {
      const band = torus(0.3, 0.08, M.white, 0, 0, 0, ring, { rs: 8, ts: 6, arc: 0.36 });
      band.rotation.z = k * (Math.PI / 2) + 0.32;
    }
    box(0.1, 0.16, 0.05, M.iron, 0, 0.36, -0.02, ring);
    g.add(ring);
  }

  return { group: g, glassMeshes, streaks };
}

// ====================================================================== 自动贩卖机
function buildVending(ctx, parent, wx, wz) {
  const M = ctx.mats;
  const g = group(parent, 'vending-machine');
  g.position.set(wx, 0, wz);

  const redMat = toon(0xcf3a2e, { soft: true });
  const darkMat = toon(0x1d2127);
  const creamMat = toon(0xf1eee4, { soft: true });

  // 机身
  box(1.3, 1.94, 0.72, redMat, 0, 1.05, 0, g);
  box(1.26, 0.08, 0.68, M.iron, 0, 0.04, 0, g);
  box(1.34, 0.07, 0.76, creamMat, 0, 2.055, 0, g);
  // 侧面色带
  box(0.02, 0.42, 0.52, creamMat, 0.655, 1.55, 0, g);
  box(0.02, 0.42, 0.52, creamMat, -0.655, 1.55, 0, g);

  // 正面绘制（发光展示窗 + 按钮 + 投币口 + 取物口）
  const frontTex = canvasTexture(640, 960, (c, w, h) => {
    // 底色
    c.fillStyle = '#f2efe5';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c43227';
    c.lineWidth = 12;
    c.strokeRect(6, 6, w - 12, h - 12);
    // 顶部品牌条
    const hg = c.createLinearGradient(0, 14, 0, 96);
    hg.addColorStop(0, '#dc4233');
    hg.addColorStop(1, '#b62a20');
    c.fillStyle = hg;
    c.fillRect(14, 14, w - 28, 82);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 54px ${JP_SANS}`;
    c.fillText('日都飲料', w / 2 + 14, 56);
    // 波浪标志
    c.strokeStyle = '#ffffff';
    c.lineWidth = 6;
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let x = 44; x <= 112; x += 4) {
        const y = 44 + k * 13 + Math.sin((x - 44) * 0.16 + k) * 5;
        if (x === 44) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }

    // 展示窗
    const wx0 = 34, wy0 = 108, ww = 572, wh = 500;
    c.save();
    c.beginPath();
    c.roundRect(wx0, wy0, ww, wh, 14);
    c.clip();
    const bg = c.createLinearGradient(0, wy0, 0, wy0 + wh);
    bg.addColorStop(0, '#fffdf0');
    bg.addColorStop(1, '#ffeec4');
    c.fillStyle = bg;
    c.fillRect(wx0, wy0, ww, wh);
    // 冷饮标签
    c.fillStyle = '#1d63b8';
    c.beginPath(); c.roundRect(48, 118, 250, 46, 10); c.fill();
    c.fillStyle = '#ffffff';
    c.font = `700 33px ${JP_SANS}`;
    c.textAlign = 'center';
    c.fillText('つめた〜い', 173, 143);

    const drinks = [
      // [x, topY, w, h, bodyColor, bandColor, kind]
      [54, 190, 66, 108, '#d6312b', '#f6e7c8', 'can'],
      [144, 184, 58, 114, '#2d7bd0', '#ffffff', 'bottle'],
      [234, 190, 66, 108, '#3d9a55', '#f3f0d8', 'can'],
      [324, 190, 66, 108, '#f08a2a', '#fff4d8', 'can'],
      [414, 184, 58, 114, '#f2e6c2', '#c23a2c', 'bottle'],
      [504, 190, 66, 108, '#36a8d8', '#ffffff', 'can'],
      // 第二排
      [54, 352, 66, 96, '#e4b32c', '#5a3418', 'can'],
      [144, 346, 58, 102, '#9a5c30', '#f3e3c2', 'bottle'],
      [234, 352, 66, 96, '#c4322c', '#ffffff', 'can'],
      [324, 346, 58, 102, '#e9f1f5', '#2d7bd0', 'bottle'],
      [414, 352, 66, 96, '#446f3e', '#f3ebc8', 'can'],
      [504, 346, 58, 102, '#f28a2c', '#ffffff', 'bottle'],
    ];
    const drawCan = (x, top, dw, dh, body, band, kind) => {
      // 阴影
      c.fillStyle = 'rgba(120,90,40,0.16)';
      c.beginPath(); c.ellipse(x + dw / 2, top + dh + 6, dw * 0.42, 6, 0, 0, TAU); c.fill();
      if (kind === 'bottle') {
        // 瓶盖与瓶颈
        c.fillStyle = '#e9e9e9';
        c.fillRect(x + dw * 0.32, top - 14, dw * 0.36, 16);
        c.fillStyle = body;
        c.beginPath();
        c.moveTo(x + dw * 0.3, top + 2);
        c.lineTo(x + dw * 0.7, top + 2);
        c.lineTo(x + dw * 0.9, top + 30);
        c.lineTo(x + dw * 0.9, top + dh - 8);
        c.quadraticCurveTo(x + dw * 0.9, top + dh, x + dw * 0.8, top + dh);
        c.lineTo(x + dw * 0.2, top + dh);
        c.quadraticCurveTo(x + dw * 0.1, top + dh, x + dw * 0.1, top + dh - 8);
        c.lineTo(x + dw * 0.1, top + 30);
        c.closePath();
        c.fill();
      } else {
        c.fillStyle = body;
        c.beginPath(); c.roundRect(x, top, dw, dh, 10); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath(); c.roundRect(x + 4, top + 2, dw - 8, 12, 6); c.fill();
      }
      // 标签带
      c.fillStyle = band;
      c.fillRect(x + dw * 0.1, top + dh * 0.36, dw * 0.8, dh * 0.26);
      c.fillStyle = body === '#f2e6c2' || body === '#e9f1f5' ? '#333' : '#ffffff';
      c.fillRect(x + dw * 0.24, top + dh * 0.44, dw * 0.5, 5);
      c.fillRect(x + dw * 0.18, top + dh * 0.51, dw * 0.62, 4);
      // 高光
      c.fillStyle = 'rgba(255,255,255,0.32)';
      c.fillRect(x + dw * 0.16, top + (kind === 'bottle' ? 34 : 16), 5, dh * 0.34);
    };
    drinks.forEach((d) => drawCan(d[0], d[1], d[2], d[3], d[4], d[5], d[6]));
    // 搁架与价签
    c.fillStyle = '#c9c3b3';
    c.fillRect(wx0, 310, ww, 7);
    c.fillRect(wx0, 460, ww, 7);
    const prices = ['120', '130', '120', '140', '150', '130'];
    c.font = `700 17px ${JP_SANS}`;
    for (let i = 0; i < 6; i++) {
      const px = 58 + i * 90;
      c.fillStyle = i % 2 ? '#f6d64a' : '#3f84d6';
      c.beginPath(); c.roundRect(px, 319, 58, 22, 4); c.fill();
      c.fillStyle = i % 2 ? '#3a2a10' : '#ffffff';
      c.fillText(prices[i], px + 29, 331);
      c.fillStyle = i % 2 ? '#3f84d6' : '#f6d64a';
      c.beginPath(); c.roundRect(px, 469, 58, 22, 4); c.fill();
      c.fillStyle = i % 2 ? '#ffffff' : '#3a2a10';
      c.fillText(prices[i + 0] === '120' ? '130' : '120', px + 29, 481);
    }
    // 热饮区
    c.fillStyle = '#c93227';
    c.beginPath(); c.roundRect(48, 500, 540, 30, 8); c.fill();
    c.fillStyle = '#ffffff';
    c.font = `700 25px ${JP_SANS}`;
    c.fillText('あったか〜い', 112, 517);
    const hots = ['#8a4a22', '#c9852a', '#a23b28', '#d9a441', '#7b3f1f'];
    hots.forEach((col, i) => {
      const hx = 230 + i * 68;
      c.fillStyle = col;
      c.beginPath(); c.roundRect(hx, 540, 48, 58, 8); c.fill();
      c.fillStyle = '#f6e8c8';
      c.fillRect(hx + 8, 558, 32, 7);
      c.fillStyle = '#d93226';
      c.beginPath(); c.roundRect(hx + 4, 600, 40, 5, 2); c.fill();
    });
    // 展示窗玻璃反光
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.beginPath();
    c.moveTo(wx0 + 50, wy0); c.lineTo(wx0 + 190, wy0); c.lineTo(wx0 + 70, wy0 + wh); c.lineTo(wx0 - 70, wy0 + wh);
    c.closePath(); c.fill();
    c.beginPath();
    c.moveTo(wx0 + 240, wy0); c.lineTo(wx0 + 290, wy0); c.lineTo(wx0 + 170, wy0 + wh); c.lineTo(wx0 + 120, wy0 + wh);
    c.closePath(); c.fill();
    c.restore();
    // 展示窗边框
    c.strokeStyle = '#3a3f46';
    c.lineWidth = 7;
    c.beginPath(); c.roundRect(wx0, wy0, ww, wh, 14); c.stroke();

    // 控制面板
    const btnCols = ['#2d72c4', '#2d72c4', '#2d72c4', '#d4382c', '#d4382c', '#d4382c'];
    for (let i = 0; i < 6; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const bx = 46 + col * 96, by = 636 + row * 62;
      c.fillStyle = '#ffffff';
      c.beginPath(); c.roundRect(bx, by, 80, 44, 8); c.fill();
      c.strokeStyle = '#9aa0a6'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(bx, by, 80, 44, 8); c.stroke();
      c.fillStyle = btnCols[i];
      c.beginPath(); c.roundRect(bx + 8, by + 7, 64, 13, 4); c.fill();
      c.fillStyle = '#39404a';
      c.font = `700 19px ${JP_SANS}`;
      c.fillText(i % 3 === 0 ? '120' : i % 3 === 1 ? '130' : '150', bx + 40, by + 34);
    }
    c.fillStyle = '#5a616a';
    c.font = `700 20px ${JP_SANS}`;
    c.fillText('おこのみボタン', 164, 780);

    // 投币/纸币面板
    c.fillStyle = '#dfe2e4';
    c.beginPath(); c.roundRect(426, 628, 180, 176, 12); c.fill();
    c.strokeStyle = '#8a9299'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(426, 628, 180, 176, 12); c.stroke();
    // 小液晶
    c.fillStyle = '#12281c';
    c.beginPath(); c.roundRect(442, 640, 104, 36, 5); c.fill();
    c.fillStyle = '#7dff9c';
    c.font = `700 26px ${JP_SANS}`;
    c.textAlign = 'center';
    c.fillText('¥130', 494, 659);
    // 投币口
    c.fillStyle = '#2a2e33';
    c.beginPath(); c.roundRect(566, 638, 24, 52, 5); c.fill();
    c.fillStyle = '#0c0e10';
    c.fillRect(575, 646, 6, 34);
    // 退币杆
    c.fillStyle = '#b23a2c';
    c.beginPath(); c.roundRect(556, 702, 34, 24, 6); c.fill();
    c.fillStyle = '#3b4046';
    c.font = `700 16px ${JP_SANS}`;
    c.fillText('返却', 573, 738);
    // 纸币口
    c.fillStyle = '#30353b';
    c.beginPath(); c.roundRect(444, 712, 96, 16, 4); c.fill();
    c.fillStyle = '#8e969d';
    c.font = `700 16px ${JP_SANS}`;
    c.fillText('紙幣', 480, 748);
    c.fillText('硬貨', 588, 766);

    // 取物口
    c.fillStyle = '#343a41';
    c.font = `700 24px ${JP_SANS}`;
    c.textAlign = 'left';
    c.fillText('取出口', 64, 820);
    c.fillStyle = '#1a1d21';
    c.beginPath(); c.roundRect(60, 836, 336, 96, 10); c.fill();
    const flap = c.createLinearGradient(0, 836, 0, 932);
    flap.addColorStop(0, '#434a52');
    flap.addColorStop(1, '#24282d');
    c.fillStyle = flap;
    c.beginPath(); c.roundRect(72, 844, 312, 80, 8); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fillRect(88, 852, 280, 6);

    // 右下角贴纸
    c.fillStyle = '#ffffff';
    c.beginPath(); c.roundRect(426, 832, 176, 92, 8); c.fill();
    c.strokeStyle = '#c43227'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(426, 832, 176, 92, 8); c.stroke();
    c.fillStyle = '#c43227';
    c.font = `700 27px ${JP_SANS}`;
    c.textAlign = 'center';
    c.fillText('あきかん', 514, 860);
    c.fillStyle = '#2d4f86';
    c.font = `700 22px ${JP_SANS}`;
    c.fillText('回収にご協力', 514, 896);
  });
  const faceMat = new THREE.MeshBasicMaterial({ map: frontTex, toneMapped: false });
  const face = plane(1.2, 1.8, faceMat, 0, 1.1, 0.363, g, { cast: false, receive: false, noOutline: true });
  face.name = 'vending-front';

  // 展示窗玻璃与立体细节
  plane(1.07, 0.94, glassMat(0.1, 0xdff4ff), 0, 1.345, 0.372, g, { cast: false, receive: false, noOutline: true, renderOrder: 6 });
  // 投币口金属板（对齐画面投币口位置）
  box(0.09, 0.16, 0.025, M.chrome, 0.334, 0.755, 0.376, g);
  box(0.014, 0.055, 0.012, darkMat, 0.334, 0.762, 0.392, g);
  // 取物口翻板与唇边
  box(0.58, 0.17, 0.035, darkMat, -0.17, 0.345, 0.375, g, { rx: 0.08 });
  box(0.62, 0.03, 0.07, M.steel, -0.17, 0.248, 0.4, g);
  // 按钮凸起
  const btns = [];
  for (let i = 0; i < 6; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    gBox(btns, 0.075, 0.028, 0.02, -0.34 + col * 0.18, 0.766 - row * 0.116, 0.375);
  }
  mergedMesh(btns, M.offWhite, g);

  // 顶部小遮雨檐（木架 + 铁皮）
  const hoodTex = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = '#5a6663';
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 14) {
      c.fillStyle = 'rgba(30,38,40,0.35)';
      c.fillRect(x, 0, 3, h);
      c.fillStyle = 'rgba(255,255,255,0.13)';
      c.fillRect(x + 4, 0, 3, h);
    }
    const r = rng(606);
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 26;
      const gr = c.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(150,84,44,${0.25 + r() * 0.3})`);
      gr.addColorStop(1, 'rgba(150,84,44,0)');
      c.fillStyle = gr;
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 8; i++) {
      const x = r() * w, y = r() * h * 0.4, len = 40 + r() * 90;
      const gr = c.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, 'rgba(170,96,52,0.4)');
      gr.addColorStop(1, 'rgba(170,96,52,0)');
      c.fillStyle = gr;
      c.fillRect(x, y, 3 + r() * 5, len);
    }
  });
  const hoodMat = toon(0xffffff, { map: hoodTex, soft: true });
  const hood = box(1.8, 0.055, 1.22, hoodMat, 0, 2.36, -0.05, g, { rx: 0.17, name: 'vending-hood' });
  box(1.8, 0.07, 0.05, toon(0x4a5350, { soft: true }), 0, 2.25, 0.56, g);
  // 木托架
  const brk = [];
  for (const bx of [-0.74, 0.74]) {
    gBox(brk, 0.055, 0.06, 1.08, bx, 2.22, -0.06, { rx: 0.17 });
    gBox(brk, 0.055, 0.5, 0.075, bx, 2.04, -0.57);
  }
  mergedMesh(brk, M.woodDark, g);
  // 电源线
  tube([[0.42, 0.28, -0.36], [0.5, 0.12, -0.44], [0.44, 0.03, -0.55]], 0.02, darkMat, g, { seg: 12, radial: 5 });
}

// ====================================================================== 壁灯
function buildWallLamp(parent, x, y, zWall, rotY) {
  const g = new THREE.Group();
  g.position.set(x, y, zWall);
  g.rotation.y = rotY;
  parent.add(g);
  const shadeMat = toon(0x21483a, { side: THREE.DoubleSide });
  const ironMat = toon(0x1e2a28);
  box(0.15, 0.24, 0.045, ironMat, 0, 0, 0.025, g);
  tube([[0, 0.06, 0.05], [0, 0.2, 0.2], [0, 0.2, 0.34], [0, 0.1, 0.43]], 0.026, ironMat, g, { seg: 14, radial: 6 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.22, 0.16, 16, 1, true), shadeMat);
  shade.position.set(0, 0.02, 0.43);
  g.add(shade);
  box(0.11, 0.04, 0.11, ironMat, 0, 0.105, 0.43, g);
  const bulb = sphere(0.065, new THREE.MeshBasicMaterial({ color: 0xfff0c2, toneMapped: false }), 0, -0.025, 0.43, g);
  bulb.userData.noOutline = true;
  addGlow(g, 0, -0.025, 0.44, 0.95, 0xffd08a, 0.5);
  // 灯罩内白瓷反光
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.21, 0.155, 16, 1, true), new THREE.MeshBasicMaterial({
    color: 0xfff4d6, side: THREE.BackSide, transparent: true, opacity: 0.55, depthWrite: false,
  }));
  inner.position.set(0, 0.018, 0.43);
  inner.userData.noOutline = true;
  g.add(inner);
  return g;
}
