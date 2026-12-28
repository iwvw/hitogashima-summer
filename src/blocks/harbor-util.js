// 码头区块共用的小工具：发光贴片、锈蚀/玻璃材质、几何合并辅助。
import * as THREE from 'three';
import { toon } from '../core/materials.js';
import { canvasTexture, softDotTexture, rng, fillNoise, xform } from '../core/utils.js';

let _glow = null;
export function glowTexture() {
  if (!_glow) _glow = softDotTexture('rgba(255,240,200,1)', 'rgba(255,205,120,0)', 128);
  return _glow;
}

// 柔和光晕（Sprite 自动跳过描边与法线通道）
export function addGlow(parent, x, y, z, size = 1.4, color = 0xffd28a, opacity = 0.5) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  s.userData.noOutline = true;
  s.userData.noReflect = true;
  s.renderOrder = 7;
  parent.add(s);
  return s;
}

export function noOutline(obj) {
  obj.userData.noOutline = true;
  obj.userData.noReflect = true;
  return obj;
}

// 克隆纹理并设置平铺次数，用于同一张 canvas 贴图铺在不同尺寸的墙面上
export function repeatTex(tex, rx, ry) {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

export function repeatToon(tex, rx, ry, opts = {}) {
  return toon(opts.color ?? 0xffffff, { map: repeatTex(tex, rx, ry), soft: opts.soft !== false });
}

// 锈蚀金属贴图：深灰铁底 + 橙褐锈斑 + 流锈
export function rustTexture(seed = 3, opts = {}) {
  const r = rng(seed);
  const base = opts.base || '#4b4d51';
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (opts.patches ?? 34); i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 8 + r() * 38;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r();
      const col = c < 0.35 ? '146,78,40' : c < 0.65 ? '104,56,36' : c < 0.85 ? '176,98,48' : '58,56,56';
      gr.addColorStop(0, `rgba(${col},${0.35 + r() * 0.4})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 12; i++) {
      const x = r() * w;
      const y = r() * h * 0.5;
      const len = 20 + r() * 70;
      const gr = g.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, `rgba(150,80,40,${0.25 + r() * 0.25})`);
      gr.addColorStop(1, 'rgba(150,80,40,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, 2 + r() * 4, len);
    }
    fillNoise(g, w, h, r, { alpha: 0.12, light: false, count: 1400, size: 2 });
    fillNoise(g, w, h, r, { alpha: 0.08, light: true, count: 600, size: 1.5 });
  }, { repeat: opts.repeat || [1, 1] });
}

export function rustMat(seed = 3, opts = {}) {
  return toon(0xffffff, { map: rustTexture(seed, opts), soft: true });
}

// 透明玻璃（不描边、不写深度）
export function glassMat(opacity = 0.15, color = 0xcfefff) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.0,
  });
}

// 合并几何用：带变换的盒子 / 圆柱 / 圆环
export function gBox(list, w, h, d, x, y, z, opts = {}) {
  list.push(xform(new THREE.BoxGeometry(w, h, d), { x, y, z, ...opts }));
}
export function gCyl(list, rt, rb, h, seg, x, y, z, opts = {}) {
  list.push(xform(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!opts.open), { x, y, z, ...opts }));
}
export function gTorus(list, R, r, x, y, z, opts = {}) {
  list.push(xform(new THREE.TorusGeometry(R, r, opts.rs || 8, opts.ts || 20, opts.arc || Math.PI * 2), { x, y, z, ...opts }));
}
export function gRod(list, a, b, r, seg = 8) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(m);
  list.push(geo);
}

// 白色浪花/水线贴条（透明，不描边）
export function foamTexture(seed = 5) {
  const r = rng(seed);
  return canvasTexture(256, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const y = h * 0.5 + (r() - 0.5) * h * 0.55;
      const rad = 6 + r() * 22;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(255,255,255,${0.35 + r() * 0.45})`);
      gr.addColorStop(0.6, 'rgba(232,250,255,0.16)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.save();
      g.translate(x, y);
      g.scale(1.9, 0.7);
      g.beginPath();
      g.arc(0, 0, rad, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }, { repeat: [1, 1] });
}

export function foamMat(seed = 5, opacity = 0.75) {
  return new THREE.MeshBasicMaterial({
    map: foamTexture(seed),
    color: 0xffffff,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}

// 柔和污渍贴片（青苔 / 盐渍 / 水痕）
export function blobTexture(inner = 'rgba(60,80,50,0.55)', outer = 'rgba(60,80,50,0)') {
  return canvasTexture(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner);
    gr.addColorStop(0.55, inner.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.5})`));
    gr.addColorStop(1, outer);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}
