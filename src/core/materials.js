import * as THREE from 'three';
import {
  concreteTexture,
  woodTexture,
  stoneTexture,
  tileTexture,
  rng,
  TAU,
} from './utils.js';

// 赛璐璐色阶：把连续光照压成几档，配合冷色环境光形成靛蓝阴影。
export function makeGradientMap(steps = [42, 72, 112, 164, 228, 255, 255, 255]) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => {
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  });
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export const GRADIENT = makeGradientMap();
// 更柔和的三阶色阶，用于大面积墙面与船体，避免混凝土出现脏斑。
export const GRADIENT_SOFT = makeGradientMap([62, 92, 138, 196, 244, 255, 255, 255]);

export function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: opts.soft ? GRADIENT_SOFT : GRADIENT,
    map: opts.map || null,
    side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    depthWrite: opts.depthWrite ?? true,
    alphaTest: opts.alphaTest ?? 0,
  });
}

export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    map: opts.map || null,
    side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    toneMapped: opts.toneMapped ?? true,
    depthWrite: opts.depthWrite ?? true,
    blending: opts.blending ?? THREE.NormalBlending,
  });
}

export const PALETTE = {
  ink: 0x101a3c,
  concrete: 0xf0ecdf,
  concreteShade: 0xd6d2c5,
  concreteBlue: 0xb9c8d2,
  plasterWhite: 0xf4efe2,
  plasterCream: 0xeadcbf,
  plasterPeach: 0xe8c9a8,
  woodDark: 0x4d3025,
  woodMid: 0x7a4e35,
  woodWarm: 0xa56c42,
  woodLight: 0xd9b688,
  woodPale: 0xe7cfa9,
  roofTile: 0x33414f,
  roofSlate: 0x3b4b5d,
  roofRust: 0x9d4c38,
  roofTeal: 0x3f6f75,
  torii: 0xe8472f,
  toriiDark: 0x9f281f,
  black: 0x191b22,
  iron: 0x23262e,
  ironLight: 0x4b505b,
  steel: 0xa9b3bd,
  chrome: 0xdfe7ee,
  brass: 0xc79a4b,
  rope: 0xba9b6d,
  ropeWet: 0x6f5a3c,
  navy: 0x1e376b,
  cobalt: 0x1f5bb8,
  skyBlue: 0x55a9e8,
  seaGlass: 0x36c7bf,
  seaBlue: 0x1787c9,
  seaDeep: 0x0f5796,
  emerald: 0x1fc7a0,
  foam: 0xf5fbff,
  white: 0xffffff,
  offWhite: 0xf6f4ec,
  red: 0xe23c2e,
  orange: 0xf26a2b,
  safetyOrange: 0xf3702a,
  yellow: 0xffcf33,
  lemon: 0xffe36b,
  green: 0x3f9a54,
  leaf: 0x2e7d4d,
  leafDeep: 0x1d5a3d,
  leafBright: 0x63b34d,
  hydrangeaBlue: 0x6eb9ee,
  hydrangeaPurple: 0x9a86dc,
  pink: 0xf0a3b1,
  skin: 0xf1c9a5,
  brown: 0x6b4a33,
};

let cache = null;
export function createSharedMaterials() {
  if (cache) return cache;
  const cTex = concreteTexture(11, { repeat: [2, 2], base: '#ebe7db' });
  const cTex2 = concreteTexture(23, { repeat: [1.5, 1.5], base: '#dedacd' });
  const woodDarkTex = woodTexture(31, { base: '#5c3a2b', vertical: true });
  const woodMidTex = woodTexture(37, { base: '#855536', vertical: true });
  const woodLightTex = woodTexture(41, { base: '#c8a476', vertical: false });
  const stoneTex = stoneTexture(53, { repeat: [2, 2] });
  const tileTex = tileTexture(61, { repeat: [2, 2] });
  const tileTexLight = tileTexture(67, { repeat: [2, 2], base: '#4d5d6e' });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xc8efff,
    roughness: 0.06,
    metalness: 0.0,
    transmission: 0.0,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
  });

  cache = {
    concrete: toon(0xffffff, { map: cTex, soft: true }),
    concreteRough: toon(0xf2eee4, { map: cTex2, soft: true }),
    concretePlain: toon(PALETTE.concrete, { soft: true }),
    concreteShade: toon(PALETTE.concreteShade, { soft: true }),
    plasterWhite: toon(PALETTE.plasterWhite, { soft: true }),
    plasterCream: toon(PALETTE.plasterCream, { soft: true }),
    woodDark: toon(0xffffff, { map: woodDarkTex }),
    woodMid: toon(0xffffff, { map: woodMidTex }),
    woodLight: toon(0xffffff, { map: woodLightTex }),
    woodBeam: toon(PALETTE.woodDark),
    woodWarm: toon(PALETTE.woodWarm),
    woodPale: toon(PALETTE.woodPale),
    stone: toon(0xffffff, { map: stoneTex }),
    stonePlain: toon(0xc8c4b8),
    tile: toon(0xffffff, { map: tileTex }),
    tileLight: toon(0xffffff, { map: tileTexLight }),
    roofRust: toon(PALETTE.roofRust, { soft: true }),
    torii: toon(PALETTE.torii),
    toriiDark: toon(PALETTE.toriiDark),
    iron: toon(PALETTE.iron),
    ironLight: toon(PALETTE.ironLight),
    steel: toon(PALETTE.steel),
    chrome: toon(PALETTE.chrome),
    brass: toon(PALETTE.brass),
    navy: toon(PALETTE.navy),
    white: toon(PALETTE.white, { soft: true }),
    offWhite: toon(PALETTE.offWhite, { soft: true }),
    red: toon(PALETTE.red),
    orange: toon(PALETTE.orange),
    yellow: toon(PALETTE.yellow),
    green: toon(PALETTE.green),
    leaf: toon(PALETTE.leaf),
    leafDeep: toon(PALETTE.leafDeep),
    leafBright: toon(PALETTE.leafBright),
    trunk: toon(0x5b4030),
    rope: toon(PALETTE.rope),
    ropeWet: toon(PALETTE.ropeWet),
    black: toon(PALETTE.black),
    glass,
    glassClear: new THREE.MeshPhysicalMaterial({
      color: 0xe9fbff,
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
    bulbWarm: new THREE.MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false }),
    bulbCool: basic(0xbff3ff),
  };
  // 透明材质在法线描边通道里会被主渲染器自动跳过，这里只做标记便于反射通道跳过。
  cache.glass.userData = { noReflect: false };
  return cache;
}

// 程序化树冠：不依赖任何外部贴图，用多面体团块叠出动画式浓绿树冠。
export function makeFoliageCluster(THREE_NS, mats, rnd, opts = {}) {
  // 保留接口：树冠由各区块按自身风格自行构建更自然。
  return null;
}

// 给海鸥、鱼群、旗串用的顶点色/材质小工具。
export function makeInstanced(geo, mat, matrices, parent, opts = {}) {
  const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
  const dummy = new THREE.Object3D();
  matrices.forEach((m, i) => {
    dummy.position.set(m.x || 0, m.y || 0, m.z || 0);
    dummy.rotation.set(m.rx || 0, m.ry || 0, m.rz || 0);
    const s = m.s ?? 1;
    dummy.scale.set(m.sx ?? s, m.sy ?? s, m.sz ?? s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = opts.cast ?? true;
  inst.receiveShadow = opts.receive ?? true;
  if (opts.noOutline) inst.userData.noOutline = true;
  inst.frustumCulled = opts.frustumCulled ?? false;
  if (parent) parent.add(inst);
  return inst;
}
