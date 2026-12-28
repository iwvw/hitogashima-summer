// 区块 E 室内陈设公共素材：暖色木材、格纹布、蒸汽、植物、海报、挂钟、灯具、吊扇、窗帘等。
// 全部纹理由 canvas 现场绘制，不加载任何外部资源。
import * as THREE from 'three';
import { GRADIENT_SOFT, toon } from '../core/materials.js';
import {
  canvasTexture,
  woodTexture,
  rng,
  TAU,
  clamp,
  box,
  cyl,
  sphere,
  torus,
  rod,
  mesh,
  group,
  roundedBox,
  plane,
  fillNoise,
  mergeGeo,
  xform,
  JP_SANS,
  JP_SERIF,
  JP_DISPLAY,
} from '../core/utils.js';

export const FLOOR = 0.2;

export function frac(x) {
  return ((x % 1) + 1) % 1;
}

// ---------- 几何累加器：同材质小件合并为一个 Mesh，控制 draw call ----------
export function pushGeom(list, geo, x = 0, y = 0, z = 0, o = {}) {
  xform(geo, {
    x,
    y,
    z,
    rx: o.rx || 0,
    ry: o.ry || 0,
    rz: o.rz || 0,
    sx: o.sx ?? 1,
    sy: o.sy ?? 1,
    sz: o.sz ?? 1,
  });
  list.push(geo);
  return geo;
}

export function pushBox(list, w, h, d, x = 0, y = 0, z = 0, o = {}) {
  return pushGeom(list, new THREE.BoxGeometry(w, h, d), x, y, z, o);
}

export function pushCyl(list, rt, rb, h, seg, x = 0, y = 0, z = 0, o = {}) {
  return pushGeom(list, new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), x, y, z, o);
}

export function pushSphere(list, r, x = 0, y = 0, z = 0, o = {}) {
  return pushGeom(list, new THREE.SphereGeometry(r, o.ws || 10, o.hs || 8), x, y, z, o);
}

export function pushTorus(list, R, r, x = 0, y = 0, z = 0, o = {}) {
  return pushGeom(list, new THREE.TorusGeometry(R, r, o.rs || 6, o.ts || 18, o.arc || TAU), x, y, z, o);
}

export function merged(list, mat, parent, opts = {}) {
  const g = mergeGeo(list);
  if (!g) return null;
  return mesh(g, mat, parent, 0, 0, 0, opts);
}

// ---------- 纸质贴图材质：给文字与海报一点自发光提亮，阴凉室内仍然清晰 ----------
export function paperMat(tex, lift = 0.28, opts = {}) {
  return new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: tex,
    gradientMap: GRADIENT_SOFT,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: lift,
    side: opts.side ?? THREE.FrontSide,
  });
}

export function emitMat(tex) {
  return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: false });
}

export function textPlateMat(tex) {
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
}

// ---------- 手写风逐字绘制 ----------
export function handText(g, text, x, y, opts = {}) {
  const size = opts.size || 40;
  const weight = opts.weight || '700';
  const family = opts.font || JP_SANS;
  g.save();
  g.font = `${weight} ${size}px ${family}`;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = opts.color || '#222222';
  if (opts.alpha !== undefined) g.globalAlpha = opts.alpha;
  const chars = Array.from(text);
  const r = rng(opts.seed || 1);
  const jit = opts.jitter ?? Math.max(0.6, size * 0.02);
  const rot = opts.rot ?? 0.022;
  const spacing = opts.spacing || 0;
  const widths = chars.map((c) => g.measureText(c).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0);
  const align = opts.align || 'center';
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  if (opts.stroke) {
    g.lineJoin = 'round';
    g.strokeStyle = opts.stroke;
    g.lineWidth = opts.strokeWidth || size * 0.12;
  }
  for (let i = 0; i < chars.length; i++) {
    const w = widths[i];
    const cxp = cx + w / 2;
    const dy = (r() - 0.5) * 2 * jit;
    const ang = (r() - 0.5) * 2 * rot;
    g.save();
    g.translate(cxp, y + dy);
    if (opts.rotTotal) g.rotate(opts.rotTotal + ang);
    else g.rotate(ang);
    if (opts.stroke) g.strokeText(chars[i], 0, 0);
    g.fillText(chars[i], 0, 0);
    g.restore();
    cx += w;
  }
  g.restore();
  return total;
}

export function measureHand(g, text, opts = {}) {
  g.save();
  g.font = `${opts.weight || '700'} ${opts.size || 40}px ${opts.font || JP_SANS}`;
  const w = g.measureText(text).width;
  g.restore();
  return w;
}

// 圆角矩形路径
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

// ============================================================================
// 材质与纹理总表
// ============================================================================
export function createInteriorMats() {
  const m = {};

  // --- 墙面与木料 ---
  m.plaster = toon(0xf2e8d2, { soft: true });
  m.plasterWarm = toon(0xefdfc2, { soft: true });
  m.plasterShade = toon(0xe4d5b8, { soft: true });
  m.honey = toon(0xffffff, { map: woodTexture(311, { base: '#c88c52', vertical: false, planks: 4 }) });
  m.honeyV = toon(0xffffff, { map: woodTexture(312, { base: '#c0864e', vertical: true, planks: 6 }) });
  m.oak = toon(0xffffff, { map: woodTexture(315, { base: '#a66d3d', vertical: false, planks: 4 }) });
  m.oakV = toon(0xffffff, { map: woodTexture(316, { base: '#9f673a', vertical: true, planks: 5 }) });
  m.walnut = toon(0xffffff, { map: woodTexture(319, { base: '#69402a', vertical: false, planks: 3 }) });
  m.walnutV = toon(0xffffff, { map: woodTexture(320, { base: '#62381f', vertical: true, planks: 5 }) });
  m.mahogany = toon(0xffffff, { map: woodTexture(323, { base: '#7a3f2a', vertical: false, planks: 3 }) });
  m.blade = toon(0xffffff, { map: woodTexture(327, { base: '#70432c', vertical: false, planks: 2 }) });

  m.trim = toon(0x5a3826);
  m.trimLight = toon(0xd6ac74);
  m.trimPale = toon(0xe7cda0);

  // --- 软垫与布艺 ---
  m.camel = toon(0xb27443);
  m.camelDark = toon(0x8a5731);
  m.redVinyl = toon(0xb43a2e);
  m.redVinylDark = toon(0x852a21);
  m.brownVinyl = toon(0x8d5230);
  m.tealVinyl = toon(0x2f7169);
  m.cream = toon(0xf4ead2, { soft: true });
  m.creamPaint = toon(0xf0e0bd);
  m.ivory = toon(0xfaf3e2, { soft: true });
  m.brick = toon(0xa8442f);
  m.brickDark = toon(0x7c2f22);
  m.mustard = toon(0xdfae3f);
  m.pinkSoft = toon(0xe9a3ad);
  m.bookRed = toon(0xa8442f);
  m.bookNavy = toon(0x2a4470);
  m.bookMustard = toon(0xd9a63a);
  m.bookTeal = toon(0x2f7169);
  m.bookCream = toon(0xe9dcc0, { soft: true });
  m.bookGreen = toon(0x3f6b45);
  m.bookPink = toon(0xd98c9a);
  m.bookOrange = toon(0xd4702e);
  m.bookSky = toon(0x5c9fd0);

  // --- 金属与珐琅 ---
  m.brass = toon(0xcf9f4f, { soft: true });
  m.brassLight = toon(0xe6c172, { soft: true });
  m.copper = toon(0xcf7340, { soft: true });
  m.copperDark = toon(0x7c4124);
  m.copperHi = toon(0xe89a62, { soft: true });
  m.mintEnamel = toon(0x8fc8bc, { soft: true });
  m.creamEnamel = toon(0xf0e3c6, { soft: true });
  m.darkEnamel = toon(0x214a3d, { soft: true });
  m.regGreen = toon(0x1f4b3e, { soft: true });
  m.ironDark = toon(0x24272e);
  m.chrome = toon(0xd8e0e8, { soft: true });
  m.steel = toon(0xa9b3bd, { soft: true });
  m.potCream = toon(0xf0e4cc, { soft: true });
  m.potTerra = toon(0xc8734a, { soft: true });
  m.soil = toon(0x4a3526);

  // --- 植物 ---
  m.leafMid = toon(0x3f8a4e, { side: THREE.DoubleSide });
  m.leafDark = toon(0x2a6b40, { side: THREE.DoubleSide });
  m.leafLight = toon(0x6fb455, { side: THREE.DoubleSide });
  m.stem = toon(0x4c7a3f);

  // --- 玻璃（透明材质均 depthWrite:false，网格再标 noOutline） ---
  m.glass = new THREE.MeshBasicMaterial({
    color: 0xcdeeff,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  m.glassWarm = new THREE.MeshBasicMaterial({
    color: 0xfff0d2,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  m.plasticClear = new THREE.MeshBasicMaterial({
    color: 0xe8fbff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  m.tapeMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c2,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // --- 发光 ---
  m.bulb = new THREE.MeshBasicMaterial({ color: 0xffecc4, toneMapped: false });
  m.bulbWarm = new THREE.MeshBasicMaterial({ color: 0xffd58c, toneMapped: false });
  m.bulbDim = new THREE.MeshBasicMaterial({ color: 0xffe0a6, toneMapped: false });
  m.shadeOuter = toon(0xf1e4c8, { side: THREE.DoubleSide, soft: true });

  // --- 食物 ---
  m.rice = toon(0xfbf5e4, { soft: true });
  m.curry = toon(0x763f1c);
  m.curryDark = toon(0x53290f);
  m.katsu = toon(0xe2a23a);
  m.katsuDark = toon(0xb57627);
  m.plate = toon(0xfbf8ef, { soft: true });
  m.plateBlue = toon(0xdcecf4, { soft: true });
  m.pea = toon(0x6fae4a);
  m.fukujin = toon(0x9e3b2a);
  m.sodaGreen = toon(0x45c7b0, { emissive: 0x1c8a7c, emissiveIntensity: 0.25 });
  m.sodaBlue = toon(0x4aa8e0, { emissive: 0x1b6ea8, emissiveIntensity: 0.25 });
  m.iceCream = toon(0xfbf1d8, { soft: true });
  m.cherry = toon(0xd8302a);
  m.lemon = toon(0xf6dc55);
  m.whisky = toon(0xb86a28);
  m.glassBottle = toon(0x8fc7a8);

  // --- 纸张 ---
  m.paperBack = toon(0xe9dcc3, { soft: true });
  const paperBackTex = canvasTexture(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#f6eedc');
    gr.addColorStop(1, '#ddcdb0');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const r = rng(909);
    for (let i = 0; i < 5; i++) {
      const x = 14 + r() * 80;
      g.strokeStyle = 'rgba(110,95,80,0.10)';
      g.lineWidth = 1;
      for (let y = 12; y < 118; y += 8) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 16 + r() * 12, y + (r() - 0.5) * 3);
        g.stroke();
      }
    }
  });
  m.flapMat = paperMat(paperBackTex, 0.16, { side: THREE.DoubleSide });

  // --- 红白格纹布（UV 以米为单位，纹理重复密度 1/0.48） ---
  const check = 0.06;
  const ginghamTex = canvasTexture(256, 256, (g, w, h) => {
    const n = 8;
    const cs = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const c = (i % 2) + (j % 2);
        g.fillStyle = c === 0 ? '#fdf9f0' : c === 1 ? '#ec8a78' : '#d5463a';
        g.fillRect(i * cs, j * cs, cs + 0.5, cs + 0.5);
      }
    }
    // 布纹细线
    const r = rng(731);
    g.globalAlpha = 0.07;
    for (let i = 0; i < 90; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#5a1c14';
      if (i % 2) g.fillRect(0, r() * h, w, 1);
      else g.fillRect(r() * w, 0, 1, h);
    }
    g.globalAlpha = 1;
  });
  ginghamTex.wrapS = ginghamTex.wrapT = THREE.RepeatWrapping;
  ginghamTex.repeat.set(1 / (8 * check), 1 / (8 * check));
  m.ginghamTex = ginghamTex;
  m.check = check;
  m.gingham = toon(0xffffff, { map: ginghamTex, side: THREE.DoubleSide, soft: true });

  // --- 纸箱牛皮纸 ---
  const kraftTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#c9a16e';
    g.fillRect(0, 0, w, h);
    const r = rng(521);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${r() > 0.5 ? '105,72,40' : '242,218,178'},${0.05 + r() * 0.08})`;
      g.lineWidth = 1 + r() * 2;
      const y = r() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y + (r() - 0.5) * 6);
      g.stroke();
    }
    fillNoise(g, w, h, r, { alpha: 0.07, light: false, count: 1400, size: 2 });
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,235,200,0.2)');
    gr.addColorStop(0.78, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(60,35,15,0.2)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  m.kraft = toon(0xffffff, { map: kraftTex, soft: true });
  m.tape = toon(0xdcb77c, { soft: true });

  // --- 蒸汽软团 ---
  m.puffTex = canvasTexture(96, 96, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.45, 'rgba(255,253,248,0.5)');
    gr.addColorStop(1, 'rgba(255,252,245,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  // --- 柔光圆斑 ---
  m.glowTex = canvasTexture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,222,160,0.85)');
    gr.addColorStop(0.4, 'rgba(255,208,130,0.35)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  return m;
}

// ============================================================================
// 植物
// ============================================================================
function leafGeometry(L, W) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(W * 0.68, L * 0.32, 0, L);
  s.quadraticCurveTo(-W * 0.68, L * 0.32, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6);
  g.rotateX(Math.PI / 2); // +Y -> +Z，叶片沿 +Z 伸出
  return g;
}

// 盆栽：pot 半径约 0.18，tall 可到 1.5m 高（scale=1 时约 1.25m）
export function makePlant(parent, m, { x, y, z, scale = 1, seed = 1, pot = null, tall = true, lean = 0.26 }) {
  const r = rng(seed);
  const g = group(parent, 'plant');
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const potMat = pot || m.potCream;
  // 花盆 + 托盘
  cyl(0.145, 0.165, 0.025, 14, potMat, 0, 0.012, 0, g);
  cyl(0.175, 0.13, 0.32, 16, potMat, 0, 0.185, 0, g);
  cyl(0.19, 0.18, 0.06, 16, potMat, 0, 0.36, 0, g);
  cyl(0.168, 0.168, 0.018, 16, m.soil, 0, 0.385, 0, g);

  const stems = [];
  const la = [];
  const lb = [];
  const lc = [];
  const n = tall ? 9 : 7;
  const baseH = tall ? 1.05 : 0.5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (r() - 0.5) * 0.7 + 0.3;
    const h = baseH * (0.55 + r() * 0.55);
    const outward = lean * (0.7 + r() * 0.7) * h;
    const tx = Math.sin(a) * outward;
    const tz = Math.cos(a) * outward;
    const ty = 0.38 + h;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.37, 0),
      new THREE.Vector3(tx * 0.35, 0.38 + h * 0.55, tz * 0.35),
      new THREE.Vector3(tx, ty, tz),
    ]);
    stems.push(new THREE.TubeGeometry(curve, 6, 0.014, 5, false));
    const L = tall ? 0.46 + r() * 0.16 : 0.3 + r() * 0.1;
    const W = L * (0.62 + r() * 0.16);
    const leaf = leafGeometry(L, W);
    const rx = -(0.05 + r() * 0.55);
    const ry = a + (r() - 0.5) * 0.5;
    const bucket = i % 3 === 0 ? la : i % 3 === 1 ? lb : lc;
    pushGeom(bucket, leaf, tx, ty, tz, { rx, ry });
  }
  merged(stems, m.stem, g);
  merged(la, m.leafMid, g);
  merged(lb, m.leafDark, g);
  merged(lc, m.leafLight, g);
  return g;
}

// ============================================================================
// 海报（带卷角动画）
// ============================================================================
export function makePoster(parent, m, o) {
  const { x, y, z, rotY = 0, w, h, tex, curl = null, tape = true, lift = 0.3, baseZ = 0 } = o;
  const g = group(parent, o.name || 'poster');
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  if (o.rotZ) g.rotation.z = o.rotZ;

  // 背板（薄纸板）
  box(w, h, 0.012, m.paperBack, 0, 0, -0.008, g, { cast: false, receive: false, noOutline: true });

  // 主画面
  let faceMat;
  let faceGeo;
  if (curl) {
    const a = curl.a;
    const b = curl.b;
    const s = new THREE.Shape();
    s.moveTo(-w / 2, h / 2);
    s.lineTo(w / 2, h / 2);
    s.lineTo(w / 2, -h / 2 + b);
    s.lineTo(w / 2 - a, -h / 2);
    s.lineTo(-w / 2, -h / 2);
    s.closePath();
    faceGeo = new THREE.ShapeGeometry(s);
    const pos = faceGeo.attributes.position;
    const uv = faceGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
    }
    uv.needsUpdate = true;
    faceMat = paperMat(tex, lift);
  } else {
    faceGeo = new THREE.PlaneGeometry(w, h);
    faceMat = paperMat(tex, lift);
  }
  const face = mesh(faceGeo, faceMat, g, 0, 0, 0.002, { cast: false, receive: false, noOutline: true });
  face.userData.noReflect = true;

  const anims = [];
  if (curl) {
    const { a, b } = curl;
    const L = Math.hypot(a, b);
    const px = (b * b) / L;
    const py = (a * b) / L;
    const theta = Math.atan2(b, a);
    const bx = w / 2 - a;
    const by = -h / 2;
    // 折痕下方的阴影
    const shShape = new THREE.Shape();
    shShape.moveTo(-0.012, -0.02);
    shShape.lineTo(L + 0.03, -0.02);
    shShape.lineTo(L + 0.02, 0.014);
    shShape.lineTo(px, py);
    shShape.lineTo(-0.02, 0.01);
    shShape.closePath();
    const shGeo = new THREE.ShapeGeometry(shShape);
    const shMat = new THREE.MeshBasicMaterial({ color: 0x2b1a10, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
    const shMesh = mesh(shGeo, shMat, g, bx, by, 0.004, { cast: false, receive: false, noOutline: true, renderOrder: 3 });
    shMesh.userData.noReflect = true;
    // 卷起的三角形纸角
    const fShape = new THREE.Shape();
    fShape.moveTo(0, 0);
    fShape.lineTo(L, 0);
    fShape.lineTo(px, py);
    fShape.closePath();
    const fGeo = new THREE.ShapeGeometry(fShape);
    const fpos = fGeo.attributes.position;
    const fuv = fGeo.attributes.uv;
    for (let i = 0; i < fpos.count; i++) {
      fuv.setXY(i, fpos.getX(i) / Math.max(L, 0.001), fpos.getY(i) / Math.max(py, 0.001));
    }
    fuv.needsUpdate = true;
    const pivot = group(g, 'curl');
    pivot.position.set(bx, by, 0.009);
    pivot.rotation.z = theta;
    const flap = mesh(fGeo, m.flapMat, pivot, 0, 0, 0, { cast: false, receive: false, noOutline: true });
    flap.userData.noReflect = true;
    const baseTilt = curl.tilt ?? 0.42;
    pivot.rotation.x = baseTilt;
    anims.push({ kind: 'curl', pivot, base: baseTilt, amp: curl.amp ?? 0.075, speed: curl.speed ?? 1.15, phase: curl.phase ?? 0 });
  }

  if (tape) {
    const tw = Math.min(0.18, w * 0.16);
    const th = 0.055;
    const spots = [
      [-w / 2 + tw * 0.35, h / 2 - th * 0.35, 0.75],
      [w / 2 - tw * 0.35, h / 2 - th * 0.35, -0.75],
      [-w / 2 + tw * 0.35, -h / 2 + th * 0.35, -0.75],
    ];
    if (!curl) spots.push([w / 2 - tw * 0.35, -h / 2 + th * 0.35, 0.75]);
    for (const [sx, sy, rz] of spots) {
      const t = plane(tw, th, m.tapeMat, sx, sy, 0.012, g, { rz, cast: false, receive: false, noOutline: true });
      t.userData.noReflect = true;
    }
  }
  return { group: g, anims };
}

// ============================================================================
// 挂钟（可走动秒针）
// ============================================================================
export function makeClock(parent, m, o) {
  const { x, y, z, rotY = 0, r = 0.34, hour = 2, minute = 40, rotZ = 0.08, label = '日都港', second = true, handSeed = 3 } = o;
  const g = group(parent, 'clock');
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.rotation.z = rotZ;

  // 外框与背壳
  torus(r, 0.048, m.ironDark, 0, 0, 0.022, g, { rs: 10, ts: 36 });
  const shell = cyl(r + 0.02, r + 0.02, 0.055, 36, m.ironDark, 0, 0, -0.018, g, { rx: Math.PI / 2 });
  shell.castShadow = true;
  torus(r + 0.03, 0.014, m.brass, 0, 0, -0.01, g, { rs: 6, ts: 36 });

  // 表盘
  const tex = canvasTexture(512, 512, (c, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const gr = c.createRadialGradient(cx, cy - 30, 20, cx, cy, 250);
    gr.addColorStop(0, '#fffdf6');
    gr.addColorStop(0.75, '#f8f1e0');
    gr.addColorStop(1, '#e7dcc4');
    c.fillStyle = gr;
    c.beginPath();
    c.arc(cx, cy, 250, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(70,60,50,0.35)';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(cx, cy, 244, 0, TAU);
    c.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const major = i % 5 === 0;
      const r0 = major ? 196 : 214;
      const r1 = 234;
      c.strokeStyle = major ? '#262a33' : 'rgba(50,54,64,0.55)';
      c.lineWidth = major ? 9 : 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      c.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      c.stroke();
    }
    c.fillStyle = '#232833';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 62px ${JP_DISPLAY}`;
    for (let n = 1; n <= 12; n++) {
      const a = (n / 12) * TAU;
      c.fillText(String(n), cx + Math.sin(a) * 158, cy - Math.cos(a) * 158 + 4);
    }
    c.font = `700 30px ${JP_SANS}`;
    c.fillStyle = '#8b3a2a';
    c.fillText(label, cx, cy + 92);
    c.font = `600 20px ${JP_SANS}`;
    c.fillStyle = 'rgba(60,55,50,0.7)';
    c.fillText('HITOGASHIMA', cx, cy - 86);
  });
  const dial = mesh(new THREE.CircleGeometry(r - 0.012, 40), paperMat(tex, 0.42), g, 0, 0, 0.012, {
    cast: false,
    receive: false,
    noOutline: true,
  });
  dial.userData.noReflect = true;

  const hourAng = ((hour % 12) + minute / 60) * (TAU / 12);
  const minAng = minute * (TAU / 60);
  const hg = group(g, 'hour');
  hg.position.set(0, 0, 0.024);
  hg.rotation.z = -hourAng;
  box(0.034, r * 0.5, 0.012, m.ironDark, 0, r * 0.2, 0, hg);
  const mg = group(g, 'minute');
  mg.position.set(0, 0, 0.036);
  mg.rotation.z = -minAng;
  box(0.024, r * 0.76, 0.012, m.ironDark, 0, r * 0.3, 0, mg);
  // 中心轴帽
  const cap = cyl(0.032, 0.032, 0.02, 12, m.brass, 0, 0, 0.048, g, { rx: Math.PI / 2 });
  cap.castShadow = false;

  let sg = null;
  if (second) {
    sg = group(g, 'second');
    sg.position.set(0, 0, 0.046);
    box(0.011, r * 0.86, 0.008, m.cherry, 0, r * 0.34, 0, sg, { cast: false });
    box(0.02, 0.07, 0.008, m.cherry, 0, -0.07, 0, sg, { cast: false });
    // 初始秒针：取 8 秒
    sg.rotation.z = -(8 / 60) * TAU;
  }
  return { group: g, secondHand: sg, seed: handSeed };
}

// ============================================================================
// 吊灯（暖色灯罩 + 发光内芯）
// ============================================================================
export function makePendant(parent, m, o) {
  const { x, y, z, ceilingY, r = 0.23, shade = null, strength = 1 } = o;
  const g = group(parent, 'pendant');
  g.position.set(x, y, z);
  // r 为灯罩下沿半径；罩体轮廓按 r 归一化，避免旧实现把 1.0 当成米导致灯罩直径约 2m
  const s = r;
  // 吊杆（从吊顶到灯罩顶）
  rod([0, ceilingY - y, 0], [0, 1.02 * s, 0], 0.012, m.ironDark, g, 6);
  cyl(0.045, 0.06, 0.05, 12, m.brass, 0, ceilingY - y - 0.03, 0, g);
  cyl(0.034, 0.045, 0.1, 12, m.brass, 0, 1.0 * s, 0, g);
  // 灯罩（旋转体，开口朝下）
  const pts = [
    new THREE.Vector2(0.17 * s, 0.95 * s),
    new THREE.Vector2(0.38 * s, 0.86 * s),
    new THREE.Vector2(0.68 * s, 0.56 * s),
    new THREE.Vector2(0.9 * s, 0.22 * s),
    new THREE.Vector2(1.0 * s, 0.02 * s),
    new THREE.Vector2(1.0 * s, 0.0),
  ];
  const shadeMesh = mesh(new THREE.LatheGeometry(pts, 22), shade || m.shadeOuter, g, 0, 0, 0);
  shadeMesh.castShadow = false;
  // 发光内盘与灯泡
  const disc = mesh(new THREE.CircleGeometry(0.88 * s, 20), m.bulbWarm, g, 0, 0.13 * s, 0, {
    rx: Math.PI / 2,
    cast: false,
    receive: false,
    noOutline: true,
  });
  disc.userData.noReflect = true;
  const bulb = sphere(0.26 * s, m.bulb, 0, 0.07 * s, 0, g, 12, 10, { cast: false, receive: false, noOutline: true });
  bulb.userData.noReflect = true;
  // 柔光片
  if (strength > 0) {
    const glowMat = new THREE.MeshBasicMaterial({
      map: m.glowTex,
      transparent: true,
      opacity: 0.42 * strength,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const glow = plane(2.3 * s, 2.3 * s, glowMat, 0, -0.16 * s, 0, g, {
      rx: -Math.PI / 2,
      cast: false,
      receive: false,
      noOutline: true,
      renderOrder: 2,
    });
    glow.userData.noReflect = true;
  }
  return g;
}

// ============================================================================
// 木叶吊扇（餐厅）
// ============================================================================
export function makeCeilingFan(parent, m, o) {
  const { x, y, z, ceilingY, speed = 1.2, phase = 0, blades = 5, bladeLen = 0.82, bladeW = 0.17, r = 0.14 } = o;
  const g = group(parent, 'ceilingFan');
  g.position.set(x, y, z);
  // 吊钟与吊杆
  cyl(0.055, 0.13, 0.09, 16, m.brass, 0, ceilingY - y - 0.045, 0, g);
  cyl(0.024, 0.024, ceilingY - y - 0.1, 10, m.ironDark, 0, (ceilingY - y - 0.09) / 2, 0, g);

  const spin = group(g, 'spin');
  // 电机壳
  cyl(r, r * 0.96, 0.13, 20, m.walnut, 0, 0, 0, spin);
  torus(r + 0.008, 0.016, m.brass, 0, -0.06, 0, spin, { rx: Math.PI / 2, ts: 26 });
  cyl(r * 0.72, r * 0.82, 0.05, 18, m.brass, 0, 0.085, 0, spin);
  // 扇叶
  for (let k = 0; k < blades; k++) {
    const holder = group(spin, 'blade');
    holder.rotation.y = (k / blades) * TAU;
    box(0.16, 0.065, 0.04, m.brass, r + 0.05, 0, 0, holder);
    roundedBox(bladeLen, bladeW, 0.022, 0.055, m.blade, r + 0.09 + bladeLen / 2, 0, 0, holder, { rx: 0.14 });
  }
  // 中央灯罩（暖光碗）
  cyl(0.075, 0.09, 0.08, 16, m.brass, 0, -0.1, 0, spin);
  const globe = sphere(0.135, m.bulbDim, 0, -0.2, 0, spin, 16, 12, { cast: false, receive: false, noOutline: true });
  globe.scale.set(1, 0.82, 1);
  globe.userData.noReflect = true;
  sphere(0.026, m.brass, 0, -0.32, 0, spin, 10, 8);

  return { group: g, spin, speed, phase };
}

// ============================================================================
// 红白格纹半截窗帘（轻微飘动）
// ============================================================================
export function makeCurtain(parent, m, o) {
  const { x, y, z, rotY = 0, w, h, scallops = 12, wave = 0.028, phase = 0, sway = 0.014 } = o;
  const cols = 84;
  const rows = 4;
  const freq = 22;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= cols; i++) {
    const u = i / cols;
    const X = (u - 0.5) * w;
    const yb = -h + 0.06 * (0.5 + 0.5 * Math.cos(u * TAU * scallops));
    const pz = wave * Math.sin(u * w * freq);
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const Y = v * yb;
      const Z = pz * (0.55 + 0.45 * v);
      pos.push(X, Y, Z);
      uv.push(X, Y);
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = (i + 1) * (rows + 1) + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const g = group(parent, 'curtain');
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const cloth = mesh(geo, m.gingham, g, 0, 0, 0);
  cloth.castShadow = false;
  cloth.receiveShadow = false;
  // 窗帘杆（沿本地 x 轴）
  const rodM = cyl(0.024, 0.024, w + 0.22, 8, m.brass, 0, 0.04, 0, g, { rz: Math.PI / 2 });
  rodM.castShadow = false;
  sphere(0.045, m.brass, -(w / 2 + 0.12), 0.04, 0, g, 10, 8, { cast: false });
  sphere(0.045, m.brass, w / 2 + 0.12, 0.04, 0, g, 10, 8, { cast: false });

  const base = Float32Array.from(geo.attributes.position.array);
  return {
    group: g,
    update(t) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i <= cols; i++) {
        const u = i / cols;
        for (let j = 0; j <= rows; j++) {
          const v = j / rows;
          const k = (i * (rows + 1) + j) * 3;
          const wgt = 1 - v; // 顶端固定，越往下摆动越明显
          arr[k + 2] =
            base[k + 2] +
            sway * Math.sin(t * 1.35 + u * w * 3.2 + phase) * wgt +
            sway * 0.45 * Math.sin(t * 2.1 + u * w * 6.1 + phase * 1.7) * wgt;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ============================================================================
// 热气粒子（Sprite，透明无描边，depthWrite:false）
// ============================================================================
export function makeSteam(parent, m, o) {
  const { x, y, z, count = 3, rise = 0.42, spread = 0.05, size = 0.2, speed = 0.3, opacity = 0.38, phase = 0, seed = 1, tint = 0xfffbf2 } = o;
  const r = rng(seed);
  const g = group(parent, 'steam');
  g.position.set(x, y, z);
  const items = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: m.puffTex,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      color: tint,
      toneMapped: true,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 6;
    sp.userData.noOutline = true;
    g.add(sp);
    items.push({
      sp,
      mat,
      off: i / count + r() * 0.18,
      dx: (r() - 0.5) * spread * 2,
      dz: (r() - 0.5) * spread * 1.2,
      ph: r() * TAU,
    });
  }
  return {
    group: g,
    update(t) {
      for (const it of items) {
        const p = frac(t * speed + it.off + phase);
        const sc = size * (0.5 + p * 1.15);
        it.sp.position.set(it.dx * (0.4 + p) + Math.sin(t * 0.8 + it.ph + p * 3) * 0.028 * (0.3 + p), p * rise, it.dz * (0.4 + p));
        it.sp.scale.set(sc, sc * 1.35, 1);
        it.mat.opacity = opacity * Math.pow(Math.max(0, Math.sin(Math.PI * p)), 0.8) * (1 - p * 0.25);
        it.mat.rotation = it.ph + t * 0.15 + p * 0.8;
      }
    },
  };
}

// ============================================================================
// 红白格纹桌布（顶面 + 四周自然垂边）
// ============================================================================
export function makeTablecloth(parent, m, o) {
  const { w, d, drop = 0.24, seed = 1 } = o;
  const W = w + 0.08;
  const D = d + 0.08;
  const r = rng(seed);
  const g = group(parent, 'tablecloth');
  // 顶面：圆角矩形（ShapeGeometry，UV 重映射到米）
  const top = new THREE.Shape();
  const rr0 = 0.07;
  const hw = W / 2;
  const hd = D / 2;
  top.moveTo(-hw + rr0, -hd);
  top.lineTo(hw - rr0, -hd);
  top.quadraticCurveTo(hw, -hd, hw, -hd + rr0);
  top.lineTo(hw, hd - rr0);
  top.quadraticCurveTo(hw, hd, hw - rr0, hd);
  top.lineTo(-hw + rr0, hd);
  top.quadraticCurveTo(-hw, hd, -hw, hd - rr0);
  top.lineTo(-hw, -hd + rr0);
  top.quadraticCurveTo(-hw, -hd, -hw + rr0, -hd);
  const topGeo = new THREE.ShapeGeometry(top, 6);
  {
    const p = topGeo.attributes.position;
    const uv = topGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    uv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
  }
  const topMesh = mesh(topGeo, m.gingham, g, 0, 0.012, 0);
  topMesh.castShadow = false;

  // 垂边：四边连续波浪裙摆，UV 同为米制
  const pos = [];
  const uv = [];
  const idx = [];
  const sides = [
    { n: [0, 0, 1], along: (s) => [s, D / 2] },
    { n: [1, 0, 0], along: (s) => [W / 2, s] },
    { n: [0, 0, -1], along: (s) => [-s, -D / 2] },
    { n: [-1, 0, 0], along: (s) => [-W / 2, -s] },
  ];
  const lens = [W, D, W, D];
  const rows = 3;
  let vBase = 0;
  sides.forEach((sd, si) => {
    const len = lens[si];
    const cs = Math.max(8, Math.round(len / 0.075));
    const ph = r() * TAU;
    for (let i = 0; i <= cs; i++) {
      const u = i / cs;
      const s = (u - 0.5) * len;
      const [ax, az] = sd.along(s);
      const off = 0.02 + 0.03 * Math.sin(u * len * 15 + ph) + 0.012 * Math.sin(u * len * 31 + ph * 2.1);
      const bottom = -(drop + 0.028 * Math.sin(u * len * 11 + ph * 1.3) + 0.016 * Math.sin(u * len * 23 + ph) + 0.018 * Math.sin(u * Math.PI));
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const flare = 0.022 * v * v;
        pos.push(ax + sd.n[0] * (off + flare), 0.006 + v * (bottom - 0.006), az + sd.n[2] * (off + flare));
        uv.push(u * len + si * 0.37, v * bottom);
      }
    }
    for (let i = 0; i < cs; i++) {
      for (let j = 0; j < rows; j++) {
        const a = vBase + i * (rows + 1) + j;
        const b = vBase + (i + 1) * (rows + 1) + j;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    vBase += (cs + 1) * (rows + 1);
  });
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skirtGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skirtGeo.setIndex(idx);
  skirtGeo.computeVertexNormals();
  const skirt = mesh(skirtGeo, m.gingham, g, 0, 0, 0);
  skirt.castShadow = false;
  return g;
}

// ============================================================================
// 纸箱（带胶带与手写标签）
// ============================================================================
export function makeCardboardBox(parent, m, o) {
  const { x, y, z, w, h, d, ry = 0, label = '', labelColor = '#243b62', sub = '', seed = 1, emblem = false } = o;
  const g = group(parent, 'cardboardBox');
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const r = rng(seed * 7 + 1);
  const body = box(w, h, d, m.kraft, 0, h / 2, 0, g);
  body.name = 'box';
  // 封箱胶带：顶面一条 + 前后各一条
  const tw = Math.min(0.15, w * 0.2);
  box(tw, 0.006, d + 0.012, m.tape, 0, h + 0.003, 0, g, { cast: false });
  box(tw, h + 0.004, 0.008, m.tape, 0, h / 2, d / 2 + 0.002, g, { cast: false });
  box(tw, h + 0.004, 0.008, m.tape, 0, h / 2, -d / 2 - 0.002, g, { cast: false });
  // 顶盖缝
  box(w * 0.94, 0.004, 0.012, m.trim, 0, h + 0.002, 0, g, { cast: false });

  if (label) {
    const tex = canvasTexture(512, 320, (c, cw, ch) => {
      c.clearRect(0, 0, cw, ch);
      const rr0 = rng(seed * 13 + 5);
      // 手写文字
      const lines = label.split('\n');
      const size = lines.length > 1 ? 104 : 128;
      lines.forEach((ln, i) => {
        handText(c, ln, cw / 2 + (rr0() - 0.5) * 14, 108 + i * (size * 0.95), {
          size,
          weight: '800',
          font: JP_SANS,
          color: labelColor,
          seed: seed + i,
          jitter: 4,
          rot: 0.035,
        });
      });
      // 手绘下划线
      c.strokeStyle = labelColor;
      c.lineWidth = 9;
      c.lineCap = 'round';
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(70, 108 + lines.length * (size * 0.95) - 46);
      c.quadraticCurveTo(cw / 2, 108 + lines.length * (size * 0.95) - 34, cw - 66, 108 + lines.length * (size * 0.95) - 48);
      c.stroke();
      c.globalAlpha = 1;
      if (sub) {
        handText(c, sub, cw / 2, ch - 38, { size: 44, weight: '700', color: '#3a2c20', seed: seed + 9, jitter: 2 });
      }
      if (emblem) {
        // 易碎品小酒杯图标
        c.strokeStyle = '#a52f22';
        c.lineWidth = 10;
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(cw - 92, 28);
        c.lineTo(cw - 30, 28);
        c.quadraticCurveTo(cw - 32, 86, cw - 61, 92);
        c.quadraticCurveTo(cw - 90, 86, cw - 92, 28);
        c.moveTo(cw - 61, 92);
        c.lineTo(cw - 61, 124);
        c.moveTo(cw - 84, 126);
        c.lineTo(cw - 38, 126);
        c.stroke();
      }
    });
    const lw = Math.min(w * 0.8, 1.1);
    const lh = lw * (320 / 512);
    const lab = plane(lw, lh, textPlateMat(tex), 0.01, h * 0.52, d / 2 + 0.006, g, {
      cast: false,
      receive: false,
      noOutline: true,
      rz: (r() - 0.5) * 0.04,
    });
    lab.userData.noReflect = true;
  }
  return g;
}

// ============================================================================
// 小物件：玻璃杯、瓶子
// ============================================================================
export function makeGlass(parent, m, x, y, z, o = {}) {
  const r = o.r || 0.036;
  const h = o.h || 0.11;
  const g = group(parent, 'glass');
  g.position.set(x, y, z);
  const body = cyl(r, r * 0.86, h, 12, m.glass, 0, h / 2, 0, g, { cast: false, receive: false, noOutline: true, open: true });
  body.renderOrder = 4;
  const bot = cyl(r * 0.86, r * 0.86, 0.008, 12, m.glass, 0, 0.004, 0, g, { cast: false, receive: false, noOutline: true });
  bot.renderOrder = 4;
  if (o.water) {
    cyl(r * 0.8, r * 0.76, h * 0.55, 10, o.waterMat || m.glassWarm, 0, 0.02 + h * 0.27, 0, g, { cast: false, receive: false, noOutline: true });
  }
  return g;
}

export function makeBottle(parent, m, mat, x, y, z, o = {}) {
  const s = o.scale || 1;
  const h = (o.h || 0.27) * s;
  const r = (o.r || 0.042) * s;
  const geos = [];
  pushCyl(geos, r * 0.92, r, h * 0.6, 10, 0, h * 0.3, 0);
  pushCyl(geos, r * 0.36, r * 0.92, h * 0.2, 10, 0, h * 0.7, 0);
  pushCyl(geos, r * 0.34, r * 0.34, h * 0.22, 10, 0, h * 0.89, 0);
  pushCyl(geos, r * 0.38, r * 0.38, h * 0.07, 10, 0, h * 0.98, 0);
  const g = merged(geos, mat, parent);
  g.position.set(x, y, z);
  return g;
}

// 合并型小方桌（桌腿 + 裙边），返回木作组；桌面另加桌布
export function makeTableBase(parent, m, o) {
  const { x, y, z, w, d, h = 0.72, ry = 0, wood = null } = o;
  const g = group(parent, 'tableBase');
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const wm = wood || m.walnut;
  const legs = [];
  const lx = w / 2 - 0.09;
  const lz = d / 2 - 0.09;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushBox(legs, 0.07, h - 0.05, 0.07, sx * lx, (h - 0.05) / 2, sz * lz);
    }
  }
  // 裙边
  pushBox(legs, w - 0.14, 0.08, 0.035, 0, h - 0.11, d / 2 - 0.06);
  pushBox(legs, w - 0.14, 0.08, 0.035, 0, h - 0.11, -(d / 2 - 0.06));
  pushBox(legs, 0.035, 0.08, d - 0.14, w / 2 - 0.06, h - 0.11, 0);
  pushBox(legs, 0.035, 0.08, d - 0.14, -(w / 2 - 0.06), h - 0.11, 0);
  // 横撑
  pushBox(legs, 0.04, 0.04, d - 0.2, lx, 0.14, 0);
  pushBox(legs, 0.04, 0.04, d - 0.2, -lx, 0.14, 0);
  merged(legs, wm, g);
  // 桌面木芯（桌布下）
  box(w, 0.055, d, m.oak, 0, h - 0.03, 0, g);
  return g;
}
