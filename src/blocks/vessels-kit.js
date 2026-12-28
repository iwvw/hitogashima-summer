// 区块 B 共用工具：船只材质、程序化 canvas 贴图、几何合批与船体放样。
import * as THREE from 'three';
import { toon, basic, GRADIENT_SOFT } from '../core/materials.js';
import {
  canvasTexture,
  xform,
  mergedMesh,
  signTexture,
  rng,
  TAU,
  clamp,
  lerp,
  JP_SANS,
  JP_DISPLAY,
  JP_SERIF,
} from '../core/utils.js';

// ---------- 几何合批：按材质收集几何，最后一次合并成网格 ----------
export class Batch {
  constructor() {
    this.buckets = new Map();
  }
  add(mat, geo) {
    if (!geo) return this;
    if (geo.index) {
      const g2 = geo.toNonIndexed();
      geo.dispose();
      geo = g2;
    }
    for (const k of Object.keys(geo.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
    }
    let arr = this.buckets.get(mat);
    if (!arr) {
      arr = [];
      this.buckets.set(mat, arr);
    }
    arr.push(geo);
    return this;
  }
  box(mat, w, h, d, x = 0, y = 0, z = 0, r = {}) {
    return this.add(mat, xform(new THREE.BoxGeometry(w, h, d), { x, y, z, ...r }));
  }
  cyl(mat, rt, rb, h, seg, x = 0, y = 0, z = 0, r = {}) {
    return this.add(mat, xform(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!r.open), { x, y, z, ...r }));
  }
  sphere(mat, rad, x = 0, y = 0, z = 0, ws = 10, hs = 8, s = {}) {
    return this.add(mat, xform(new THREE.SphereGeometry(rad, ws, hs), { x, y, z, ...s }));
  }
  rod(mat, a, b, radius, seg = 6, radiusB = radius) {
    return this.add(mat, rodGeo(a, b, radius, seg, radiusB));
  }
  torus(mat, R, r, x = 0, y = 0, z = 0, r_ = {}) {
    const g = new THREE.TorusGeometry(R, r, r_.rs || 7, r_.ts || 18, r_.arc || TAU);
    return this.add(mat, xform(g, { x, y, z, rx: r_.rx, ry: r_.ry, rz: r_.rz }));
  }
  flush(parent, opts = {}) {
    const meshes = [];
    for (const [mat, geos] of this.buckets) {
      const m = mergedMesh(geos, mat, parent, opts);
      if (m) meshes.push(m);
    }
    this.buckets.clear();
    return meshes;
  }
}

export function rodGeo(a, b, radius, seg = 6, radiusB = radius) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = Math.max(dir.length(), 0.0001);
  const g = new THREE.CylinderGeometry(radiusB, radius, len, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

// 圆角平板：宽 w（x）、深 d（z）、厚 t（y），中心在原点
export function slabGeo(w, d, t, r = 0.08, bevel = true) {
  const hw = w / 2;
  const hh = d / 2;
  const rr = Math.min(r, hw, hh);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + rr, -hh);
  shape.lineTo(hw - rr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  shape.lineTo(hw, hh - rr);
  shape.quadraticCurveTo(hw, hh, hw - rr, hh);
  shape.lineTo(-hw + rr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  shape.lineTo(-hw, -hh + rr);
  shape.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  const bs = bevel ? Math.min(r * 0.3, 0.03) : 0;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: t,
    bevelEnabled: bevel,
    bevelThickness: bs,
    bevelSize: bs,
    bevelSegments: 1,
    curveSegments: 4,
  });
  geo.translate(0, 0, -t / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// 四边形面片（a→b→c→d 逆时针），用于倾斜挡风玻璃
export function quadGeo(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return g;
}

// ---------- 放样船体 ----------
// stations: x 采样；halfBeam/keelY/wlY/topY: x→值函数；colors: {anti, stripe, white} 十六进制色
export function loftHullGeo({ stations, halfBeam, keelY, wlY, topY, stripeH = 0.26, colors, uvRepeat = 3, yMin = -4.5, yMax = 2.2 }) {
  const R = 18;
  const pos = [];
  const col = [];
  const uv = [];
  const idx = [];
  const cAnti = new THREE.Color(colors.anti);
  const cStripe = new THREE.Color(colors.stripe);
  const cWhite = new THREE.Color(colors.white);
  const colorOf = (key) => (key === 'anti' ? cAnti : key === 'stripe' ? cStripe : cWhite);
  const n = stations.length;
  for (let i = 0; i < n; i++) {
    const x = stations[i];
    const b = Math.max(halfBeam(x), 0.0005);
    const k = keelY(x);
    const w = wlY(x);
    const t = Math.max(topY(x), w + stripeH + 0.05);
    const right = [
      [0.5 * b, k, 'anti'],
      [0.84 * b, lerp(k, w, 0.42), 'anti'],
      [0.96 * b, lerp(k, w, 0.82), 'anti'],
      [1.0 * b, w - 0.04, 'anti'],
      [1.002 * b, w - 0.04, 'stripe'],
      [1.004 * b, w + stripeH, 'stripe'],
      [1.004 * b, w + stripeH, 'white'],
      [1.004 * b, lerp(w + stripeH, t, 0.55), 'white'],
      [1.004 * b, t, 'white'],
    ];
    const ring = [];
    for (let j = 0; j < 9; j++) ring.push([right[j][0], right[j][1], right[j][2]]);
    for (let j = 8; j >= 0; j--) ring.push([-right[j][0], right[j][1], right[j][2]]);
    const u = (i / (n - 1)) * uvRepeat;
    for (let j = 0; j < R; j++) {
      const [z, y, key] = ring[j];
      pos.push(x, y, z);
      const c = colorOf(key);
      col.push(c.r, c.g, c.b);
      uv.push(u, clamp((y - yMin) / (yMax - yMin), 0, 1));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < R; j++) {
      const j2 = (j + 1) % R;
      const a = i * R + j;
      const b = (i + 1) * R + j;
      const c = (i + 1) * R + j2;
      const d = i * R + j2;
      idx.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 沿船体侧面的窄带（腰线、护舷条）
export function bandGeo({ stations, halfBeam, y0, y1, offset = 0.02 }) {
  const pos = [];
  const idx = [];
  const n = stations.length;
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const x = stations[i];
      const z = side * (halfBeam(x) + offset);
      pos.push(x, y0(x), z, x, y1(x), z);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = base + i * 2;
      const b = base + (i + 1) * 2;
      const c = b + 1;
      const d = a + 1;
      if (side > 0) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 由半宽函数生成平面轮廓（Shape 坐标 y = -z，旋转后得到俯视轮廓）
export function planShape({ stations, halfBeam, inset = 1 }) {
  const shape = new THREE.Shape();
  let first = true;
  for (let i = 0; i < stations.length; i++) {
    const x = stations[i];
    const z = halfBeam(x) * inset;
    if (first) {
      shape.moveTo(x, z);
      first = false;
    } else shape.lineTo(x, z);
  }
  for (let i = stations.length - 1; i >= 0; i--) {
    const x = stations[i];
    const z = halfBeam(x) * inset;
    shape.lineTo(x, -z);
  }
  shape.closePath();
  return shape;
}

// 余弦加密采样，船首艉更密
export function cosStations(halfLen, n = 48) {
  const xs = [];
  for (let i = 0; i < n; i++) xs.push(-halfLen * Math.cos((Math.PI * i) / (n - 1)));
  xs[0] = -halfLen;
  xs[n - 1] = halfLen;
  return xs;
}

// ---------- 文字贴片 ----------
export function textPlane(parent, tex, w, h, x, y, z, opts = {}) {
  const transparent = opts.transparent !== false;
  const mat =
    opts.mat ||
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent,
      opacity: opts.opacity ?? 1,
      toneMapped: opts.toneMapped ?? false,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: opts.depthWrite ?? !transparent,
      alphaTest: transparent ? 0.02 : 0,
    });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  m.castShadow = false;
  m.receiveShadow = opts.receive ?? false;
  m.userData.noOutline = true;
  m.userData.noReflect = true;
  m.renderOrder = opts.renderOrder ?? 4;
  if (parent) parent.add(m);
  return m;
}

// ---------- 贴图绘制工具 ----------
function label(g, text, x, y, size, color, opts = {}) {
  g.font = `${opts.weight || '700'} ${size}px ${opts.font || JP_SANS}`;
  g.textAlign = opts.align || 'center';
  g.textBaseline = opts.baseline || 'middle';
  if (opts.halo) {
    g.lineJoin = 'round';
    g.strokeStyle = opts.halo;
    g.lineWidth = opts.haloW || size * 0.28;
    g.strokeText(text, x, y);
  }
  g.fillStyle = color;
  g.fillText(text, x, y);
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------- 船只材质与贴图 ----------
export function createVesselAssets(ctx) {
  const mats = ctx.mats;

  // 船体漆面：近白底，带钢板接缝、盐渍与少量锈痕
  const hullTex = canvasTexture(
    1024,
    512,
    (g, w, h) => {
      const r = rng(71);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.55, '#fbfbf6');
      gr.addColorStop(1, '#eef1ee');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      // 钢板横向接缝
      for (const y of [86, 190, 300, 404]) {
        g.fillStyle = 'rgba(70,96,128,0.20)';
        g.fillRect(0, y, w, 2.5);
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.fillRect(0, y + 2.5, w, 1.6);
        for (let x = 12; x < w; x += 26) {
          g.fillStyle = 'rgba(70,96,128,0.14)';
          g.beginPath();
          g.arc(x, y + 9, 1.8, 0, TAU);
          g.fill();
        }
      }
      for (const x of [140, 500, 860]) {
        g.fillStyle = 'rgba(70,96,128,0.13)';
        g.fillRect(x, 0, 2, h);
      }
      // 盐渍流痕
      for (let i = 0; i < 34; i++) {
        const x = r() * w;
        const y0 = r() * h * 0.5;
        const len = 50 + r() * 170;
        const lg = g.createLinearGradient(0, y0, 0, y0 + len);
        const dark = r() > 0.5;
        lg.addColorStop(0, dark ? `rgba(92,116,140,${0.05 + r() * 0.08})` : `rgba(255,255,255,${0.2 + r() * 0.2})`);
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = lg;
        g.fillRect(x, y0, 2 + r() * 6, len);
      }
      // 锈迹（贴近水线）
      for (let i = 0; i < 16; i++) {
        const x = r() * w;
        const y = 340 + r() * 140;
        const rad = 5 + r() * 14;
        const rg = g.createRadialGradient(x, y, 0, x, y, rad * 2.2);
        rg.addColorStop(0, `rgba(168,92,52,${0.14 + r() * 0.14})`);
        rg.addColorStop(1, 'rgba(168,92,52,0)');
        g.fillStyle = rg;
        g.fillRect(x - rad * 2.2, y - rad * 2.2, rad * 4.4, rad * 4.4);
        g.fillStyle = `rgba(150,78,44,${0.12 + r() * 0.1})`;
        g.fillRect(x, y, 2.5, 18 + r() * 42);
      }
      // 细划痕
      g.lineCap = 'round';
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(80,100,120,${0.05 + r() * 0.07})`;
        g.lineWidth = 0.8 + r() * 1.2;
        const x = r() * w;
        const y = r() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 10);
        g.stroke();
      }
    },
    { repeat: [1, 1] }
  );
  hullTex.wrapT = THREE.ClampToEdgeWrapping;

  const deckTex = canvasTexture(
    512,
    512,
    (g, w, h) => {
      const r = rng(97);
      g.fillStyle = '#c8d3ce';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const x = r() * w;
        const y = r() * h;
        const rad = 40 + r() * 90;
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(70,92,96,0.10)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      // 防滑颗粒
      for (let i = 0; i < 5200; i++) {
        const v = r() > 0.5 ? '255,255,255' : '72,92,96';
        g.fillStyle = `rgba(${v},${0.05 + r() * 0.08})`;
        g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
      }
      // 甲板分缝
      g.strokeStyle = 'rgba(86,108,112,0.35)';
      g.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        g.beginPath();
        g.moveTo(i * (w / 4), 0);
        g.lineTo(i * (w / 4), h);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i * (h / 4));
        g.lineTo(w, i * (h / 4));
        g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 1.4;
      for (let i = 0; i <= 4; i++) {
        g.beginPath();
        g.moveTo(i * (w / 4) + 2.5, 0);
        g.lineTo(i * (w / 4) + 2.5, h);
        g.stroke();
      }
    },
    { repeat: [0.24, 0.24] }
  );

  // 客舱地板：浅色木纹乙烯基 + 细颗粒
  const cabinFloorTex = canvasTexture(
    512,
    512,
    (g, w, h) => {
      const r = rng(131);
      g.fillStyle = '#d9c49d';
      g.fillRect(0, 0, w, h);
      const planks = 8;
      const pw = w / planks;
      for (let i = 0; i < planks; i++) {
        const shade = (r() - 0.5) * 20;
        g.fillStyle = shade > 0 ? `rgba(255,240,210,${shade / 120})` : `rgba(90,64,36,${-shade / 120})`;
        g.fillRect(i * pw, 0, pw, h);
        g.fillStyle = 'rgba(96,72,44,0.42)';
        g.fillRect(i * pw - 1.2, 0, 2.4, h);
        // 木纹
        for (let k = 0; k < 9; k++) {
          g.strokeStyle = `rgba(${r() > 0.5 ? '255,238,205' : '120,90,55'},${0.05 + r() * 0.08})`;
          g.lineWidth = 1 + r() * 1.4;
          const x = i * pw + 6 + r() * (pw - 12);
          g.beginPath();
          g.moveTo(x, 0);
          g.bezierCurveTo(x + (r() - 0.5) * 12, h * 0.33, x + (r() - 0.5) * 12, h * 0.66, x + (r() - 0.5) * 8, h);
          g.stroke();
        }
        // 横向短接缝
        for (let k = 0; k < 2; k++) {
          const y = r() * h;
          g.fillStyle = 'rgba(96,72,44,0.3)';
          g.fillRect(i * pw, y, pw, 2);
        }
      }
      for (let i = 0; i < 3800; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,250,235' : '110,86,55'},${0.04 + r() * 0.06})`;
        g.fillRect(r() * w, r() * h, 1.5, 1.5);
      }
    },
    { repeat: [5, 3] }
  );

  // 绒布面料（乘以颜色）
  const fabricTex = canvasTexture(
    256,
    256,
    (g, w, h) => {
      const r = rng(151);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const v = r() > 0.5 ? '255,255,255' : '60,70,80';
        g.fillStyle = `rgba(${v},${0.04 + r() * 0.08})`;
        g.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6);
      }
      g.strokeStyle = 'rgba(70,80,95,0.06)';
      g.lineWidth = 1;
      for (let i = 0; i < w; i += 6) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 10, h);
        g.stroke();
      }
    },
    { repeat: [2, 2] }
  );

  // 窗帘布纹
  const curtainTex = canvasTexture(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#e9d8b8');
    gr.addColorStop(0.18, '#fff4dc');
    gr.addColorStop(0.36, '#e4d1ae');
    gr.addColorStop(0.52, '#fff6e2');
    gr.addColorStop(0.7, '#e2cfab');
    gr.addColorStop(0.86, '#fdf0d6');
    gr.addColorStop(1, '#dcc8a3');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(150,120,80,0.14)';
    for (let i = 0; i < 6; i++) g.fillRect(0, 22 + i * 42, w, 3);
  });

  // 蓝白条纹遮阳篷
  const awningTex = canvasTexture(
    512,
    256,
    (g, w, h) => {
      const stripes = 10;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 ? '#f6f7f2' : '#2d7fc4';
        g.fillRect((i * w) / stripes, 0, w / stripes + 1, h);
      }
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(255,255,255,0.18)');
      gr.addColorStop(1, 'rgba(20,40,80,0.14)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    { repeat: [1, 1] }
  );

  // 雷达屏
  const radarTex = canvasTexture(512, 384, (g, w, h) => {
    g.fillStyle = '#04211c';
    g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(20,90,80,0.25)');
    gr.addColorStop(1, 'rgba(2,16,14,0.4)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const cx = 186,
      cy = 192,
      R = 162;
    const bg = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    bg.addColorStop(0, '#0c4a3c');
    bg.addColorStop(0.7, '#073327');
    bg.addColorStop(1, '#04211c');
    g.fillStyle = bg;
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.fill();
    // 扫描余辉
    g.save();
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, R, -1.0, -0.32);
    g.closePath();
    g.clip();
    const sg = g.createRadialGradient(cx, cy, 10, cx, cy, R);
    sg.addColorStop(0, 'rgba(120,255,220,0.08)');
    sg.addColorStop(1, 'rgba(120,255,220,0.62)');
    g.fillStyle = sg;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.restore();
    // 扫描线
    g.strokeStyle = 'rgba(160,255,225,0.95)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(-0.32) * R, cy + Math.sin(-0.32) * R);
    g.stroke();
    // 同心圆与方位线
    for (let k = 1; k <= 4; k++) {
      g.strokeStyle = k === 4 ? 'rgba(140,255,205,0.9)' : 'rgba(110,235,185,0.6)';
      g.lineWidth = k === 4 ? 3 : 2;
      g.beginPath();
      g.arc(cx, cy, (R * k) / 4, 0, TAU);
      g.stroke();
    }
    g.strokeStyle = 'rgba(110,235,185,0.45)';
    g.lineWidth = 1.6;
    for (let a = 0; a < 12; a++) {
      const ang = (a * Math.PI) / 6;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18);
      g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
      g.stroke();
    }
    for (let a = 0; a < 72; a++) {
      const ang = (a * Math.PI) / 36;
      g.strokeStyle = 'rgba(150,255,215,0.55)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * (R - 10), cy + Math.sin(ang) * (R - 10));
      g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
      g.stroke();
    }
    // 光点
    const blips = [
      [cx + 52, cy - 74, 5.5],
      [cx - 62, cy + 40, 4.5],
      [cx + 84, cy + 22, 4],
      [cx - 30, cy - 96, 3.5],
      [cx - 96, cy - 30, 4],
    ];
    for (const [bx, by, br] of blips) {
      const gg = g.createRadialGradient(bx, by, 0, bx, by, br * 3);
      gg.addColorStop(0, 'rgba(255,240,120,1)');
      gg.addColorStop(0.4, 'rgba(255,220,90,0.5)');
      gg.addColorStop(1, 'rgba(255,220,90,0)');
      g.fillStyle = gg;
      g.beginPath();
      g.arc(bx, by, br * 3, 0, TAU);
      g.fill();
      g.fillStyle = '#fff7b0';
      g.beginPath();
      g.arc(bx, by, br, 0, TAU);
      g.fill();
    }
    // 本船
    g.fillStyle = '#eafff5';
    g.beginPath();
    g.moveTo(cx, cy - 12);
    g.lineTo(cx + 8, cy + 9);
    g.lineTo(cx, cy + 4);
    g.lineTo(cx - 8, cy + 9);
    g.closePath();
    g.fill();
    // 方位字
    label(g, '北', cx, cy - R + 22, 22, '#d8ffee');
    label(g, '南', cx, cy + R - 22, 22, '#d8ffee');
    label(g, '東', cx + R - 22, cy, 22, '#d8ffee');
    label(g, '西', cx - R + 22, cy, 22, '#d8ffee');
    // 右侧数据栏
    g.fillStyle = 'rgba(20,80,66,0.55)';
    g.fillRect(366, 18, 132, 348);
    g.strokeStyle = 'rgba(120,255,205,0.5)';
    g.lineWidth = 2;
    g.strokeRect(366, 18, 132, 348);
    label(g, 'レーダー', 432, 50, 28, '#c8ffe8', { weight: '700' });
    g.fillStyle = 'rgba(120,255,205,0.5)';
    g.fillRect(378, 72, 108, 2);
    label(g, '日都港', 432, 104, 26, '#9ff5d2');
    label(g, '3.2', 418, 152, 40, '#ffe66b', { weight: '700' });
    label(g, '海里', 462, 160, 20, '#ffe66b');
    label(g, '針路', 432, 208, 20, '#8fe3c4');
    label(g, '0 6 5°', 432, 238, 26, '#e8fff5');
    label(g, '船速', 432, 284, 20, '#8fe3c4');
    label(g, '9.8 ノット', 432, 314, 23, '#e8fff5');
    label(g, '日都ヶ島', 432, 348, 19, '#8fe3c4');
  });

  // 鱼探仪屏
  const fishfinderTex = canvasTexture(256, 384, (g, w, h) => {
    g.fillStyle = '#06263f';
    g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 64, 0, 372);
    gr.addColorStop(0, '#0a3d5e');
    gr.addColorStop(0.65, '#0b4a66');
    gr.addColorStop(1, '#062033');
    g.fillStyle = gr;
    g.fillRect(8, 64, 240, 308);
    // 海床回波
    const bottom = (x) => 318 + Math.sin(x * 0.045) * 10 + Math.sin(x * 0.11) * 5;
    g.beginPath();
    g.moveTo(8, 372);
    for (let x = 8; x <= 248; x += 6) g.lineTo(x, bottom(x));
    g.lineTo(248, 372);
    g.closePath();
    g.fillStyle = '#8a2f1a';
    g.fill();
    g.strokeStyle = '#ffb347';
    g.lineWidth = 6;
    g.beginPath();
    for (let x = 8; x <= 248; x += 6) {
      const y = bottom(x);
      if (x === 8) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.strokeStyle = '#ffe66b';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 8; x <= 248; x += 6) {
      const y = bottom(x) - 5;
      if (x === 8) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    // 鱼群弧
    const fish = [
      [70, 170, 16],
      [104, 184, 12],
      [150, 150, 18],
      [178, 164, 13],
      [96, 236, 15],
      [128, 248, 11],
      [190, 226, 12],
      [60, 262, 10],
    ];
    for (const [fx, fy, fr] of fish) {
      g.fillStyle = 'rgba(255,120,60,0.35)';
      g.beginPath();
      g.arc(fx, fy, fr * 1.6, 0, TAU);
      g.fill();
      g.fillStyle = '#ff8a3c';
      g.beginPath();
      g.arc(fx, fy, fr, Math.PI * 0.1, Math.PI * 0.9);
      g.arc(fx, fy + fr * 0.45, fr * 0.86, Math.PI * 0.9, Math.PI * 0.1, true);
      g.fill();
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.arc(fx, fy + fr * 0.3, fr * 0.42, Math.PI * 0.1, Math.PI * 0.9);
      g.fill();
    }
    // 刻度
    g.strokeStyle = 'rgba(150,220,255,0.35)';
    g.lineWidth = 1.4;
    for (let i = 0; i <= 4; i++) {
      const y = 64 + (i * 308) / 4;
      g.beginPath();
      g.moveTo(8, y);
      g.lineTo(248, y);
      g.stroke();
      label(g, String(i * 10), 22, y + 12, 15, '#a8dcff', { align: 'left', weight: '600' });
    }
    label(g, '魚探', 16, 32, 34, '#d8f6ff', { align: 'left' });
    label(g, '水深 24m', 244, 34, 24, '#ffe66b', { align: 'right' });
  });

  // 日都島マップ
  const mapTex = canvasTexture(768, 512, (g, w, h) => {
    g.fillStyle = '#f8f1dc';
    g.fillRect(0, 0, w, h);
    // 海
    g.fillStyle = '#bfe6f3';
    g.fillRect(14, 96, w - 28, h - 110);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const x = 30 + ((i * 137) % (w - 90));
      const y = 130 + ((i * 83) % (h - 180));
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 10, y - 6, x + 20, y);
      g.quadraticCurveTo(x + 30, y + 6, x + 40, y);
      g.stroke();
    }
    // 标题条
    g.fillStyle = '#1c4f93';
    g.fillRect(0, 0, w, 88);
    g.fillStyle = '#f3c84b';
    g.fillRect(0, 88, w, 8);
    label(g, '日都島マップ', 34, 46, 56, '#ffffff', { align: 'left', font: JP_DISPLAY });
    label(g, '日都港観光案内', w - 30, 48, 28, '#cfe6ff', { align: 'right' });
    // 岛屿
    g.save();
    g.beginPath();
    g.moveTo(180, 330);
    g.bezierCurveTo(130, 280, 150, 190, 230, 160);
    g.bezierCurveTo(300, 132, 400, 140, 440, 186);
    g.bezierCurveTo(490, 220, 500, 300, 452, 344);
    g.bezierCurveTo(400, 388, 300, 398, 240, 372);
    g.bezierCurveTo(210, 360, 190, 348, 180, 330);
    g.closePath();
    g.fillStyle = '#a8d98a';
    g.fill();
    g.strokeStyle = '#5fa860';
    g.lineWidth = 6;
    g.stroke();
    g.clip();
    // 台地色带
    g.fillStyle = '#8ccb79';
    g.beginPath();
    g.ellipse(330, 250, 130, 82, -0.1, 0, TAU);
    g.fill();
    g.fillStyle = '#76bd6c';
    g.beginPath();
    g.ellipse(322, 232, 82, 50, -0.1, 0, TAU);
    g.fill();
    g.fillStyle = '#e9dba6';
    g.beginPath();
    g.ellipse(300, 388, 120, 30, 0.05, 0, TAU);
    g.fill();
    g.restore();
    // 山与神社
    g.fillStyle = '#4f9a5a';
    g.beginPath();
    g.moveTo(300, 215);
    g.lineTo(334, 172);
    g.lineTo(368, 215);
    g.closePath();
    g.fill();
    g.fillStyle = '#e8472f';
    g.fillRect(328, 176, 12, 3);
    g.fillRect(330, 182, 8, 16);
    g.fillStyle = '#e8472f';
    g.fillRect(330, 200, 8, 22);
    g.fillRect(326, 203, 16, 4);
    label(g, '日都神社', 336, 152, 24, '#173b6b', { halo: '#fff8e4', haloW: 7 });
    // 灯台
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(178, 268);
    g.lineTo(192, 268);
    g.lineTo(196, 238);
    g.lineTo(174, 238);
    g.closePath();
    g.fill();
    g.fillStyle = '#e8472f';
    g.fillRect(173, 250, 24, 8);
    label(g, '灯台', 150, 226, 24, '#173b6b', { halo: '#fff8e4', haloW: 7 });
    // 海水浴场
    g.fillStyle = '#f26a2b';
    g.beginPath();
    g.arc(430, 318, 15, Math.PI, 0);
    g.fill();
    g.fillRect(429, 318, 2, 22);
    label(g, '海水浴場', 420, 356, 24, '#173b6b', { halo: '#fff8e4', haloW: 7 });
    // 港口与渡轮航线
    g.fillStyle = '#f3c84b';
    g.fillRect(214, 352, 74, 24);
    label(g, '日都港', 250, 392, 28, '#173b6b', { halo: '#fff8e4', haloW: 8 });
    g.fillStyle = '#e23c2e';
    g.beginPath();
    g.arc(250, 350, 10, 0, TAU);
    g.fill();
    label(g, '現在地', 250, 322, 22, '#c62b22', { halo: '#ffffff', haloW: 6 });
    g.strokeStyle = '#e23c2e';
    g.lineWidth = 5;
    g.setLineDash([12, 9]);
    g.beginPath();
    g.moveTo(262, 360);
    g.quadraticCurveTo(420, 420, 560, 470);
    g.stroke();
    g.setLineDash([]);
    label(g, '加太へ 55分', 610, 462, 24, '#c62b22', { halo: '#ffffff', haloW: 6 });
    // 洋食店
    g.fillStyle = '#8a4a2c';
    g.fillRect(366, 286, 30, 22);
    g.fillStyle = '#c8302a';
    g.fillRect(362, 280, 38, 8);
    label(g, '洋食コフネ', 430, 282, 22, '#173b6b', { halo: '#fff8e4', haloW: 6 });
    // 指北针
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(700, 152, 34, 0, TAU);
    g.fill();
    g.strokeStyle = '#1c4f93';
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = '#e23c2e';
    g.beginPath();
    g.moveTo(700, 124);
    g.lineTo(712, 158);
    g.lineTo(700, 150);
    g.lineTo(688, 158);
    g.closePath();
    g.fill();
    label(g, '北', 700, 172, 20, '#1c4f93');
    // 比例尺
    g.fillStyle = '#173b6b';
    g.fillRect(36, 470, 120, 8);
    g.fillStyle = '#ffffff';
    g.fillRect(36, 470, 40, 8);
    g.fillRect(96, 470, 40, 8);
    label(g, '0', 36, 458, 18, '#173b6b');
    label(g, '1km', 156, 458, 18, '#173b6b');
  });

  // 夏祭り海报
  const posterTex = canvasTexture(512, 720, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1846');
    bg.addColorStop(0.45, '#2a2a78');
    bg.addColorStop(0.78, '#6b3a78');
    bg.addColorStop(1, '#2a2558');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const r = rng(303);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
      g.beginPath();
      g.arc(r() * w, r() * 360, 1 + r() * 2.2, 0, TAU);
      g.fill();
    }
    const burst = (cx, cy, R, col, n = 30) => {
      g.strokeStyle = col;
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.1;
        const r1 = R * (0.35 + r() * 0.2);
        const r2 = R * (0.75 + r() * 0.25);
        g.lineWidth = 3.2;
        g.globalAlpha = 0.9;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        g.stroke();
        g.fillStyle = col;
        g.beginPath();
        g.arc(cx + Math.cos(a) * (r2 + 8), cy + Math.sin(a) * (r2 + 8), 4, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
      const gg = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5);
      gg.addColorStop(0, col);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.25;
      g.fillStyle = gg;
      g.beginPath();
      g.arc(cx, cy, R * 0.5, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    };
    burst(108, 108, 78, '#ffd166');
    burst(400, 150, 86, '#ff7b8a');
    burst(300, 70, 52, '#7be3ff');
    burst(150, 236, 48, '#b6ff9c');
    burst(430, 290, 44, '#ffb347');
    // 主标题
    g.save();
    g.translate(w / 2, 330);
    g.rotate(-0.06);
    g.font = `700 150px ${JP_DISPLAY}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#0b1846';
    g.lineWidth = 24;
    g.strokeText('夏祭り', 8, 10);
    g.strokeStyle = '#ff5a3c';
    g.lineWidth = 12;
    g.strokeText('夏祭り', 8, 10);
    g.fillStyle = '#fff7e0';
    g.fillText('夏祭り', 0, 0);
    g.restore();
    // 鸟居剪影
    g.fillStyle = '#d6352c';
    g.fillRect(150, 520, 212, 20);
    g.fillRect(136, 504, 240, 20);
    g.fillRect(168, 540, 22, 120);
    g.fillRect(322, 540, 22, 120);
    g.fillStyle = '#7a1c18';
    g.fillRect(168, 540, 22, 14);
    g.fillRect(322, 540, 22, 14);
    // 海面
    g.fillStyle = '#122a5e';
    g.fillRect(0, 656, w, 64);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(255,${140 + i * 8},90,${0.25 + (i % 3) * 0.1})`;
      g.fillRect(60 + i * 46, 668 + (i % 3) * 10, 26, 4);
    }
    // 信息条
    g.fillStyle = 'rgba(10,20,60,0.72)';
    g.fillRect(0, 440, w, 56);
    label(g, '花火大会 ・ 盆踊り', w / 2, 468, 38, '#ffe27a');
    label(g, '8月15日  日都神社', w / 2, 492 + 26, 30, '#ffffff');
    label(g, '午後8時 打上', 120, 640, 26, '#ffe27a');
    label(g, '日都港観光協会', 390, 640, 22, '#cfe0ff');
  });

  // 自动售货机面板
  const vendingTex = canvasTexture(384, 640, (g, w, h) => {
    g.fillStyle = '#f2f6f7';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9352c';
    g.fillRect(0, 0, w, 92);
    label(g, 'つめたい おのみもの', w / 2, 48, 38, '#ffffff');
    g.fillStyle = '#1f6fb8';
    g.fillRect(0, 92, w, 34);
    label(g, '日都飲料 じどうはんばいき', w / 2, 110, 19, '#e8f6ff');
    // 展示窗
    const dx = 18,
      dy = 138,
      dw = 286,
      dh = 300;
    const dg = g.createLinearGradient(0, dy, 0, dy + dh);
    dg.addColorStop(0, '#e8fbff');
    dg.addColorStop(1, '#bfe9f5');
    g.fillStyle = dg;
    g.fillRect(dx, dy, dw, dh);
    g.strokeStyle = '#9fb6c2';
    g.lineWidth = 4;
    g.strokeRect(dx, dy, dw, dh);
    const drinks = [
      ['#7fe3df', 'ラムネ', '100'],
      ['#ff9a3c', 'オレンジ', '120'],
      ['#57b85a', 'お茶', '120'],
      ['#fff6e0', 'ミルク', '130'],
      ['#3a2a24', 'コーヒー', '120'],
      ['#ffd84a', 'レモン', '110'],
      ['#3f8ee0', 'スポーツ', '140'],
      ['#e85a5a', 'いちご', '130'],
    ];
    for (let row = 0; row < 3; row++) {
      const sy = dy + 14 + row * 96;
      g.fillStyle = '#ffffff';
      g.fillRect(dx + 6, sy + 76, dw - 12, 14);
      for (let col = 0; col < 4; col++) {
        const idx = row * 4 + col;
        const [c, name, price] = drinks[idx % drinks.length];
        const bx = dx + 16 + col * 66;
        // 瓶身
        roundRect(g, bx + 8, sy + 12, 30, 56, 7);
        g.fillStyle = c;
        g.fill();
        g.strokeStyle = 'rgba(40,60,80,0.45)';
        g.lineWidth = 2;
        g.stroke();
        g.fillStyle = '#ffffff';
        g.fillRect(bx + 16, sy + 2, 14, 12);
        g.fillStyle = c;
        g.fillRect(bx + 16, sy + 0, 14, 5);
        // 标签
        g.fillStyle = 'rgba(255,255,255,0.82)';
        g.fillRect(bx + 8, sy + 32, 30, 14);
        label(g, name.slice(0, 3), bx + 23, sy + 40, 10, '#23405e');
        // 价签
        label(g, price + '円', bx + 23, sy + 84, 14, '#d9352c');
        // 按钮
        g.fillStyle = idx % 3 === 0 ? '#ff5a4a' : '#4aa3e8';
        roundRect(g, bx + 10, sy + 94, 26, 12, 4);
        g.fill();
      }
    }
    // 投币区
    g.fillStyle = '#d7dee2';
    roundRect(g, 312, 142, 58, 150, 8);
    g.fill();
    g.fillStyle = '#26323c';
    g.fillRect(332, 164, 18, 5);
    label(g, '硬貨', 341, 190, 15, '#26323c');
    g.fillStyle = '#26323c';
    g.fillRect(328, 208, 26, 34);
    g.fillStyle = '#63e08a';
    g.fillRect(330, 212, 22, 10);
    label(g, '¥120', 341, 236, 13, '#8dffb0');
    g.fillStyle = '#26323c';
    g.fillRect(330, 258, 22, 4);
    label(g, '紙幣', 341, 278, 15, '#26323c');
    // 取货口
    g.fillStyle = '#1e2a36';
    roundRect(g, 40, 486, 304, 96, 10);
    g.fill();
    label(g, 'とりだし口', 192, 534, 32, '#e8f6ff');
    g.fillStyle = '#3c4c5c';
    g.fillRect(64, 566, 256, 6);
    // 底部
    g.fillStyle = '#1f6fb8';
    g.fillRect(0, 600, w, 40);
    label(g, 'つめた〜い', 192, 621, 24, '#ffffff');
    g.strokeStyle = '#b8c6ce';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
  });

  // 潮汐表
  const tideTex = canvasTexture(512, 680, (g, w, h) => {
    g.fillStyle = '#f9f5e8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c4f93';
    g.fillRect(0, 0, w, 14);
    label(g, '潮汐表', w / 2, 86, 76, '#163d7a', { font: JP_SERIF });
    label(g, '日都港  8月', w / 2, 150, 32, '#334f78');
    g.strokeStyle = '#163d7a';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(40, 180);
    g.lineTo(w - 40, 180);
    g.stroke();
    // 表头
    g.fillStyle = '#dbe8f5';
    g.fillRect(36, 200, w - 72, 54);
    const cols = [86, 200, 330, 440];
    const heads = ['日付', '満潮', '干潮', '月齢'];
    heads.forEach((t, i) => label(g, t, cols[i], 228, 28, '#163d7a'));
    const rows = [
      ['13日', '4:12', '10:38', '17:02', '23:10', '10.2'],
      ['14日', '4:58', '11:20', '17:50', '23:55', '11.4'],
      ['15日', '5:42', '12:05', '18:34', '—', '12.5'],
      ['16日', '6:28', '12:52', '19:20', '0:40', '13.2'],
      ['17日', '7:15', '13:40', '20:08', '1:28', '13.8'],
      ['18日', '8:05', '14:30', '21:00', '2:20', '14.0'],
    ];
    rows.forEach((r, ri) => {
      const y = 276 + ri * 54;
      if (ri === 2) {
        g.fillStyle = 'rgba(255,214,80,0.5)';
        g.fillRect(36, y - 26, w - 72, 52);
      }
      g.strokeStyle = 'rgba(60,90,130,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(36, y + 27);
      g.lineTo(w - 36, y + 27);
      g.stroke();
      label(g, r[0], cols[0], y, 26, '#1c2c48');
      label(g, `${r[1]} / ${r[2]}`, cols[1], y, 23, '#1c2c48', { weight: '600' });
      label(g, `${r[3]} / ${r[4]}`, cols[2], y, 23, '#1c2c48', { weight: '600' });
      label(g, r[5], cols[3], y, 24, '#1c2c48', { weight: '600' });
    });
    label(g, '満潮・干潮時刻  日都港', w / 2, 606, 24, '#334f78');
    // 红章
    g.strokeStyle = 'rgba(200,48,42,0.85)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(428, 640, 34, 0, TAU);
    g.stroke();
    label(g, '日都港', 428, 640, 19, 'rgba(200,48,42,0.9)');
    label(g, '海上保安庁', 120, 640, 20, '#7a8699');
  });

  // 航路图
  const chartTex = canvasTexture(640, 448, (g, w, h) => {
    g.fillStyle = '#f6f1e0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c3e5f2';
    g.fillRect(12, 96, w - 24, h - 130);
    // 网格
    g.strokeStyle = 'rgba(70,110,150,0.22)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(12 + (i * (w - 24)) / 6, 96);
      g.lineTo(12 + (i * (w - 24)) / 6, h - 34);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(12, 96 + (i * (h - 130)) / 4);
      g.lineTo(w - 12, 96 + (i * (h - 130)) / 4);
      g.stroke();
    }
    // 陆地
    const island = (cx, cy, rx, ry, name, fs = 24) => {
      g.fillStyle = '#b7dc9a';
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0.15, 0, TAU);
      g.fill();
      g.strokeStyle = '#6aa665';
      g.lineWidth = 4;
      g.stroke();
      label(g, name, cx, cy, fs, '#1c3d63', { halo: '#f6f1e0', haloW: 6 });
    };
    island(118, 300, 74, 46, '日都ヶ島');
    island(330, 250, 44, 28, '友ヶ島', 20);
    g.fillStyle = '#cfe3ad';
    g.beginPath();
    g.moveTo(560, 96);
    g.bezierCurveTo(520, 130, 500, 180, 530, 230);
    g.bezierCurveTo(580, 250, 628, 200, 628, 96);
    g.closePath();
    g.fill();
    g.strokeStyle = '#6aa665';
    g.lineWidth = 4;
    g.stroke();
    label(g, '加太', 578, 168, 28, '#1c3d63');
    // 航线
    g.strokeStyle = '#e23c2e';
    g.lineWidth = 5;
    g.setLineDash([14, 10]);
    g.beginPath();
    g.moveTo(160, 300);
    g.bezierCurveTo(260, 350, 380, 320, 470, 260);
    g.bezierCurveTo(500, 240, 520, 210, 548, 190);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#e23c2e';
    g.beginPath();
    g.arc(160, 300, 9, 0, TAU);
    g.fill();
    label(g, '日都港', 160, 336, 22, '#c62b22', { halo: '#ffffff', haloW: 5 });
    g.beginPath();
    g.moveTo(548, 190);
    g.lineTo(524, 194);
    g.lineTo(536, 210);
    g.closePath();
    g.fill();
    // 标题
    g.fillStyle = '#1c4f93';
    g.fillRect(0, 0, w, 84);
    label(g, '航路図', 28, 44, 52, '#ffffff', { align: 'left', font: JP_SERIF });
    label(g, '日都港 〜 加太港', w - 28, 46, 30, '#d6e8ff', { align: 'right' });
    // 指北针
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(586, 150, 30, 0, TAU);
    g.fill();
    g.strokeStyle = '#1c4f93';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#e23c2e';
    g.beginPath();
    g.moveTo(586, 126);
    g.lineTo(596, 156);
    g.lineTo(586, 149);
    g.lineTo(576, 156);
    g.closePath();
    g.fill();
    label(g, '北', 586, 170, 17, '#1c4f93');
    // 注记
    label(g, '所要時間 約55分', 36, 416, 24, '#1c3d63', { align: 'left' });
    label(g, '航路 12.4km', w - 30, 416, 24, '#1c3d63', { align: 'right' });
    g.strokeStyle = '#1c4f93';
    g.lineWidth = 5;
    g.strokeRect(5, 5, w - 10, h - 10);
  });

  // 护身符
  const omamoriTex = canvasTexture(160, 224, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#c22b34');
    gr.addColorStop(0.5, '#a81f2a');
    gr.addColorStop(1, '#8a1822');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f0c65a';
    g.lineWidth = 4;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = 'rgba(240,198,90,0.55)';
    g.lineWidth = 2;
    g.strokeRect(18, 18, w - 36, h - 36);
    // 金纹
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(240,198,90,0.35)';
      g.beginPath();
      g.arc(36 + i * 22, 44, 3, 0, TAU);
      g.fill();
      g.beginPath();
      g.arc(36 + i * 22, 180, 3, 0, TAU);
      g.fill();
    }
    const chars = ['海', '上', '安', '全'];
    chars.forEach((c, i) => label(g, c, w / 2, 74 + i * 38, 34, '#ffe9a8', { font: JP_SERIF }));
    label(g, '日都神社', w / 2, 204, 17, '#ffe9a8');
  });

  // 船上徽章
  const badgeTex = canvasTexture(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(128, 128, 118, 0, TAU);
    g.fill();
    g.fillStyle = '#1c5aa6';
    g.beginPath();
    g.arc(128, 128, 104, 0, TAU);
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(128, 128, 92, 0, TAU);
    g.stroke();
    label(g, '日都', 128, 112, 74, '#ffffff', { font: JP_DISPLAY });
    // 波浪
    g.strokeStyle = '#9fd8ff';
    g.lineWidth = 7;
    g.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(66, 176 + k * 18);
      g.quadraticCurveTo(90, 162 + k * 18, 112, 176 + k * 18);
      g.quadraticCurveTo(134, 190 + k * 18, 156, 176 + k * 18);
      g.quadraticCurveTo(176, 164 + k * 18, 194, 176 + k * 18);
      g.stroke();
    }
  });

  // 时刻表（客舱后墙）
  const timetableTex = canvasTexture(512, 400, (g, w, h) => {
    g.fillStyle = '#fbf7ea';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c4f93';
    g.fillRect(0, 0, w, 70);
    label(g, '定期船時刻表', w / 2, 36, 40, '#ffffff');
    label(g, '日都港 発 → 和歌山市加太 行', w / 2, 96, 24, '#1c4f93');
    const times = [
      ['第1便', '7:10', '第4便', '12:30'],
      ['第2便', '8:50', '第5便', '14:40'],
      ['第3便', '10:40', '第6便', '16:20'],
      ['臨時', '18:10', '最終', '17:40'],
    ];
    g.strokeStyle = '#9db2cc';
    g.lineWidth = 2;
    times.forEach((r, i) => {
      const y = 150 + i * 54;
      g.strokeRect(40, y - 26, w - 80, 52);
      label(g, r[0], 100, y, 24, '#1c3d63');
      label(g, r[1], 196, y, 28, '#c62b22');
      label(g, r[2], 310, y, 24, '#1c3d63');
      label(g, r[3], 408, y, 28, '#c62b22');
    });
    label(g, '※ 天候により欠航する場合があります', w / 2, 376, 20, '#334f78');
  });

  // 通用文字贴图
  const nameTex = signTexture('日都ヶ島', {
    w: 2048,
    h: 512,
    color: '#15407f',
    font: JP_DISPLAY,
    size: 400,
    maxWidth: 0.95,
  });
  const subTex = signTexture('日都港 〜 和歌山市加太', {
    w: 2048,
    h: 256,
    color: '#1c4f93',
    font: JP_SANS,
    size: 150,
    maxWidth: 0.9,
  });
  const lifejacketTex = canvasTexture(512, 192, (g, w, h) => {
    g.fillStyle = '#f4f6f6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f26a2b';
    g.fillRect(0, 0, w, 150);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 140, w, 12);
    g.fillStyle = '#f26a2b';
    g.fillRect(0, 160, w, 32);
    label(g, '救命胴衣', w / 2, 74, 104, '#ffffff', { halo: '#c44a12', haloW: 10 });
    label(g, '非常用 ・ 日都ヶ島', w / 2, 176, 24, '#ffffff');
    // 简笔救生衣
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 6;
    g.strokeRect(30, 42, 46, 70);
    g.strokeRect(436, 42, 46, 70);
    g.beginPath();
    g.moveTo(53, 42);
    g.lineTo(53, 112);
    g.moveTo(459, 42);
    g.lineTo(459, 112);
    g.stroke();
  });
  const lifeboatTex = signTexture('救命艇', { w: 512, h: 128, color: '#ffffff', font: JP_SANS, size: 96, maxWidth: 0.9 });
  const boatName1 = signTexture('第八日都丸', { w: 1024, h: 192, color: '#163d7a', font: JP_SANS, size: 130, maxWidth: 0.94 });
  const boatName2 = signTexture('日都丸', { w: 1024, h: 192, color: '#163d7a', font: JP_SANS, size: 140, maxWidth: 0.94 });
  const homePortTex = signTexture('日都港', { w: 512, h: 160, color: '#163d7a', font: JP_SANS, size: 110, maxWidth: 0.9 });
  const crateTexA = canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = '#2d74bd';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a4a7e';
    g.lineWidth = 8;
    g.strokeRect(6, 6, w - 12, h - 12);
    label(g, '日都港', w / 2, h / 2 + 2, 78, '#ffffff');
  });
  const crateTexB = canvasTexture(256, 160, (g, w, h) => {
    g.fillStyle = '#f2f5f5';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2d74bd';
    g.lineWidth = 8;
    g.strokeRect(6, 6, w - 12, h - 12);
    label(g, '鮮魚', w / 2, h / 2 + 2, 86, '#c62b22');
  });
  const flagHinodeTex = canvasTexture(128, 96, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9352c';
    g.beginPath();
    g.arc(w / 2, h / 2, 26, 0, TAU);
    g.fill();
  });
  const flagHitoTex = canvasTexture(160, 104, (g, w, h) => {
    g.fillStyle = '#1c5aa6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.fillRect(0, h - 14, w, 6);
    label(g, '日都', w / 2, h / 2 - 4, 54, '#ffffff', { font: JP_DISPLAY });
  });
  const clockTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(128, 128, 122, 0, TAU);
    g.fill();
    g.strokeStyle = '#22314a';
    g.lineWidth = 8;
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.strokeStyle = '#22314a';
      g.lineWidth = i % 3 === 0 ? 8 : 4;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
      g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
      g.stroke();
    }
    g.lineCap = 'round';
    g.strokeStyle = '#22314a';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128 + 52, 128 - 32);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(128, 128);
    g.lineTo(128 - 20, 128 - 82);
    g.stroke();
    g.fillStyle = '#d9352c';
    g.beginPath();
    g.arc(128, 128, 9, 0, TAU);
    g.fill();
  });
  const gaugeTex = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#f4f6f2';
    g.beginPath();
    g.arc(64, 64, 60, 0, TAU);
    g.fill();
    g.strokeStyle = '#22314a';
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = '#22314a';
    g.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
      g.beginPath();
      g.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
      g.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
      g.stroke();
    }
    g.strokeStyle = '#d9352c';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64 + 32, 64 - 22);
    g.stroke();
    g.fillStyle = '#22314a';
    g.beginPath();
    g.arc(64, 64, 6, 0, TAU);
    g.fill();
  });
  const ramuneLabelTex = canvasTexture(128, 96, (g, w, h) => {
    g.fillStyle = '#f8fbf8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a7fd0';
    g.fillRect(0, 0, w, 12);
    g.fillRect(0, h - 12, w, 12);
    label(g, 'ラムネ', w / 2, h / 2 + 2, 36, '#1c4f93', { font: JP_SANS });
  });

  // ---------- 材质 ----------
  const M = {
    hull: new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: hullTex,
      gradientMap: GRADIENT_SOFT,
    }),
    hullWhite: toon(0xf8f8f3, { soft: true, map: hullTex }),
    white: toon(0xf4f6f4, { soft: true }),
    offWhite: toon(0xeceadf, { soft: true }),
    blue: toon(0x1c5aa6, { soft: true }),
    blueLight: toon(0x2f86cf, { soft: true }),
    navy: toon(0x173a70, { soft: true }),
    antifoul: toon(0x8a3a30, { soft: true }),
    deck: toon(0xffffff, { soft: true, map: deckTex }),
    cabinFloor: toon(0xffffff, { soft: true, map: cabinFloorTex }),
    teal: toon(0x1e9297, { soft: true, map: fabricTex }),
    tealDark: toon(0x146a72, { soft: true }),
    tealLight: toon(0x49b8b4, { soft: true }),
    cream: toon(0xf3ecda, { soft: true }),
    ceiling: toon(0xf8f4e8, { soft: true }),
    wood: toon(0xb27a48, { soft: true }),
    woodDark: toon(0x6f4a30, { soft: true }),
    woodPale: toon(0xdcb987, { soft: true }),
    cork: toon(0xc59a63, { soft: true }),
    walk: toon(0x7fa6a4, { soft: true }),
    whiteDS: toon(0xf4f6f4, { soft: true, side: THREE.DoubleSide }),
    marble: toon(0xa9e8ef, { soft: true }),
    paper: toon(0xf7f3e6, { soft: true }),
    olive: toon(0x5f7a6a, { soft: true }),
    curtain: toon(0xffffff, { soft: true, map: curtainTex }),
    awning: toon(0xffffff, { soft: true, map: awningTex, side: THREE.DoubleSide }),
    steel: toon(0xc2ccd4, { soft: true }),
    chrome: toon(0xe4ecf2, { soft: true }),
    iron: toon(0x2a2f38, { soft: true }),
    dark: toon(0x3c4553, { soft: true }),
    console: toon(0x2b3648, { soft: true }),
    rubber: toon(0x1f2228, { soft: true }),
    orange: toon(0xf26a2b, { soft: true }),
    lifeOrange: toon(0xf25a2a, { soft: true }),
    red: toon(0xe23c2e, { soft: true }),
    yellow: toon(0xffcf33, { soft: true }),
    brass: toon(0xc79a4b, { soft: true }),
    rope: toon(0xba9b6d, { soft: true }),
    ropeDark: toon(0x8a6f4a, { soft: true }),
    net: toon(0x3d8a72, { soft: true }),
    netDark: toon(0x2a6658, { soft: true }),
    green: toon(0x2f9a54, { soft: true }),
    coat: toon(0x1c2f5c, { soft: true }),
    coatTrim: toon(0x28407a, { soft: true }),
    leather: toon(0x24364e, { soft: true }),
    glass: ctx.mats.glassClear,
    glassDark: new THREE.MeshPhysicalMaterial({
      color: 0x17384a,
      roughness: 0.05,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
    bottleGlass: new THREE.MeshPhysicalMaterial({
      color: 0xcdf4ff,
      roughness: 0.04,
      metalness: 0.0,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
    ramuneLiquid: new THREE.MeshBasicMaterial({
      color: 0x63d6d4,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
    bulbWarm: new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false }),
    bulbCool: new THREE.MeshBasicMaterial({ color: 0xdff6ff, toneMapped: false }),
    bulbRed: new THREE.MeshBasicMaterial({ color: 0xff4a3a, toneMapped: false }),
    bulbGreen: new THREE.MeshBasicMaterial({ color: 0x4dff9a, toneMapped: false }),
    bulbWhite: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    screen: (tex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        toneMapped: false,
      }),
  };

  return {
    M,
    tex: {
      hullTex,
      deckTex,
      cabinFloorTex,
      fabricTex,
      curtainTex,
      awningTex,
      radarTex,
      fishfinderTex,
      mapTex,
      posterTex,
      vendingTex,
      tideTex,
      chartTex,
      omamoriTex,
      badgeTex,
      timetableTex,
      nameTex,
      subTex,
      lifejacketTex,
      lifeboatTex,
      boatName1,
      boatName2,
      homePortTex,
      crateTexA,
      crateTexB,
      flagHinodeTex,
      flagHitoTex,
      clockTex,
      gaugeTex,
      ramuneLabelTex,
    },
  };
}
