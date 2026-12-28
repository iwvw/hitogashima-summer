// 区块 D 公共工具：小镇专用材质、招牌贴图、几何合批器与可复用几何。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, basic, GRADIENT, PALETTE } from '../core/materials.js';
import {
  canvasTexture,
  fillNoise,
  woodTexture,
  stoneTexture,
  rng,
  range,
  clamp,
  lerp,
  TAU,
} from '../core/utils.js';

// ---------- 通用小贴图 ----------
function plasterTexture(seed, base, streakColor = '90,88,80') {
  const r = rng(seed);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 14 + r() * 46;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() > 0.5 ? 'rgba(255,252,240,0.10)' : `rgba(${streakColor},0.07)`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    fillNoise(g, w, h, r, { alpha: 0.05, light: false, count: 1300, size: 2 });
    // 雨痕
    for (let i = 0; i < 7; i++) {
      const x = r() * w;
      const len = 26 + r() * 80;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, `rgba(${streakColor},0.15)`);
      gr.addColorStop(1, `rgba(${streakColor},0)`);
      g.fillStyle = gr;
      g.fillRect(x, r() * h * 0.3, 2 + r() * 4, len);
    }
  });
}

// 石板路 / 平台铺装
function pavingTexture(seed, base = '#bdb7a8') {
  const r = rng(seed);
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#7f7b70';
    g.fillRect(0, 0, w, h);
    const cols = 5;
    const rows = 7;
    const cw = w / cols;
    const rh = h / rows;
    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * cw * 0.5 + (r() - 0.5) * 12;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        const y = row * rh;
        const tone = 0.86 + r() * 0.24;
        const warm = r() * 8;
        g.fillStyle = `rgb(${Math.floor(184 * tone + warm)},${Math.floor(178 * tone + warm * 0.6)},${Math.floor(164 * tone)})`;
        g.beginPath();
        g.roundRect(x + 4, y + 4, cw - 8, rh - 8, 6);
        g.fill();
        g.fillStyle = 'rgba(255,255,245,0.14)';
        g.fillRect(x + 10, y + 6, cw - 20, 3);
        g.fillStyle = 'rgba(40,46,52,0.16)';
        g.fillRect(x + 8, y + rh - 11, cw - 16, 4);
        for (let k = 0; k < 3; k++) {
          g.fillStyle = `rgba(${r() > 0.5 ? '255,255,245' : '50,55,55'},${0.04 + r() * 0.05})`;
          g.beginPath();
          g.arc(x + 10 + r() * (cw - 20), y + 10 + r() * (rh - 20), 3 + r() * 9, 0, TAU);
          g.fill();
        }
      }
    }
    // 石缝青苔
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const y = r() * h;
      g.fillStyle = `rgba(96,126,72,${0.10 + r() * 0.14})`;
      g.beginPath();
      g.ellipse(x, y, 4 + r() * 14, 2 + r() * 6, r() * 3, 0, TAU);
      g.fill();
    }
    fillNoise(g, w, h, r, { alpha: 0.06, light: false, count: 2600, size: 2 });
  });
}

function gravelTexture(seed = 5) {
  const r = rng(seed);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#dedbd0';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 1 + r() * 2.4;
      g.fillStyle = r() > 0.45 ? `rgba(255,255,250,${0.15 + r() * 0.25})` : `rgba(120,120,112,${0.10 + r() * 0.2})`;
      g.fillRect(x, y, s, s);
    }
    // 耙痕
    for (let y = 10; y < h; y += 22) {
      g.strokeStyle = 'rgba(120,118,110,0.10)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  });
}

// 日式瓦：竖垄 + 叠瓦阴影
function kawaraTexture(seed, base = '#33414f') {
  const r = rng(seed);
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const cols = 10;
    const rows = 8;
    const cw = w / cols;
    const rh = h / rows;
    for (let c = 0; c < cols; c++) {
      const x0 = c * cw;
      const gr = g.createLinearGradient(x0, 0, x0 + cw, 0);
      gr.addColorStop(0, 'rgba(8,14,24,0.40)');
      gr.addColorStop(0.34, 'rgba(255,255,255,0.04)');
      gr.addColorStop(0.58, 'rgba(165,195,225,0.20)');
      gr.addColorStop(0.82, 'rgba(255,255,255,0.04)');
      gr.addColorStop(1, 'rgba(8,14,24,0.44)');
      g.fillStyle = gr;
      g.fillRect(x0, 0, cw, h);
    }
    for (let row = 0; row < rows; row++) {
      const y = row * rh;
      const gr = g.createLinearGradient(0, y + rh * 0.7, 0, y + rh);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.82, 'rgba(5,10,18,0.46)');
      gr.addColorStop(1, 'rgba(5,10,18,0.62)');
      g.fillStyle = gr;
      g.fillRect(0, y + rh * 0.7, w, rh * 0.3);
      g.fillStyle = 'rgba(205,228,245,0.15)';
      g.fillRect(0, y + 1, w, 2.6);
      for (let c = 0; c < cols; c++) {
        if (r() > 0.55) {
          g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.07})`;
          g.fillRect(c * cw + 2, y + 3, cw - 4, rh - 6);
        }
      }
    }
    fillNoise(g, w, h, r, { alpha: 0.05, light: true, count: 1100, size: 2 });
  });
}

// 石材细颗粒（台阶、石构）
function speckleTexture(seed, base) {
  const r = rng(seed);
  return canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = r() > 0.5 ? `rgba(255,255,245,${0.05 + r() * 0.12})` : `rgba(50,55,60,${0.04 + r() * 0.10})`;
      const s = 1 + r() * 3;
      g.fillRect(r() * w, r() * h, s, s);
    }
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = `rgba(60,64,68,${0.10 + r() * 0.10})`;
      g.lineWidth = 1;
      g.beginPath();
      let x = r() * w;
      let y = r() * h;
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 26;
        y += (r() - 0.5) * 26;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

function brickTexture(seed = 9, base = '#9a5a45') {
  const r = rng(seed);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#6d5648';
    g.fillRect(0, 0, w, h);
    const rows = 10;
    const cols = 4;
    const rh = h / rows;
    const cw = w / cols;
    for (let row = 0; row < rows; row++) {
      const off = row % 2 ? cw / 2 : 0;
      for (let c = -1; c <= cols; c++) {
        const tone = 0.84 + r() * 0.3;
        g.fillStyle = `rgb(${Math.floor(158 * tone)},${Math.floor(92 * tone)},${Math.floor(70 * tone)})`;
        g.fillRect(c * cw + off + 2, row * rh + 2, cw - 4, rh - 4);
        g.fillStyle = 'rgba(255,235,215,0.10)';
        g.fillRect(c * cw + off + 4, row * rh + 3, cw - 8, 2);
      }
    }
    fillNoise(g, w, h, r, { alpha: 0.07, light: false, count: 900, size: 2 });
  });
}

function stripeTexture(colors, n = 8, seed = 3) {
  const r = rng(seed);
  return canvasTexture(256, 64, (g, w, h) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[i % colors.length];
      g.fillRect(Math.floor((i * w) / n), 0, Math.ceil(w / n) + 1, h);
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '40,30,20'},${0.03 + r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 8, 1 + r() * 3);
    }
  });
}

// ---------- 材质库 ----------
export function createTownMaterials(ctx) {
  const tex = {
    plasterCream: plasterTexture(101, '#eee2c8', '105,92,72'),
    plasterWhite: plasterTexture(102, '#f2ede0', '100,100,96'),
    plasterPeach: plasterTexture(103, '#e9cfb2', '112,90,70'),
    plasterGrey: plasterTexture(104, '#d8d5ca', '84,88,92'),
    woodDark: woodTexture(111, { base: '#5c3c2d', vertical: true, planks: 8 }),
    woodMid: woodTexture(112, { base: '#83573a', vertical: true, planks: 8 }),
    woodWeathered: woodTexture(113, { base: '#75665a', vertical: true, planks: 8 }),
    woodSiding: woodTexture(114, { base: '#a07c58', vertical: false, planks: 8 }),
    kawaraIndigo: kawaraTexture(121, '#323f4f'),
    kawaraSlate: kawaraTexture(122, '#42536a'),
    kawaraTeal: kawaraTexture(123, '#3a5955'),
    kawaraBrown: kawaraTexture(124, '#4b413b'),
    kawaraRust: kawaraTexture(125, '#7a5141'),
    stoneWall: stoneTexture(131, { repeat: [1, 1], rows: 6, mortar: '#8a887d' }),
    stoneWallMoss: stoneTexture(132, { repeat: [1, 1], rows: 6, mortar: '#75816c' }),
    stepLight: speckleTexture(141, '#c9c3b4'),
    stepMid: speckleTexture(142, '#b9b3a4'),
    stepDark: speckleTexture(143, '#a6a193'),
    paving: pavingTexture(151),
    gravel: gravelTexture(152),
    brick: brickTexture(153),
    stripeRed: stripeTexture(['#d7462f', '#f3e8d2'], 12, 154),
  };

  const M = {};
  const T = (color, map, extra = {}) => toon(color, { map, soft: true, ...extra });
  M.plasterCream = T(0xffffff, tex.plasterCream);
  M.plasterWhite = T(0xffffff, tex.plasterWhite);
  M.plasterPeach = T(0xffffff, tex.plasterPeach);
  M.plasterGrey = T(0xffffff, tex.plasterGrey);
  M.woodDark = toon(0xffffff, { map: tex.woodDark });
  M.woodMid = toon(0xffffff, { map: tex.woodMid });
  M.woodWeathered = toon(0xffffff, { map: tex.woodWeathered });
  M.woodSiding = toon(0xffffff, { map: tex.woodSiding });
  M.woodBeam = toon(0x4a2e22);
  M.woodBeamLight = toon(0x6b4630);
  M.woodWarm = toon(0xa2693f);
  M.woodPale = toon(0xdcbb8d);
  M.woodCream = toon(0xe7d3ad);
  M.woodRed = toon(0xe2462d);
  M.woodRedDark = toon(0xb23322);
  M.woodBlack = toon(0x1b1d24);
  M.woodGreen = toon(0x2f5b53);
  M.woodNavy = toon(0x1d3552);

  M.roofIndigo = toon(0xffffff, { map: tex.kawaraIndigo });
  M.roofSlate = toon(0xffffff, { map: tex.kawaraSlate });
  M.roofTeal = toon(0xffffff, { map: tex.kawaraTeal });
  M.roofBrown = toon(0xffffff, { map: tex.kawaraBrown });
  M.roofRust = toon(0xffffff, { map: tex.kawaraRust });
  M.roofTrim = toon(0x2a3540);
  M.roofTrimLight = toon(0x516274);

  M.stoneWall = T(0xffffff, tex.stoneWall);
  M.stoneWallMoss = T(0xe6ead8, tex.stoneWallMoss);
  M.stepLight = T(0xffffff, tex.stepLight);
  M.stepMid = T(0xffffff, tex.stepMid);
  M.stepDark = T(0xffffff, tex.stepDark);
  M.paving = T(0xffffff, tex.paving, { repeat: [1, 1] });
  M.gravel = T(0xffffff, tex.gravel);
  M.brick = T(0xffffff, tex.brick);
  M.gravelTextureRef = tex.gravel;

  M.stoneLight = toon(0xc9c4b7);
  M.stoneDark = toon(0x928e84);
  M.stoneCarved = toon(0xa8a397);
  M.counterStone = toon(0xd3cec1);
  M.concrete = toon(0xd9d5c9, { soft: true });
  M.concretePole = toon(0xb9b7ad, { soft: true });
  M.concreteShade = toon(0xb3b1a7, { soft: true });
  M.foundation = toon(0x8f8b80);

  M.metalDark = toon(0x24272f);
  M.metalSteel = toon(0xaab3bc);
  M.metalRust = toon(0x8a5a3e);
  M.metalCopper = toon(0x5b8a7c);
  M.brass = toon(0xc99b4b);
  M.chrome = toon(0xdfe7ee);
  M.tire = toon(0x22242b);
  M.bikeCream = toon(0xe4dac2);
  M.bikeBlue = toon(0x8db6c8);

  M.winDark = toon(0x2b3e52);
  M.winDark2 = toon(0x3a4f60);
  M.winWarm = basic(0xffd486, { toneMapped: false });
  M.winWarmDim = basic(0xf0b866, { toneMapped: false });
  M.glowWarm = basic(0xffe2a0, { toneMapped: false });
  M.glowPaper = basic(0xfff0c8, { toneMapped: false });

  M.leafDeep = toon(0x1f5a3c);
  M.leafMid = toon(0x2f7a49);
  M.leafBright = toon(0x59a84b);
  M.leafSun = toon(0x8cc45a);
  M.trunk = toon(0x5c4333);
  M.trunkDark = toon(0x473428);
  M.hydraBlue = toon(0x6fb5ea);
  M.hydraBlue2 = toon(0x93cdf0);
  M.hydraPurple = toon(0x8e7dd8);
  M.hydraLilac = toon(0xb39ae4);
  M.hydraPink = toon(0xeba3bd);
  M.flowerYellow = toon(0xffd24a);
  M.flowerRed = toon(0xe9584a);
  M.moss = toon(0x5c8a4a);
  M.mossDark = toon(0x3f6b3e);

  M.clothWhite = toon(0xf5f2e8, { side: THREE.DoubleSide, soft: true });
  M.clothBlue = toon(0x9bc4de, { side: THREE.DoubleSide, soft: true });
  M.clothPink = toon(0xf0b3b5, { side: THREE.DoubleSide, soft: true });
  M.clothYellow = toon(0xf4d476, { side: THREE.DoubleSide, soft: true });
  M.clothMatch = toon(0xf5f2e8, { side: THREE.DoubleSide, soft: true, map: stripeTexture(['#f4efe2', '#f4efe2', '#e8a0a0', '#e8a0a0'], 16, 161) });
  M.clothStripeBlue = toon(0xf5f2e8, { side: THREE.DoubleSide, soft: true, map: stripeTexture(['#f2efe4', '#8fb9d8'], 10, 162) });

  M.plasticBlue = toon(0x2e7fc2);
  M.plasticRed = toon(0xd84a3c);
  M.plasticGreen = toon(0x3f9a68);
  M.plasticYellow = toon(0xf0c93e);
  M.plasticOrange = toon(0xef7a33);
  M.plasticGrey = toon(0x9aa0a4);
  M.plasticWhite = toon(0xf1eee4, { soft: true });

  M.paper = toon(0xfbfaf4, { side: THREE.DoubleSide, soft: true });
  M.rope = toon(0xc9ab78);
  M.ropeDark = toon(0x9c7f52);
  M.bamboo = toon(0xbfa566);
  M.bambooGreen = toon(0x7f9a56);
  M.tan = toon(0xc8a474);
  M.terracotta = toon(0xb96f4c);
  M.bagCloth = toon(0xffffff, { map: stripeTexture(['#e7dcc2', '#d9c9a4', '#e7dcc2', '#b3c6c0'], 24, 163) });

  // 透明玻璃：不带描边
  M.floorWood = toon(0xffffff, { map: woodTexture(171, { base: '#b98a5a', vertical: false, planks: 12 }), soft: true });
  M.ceilingWood = toon(0xffffff, { map: woodTexture(172, { base: '#8b6243', vertical: false, planks: 10 }) });
  M.awning = toon(0xffffff, { map: tex.stripeRed, side: THREE.DoubleSide, soft: true });
  M.awningGreen = toon(0xffffff, { map: stripeTexture(['#2f6f58', '#efe7d2'], 12, 155), side: THREE.DoubleSide, soft: true });
  M.awningWine = toon(0xffffff, { map: stripeTexture(['#8d3040', '#efe3cd'], 12, 156), side: THREE.DoubleSide, soft: true });
  M.solar = toon(0x1f3552);
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd2f1ff,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const glassHi = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.10,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  // 树冠用顶点色材质（合成到单独网格，不参与静态合批）
  const foliageVC = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRADIENT, vertexColors: true });
  return { mats: M, glass, glassHi, foliageVC, tex };
}

// ---------- 招牌 / 文字平面 ----------
export function textPlane(parent, tex, w, h, x, y, z, opts = {}) {
  const mat =
    opts.toneMapped === undefined || opts.toneMapped
      ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide, toneMapped: false, alphaTest: opts.alphaTest ?? 0, depthWrite: opts.depthWrite ?? true })
      : new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.noOutline = true;
  m.userData.noReflect = true;
  if (opts.order !== undefined) m.renderOrder = opts.order;
  m.name = opts.name || 'town:text';
  if (parent) parent.add(m);
  return m;
}

// ---------- 合批器 ----------
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  const u = uv.array;
  for (let i = 0; i < u.length; i += 2) {
    u[i] *= su;
    u[i + 1] *= sv;
  }
  uv.needsUpdate = true;
  return geo;
}

export class Batcher {
  constructor() {
    this.buckets = new Map();
    this.added = 0;
  }
  add(key, geo) {
    if (!geo) return;
    if (geo.index) {
      const ng = geo.toNonIndexed();
      geo.dispose();
      geo = ng;
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      const n = geo.attributes.position.count;
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    let arr = this.buckets.get(key);
    if (!arr) {
      arr = [];
      this.buckets.set(key, arr);
    }
    arr.push(geo);
    this.added++;
  }
  flush(parent, mats, opts = {}) {
    const out = {};
    for (const [key, geos] of this.buckets) {
      const mat = mats[key];
      if (!mat) {
        console.warn('[town] missing material for bucket', key);
        geos.forEach((g) => g.dispose());
        continue;
      }
      // 分块合并，单块过大时拆成多个 mesh，保持稳妥
      const chunkSize = 900;
      for (let start = 0, part = 0; start < geos.length; start += chunkSize, part++) {
        const slice = geos.slice(start, start + chunkSize);
        const merged = mergeGeoSafe(slice);
        slice.forEach((g) => g.dispose());
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, mat);
        mesh.name = `town:${key}${part ? ':' + part : ''}`;
        mesh.castShadow = opts.cast !== false;
        mesh.receiveShadow = opts.receive !== false;
        const noOutline = mat.transparent || mat.depthWrite === false || opts.noOutlineKeys?.includes(key);
        if (noOutline) mesh.userData.noOutline = true;
        parent.add(mesh);
        out[key] = mesh;
      }
    }
    this.buckets.clear();
    return out;
  }
}

function mergeGeoSafe(geos) {
  if (!geos.length) return null;
  try {
    const merged = mergeGeometries(geos, false);
    if (merged) return merged;
  } catch (err) {
    console.warn('[town] merge failed, fallback to concat', err);
  }
  return concatGeos(geos);
}

function concatGeos(geos) {
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of geos) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    const u = g.attributes.uv.array;
    pos.set(p, o * 3);
    nor.set(n, o * 3);
    uv.set(u, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

// 带局部坐标变换的几何收集器；用于单栋房屋/单件构筑物的局部坐标建模
export class Kit {
  constructor(batcher, base = null) {
    this.b = batcher;
    this.base = base;
  }
  // 以局部矩阵创建子收集器（平移 + 绕 y 旋转，可选额外旋转）
  view(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(1, 1, 1));
    const m = this.base ? new THREE.Matrix4().multiplyMatrices(this.base, local) : local;
    return new Kit(this.b, m);
  }
  addGeo(key, geo, x = 0, y = 0, z = 0, opts = {}) {
    _e.set(opts.rx || 0, opts.ry || 0, opts.rz || 0, 'XYZ');
    _q.setFromEuler(_e);
    const sx = opts.sx ?? opts.s ?? 1;
    const sy = opts.sy ?? opts.s ?? 1;
    const sz = opts.sz ?? opts.s ?? 1;
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    if (this.base) _m.premultiply(this.base);
    geo.applyMatrix4(_m);
    if (opts.uv) {
      const su = Array.isArray(opts.uv) ? opts.uv[0] : opts.uv;
      const sv = Array.isArray(opts.uv) ? opts.uv[1] : opts.uv;
      scaleUV(geo, su, sv);
    }
    this.b.add(key, geo);
    return this;
  }
  addRaw(key, geo) {
    this.b.add(key, geo);
    return this;
  }
  box(key, w, h, d, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (opts.uv0) scaleUV(g, opts.uv0[0], opts.uv0[1]);
    return this.addGeo(key, g, x, y, z, opts);
  }
  boxB(key, w, h, d, x = 0, yBase = 0, z = 0, opts = {}) {
    return this.box(key, w, h, d, x, yBase + h / 2, z, opts);
  }
  cyl(key, rt, rb, h, seg, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!opts.open);
    return this.addGeo(key, g, x, y, z, opts);
  }
  cone(key, r, h, seg, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.ConeGeometry(r, h, seg, 1, !!opts.open);
    return this.addGeo(key, g, x, y, z, opts);
  }
  sphere(key, r, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.SphereGeometry(r, opts.ws || 12, opts.hs || 8);
    return this.addGeo(key, g, x, y, z, opts);
  }
  ico(key, r, detail, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    return this.addGeo(key, g, x, y, z, opts);
  }
  plane(key, w, h, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.PlaneGeometry(w, h, opts.wSeg || 1, opts.hSeg || 1);
    return this.addGeo(key, g, x, y, z, opts);
  }
  torus(key, R, r, x = 0, y = 0, z = 0, opts = {}) {
    const g = new THREE.TorusGeometry(R, r, opts.rs || 6, opts.ts || 16, opts.arc || TAU);
    return this.addGeo(key, g, x, y, z, opts);
  }
  rod(key, a, b, r, opts = {}) {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    if (len < 1e-5) return this;
    const g = new THREE.CylinderGeometry(opts.r2 ?? r, r, len, opts.seg || 6, 1, !!opts.open);
    _q.setFromUnitVectors(UP, dir.normalize());
    _v.copy(va).add(vb).multiplyScalar(0.5);
    _m.compose(_v, _q, _s.set(1, 1, 1));
    if (this.base) _m.premultiply(this.base);
    g.applyMatrix4(_m);
    this.b.add(key, g);
    return this;
  }
  tube(key, pts, r, opts = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const g = new THREE.TubeGeometry(curve, opts.seg || 16, r, opts.radial || 5, !!opts.closed);
    return this.addGeo(key, g, 0, 0, 0, {});
  }
  // 经世界矩阵变换任意几何到局部坐标
  addMatrix(key, geo, matrix) {
    const m = this.base ? _m2.multiplyMatrices(this.base, matrix) : matrix;
    geo.applyMatrix4(m);
    this.b.add(key, geo);
    return this;
  }
  worldPoint(lx, ly, lz) {
    const v = new THREE.Vector3(lx, ly, lz);
    if (this.base) v.applyMatrix4(this.base);
    return v;
  }
  worldDir(lx, ly, lz) {
    const v = new THREE.Vector3(lx, ly, lz);
    if (this.base) v.transformDirection(this.base);
    return v;
  }
}

// ---------- 特殊几何辅助 ----------

// 沿 x 的弯曲梁（鸟居笠木/岛木）：底边中心在 y=0，两端向上翘起 rise
export function curvedBeamGeo(length, height, depth, rise, pow = 2.4, seg = 22) {
  const pos = [];
  const uv = [];
  const idx = [];
  const hl = length / 2;
  const hd = depth / 2;
  const yAt = (x) => rise * Math.pow(Math.abs(x) / hl, pow);
  // 6 个面：前(z+)、后(z-)、顶、底、左端、右端；用非索引三角形输出
  const pushQuad = (a, b, c, d, u0, v0, u1, v1) => {
    // a,b,c,d 逆时针（从外侧看）
    const tri = (p, q, r, up, uq, ur) => {
      pos.push(...p, ...q, ...r);
      uv.push(...up, ...uq, ...ur);
    };
    tri(a, b, c, [u0, v0], [u1, v0], [u1, v1]);
    tri(a, c, d, [u0, v0], [u1, v1], [u0, v1]);
  };
  for (let i = 0; i < seg; i++) {
    const x0 = -hl + (length * i) / seg;
    const x1 = -hl + (length * (i + 1)) / seg;
    const y0 = yAt(x0);
    const y1 = yAt(x1);
    const u0 = (x0 + hl) / length;
    const u1 = (x1 + hl) / length;
    // 前面 (+z)
    pushQuad([x0, y0, hd], [x1, y1, hd], [x1, y1 + height, hd], [x0, y0 + height, hd], u0, 0, u1, 1);
    // 后面 (-z)
    pushQuad([x1, y1, -hd], [x0, y0, -hd], [x0, y0 + height, -hd], [x1, y1 + height, -hd], u1, 0, u0, 1);
    // 顶面
    pushQuad([x0, y0 + height, hd], [x1, y1 + height, hd], [x1, y1 + height, -hd], [x0, y0 + height, -hd], u0, 1, u1, 0);
    // 底面
    pushQuad([x1, y1, hd], [x0, y0, hd], [x0, y0, -hd], [x1, y1, -hd], u1, 0, u0, 1);
  }
  // 两端封口
  const yE = yAt(hl);
  pushQuad([hl, yE, -hd], [hl, yE, hd], [hl, yE + height, hd], [hl, yE + height, -hd], 0, 0, 1, 1);
  pushQuad([-hl, yE, hd], [-hl, yE, -hd], [-hl, yE + height, -hd], [-hl, yE + height, hd], 0, 0, 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// 山墙三角柱：x∈[0,width]，z∈[-halfZ,halfZ]，屋脊在 z=0, y=height
export function gablePrismGeo(width, halfZ, height) {
  const shape = new THREE.Shape();
  shape.moveTo(-halfZ, 0);
  shape.lineTo(halfZ, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 1 });
  // 旋转：shape x -> world -z, extrude z -> world x
  g.rotateY(Math.PI / 2);
  g.translate(0, 0, 0);
  return g;
}

// 四坡下檐（入母屋下部）：底矩形 w×d（y=0）收分到顶矩形 wt×dt（y=h），四面闭合（无底）
export function hipSkirtGeo(w, d, wt, dt, h) {
  const pos = [];
  const uv = [];
  const quad = (a, b, c, d2, u0, v0, u1, v1) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d2);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };
  const hw = w / 2, hd = d / 2, hwt = wt / 2, hdt = dt / 2;
  const fbl = [-hw, 0, hd], fbr = [hw, 0, hd], ftl = [-hwt, h, hdt], ftr = [hwt, h, hdt];
  const bbl = [-hw, 0, -hd], bbr = [hw, 0, -hd], btl = [-hwt, h, -hdt], btr = [hwt, h, -hdt];
  const slope = Math.hypot(hd - hdt, h);
  quad(fbl, fbr, ftr, ftl, 0, 0, w / 3, slope / 2.4);
  quad(bbr, bbl, btl, btr, 0, 0, w / 3, slope / 2.4);
  const slopeS = Math.hypot(hw - hwt, h);
  quad(bbl, fbl, ftl, btl, 0, 0, d / 3, slopeS / 2.4);
  quad(fbr, bbr, btr, ftr, 0, 0, d / 3, slopeS / 2.4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// 带顶点色的树冠团块：非索引面片 + 每面颜色明暗，呈现手绘动画质感
export function blobGeo(radius, seed, baseColor, opts = {}) {
  const r = rng(seed);
  const detail = opts.detail ?? 1;
  let g = new THREE.IcosahedronGeometry(radius, detail);
  // IcosahedronGeometry 在新版 three 里已是非索引几何，按需转换避免控制台警告
  if (g.index) g = g.toNonIndexed();
  const pos = g.attributes.position;
  const sx = opts.sx ?? 1;
  const sy = opts.sy ?? 0.86;
  const sz = opts.sz ?? 1;
  const amp = opts.jitter ?? radius * 0.22;
  // 用位置哈希保证共享顶点位移一致，避免面片裂开
  const hash = (x, y, z, k) => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 3.17) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const kx = Math.round(x * 100) / 100;
    const ky = Math.round(y * 100) / 100;
    const kz = Math.round(z * 100) / 100;
    const f = 1 + (hash(kx, ky, kz, 1) - 0.5) * (amp / radius) * 2;
    pos.setXYZ(i, x * f * sx, y * f * sy, z * f * sz);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  // 每面颜色
  const colors = new Float32Array(pos.count * 3);
  const base = new THREE.Color(baseColor);
  const sun = new THREE.Vector3(-0.42, 0.8, 0.43).normalize();
  const nrm = g.attributes.normal;
  const col = new THREE.Color();
  for (let f = 0; f < pos.count; f += 3) {
    const nx = nrm.getX(f);
    const ny = nrm.getY(f);
    const nz = nrm.getZ(f);
    const ndl = clamp(nx * sun.x + ny * sun.y + nz * sun.z, -1, 1);
    const hueShift = (r() - 0.5) * 0.035;
    const lightShift = (r() - 0.5) * 0.09 + ndl * 0.05;
    col.copy(base).offsetHSL(hueShift, 0, lightShift);
    for (let k = 0; k < 3; k++) {
      colors[(f + k) * 3] = col.r;
      colors[(f + k) * 3 + 1] = col.g;
      colors[(f + k) * 3 + 2] = col.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// 标准瓦屋顶：两坡 + 屋脊 + 瓦垄 + 鬼瓦；局部坐标：屋脊沿 x，中心在 (0, eaveY, zCenter)
// 返回实际使用的几何参数信息，便于外部挂烟囱、天线等。
export function buildGableRoof(kit, def) {
  const {
    w, // 屋脊方向长度（墙体外皮）
    d, // 进深（墙体外皮）
    eaveY, // 檐口墙顶高度（局部 y）
    ridgeY,
    overhang = 0.65, // 前后出檐
    gableOver = 0.45, // 山墙出檐
    roofKey = 'roofIndigo',
    trimKey = 'roofTrim',
    zc = 0,
    tileW = 3.0,
    tileL = 2.4,
    ribs = true,
    ridgeOrnament = true,
    xOff = 0,
  } = def;
  const halfD = d / 2 + overhang;
  const rise = ridgeY - eaveY;
  const slopeDrop = (rise / (d / 2)) * overhang;
  const eaveEdgeY = eaveY - slopeDrop;
  const L = Math.hypot(halfD, ridgeY - eaveEdgeY);
  const angle = Math.atan2(ridgeY - eaveEdgeY, halfD);
  const rw = w + gableOver * 2;
  const thick = 0.16;
  // 两坡屋面板
  const midY = (ridgeY + eaveEdgeY) / 2 + thick * 0.5;
  const midZ = halfD / 2;
  // 前坡 (+z)：绕 x 正转，+z 端下降
  kit.box(roofKey, rw, thick, L, xOff, midY, zc + midZ, { rx: angle, uv: [rw / tileW, L / tileL] });
  // 后坡 (-z)
  kit.box(roofKey, rw, thick, L, xOff, midY, zc - midZ, { rx: -angle, uv: [rw / tileW, L / tileL] });
  // 檐口封边（木/瓦端头）
  const eaveZ = halfD;
  const edgeThick = 0.12;
  kit.box(trimKey, rw + 0.04, edgeThick + 0.06, 0.16, xOff, eaveEdgeY + 0.02, zc + eaveZ - 0.02, { rx: angle * 0.35 });
  kit.box(trimKey, rw + 0.04, edgeThick + 0.06, 0.16, xOff, eaveEdgeY + 0.02, zc - eaveZ + 0.02, { rx: -angle * 0.35 });
  // 檐口圆瓦当（一排小圆柱端面）
  if (ribs) {
    const n = Math.max(4, Math.round(rw / 0.42));
    for (let i = 0; i < n; i++) {
      const x = xOff - rw / 2 + 0.2 + (i * (rw - 0.4)) / (n - 1);
      kit.cyl(trimKey, 0.075, 0.075, 0.1, 8, x, eaveEdgeY + 0.035, zc + eaveZ - 0.01, { rx: Math.PI / 2 });
      kit.cyl(trimKey, 0.075, 0.075, 0.1, 8, x, eaveEdgeY + 0.035, zc - eaveZ + 0.01, { rx: Math.PI / 2 });
    }
    // 瓦垄竖筋
    const nRib = Math.max(4, Math.round((rw - 0.2) / 0.44));
    for (let i = 0; i <= nRib; i++) {
      const x = xOff - rw / 2 + 0.12 + (i * (rw - 0.24)) / nRib;
      // 前坡
      kit.box(trimKey, 0.075, 0.07, L - 0.12, x, midY + Math.cos(angle) * (thick * 0.5 + 0.02), zc + midZ, {
        rx: angle,
        cast: false,
      });
      kit.box(trimKey, 0.075, 0.07, L - 0.12, x, midY + Math.cos(angle) * (thick * 0.5 + 0.02), zc - midZ, {
        rx: -angle,
        cast: false,
      });
    }
  }
  // 屋脊
  kit.box(trimKey, rw + 0.1, 0.28, 0.34, xOff, ridgeY + 0.12, zc);
  kit.cyl(trimKey, 0.17, 0.17, rw + 0.14, 10, xOff, ridgeY + 0.32, zc, { rz: Math.PI / 2 });
  kit.box(trimKey, rw + 0.16, 0.1, 0.2, xOff, ridgeY + 0.44, zc);
  if (ridgeOrnament) {
    // 两端鬼瓦
    for (const s of [-1, 1]) {
      const gx = xOff + s * (rw / 2 + 0.02);
      kit.box(trimKey, 0.2, 0.72, 0.5, gx, ridgeY + 0.34, zc);
      kit.box(trimKey, 0.22, 0.3, 0.64, gx, ridgeY + 0.62, zc);
      kit.box(trimKey, 0.24, 0.26, 0.4, gx + s * 0.06, ridgeY + 0.84, zc);
    }
  }
  return { rw, halfD, eaveEdgeY, angle, L, slopeDrop };
}

// 入母屋屋根：下部四坡收分 + 上部切妻
export function buildIrimoyaRoof(kit, def) {
  const {
    w,
    d,
    eaveY,
    ridgeY,
    overhang = 0.8,
    gableOver = 0.35,
    roofKey = 'roofTeal',
    trimKey = 'roofTrim',
    zc = 0,
    midRatio = 0.42,
    skirtRatio = 0.46,
  } = def;
  const rw = w + overhang * 2;
  const rd = d + overhang * 2;
  const totalRise = ridgeY - eaveY;
  const h1 = totalRise * skirtRatio;
  const wt = rw * 0.58;
  const dt = rd * 0.42;
  // 下部四坡
  const skirt = hipSkirtGeo(rw, rd, wt, dt, h1);
  kit.addGeo(roofKey, skirt, 0, eaveY, zc);
  // 下部坡檐封边
  kit.box(trimKey, rw + 0.06, 0.14, 0.16, 0, eaveY + 0.02, zc + rd / 2 - 0.04);
  kit.box(trimKey, rw + 0.06, 0.14, 0.16, 0, eaveY + 0.02, zc - rd / 2 + 0.04);
  kit.box(trimKey, 0.16, 0.14, rd + 0.06, rw / 2 - 0.04, eaveY + 0.02, zc);
  kit.box(trimKey, 0.16, 0.14, rd + 0.06, -rw / 2 + 0.04, eaveY + 0.02, zc);
  // 上部切妻
  const upEave = eaveY + h1 - 0.04;
  const halfD2 = dt / 2 + gableOver * 0.5;
  const upRise = ridgeY - upEave;
  const slopeL = Math.hypot(halfD2, upRise);
  const ang = Math.atan2(upRise, halfD2);
  const upW = wt + gableOver * 2;
  const midY = (ridgeY + upEave) / 2 + 0.08;
  const midZ = halfD2 / 2;
  kit.box(roofKey, upW, 0.15, slopeL, 0, midY, zc + midZ, { rx: ang, uv: [upW / 3.0, slopeL / 2.4] });
  kit.box(roofKey, upW, 0.15, slopeL, 0, midY, zc - midZ, { rx: -ang, uv: [upW / 3.0, slopeL / 2.4] });
  // 山花三角（白墙/木）
  const gHalfZ = dt / 2;
  const gH = upRise * (gHalfZ / halfD2) * 0.96;
  for (const s of [-1, 1]) {
    const gx = s * (wt / 2 + 0.02);
    const prism = gablePrismGeo(0.16, gHalfZ, gH);
    kit.addGeo('plasterWhite', prism, gx - 0.08 * 0 + (s < 0 ? -0.16 : 0), upEave, zc);
    // 破风板
    kit.rod(trimKey, [s * (upW / 2 - 0.06), upEave + 0.04, zc + halfD2], [s * (upW / 2 - 0.06), ridgeY + 0.06, zc], 0.075, { seg: 4 });
    kit.rod(trimKey, [s * (upW / 2 - 0.06), upEave + 0.04, zc - halfD2], [s * (upW / 2 - 0.06), ridgeY + 0.06, zc], 0.075, { seg: 4 });
  }
  // 屋脊
  kit.box(trimKey, upW + 0.1, 0.3, 0.36, 0, ridgeY + 0.12, zc);
  kit.cyl(trimKey, 0.18, 0.18, upW + 0.16, 10, 0, ridgeY + 0.34, zc, { rz: Math.PI / 2 });
  for (const s of [-1, 1]) {
    const gx = s * (upW / 2 + 0.02);
    kit.box(trimKey, 0.2, 0.68, 0.48, gx, ridgeY + 0.34, zc);
    kit.box(trimKey, 0.22, 0.3, 0.62, gx, ridgeY + 0.64, zc);
  }
  return { rw, rd, h1, wt, dt, upEave };
}

// 小工具：在局部坐标系里构建一个朝向 +z 的矩形窗（窗框 + 玻璃/暖光 + 格栅）
// cx, cy: 中心（局部）；w,h: 洞口尺寸；opts: { lit:true/false/null, frame:'woodBeam', bars:[nV,nH], key:'winDark'|'winWarm', depth:0.05, frameW:0.08 }
export function addWindow(kit, cx, cy, cz, w, h, opts = {}) {
  const frameKey = opts.frame || 'woodBeam';
  const fw = opts.frameW ?? 0.085;
  const lit = opts.lit;
  const key = lit === true ? 'winWarm' : lit === 'dim' ? 'winWarmDim' : opts.darkKey || 'winDark';
  // 玻璃/亮面
  kit.box(key, w, h, 0.04, cx, cy, cz + 0.01);
  // 外框
  const fz = cz + 0.045;
  kit.box(frameKey, w + fw * 2, fw, 0.09, cx, cy + h / 2 + fw / 2, fz);
  kit.box(frameKey, w + fw * 2, fw, 0.09, cx, cy - h / 2 - fw / 2, fz);
  kit.box(frameKey, fw, h, 0.09, cx - w / 2 - fw / 2, cy, fz);
  kit.box(frameKey, fw, h, 0.09, cx + w / 2 + fw / 2, cy, fz);
  // 格栅
  const bars = opts.bars || [0, 0];
  for (let i = 1; i <= bars[0]; i++) {
    const x = cx - w / 2 + (i * w) / (bars[0] + 1);
    kit.box(frameKey, fw * 0.72, h, 0.06, x, cy, fz + 0.02);
  }
  for (let i = 1; i <= bars[1]; i++) {
    const y = cy - h / 2 + (i * h) / (bars[1] + 1);
    kit.box(frameKey, w, fw * 0.72, 0.06, cx, y, fz + 0.02);
  }
  // 窗台
  kit.box('woodBeam', w + 0.28, 0.07, 0.16, cx, cy - h / 2 - fw - 0.02, cz + 0.08);
}

// 石灯笼（春日型简化）：基座 + 竿 + 火袋 + 笠 + 宝珠
export function addStoneLantern(kit, x, yBase, z, opts = {}) {
  const s = opts.scale ?? 1;
  const ry = opts.ry ?? 0;
  // 先平移旋转，再缩放
  const baseM = new THREE.Matrix4().compose(new THREE.Vector3(x, yBase, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
  const K = new Kit(kit.b, kit.base ? new THREE.Matrix4().multiplyMatrices(kit.base, baseM) : baseM);
  K.box('stoneDark', 0.68, 0.16, 0.68, 0, 0.08, 0);
  K.box('stoneCarved', 0.52, 0.14, 0.52, 0, 0.23, 0);
  // 竿（六角柱，中段略鼓）
  K.cyl('stoneLight', 0.14, 0.17, 0.86, 6, 0, 0.73, 0);
  K.cyl('stoneCarved', 0.22, 0.22, 0.08, 6, 0, 0.5, 0);
  K.cyl('stoneCarved', 0.2, 0.2, 0.08, 6, 0, 0.98, 0);
  // 中台
  K.box('stoneCarved', 0.56, 0.1, 0.56, 0, 1.2, 0);
  K.box('stoneLight', 0.46, 0.08, 0.46, 0, 1.29, 0);
  // 火袋
  K.box('stoneCarved', 0.36, 0.36, 0.36, 0, 1.53, 0);
  for (const [dx, dz, ry2] of [[0, 0.185, 0], [0, -0.185, 0], [0.185, 0, Math.PI / 2], [-0.185, 0, Math.PI / 2]]) {
    const g = new THREE.BoxGeometry(0.2, 0.2, 0.02);
    K.addGeo(opts.glow === false ? 'stoneDark' : 'glowWarm', g, dx, 1.53, dz, { ry: ry2 });
  }
  // 四角小柱
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box('stoneLight', 0.06, 0.38, 0.06, sx * 0.18, 1.53, sz * 0.18);
  // 笠（四角锥）
  K.box('stoneCarved', 0.6, 0.07, 0.6, 0, 1.75, 0);
  K.cyl('stoneCarved', 0.05, 0.52, 0.3, 4, 0, 1.94, 0, { ry: Math.PI / 4 });
  K.box('stoneLight', 0.66, 0.06, 0.66, 0, 1.81, 0);
  // 宝珠
  K.cyl('stoneLight', 0.07, 0.11, 0.1, 8, 0, 2.15, 0);
  K.sphere('stoneLight', 0.11, 0, 2.29, 0, { ws: 10, hs: 8 });
  K.cone('stoneLight', 0.05, 0.14, 8, 0, 2.44, 0);
  return 2.5 * s;
}

// 快速计算局部坐标点转世界（用于在局部建模的房屋外挂文字招牌与动画衣物）
export function localToWorld(x, y, z, baseX, baseY, baseZ, ry = 0) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return [baseX + x * c + z * s, baseY + y, baseZ - x * s + z * c];
}
