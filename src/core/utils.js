import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- 字体 ----------
// 若页面内嵌了子集字体，会优先使用 IslandJP / IslandDisplay；否则回退到系统日文字体。
export const JP_SANS = '"IslandJP","Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans JP","IPAGothic",sans-serif';
export const JP_SERIF = '"IslandSerif","Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP","IPAGothic",serif';
export const JP_DISPLAY = '"IslandDisplay","IslandJP","Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP","IPAGothic",sans-serif';

// ---------- 随机与数学 ----------
export function mulberry32(seed = 1) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rng = mulberry32;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const range = (r, a, b) => a + (b - a) * r();
export const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
export const deg = (d) => (d * Math.PI) / 180;
export const TAU = Math.PI * 2;

// ---------- 基础网格辅助 ----------
export function group(parent = null, name = '') {
  const g = new THREE.Group();
  g.name = name;
  if (parent) parent.add(g);
  return g;
}

export function mesh(geo, mat, parent = null, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  m.castShadow = opts.cast !== false;
  m.receiveShadow = opts.receive !== false;
  if (opts.name) m.name = opts.name;
  if (opts.noOutline) m.userData.noOutline = true;
  if (opts.renderOrder !== undefined) m.renderOrder = opts.renderOrder;
  if (parent) parent.add(m);
  return m;
}

// 以底面中心定位的长方体
export function boxAtBase(w, h, d, mat, x, yBase, z, parent = null, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, yBase + h / 2, z, opts);
}
// 以几何中心定位的长方体
export function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z, opts);
}
export function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!opts.open), mat, parent, x, y, z, opts);
}
export function sphere(r, mat, x = 0, y = 0, z = 0, parent = null, ws = 16, hs = 12, opts = {}) {
  return mesh(new THREE.SphereGeometry(r, ws, hs), mat, parent, x, y, z, opts);
}
export function ico(r, mat, x = 0, y = 0, z = 0, parent = null, detail = 1, opts = {}) {
  return mesh(new THREE.IcosahedronGeometry(r, detail), mat, parent, x, y, z, opts);
}
export function plane(w, h, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  return mesh(new THREE.PlaneGeometry(w, h, opts.wSeg || 1, opts.hSeg || 1), mat, parent, x, y, z, opts);
}
export function torus(R, r, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  const g = new THREE.TorusGeometry(R, r, opts.rs || 8, opts.ts || 24, opts.arc || TAU);
  return mesh(g, mat, parent, x, y, z, opts);
}
export function tube(points, radius, mat, parent = null, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, opts.seg || 24, radius, opts.radial || 6, !!opts.closed);
  return mesh(g, mat, parent, 0, 0, 0, opts);
}
// 两点之间的圆柱（用于斜撑、缆绳以外的硬杆）
export function rod(a, b, radius, mat, parent = null, seg = 8, opts = {}) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const m = mesh(new THREE.CylinderGeometry(radius, radius, len, seg, 1, !!opts.open), mat, parent, 0, 0, 0, opts);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
// 柔顺悬链线（缆绳、电线、绳索）
export function catenaryPoints(a, b, sag = 1, n = 18) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = lerp(a[0], b[0], t);
    const z = lerp(a[2], b[2], t);
    const y = lerp(a[1], b[1], t) - sag * 4 * t * (1 - t);
    pts.push([x, y, z]);
  }
  return pts;
}
export function cable(a, b, sag, radius, mat, parent = null, opts = {}) {
  const pts = catenaryPoints(a, b, sag, opts.n || 16);
  return tube(pts, radius, mat, parent, { seg: opts.seg || 32, radial: opts.radial || 5, ...opts });
}

// 圆角盒：用挤出形状制作，适合旅行袋、座椅、软垫等软性轮廓
export function roundedBox(w, h, d, r, mat, x = 0, y = 0, z = 0, parent = null, opts = {}) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw, hh);
  shape.moveTo(-hw + rr, -hh);
  shape.lineTo(hw - rr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + rr);
  shape.lineTo(hw, hh - rr);
  shape.quadraticCurveTo(hw, hh, hw - rr, hh);
  shape.lineTo(-hw + rr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - rr);
  shape.lineTo(-hw, -hh + rr);
  shape.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: Math.min(r * 0.35, 0.12),
    bevelSize: Math.min(r * 0.35, 0.12),
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -d / 2);
  return mesh(geo, mat, parent, x, y, z, opts);
}

export function setShadow(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return obj;
}
export function markNoOutline(obj) {
  obj.traverse((o) => {
    o.userData.noOutline = true;
  });
  return obj;
}
export function markNoReflect(obj) {
  obj.traverse((o) => {
    o.userData.noReflect = true;
  });
  return obj;
}

// 合并若干几何体为一个 Mesh，减少 draw call。输入 geometry 已应用变换。
export function mergeGeo(geos) {
  const valid = geos.filter(Boolean);
  if (!valid.length) return null;
  const merged = mergeGeometries(valid, false);
  valid.forEach((g) => g.dispose());
  return merged;
}
export function mergedMesh(geos, mat, parent = null, opts = {}) {
  const geo = mergeGeo(geos);
  if (!geo) return null;
  return mesh(geo, mat, parent, 0, 0, 0, opts);
}
// 生成带位置/旋转的几何体副本，方便合并
export function xform(geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  return geo;
}

// ---------- 画布纹理 ----------
export function canvasTexture(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (opts.offset) tex.offset.set(opts.offset[0], opts.offset[1]);
  if (opts.rotation) {
    tex.center.set(0.5, 0.5);
    tex.rotation = opts.rotation;
  }
  tex.anisotropy = opts.anisotropy || 8;
  tex.needsUpdate = true;
  return tex;
}

export function fillNoise(g, w, h, r, { alpha = 0.06, light = true, count = 5000, size = 1.5 } = {}) {
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const s = 0.5 + r() * size;
    g.fillStyle = light
      ? `rgba(255,255,255,${alpha * (0.4 + r())})`
      : `rgba(40,45,55,${alpha * (0.4 + r())})`;
    g.fillRect(x, y, s, s);
  }
}

// 被晒得发白的混凝土 / 水泥
export function concreteTexture(seed = 1, opts = {}) {
  const r = rng(seed);
  const base = opts.base || '#e6e2d5';
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    // 大块色斑
    for (let i = 0; i < 22; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 30 + r() * 110;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() > 0.45;
      gr.addColorStop(0, dark ? `rgba(110,116,118,${0.05 + r() * 0.06})` : `rgba(255,255,250,${0.08 + r() * 0.08})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    fillNoise(g, w, h, r, { alpha: 0.09, light: false, count: 7000, size: 2 });
    fillNoise(g, w, h, r, { alpha: 0.12, light: true, count: 5000, size: 1.5 });
    // 细裂纹
    g.lineCap = 'round';
    for (let i = 0; i < (opts.cracks ?? 5); i++) {
      let x = r() * w;
      let y = r() * h;
      g.strokeStyle = `rgba(70,78,86,${0.14 + r() * 0.12})`;
      g.lineWidth = 0.7 + r() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.5) * 34;
        y += (r() - 0.5) * 34;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // 雨痕 / 盐渍
    for (let i = 0; i < (opts.streaks ?? 7); i++) {
      const x = r() * w;
      const len = 40 + r() * 150;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, `rgba(80,88,96,${0.10 + r() * 0.12})`);
      gr.addColorStop(1, 'rgba(80,88,96,0)');
      g.fillStyle = gr;
      g.save();
      g.translate(x, r() * h * 0.5);
      g.fillRect(0, 0, 2 + r() * 5, len);
      g.restore();
    }
  }, { repeat: opts.repeat || [1, 1] });
}

// 风化木板墙：竖向或横向木板
export function woodTexture(seed = 1, opts = {}) {
  const r = rng(seed);
  const base = opts.base || '#6f4a35';
  const planks = opts.planks || 7;
  const vertical = opts.vertical !== false;
  const w = 512, h = 512;
  return canvasTexture(w, h, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const step = (vertical ? w : h) / planks;
    for (let i = 0; i < planks; i++) {
      const shade = (r() - 0.5) * 36;
      g.fillStyle = shade > 0 ? `rgba(255,225,180,${shade / 255})` : `rgba(25,12,8,${-shade / 255})`;
      if (vertical) g.fillRect(i * step, 0, step, h);
      else g.fillRect(0, i * step, w, step);
      // 木纹
      for (let k = 0; k < 18; k++) {
        g.strokeStyle = `rgba(${r() > 0.5 ? '30,16,10' : '255,225,190'},${0.04 + r() * 0.08})`;
        g.lineWidth = 0.6 + r() * 1.2;
        g.beginPath();
        if (vertical) {
          const x = i * step + r() * step;
          g.moveTo(x, 0);
          g.bezierCurveTo(x + (r() - 0.5) * 10, h * 0.33, x + (r() - 0.5) * 10, h * 0.66, x + (r() - 0.5) * 8, h);
        } else {
          const y = i * step + r() * step;
          g.moveTo(0, y);
          g.bezierCurveTo(w * 0.33, y + (r() - 0.5) * 10, w * 0.66, y + (r() - 0.5) * 10, w, y + (r() - 0.5) * 8);
        }
        g.stroke();
      }
      // 板缝
      g.fillStyle = 'rgba(18,10,8,0.55)';
      if (vertical) g.fillRect(i * step - 1.2, 0, 2.4, h);
      else g.fillRect(0, i * step - 1.2, w, 2.4);
      // 钉子
      g.fillStyle = 'rgba(25,20,18,0.5)';
      for (let k = 0; k < 3; k++) {
        if (vertical) g.fillRect(i * step + step * 0.5, 26 + k * 160 + r() * 20, 3, 3);
        else g.fillRect(26 + k * 160 + r() * 20, i * step + step * 0.5, 3, 3);
      }
    }
    fillNoise(g, w, h, r, { alpha: 0.06, light: true, count: 1800, size: 2 });
  }, { repeat: opts.repeat || [1, 1] });
}

// 层叠石墙 / 石阶材质
export function stoneTexture(seed = 1, opts = {}) {
  const r = rng(seed);
  const w = 512, h = 512;
  return canvasTexture(w, h, (g) => {
    g.fillStyle = opts.mortar || '#8f8e86';
    g.fillRect(0, 0, w, h);
    const rows = opts.rows || 7;
    const rh = h / rows;
    for (let row = 0; row < rows; row++) {
      let x = -r() * 50;
      const y = row * rh;
      while (x < w) {
        const bw = 48 + r() * 68;
        const tone = 0.82 + r() * 0.28;
        const c = Math.floor(168 * tone);
        g.fillStyle = `rgb(${c + 6},${c + 4},${c - 6})`;
        const pad = 3;
        g.beginPath();
        g.roundRect(x + pad, y + pad, bw - pad * 2, rh - pad * 2, 5 + r() * 4);
        g.fill();
        // 上缘受光
        g.fillStyle = 'rgba(255,255,245,0.16)';
        g.fillRect(x + pad + 3, y + pad + 2, bw - pad * 2 - 6, 3);
        // 下缘阴影
        g.fillStyle = 'rgba(35,40,45,0.18)';
        g.fillRect(x + pad + 3, y + rh - pad - 5, bw - pad * 2 - 6, 3);
        // 石面斑驳
        for (let k = 0; k < 6; k++) {
          g.fillStyle = `rgba(${r() > 0.5 ? '255,255,245' : '40,45,50'},${0.04 + r() * 0.06})`;
          g.beginPath();
          g.arc(x + pad + r() * (bw - pad * 2), y + pad + r() * (rh - pad * 2), 2 + r() * 8, 0, TAU);
          g.fill();
        }
        x += bw;
      }
    }
    fillNoise(g, w, h, r, { alpha: 0.07, light: false, count: 3500, size: 2 });
  }, { repeat: opts.repeat || [1, 1] });
}

// 日式深色瓦片屋顶
export function tileTexture(seed = 1, opts = {}) {
  const r = rng(seed);
  const w = 512, h = 512;
  const base = opts.base || '#34414e';
  return canvasTexture(w, h, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const rows = 10, cols = 12;
    const rh = h / rows, cw = w / cols;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + (row % 2 ? cw * 0.5 : 0);
        const y = row * rh;
        const v = 0.82 + r() * 0.28;
        g.fillStyle = `rgba(${Math.floor(64 * v)},${Math.floor(82 * v)},${Math.floor(100 * v)},0.85)`;
        g.beginPath();
        g.roundRect(x + 1, y + 1, cw - 2, rh - 1, [2, 2, 8, 8]);
        g.fill();
        // 瓦片高光
        g.fillStyle = 'rgba(180,210,235,0.18)';
        g.fillRect(x + 4, y + 3, cw - 10, 2.2);
        // 瓦沟阴影
        g.fillStyle = 'rgba(10,18,30,0.45)';
        g.fillRect(x, y, 2.2, rh);
        g.fillRect(x, y + rh - 2.5, cw, 2.5);
      }
    }
    fillNoise(g, w, h, r, { alpha: 0.06, light: true, count: 1500, size: 1.5 });
  }, { repeat: opts.repeat || [1, 1] });
}

// 通用带字招牌纹理（自动缩放字号、可加描边与副标题）
export function signTexture(text, opts = {}) {
  const w = opts.w || 1024;
  const h = opts.h || 256;
  return canvasTexture(w, h, (g) => {
    if (opts.bg) {
      g.fillStyle = opts.bg;
      g.fillRect(0, 0, w, h);
    } else {
      g.clearRect(0, 0, w, h);
    }
    if (opts.gradient) {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, opts.gradient[0]);
      gr.addColorStop(1, opts.gradient[1]);
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    if (opts.border) {
      g.strokeStyle = opts.border;
      g.lineWidth = opts.borderWidth || 10;
      const m = (opts.borderWidth || 10) / 2 + (opts.borderInset || 8);
      g.strokeRect(m, m, w - m * 2, h - m * 2);
    }
    if (opts.weathering) {
      const r = rng(opts.seed || 7);
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(60,45,35,${0.03 + r() * 0.07})`;
        g.beginPath();
        g.ellipse(r() * w, r() * h, 8 + r() * 36, 4 + r() * 16, r() * 3, 0, TAU);
        g.fill();
      }
    }
    const lines = Array.isArray(text) ? text : [text];
    const sub = opts.sub ? (Array.isArray(opts.sub) ? opts.sub : [opts.sub]) : [];
    const family = opts.font || JP_SANS;
    const weight = opts.weight || '700';
    const totalH = h;
    const subH = sub.length ? totalH * 0.2 : 0;
    const mainH = totalH - subH;
    let size = opts.size || mainH * 0.72;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // 自动缩小字号以适应宽度
    const maxW = w * (opts.maxWidth || 0.9);
    g.font = `${weight} ${size}px ${family}`;
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    if (widest > maxW) {
      size *= maxW / widest;
      g.font = `${weight} ${size}px ${family}`;
    }
    const lineH = size * 1.08;
    const startY = mainH / 2 - ((lines.length - 1) * lineH) / 2 + (opts.yShift || 0) * h;
    lines.forEach((line, i) => {
      const y = startY + i * lineH;
      if (opts.stroke) {
        g.lineJoin = 'round';
        g.strokeStyle = opts.stroke;
        g.lineWidth = opts.strokeWidth || size * 0.12;
        g.strokeText(line, w / 2 + (opts.xShift || 0) * w, y);
      }
      g.fillStyle = opts.color || '#ffffff';
      g.fillText(line, w / 2 + (opts.xShift || 0) * w, y);
    });
    sub.forEach((line, i) => {
      const ss = subH * 0.52;
      g.font = `${opts.subWeight || '600'} ${ss}px ${family}`;
      g.fillStyle = opts.subColor || opts.color || '#ffffff';
      g.fillText(line, w / 2, mainH + subH * (0.25 + i * 0.5));
    });
  });
}

// 生成带文字的平面招牌（正面朝向 +z），带深色边框与背板厚度
export function signBoard(parent, text, opts = {}) {
  const width = opts.width || 4;
  const height = opts.height || 1;
  const tex = signTexture(text, { ...opts, w: opts.texW || 1024, h: opts.texH || Math.round((1024 * height) / width) });
  const g = group(parent, opts.name || 'sign');
  g.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
  if (opts.rotY) g.rotation.y = opts.rotY;
  if (opts.rotX) g.rotation.x = opts.rotX;
  const boardMat = opts.boardMat || new THREE.MeshToonMaterial({ color: opts.boardColor || 0x23314f });
  const backing = box(width + (opts.borderW ?? 0.12), height + (opts.borderW ?? 0.12), opts.depth || 0.12, boardMat, 0, 0, -(opts.depth || 0.12) / 2 - 0.01, g);
  backing.castShadow = true;
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  const face = plane(width, height, faceMat, 0, 0, 0.005, g, { cast: false, receive: false, noOutline: true });
  face.userData.noReflect = opts.noReflect !== false;
  return { group: g, face, backing, texture: tex };
}

// 柔边圆点纹理（粒子、光晕、热气、水花）
export function softDotTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 64) {
  return canvasTexture(size, size, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.5, inner.replace(/[\d.]+\)$/, '0.55)'));
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

// 在两点间铺一块矩形板（如坡道、遮阳篷、玻璃）
export function quadStrip(mat, x0, z0, y0, x1, z1, y1, width, parent = null, opts = {}) {
  const a = new THREE.Vector3(x0, y0, z0);
  const b = new THREE.Vector3(x1, y1, z1);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const geo = new THREE.PlaneGeometry(width, len);
  const m = mesh(geo, mat, parent, 0, 0, 0, opts);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  return m;
}

// 稍微随机化网格顶点，制造手作/风化感（避免影响法线太大的面）
export function jitterGeometry(geo, amount = 0.02, seed = 3) {
  const r = rng(seed);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(
      i,
      pos.getX(i) + (r() - 0.5) * amount,
      pos.getY(i) + (r() - 0.5) * amount,
      pos.getZ(i) + (r() - 0.5) * amount
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
