// 两艘白色小型渔船：船体、小驾驶舱、桅杆/小旗、渔网、鱼箱与护舷，以及连到右岸壁系船柱的缆绳。
import * as THREE from 'three';
import { canvasTexture, rng, TAU, clamp, smoothstep, cable } from '../core/utils.js';
import { QUAY_EDGE } from '../core/constants.js';
import * as K from './vessels-kit.js';

const SEA = -1.8;
const { Batch, slabGeo, loftHullGeo, bandGeo, planShape, cosStations, textPlane, quadGeo } = K;

function place(geo, x = 0, y = 0, z = 0, r = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r.rx || 0, r.ry || 0, r.rz || 0, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(r.sx ?? 1, r.sy ?? 1, r.sz ?? 1));
  geo.applyMatrix4(m);
  return geo;
}
function planeAt(w, h, x, y, z, ry = 0, rx = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  return place(g, x, y, z, { ry, rx });
}

function makeWindowTex() {
  return canvasTexture(256, 160, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#204b62');
    bg.addColorStop(0.55, '#143649');
    bg.addColorStop(1, '#0c2433');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 斜向反光
    g.fillStyle = 'rgba(190,235,255,0.20)';
    g.beginPath();
    g.moveTo(18, 0);
    g.lineTo(76, 0);
    g.lineTo(30, h);
    g.lineTo(-10, h);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(190,235,255,0.10)';
    g.beginPath();
    g.moveTo(94, 0);
    g.lineTo(116, 0);
    g.lineTo(70, h);
    g.lineTo(48, h);
    g.closePath();
    g.fill();
    // 驾驶台剪影
    g.fillStyle = 'rgba(8,22,32,0.78)';
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, h - 36);
    g.lineTo(82, h - 40);
    g.lineTo(96, h - 22);
    g.lineTo(w, h - 20);
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    // 小舱内暖灯
    const lg = g.createRadialGradient(196, 52, 0, 196, 52, 34);
    lg.addColorStop(0, 'rgba(255,222,150,0.95)');
    lg.addColorStop(0.4, 'rgba(255,200,110,0.4)');
    lg.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = lg;
    g.fillRect(156, 12, 80, 80);
    g.fillStyle = '#ffe4a8';
    g.beginPath();
    g.arc(196, 52, 4.5, 0, TAU);
    g.fill();
    // 下半暗影
    g.fillStyle = 'rgba(5,16,24,0.28)';
    g.fillRect(0, h - 14, w, 14);
  });
}

export function buildBoats(ctx, assets, BOAT_SPECS) {
  const { M, tex } = assets;
  const group = new THREE.Group();
  group.name = 'fishing-boats';
  const ropeGroup = new THREE.Group();
  ropeGroup.name = 'fishing-boat-moorings';
  const winTex = makeWindowTex();
  const winMat = new THREE.MeshBasicMaterial({ map: winTex });

  const boats = [];

  BOAT_SPECS.forEach((spec, idx) => {
    const L = spec.length;
    const B = spec.beam;
    const HL = L / 2;
    const HB = B / 2;
    const variant = idx === 0 ? 'blue' : 'red';
    const trim = variant === 'red' ? M.red : M.blue;
    const trimLight = variant === 'red' ? M.orange : M.blueLight;
    const phase = idx * 1.7 + 0.4;

    const moor = new THREE.Group();
    moor.name = `fishing-boat-${idx + 1}`;
    moor.position.set(spec.x, SEA, spec.z);
    moor.rotation.y = Math.PI / 2; // 船首朝 -z
    group.add(moor);
    const body = new THREE.Group();
    body.name = `fishing-boat-${idx + 1}-body`;
    moor.add(body);

    const b = new Batch();
    const glassB = new Batch();
    const fenders = [];

    // ---------- 船体 ----------
    const sb = -0.3 * L;
    const bs = 0.12 * L;
    const halfBeam = (x) => {
      if (x < sb) {
        const u = clamp((sb - x) / (-HL - sb), 0, 1);
        return HB * Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.2)));
      }
      if (x > bs) {
        const u = clamp((x - bs) / (HL - bs), 0, 1);
        return HB * Math.pow(Math.max(0, 1 - Math.pow(u, 1.7)), 0.85);
      }
      return HB;
    };
    const topY = (x) => 0.55 + 0.44 * Math.pow(smoothstep(1.6, HL, x), 1.35) + 0.06 * smoothstep(-3.2, -HL, x);
    const keelY = (x) => -0.98 + 0.38 * Math.pow(Math.max(smoothstep(HL * 0.5, HL, x), smoothstep(-HL * 0.5, -HL, x)), 1.5);
    const wlY = (x) => 0.0 + 0.2 * Math.pow(smoothstep(HL * 0.7, HL, x), 1.9);
    const stations = cosStations(HL, 42);
    const hullGeo = loftHullGeo({
      stations,
      halfBeam,
      keelY,
      wlY,
      topY,
      stripeH: 0.15,
      colors: {
        anti: 0x7f3a31,
        stripe: variant === 'red' ? 0xc23a2e : 0x1c5aa6,
        white: 0xfbfbf6,
      },
      uvRepeat: 1.6,
      yMin: -1.1,
      yMax: 1.1,
    });
    const hullMesh = new THREE.Mesh(hullGeo, M.hull);
    hullMesh.castShadow = true;
    hullMesh.receiveShadow = true;
    body.add(hullMesh);
    // 白色船体上的细浅蓝腰线
    b.add(trimLight, bandGeo({ stations, halfBeam, y0: () => 0.3, y1: () => 0.345, offset: 0.014 }));
    // 舷缘木护条
    b.add(M.woodDark, bandGeo({ stations, halfBeam, y0: (x) => topY(x) - 0.12, y1: (x) => topY(x) - 0.02, offset: 0.045 }));
    // 甲板
    const dStations = cosStations(HL - 0.02, 34);
    const dShape = planShape({ stations: dStations, halfBeam, inset: 0.965 });
    const dGeo = new THREE.ShapeGeometry(dShape, 1);
    dGeo.rotateX(-Math.PI / 2);
    const deckMesh = new THREE.Mesh(dGeo, M.deck);
    deckMesh.position.y = 0.562;
    deckMesh.receiveShadow = true;
    deckMesh.castShadow = false;
    body.add(deckMesh);
    // 舷墙封口
    {
      const pos = [];
      const idxs = [];
      for (const side of [1, -1]) {
        const base = pos.length / 3;
        for (let i = 0; i < stations.length; i++) {
          const x = stations[i];
          const w = halfBeam(x);
          const t = topY(x);
          pos.push(x, t + 0.008, side * (w + 0.01), x, t + 0.008, side * (w - 0.075), x, 0.5, side * (w - 0.075));
        }
        for (let i = 0; i < stations.length - 1; i++) {
          for (let j = 0; j < 2; j++) {
            const a = base + i * 3 + j;
            const bb = base + (i + 1) * 3 + j;
            const c = bb + 1;
            const d = a + 1;
            if (side > 0) idxs.push(a, bb, c, a, c, d);
            else idxs.push(a, c, bb, a, d, c);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idxs);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, M.whiteDS);
      m.castShadow = true;
      m.receiveShadow = true;
      body.add(m);
    }

    // 船名与船籍港（两舷，中段平行区域）
    const nameTex = variant === 'red' ? tex.boatName2 : tex.boatName1;
    for (const side of [1, -1]) {
      textPlane(body, nameTex, 2.0, 0.375, -1.15, 0.34, side * (HB + 0.03), {
        transparent: true,
        rotY: side > 0 ? 0 : Math.PI,
      });
      textPlane(body, tex.homePortTex, 0.6, 0.19, 0.62, 0.34, side * (HB + 0.03), {
        transparent: true,
        rotY: side > 0 ? 0 : Math.PI,
      });
    }

    // ---------- 驾驶舱 ----------
    const cabX0 = 0.25;
    const cabX1 = 2.35;
    const cabW = cabX1 - cabX0;
    const cabCx = (cabX0 + cabX1) / 2;
    const cabBase = 0.55;
    const cabTop = 1.95;
    const cabHalf = 0.93;
    b.box(M.white, cabW, cabTop - cabBase, cabHalf * 2, cabCx, (cabBase + cabTop) / 2, 0);
    // 外墙腰线
    b.box(trim, cabW + 0.02, 0.1, 0.03, cabCx, 0.74, cabHalf + 0.012);
    b.box(trim, cabW + 0.02, 0.1, 0.03, cabCx, 0.74, -(cabHalf + 0.012));
    b.box(trim, 0.03, 0.1, cabHalf * 2 + 0.02, cabX1 + 0.012, 0.74, 0);
    b.box(trim, 0.03, 0.1, cabHalf * 2 + 0.02, cabX0 - 0.012, 0.74, 0);
    // 侧窗（+z 与 -z）+ 窗框
    const sidePanes = [
      [0.42, 1.2],
      [1.36, 2.12],
    ];
    const wy0 = 1.2;
    const wy1 = 1.75;
    for (const side of [1, -1]) {
      const zf = side * (cabHalf + 0.006);
      for (const [a, c] of sidePanes) {
        textPlane(body, null, c - a, wy1 - wy0, (a + c) / 2, (wy0 + wy1) / 2, zf, {
          mat: winMat,
          transparent: false,
          rotY: side > 0 ? 0 : Math.PI,
        });
      }
      // 白框
      b.box(M.white, 1.84, 0.055, 0.06, 1.27, wy1 + 0.035, side * (cabHalf + 0.02));
      b.box(M.white, 1.84, 0.055, 0.06, 1.27, wy0 - 0.035, side * (cabHalf + 0.02));
      for (const x of [0.375, 1.28, 2.165]) b.box(M.white, 0.055, 0.66, 0.06, x, 1.475, side * (cabHalf + 0.02));
    }
    // 前挡风窗（+x 面）
    {
      const xf = cabX1 + 0.007;
      for (const zc of [-0.44, 0.44]) {
        textPlane(body, null, 0.72, 0.56, xf, 1.48, zc, { mat: winMat, transparent: false, rotY: Math.PI / 2 });
      }
      b.box(M.white, 0.06, 0.055, 1.84, cabX1 + 0.022, 1.79, 0);
      b.box(M.white, 0.06, 0.055, 1.84, cabX1 + 0.022, 1.17, 0);
      for (const z of [-0.86, 0, 0.86]) b.box(M.white, 0.06, 0.66, 0.055, cabX1 + 0.022, 1.48, z);
    }
    // 后壁：小门与小圆窗
    b.box(M.offWhite, 0.035, 1.2, 0.56, cabX0 - 0.012, 1.15, 0.32);
    b.box(M.steel, 0.05, 0.035, 0.12, cabX0 - 0.035, 1.12, 0.1);
    textPlane(body, null, 0.32, 0.32, cabX0 - 0.008, 1.46, -0.5, { mat: winMat, transparent: false, rotY: -Math.PI / 2 });
    b.torus(M.white, 0.2, 0.035, cabX0 - 0.02, 1.46, -0.5, { ry: Math.PI / 2, ts: 16, rs: 6 });
    // 驾驶舱顶棚
    b.add(M.white, place(slabGeo(cabW + 0.42, cabHalf * 2 + 0.4, 0.1, 0.16), cabCx + 0.02, 2.0, 0));
    b.box(trim, cabW + 0.3, 0.055, 0.03, cabCx + 0.02, 2.0, cabHalf + 0.2);
    b.box(trim, cabW + 0.3, 0.055, 0.03, cabCx + 0.02, 2.0, -(cabHalf + 0.2));

    // ---------- 桅杆、天线、小旗、灯 ----------
    const mastX = 1.0;
    b.cyl(M.white, 0.04, 0.055, 1.85, 8, mastX, 2.08 + 0.925, 0);
    b.add(M.white, place(new THREE.CylinderGeometry(0.024, 0.024, 1.5, 6), mastX, 3.42, 0, { rx: Math.PI / 2 }));
    b.add(M.white, place(K.rodGeo([mastX, 2.8, 0], [mastX, 3.42, 0.62], 0.02, 5), 0, 0, 0));
    b.add(M.white, place(K.rodGeo([mastX, 2.8, 0], [mastX, 3.42, -0.62], 0.02, 5), 0, 0, 0));
    b.add(M.steel, place(K.rodGeo([mastX, 4.0, 0], [mastX - 0.08, 5.05, 0], 0.014, 5), 0, 0, 0));
    b.add(M.steel, place(K.rodGeo([mastX, 4.0, 0], [mastX + 0.25, 4.42, 0.1], 0.012, 5), 0, 0, 0));
    b.sphere(M.bulbWarm, 0.045, mastX, 4.06, 0, 8, 6);
    // 探照灯
    b.cyl(M.steel, 0.09, 0.09, 0.22, 10, 1.95, 2.26, 0.3, { rz: Math.PI / 2 });
    b.cyl(M.dark, 0.06, 0.07, 0.16, 8, 1.95, 2.12, 0.3);
    // 小旗（随风轻摆）
    const flagG = new THREE.Group();
    flagG.position.set(mastX, 3.78, 0.0);
    textPlane(flagG, variant === 'red' ? tex.flagHitoTex : tex.flagHinodeTex, 0.56, 0.37, -0.29, -0.02, 0.01, {
      transparent: false,
      doubleSide: true,
    });
    body.add(flagG);

    // 救生筏筒（顶棚后侧）
    b.cyl(M.white, 0.15, 0.15, 0.62, 12, 1.6, 2.2, -0.6, { rz: Math.PI / 2 });
    b.torus(M.blue, 0.155, 0.02, 1.45, 2.2, -0.6, { ry: Math.PI / 2, ts: 14, rs: 5 });
    b.torus(M.blue, 0.155, 0.02, 1.75, 2.2, -0.6, { ry: Math.PI / 2, ts: 14, rs: 5 });

    // ---------- 甲板渔具 ----------
    const crate = (cx, cyBase, cz, mat, ry = 0, label = null) => {
      b.box(mat, 0.66, 0.34, 0.46, cx, cyBase + 0.17, cz, { ry });
      b.box(mat, 0.7, 0.045, 0.5, cx, cyBase + 0.345, cz, { ry });
      if (label) {
        const w = 0.56;
        const h = 0.3;
        textPlane(body, label, w, h, cx + Math.sin(ry) * 0.234, cyBase + 0.175, cz + Math.cos(ry) * 0.234, {
          transparent: false,
          rotY: ry,
        });
      }
    };
    if (idx === 0) {
      crate(-0.5, 0.57, 0.62, M.blueLight, 0.06, tex.crateTexA);
      crate(-1.25, 0.57, 0.55, M.blueLight, -0.04);
      crate(-0.82, 0.925, 0.6, M.offWhite, 0.12, tex.crateTexB);
      crate(-1.7, 0.57, -0.55, M.offWhite, 0.2, tex.crateTexB);
      crate(-1.05, 0.57, -0.62, M.blueLight, -0.08);
      crate(-1.4, 0.925, -0.58, M.blueLight, 0.1);
      crate(-0.15, 0.57, -0.78, M.offWhite, -0.12);
    } else {
      crate(-0.55, 0.57, 0.6, M.offWhite, 0.08, tex.crateTexB);
      crate(-1.3, 0.57, 0.56, M.blueLight, 0.02, tex.crateTexA);
      crate(-0.95, 0.925, 0.58, M.blueLight, -0.08);
      crate(-1.65, 0.57, -0.5, M.blueLight, 0.1);
      crate(-2.0, 0.57, 0.45, M.offWhite, 0.26);
      crate(-1.05, 0.57, -0.68, M.blueLight, 0.02);
    }

    // 渔网堆与浮子
    {
      const n1 = new THREE.SphereGeometry(0.8, 12, 8);
      n1.scale(1.1, 0.38, 0.88);
      n1.translate(-2.75, 0.64, 0.12);
      b.add(M.net, n1);
      const n2 = new THREE.SphereGeometry(0.48, 10, 7);
      n2.scale(1.0, 0.5, 0.9);
      n2.translate(-3.65, 0.66, -0.55);
      b.add(M.netDark, n2);
      b.torus(M.netDark, 0.46, 0.11, -2.6, 0.82, 0.1, { rx: Math.PI / 2 + 0.2, ts: 16, rs: 6 });
      b.torus(M.net, 0.38, 0.1, -2.95, 0.92, -0.05, { rx: Math.PI / 2 - 0.15, ts: 16, rs: 6 });
      const r = rng(idx * 17 + 5);
      for (let k = 0; k < 9; k++) {
        const a = r() * TAU;
        const rr = 0.15 + r() * 0.55;
        const fx = -2.75 + Math.cos(a) * rr;
        const fz = 0.12 + Math.sin(a) * rr * 0.8;
        b.sphere(k % 2 ? M.orange : M.yellow, 0.075, fx, 0.95 + r() * 0.05, fz, 8, 6);
      }
      // 网上小浮标绳
      b.add(M.rope, place(K.rodGeo([-3.4, 0.72, 0.6], [-2.0, 0.78, 0.75], 0.02, 5), 0, 0, 0));
    }
    // 缆绳盘（船艉）
    for (let k = 0; k < 3; k++) {
      b.torus(M.rope, 0.27, 0.05, -HL + 0.95, 0.6 + k * 0.075, 0.62, { rx: Math.PI / 2, ts: 16, rs: 6 });
    }
    for (let k = 0; k < 2; k++) {
      b.torus(M.rope, 0.22, 0.045, -HL + 1.5, 0.6 + k * 0.075, -0.72, { rx: Math.PI / 2, ts: 16, rs: 6 });
    }
    // 船艉起网滚筒
    b.cyl(M.steel, 0.12, 0.12, 1.5, 12, -HL + 0.28, 0.78, 0, { rx: Math.PI / 2 });
    b.box(M.iron, 0.14, 0.42, 0.1, -HL + 0.28, 0.7, 0.82);
    b.box(M.iron, 0.14, 0.42, 0.1, -HL + 0.28, 0.7, -0.82);
    // 绞网机
    b.box(M.dark, 0.5, 0.3, 0.5, -2.15, 0.7, -0.72);
    b.cyl(M.steel, 0.16, 0.16, 0.42, 12, -2.15, 0.95, -0.72, { rz: Math.PI / 2 });
    // 荧光作业灯杆
    b.add(M.steel, place(K.rodGeo([0.12, 0.56, -0.86], [0.12, 2.95, -0.86], 0.028, 6), 0, 0, 0));
    b.box(M.steel, 0.6, 0.08, 0.16, 0.36, 2.95, -0.86);
    b.box(M.bulbCool, 0.52, 0.06, 0.1, 0.36, 2.89, -0.86);
    // 艏甲板舱盖
    b.box(M.offWhite, 0.86, 0.16, 0.86, 3.3, 0.64, 0);
    b.box(M.steel, 0.9, 0.04, 0.08, 3.3, 0.74, 0);
    b.box(M.iron, 0.1, 0.05, 0.1, 3.3, 0.75, 0);

    // 系缆桩（船首/船艉/舷侧）
    const cleat = (x, y, z, alongZ = false) => {
      b.box(M.iron, 0.16, 0.04, 0.16, x, y + 0.02, z);
      b.add(M.iron, place(K.rodGeo([x - (alongZ ? 0 : 0.15), y + 0.1, z - (alongZ ? 0.15 : 0)], [x + (alongZ ? 0 : 0.15), y + 0.1, z + (alongZ ? 0.15 : 0)], 0.045, 6), 0, 0, 0));
      b.cyl(M.iron, 0.04, 0.05, 0.1, 6, x, y + 0.05, z);
    };
    cleat(Math.min(4.0, HL * 0.74), topY(Math.min(4.0, HL * 0.74)) - 0.02, -0.52);
    cleat(Math.min(4.0, HL * 0.74), topY(Math.min(4.0, HL * 0.74)) - 0.02, 0.52);
    cleat(-HL + 0.55, topY(-HL + 0.55) - 0.02, -0.55, true);
    cleat(-HL + 0.55, topY(-HL + 0.55) - 0.02, 0.55, true);
    cleat(-0.2, 0.6, 1.72, true);

    // 船首/船侧栏杆
    {
      const xsR = [2.75, 3.55, 4.25, 4.85, HL - 0.25];
      for (const side of [1, -1]) {
        let prev = null;
        for (const x of xsR) {
          const zz = side * (halfBeam(x) - 0.06);
          const yb = topY(x) - 0.02;
          b.add(M.white, place(K.rodGeo([x, yb, zz], [x, yb + 0.52, zz], 0.022, 5), 0, 0, 0));
          if (prev) {
            b.add(M.white, place(K.rodGeo([prev.x, prev.y + 0.52, prev.z], [x, yb + 0.52, zz], 0.026, 5), 0, 0, 0));
            b.add(M.white, place(K.rodGeo([prev.x, prev.y + 0.27, prev.z], [x, yb + 0.27, zz], 0.018, 5), 0, 0, 0));
          }
          prev = { x, y: yb, z: zz };
        }
      }
      // 船艏汇合
      const zt = halfBeam(HL - 0.25) - 0.06;
      b.add(M.white, place(K.rodGeo([HL - 0.25, topY(HL - 0.25) + 0.5, zt], [HL - 0.25, topY(HL - 0.25) + 0.5, -zt], 0.026, 5), 0, 0, 0));
      // 两舷后段低栏
      for (const side of [1, -1]) {
        let prev = null;
        for (let x = -HL + 0.7; x <= 0.15; x += 1.1) {
          const zz = side * (halfBeam(x) - 0.06);
          const yb = topY(x) - 0.03;
          b.add(M.white, place(K.rodGeo([x, yb, zz], [x, yb + 0.46, zz], 0.022, 5), 0, 0, 0));
          if (prev) b.add(M.white, place(K.rodGeo([prev.x, prev.y + 0.46, prev.z], [x, yb + 0.46, zz], 0.026, 5), 0, 0, 0));
          prev = { x, y: yb, z: zz };
        }
      }
    }

    // 救生圈（两舷栏杆上）
    const lifeRing = (x, y, z, ry = 0, R = 0.27, tube = 0.075) => {
      b.torus(M.lifeOrange, R, tube, x, y, z, { ry, ts: 18, rs: 7 });
      for (let k = 0; k < 4; k++) {
        b.add(M.white, place(new THREE.TorusGeometry(R, tube + 0.01, 5, 5, 0.45), x, y, z, { ry, rz: 0.4 + (k * Math.PI) / 2 }));
      }
    };
    lifeRing(-0.35, 0.98, HB + 0.11, 0, 0.27, 0.075);
    lifeRing(-1.55, 0.98, -(HB + 0.11), 0, 0.27, 0.075);

    // 轮胎护舷（-z 靠码头一侧，动画轻摆）
    const addFender = (x, R = 0.24, tube = 0.095) => {
      const g = new THREE.Group();
      g.position.set(x, 0.92, -(halfBeam(x) + 0.07));
      const fb = new Batch();
      fb.cyl(M.rope, 0.024, 0.024, 0.22, 6, 0, -0.11, -0.05);
      const cy = -(0.22 + R + tube);
      fb.torus(M.rubber, R, tube, 0, cy, -0.14, { rs: 7, ts: 18 });
      fb.flush(g);
      body.add(g);
      fenders.push({ group: g, phase: x * 0.9 + idx });
    };
    addFender(-3.0);
    addFender(-0.1);
    addFender(2.9);

    // 合并静态件
    b.flush(body).forEach((m) => (m.name = m.name || `boat-${idx + 1}-parts`));
    const gm = glassB.flush(body, { cast: false, receive: false, noOutline: true });
    gm.forEach((m) => (m.renderOrder = 6));

    boats.push({ moor, body, fenders, flagG, phase });

    // ---------- 系泊缆绳（世界坐标，连到右岸壁系船柱） ----------
    const toWorld = (lx, ly, lz) => [spec.x + lz, SEA + ly, spec.z - lx];
    const bollards = QUAY_EDGE.rightBollardsZ;
    const bollX = 32.18;
    const bollY = 0.46;
    let sternTarget, bowTarget;
    if (idx === 0) {
      sternTarget = [bollX, bollY, bollards[0]];
      bowTarget = [bollX, bollY, bollards[1]];
    } else {
      sternTarget = [bollX, bollY, bollards[1]];
      bowTarget = [bollX, bollY, bollards[2]];
    }
    const sternCleat = toWorld(-HL + 0.55, topY(-HL + 0.55) + 0.14, -0.55);
    const bowCleat = toWorld(Math.min(4.0, HL * 0.74), topY(Math.min(4.0, HL * 0.74)) + 0.14, -0.52);
    const r1 = cable(sternCleat, sternTarget, 0.55, 0.038, M.rope, ropeGroup, { n: 14, seg: 24, radial: 5 });
    const r2 = cable(bowCleat, bowTarget, 0.62, 0.038, M.rope, ropeGroup, { n: 14, seg: 24, radial: 5 });
    r1.castShadow = r2.castShadow = true;
    // 缆绳在系船柱上的绕圈
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 14), M.rope);
    ringM.position.set(bollX - 0.02, bollY - 0.04, sternTarget[2] + (idx === 0 ? 0.12 : -0.1));
    ringM.rotation.x = Math.PI / 2;
    ringM.castShadow = true;
    ropeGroup.add(ringM);
  });

  function update(t) {
    for (const bt of boats) {
      bt.moor.rotation.y = Math.PI / 2 + 0.018 * Math.sin(t * 0.42 + bt.phase * 0.7);
      bt.body.position.y = 0.04 * Math.sin(t * 1.15 + bt.phase) + 0.017 * Math.sin(t * 2.05 + bt.phase * 1.6);
      bt.body.rotation.x = 0.022 * Math.sin(t * 1.02 + bt.phase * 0.8) + 0.006 * Math.sin(t * 1.9 + bt.phase);
      bt.body.rotation.z = 0.008 * Math.sin(t * 0.86 + bt.phase + 1.1);
      for (const f of bt.fenders) {
        f.group.rotation.x = -(0.055 * Math.sin(t * 1.3 + f.phase) + 0.025 * Math.sin(t * 2.2 + f.phase * 1.4));
        f.group.rotation.z = 0.035 * Math.sin(t * 0.95 + f.phase);
      }
      if (bt.flagG) {
        bt.flagG.rotation.y = 0.28 * Math.sin(t * 2.7 + bt.phase) + 0.1 * Math.sin(t * 4.6 + bt.phase * 1.3);
        bt.flagG.rotation.z = 0.06 * Math.sin(t * 3.3 + bt.phase);
      }
    }
  }

  return { group, ropeGroup, update, boats };
}
