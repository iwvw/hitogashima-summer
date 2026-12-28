import * as THREE from 'three';
import {
  mesh,
  canvasTexture,
  rng,
  lerp,
  clamp,
  TAU,
  smoothstep,
  concreteTexture,
} from '../core/utils.js';
import { GRADIENT_SOFT, toon } from '../core/materials.js';
import { WORLD, WATER, ANOMALY } from '../core/constants.js';
import {
  SEA_Y,
  SEABED_Y,
  lin,
  quadGeo,
  wallZGeo,
  wallXGeo,
  mergeAll,
  rockGeo,
  seabedHeight,
  seabedRipple,
  makeSwayMaterial,
} from './base-water-util.js';

// ---------------------------------------------------------------------------
// 海床切面：沙层断面纹理
// ---------------------------------------------------------------------------
function makeStrataTexture() {
  const W = 512;
  const H = 256;
  const r = rng(733);
  return canvasTexture(W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#f2e5c4');
    gr.addColorStop(0.26, '#e4d2a8');
    gr.addColorStop(0.3, '#c8ac7d');
    gr.addColorStop(0.6, '#b6976a');
    gr.addColorStop(0.64, '#8b7860');
    gr.addColorStop(1, '#6a5e54');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    for (let k = 0; k < 5; k++) {
      const baseY = H * (0.2 + k * 0.14);
      g.strokeStyle = k % 2 ? 'rgba(70,56,44,0.42)' : 'rgba(255,246,220,0.36)';
      g.lineWidth = 2.6;
      g.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const y = baseY + Math.sin(x * 0.03 + k * 1.7) * 8 + Math.sin(x * 0.09 + k) * 3;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 80; i++) {
      const x = r() * W;
      const y = r() * H * 0.92;
      g.fillStyle = r() > 0.5 ? 'rgba(88,78,64,0.5)' : 'rgba(246,238,214,0.5)';
      g.beginPath();
      g.ellipse(x, y, 2 + r() * 6, 1.4 + r() * 3, r() * 3, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(40,36,30,0.1)' : 'rgba(255,250,235,0.1)';
      g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2);
    }
  }, { repeat: [1, 1] });
}

// ---------------------------------------------------------------------------
// 海床：起伏沙纹高度场 + 焦散 + 水体色调
// ---------------------------------------------------------------------------
const SEABED_VS = /* glsl */ `
  attribute float aRipple;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vRip;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vRip = aRipple;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SEABED_FS = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 cSandLight;
  uniform vec3 cSandMid;
  uniform vec3 cSandDark;
  uniform vec3 cCaustic;
  uniform vec3 cTint;
  uniform vec3 cFog;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vRip;

  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // 2D Voronoi 的 F2-F1 边缘距离：焦散网纹
  float web(vec2 g, float t) {
    vec2 n = floor(g);
    vec2 f = fract(g);
    float f1 = 9.0;
    float f2 = 9.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 o = vec2(float(i), float(j));
        vec2 id = n + o;
        vec2 h = vec2(hash21(id + 3.7), hash21(id + 9.1));
        vec2 pt = o + 0.5 + 0.42 * vec2(
          sin(t * 0.55 + h.x * 6.2831 + id.y * 0.7),
          cos(t * 0.47 + h.y * 6.2831 + id.x * 0.6)
        );
        vec2 d = pt - f;
        float dd = dot(d, d);
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) { f2 = dd; }
      }
    }
    return sqrt(f2) - sqrt(f1);
  }
  void main() {
    vec2 P = vWorld.xz;
    // 沙纹色块条带
    float rip = vRip + (vnoise(P * 1.7 + vec2(uTime * 0.03, 0.0)) - 0.5) * 0.22;
    float rb = smoothstep(0.34, 0.44, rip);
    float rb2 = smoothstep(0.72, 0.82, rip);
    float trough = 1.0 - smoothstep(0.12, 0.26, rip);
    vec3 sand = mix(cSandMid, cSandLight, rb);
    sand = mix(sand, cSandLight * 1.1, rb2 * 0.55);
    sand = mix(sand, cSandDark, trough * 0.5);
    // 大块色斑
    float patchN = vnoise(P * 0.3 + 2.0);
    sand = mix(sand, cSandMid * 0.86, smoothstep(0.56, 0.68, patchN) * 0.5);
    sand = mix(sand, cSandLight, smoothstep(0.34, 0.24, patchN) * 0.4);
    // 小石粒 / 贝壳白点
    float sp = hash21(floor(P * 3.1));
    sand = mix(sand, cSandDark * 0.78, step(0.915, sp) * 0.6);
    sand = mix(sand, cSandLight * 1.05, step(sp, 0.03) * 0.55);

    vec3 L = normalize(vec3(-0.48, 0.76, 0.44));
    float ndl = clamp(dot(normalize(vNormal), L), 0.0, 1.0);
    float lit = 0.76 + 0.28 * smoothstep(0.3, 0.85, ndl);
    vec3 col = sand * lit;
    // 水体色调（偏青绿，但不把沙染成薄荷绿）
    col = mix(col, col * cTint + cTint * 0.06, 0.28);

    // 焦散：两层 Voronoi 网纹叠加，只描细亮线，并成片出现
    float e1 = web(P * 0.18 + vec2(uTime * 0.05, -uTime * 0.035), uTime);
    float e2 = web(P * 0.31 + vec2(7.3 - uTime * 0.042, 3.1 + uTime * 0.048), uTime * 1.25 + 2.0);
    float c1 = 1.0 - smoothstep(0.012, 0.05, e1);
    float c2 = 1.0 - smoothstep(0.01, 0.042, e2);
    float caus = max(c1, c2 * 0.55);
    float cpatch = smoothstep(0.36, 0.62, vnoise(P * 0.075 + vec2(uTime * 0.025, -uTime * 0.015) + 3.0));
    caus *= 0.32 + 0.68 * cpatch;
    caus *= 0.78 + 0.22 * sin(P.x * 0.8 + P.y * 0.55 + uTime * 0.5 + e1 * 16.0);
    caus = smoothstep(0.18, 0.42, caus);
    col += cCaustic * caus * (0.2 + 0.14 * rb);

    // 礁石区附近压暗
    vec2 rd = P - vec2(-28.8, 43.2);
    float reefDark = exp(-dot(rd, rd) / 24.0);
    col *= 1.0 - 0.46 * reefDark;

    // 距离雾（水下景深，远处融进青蓝水体）
    float dist = length(cameraPosition - vWorld);
    float fog = 1.0 - exp(-dist * 0.0095);
    col = mix(col, cFog, clamp(fog * 0.9, 0.0, 0.88));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function buildSeabedGeometry() {
  const pos = [];
  const uv = [];
  const rip = [];
  const idx = [];
  const addGrid = (x0, x1, z0, z1, nx, nz) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = lerp(x0, x1, i / nx);
        const z = lerp(z0, z1, j / nz);
        const y = seabedHeight(x, z);
        pos.push(x, y, z);
        uv.push((x + 60) / 120, (z + 60) / 120);
        rip.push(seabedRipple(x, z));
      }
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        const b = a + 1;
        const c = a + nx + 1;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  };
  addGrid(WATER.basin.minX, WATER.basin.maxX, WATER.basin.minZ, WATER.basin.maxZ, 48, 27);
  addGrid(WATER.channel.minX, WATER.channel.maxX, WATER.channel.minZ, WATER.channel.maxZ, 15, 35);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aRipple', new THREE.Float32BufferAttribute(rip, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// 水面 shader
// ---------------------------------------------------------------------------
const WATER_VS = /* glsl */ `
  uniform float uTime;
  uniform float uSeaY;
  uniform mat4 uReflMatrix;
  varying vec3 vWorld;
  varying vec4 vRefl;
  void main() {
    vec3 p = position;
    float w = sin(p.x * 0.16 + uTime * 0.7) * 0.05
            + sin(p.z * 0.21 - uTime * 0.55 + p.x * 0.05) * 0.045
            + sin((p.x + p.z) * 0.31 + uTime * 0.9) * 0.02;
    p.y += w;
    vWorld = p;
    vRefl = uReflMatrix * vec4(p.x, uSeaY, p.z, 1.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const WATER_FS = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSeaY;
  uniform float uUnderwater;
  uniform float uDebug;
  uniform sampler2D tReflect;
  uniform vec3 cEmerald;
  uniform vec3 cSeaglass;
  uniform vec3 cCobalt;
  uniform vec3 cDeep;
  uniform vec3 cDeepTeal;
  uniform vec3 cWhite;
  uniform vec3 cGold;
  uniform vec3 cFoam;
  uniform vec4 uFoam[16];
  varying vec3 vWorld;
  varying vec4 vRefl;

  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 hash22(vec2 p) { float n = hash21(p); return vec2(n, hash21(p + n * 17.31 + 3.7)); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float waveH(vec2 p, float t) {
    float h = 0.0;
    h += sin(p.x * 0.33 + p.y * 0.12 + t * 0.85) * 0.5;
    h += sin(p.y * 0.41 - p.x * 0.17 - t * 1.05 + 1.7) * 0.35;
    h += sin((p.x - p.y) * 0.63 + t * 1.5) * 0.18;
    h += sin((p.x + p.y) * 0.95 - t * 1.9) * 0.09;
    return h;
  }
  // 岸壁白浪：d 为离墙距离，along 为沿墙坐标
  float wallFoam(float d, float along, float t, float phase, float width) {
    if (d > 5.0) return 0.0;
    float wob = sin(along * 0.35 + t * 0.9 + phase) * 0.26 + sin(along * 0.9 - t * 0.7 + phase * 2.0) * 0.12;
    float brk = smoothstep(0.36, 0.6, vnoise(vec2(along * 0.32 + phase * 7.0, t * 0.14 + 1.0)));
    float band = (1.0 - smoothstep(0.0, width + wob, d)) * brk;
    float d2 = d - (width * 0.9 + 0.75 + wob * 0.5 + 0.25 * sin(t * 1.3 + along * 0.25 + phase));
    float lace = (1.0 - smoothstep(0.0, 0.16, abs(d2))) * smoothstep(0.4, 0.65, vnoise(vec2(along * 0.75 + phase * 3.0, t * 0.3)));
    float f = max(band * 0.9, lace * 0.75);
    return f * smoothstep(0.0, 0.15, d);
  }

  void main() {
    vec2 P = vWorld.xz; // P.x 世界 x，P.y 世界 z
    vec3 V = normalize(cameraPosition - vWorld);

    // 从水下仰视水面：明亮的青绿波光色块
    if (!gl_FrontFacing || uUnderwater > 1.5) {
      float b = vnoise(P * 0.32 + vec2(uTime * 0.1, -uTime * 0.07));
      float b2 = vnoise(P * 1.1 - vec2(uTime * 0.18, uTime * 0.09));
      float gq = floor(clamp(b * 0.8 + b2 * 0.35, 0.0, 1.0) * 4.0 + 0.3) / 4.0;
      vec3 up = mix(cCobalt, cEmerald, step(0.24, gq));
      up = mix(up, cSeaglass, step(0.5, gq));
      up += cGold * smoothstep(0.45, 0.7, b2 * b * 1.7) * 0.3;
      gl_FragColor = vec4(up, 0.72);
      return;
    }

    // 波面法线
    float e = 0.16;
    float h0 = waveH(P, uTime);
    float hx = waveH(P + vec2(e, 0.0), uTime);
    float hz = waveH(P + vec2(0.0, e), uTime);
    vec3 N = normalize(vec3((h0 - hx) * 1.7, 1.0, (h0 - hz) * 1.7));

    // 离岸距离 → 浅滩/深水（港池前岸 z=8、码头臂 x=-34、右侧水道 x=32）
    float dFront = (P.x < 32.0 && P.y > 8.0) ? (P.y - 8.0) : 100.0;
    float dArm = (P.y > 8.0) ? (P.x + 34.0) : 100.0;
    float dRight = (P.y < 8.0) ? (P.x - 32.0) : 100.0;
    float dShore = max(min(dFront, min(dArm, dRight)), 0.0);
    float shallow = 1.0 - smoothstep(1.0, 24.0, dShore);

    // ---------- 水体底色：深青 / 钴蓝 / 翠绿 / 海玻璃青 大色块分区 ----------
    float bn = vnoise(P * 0.055 + vec2(uTime * 0.018, -uTime * 0.014));
    float bn2 = vnoise(P * 0.13 - vec2(uTime * 0.02, uTime * 0.015) + 5.0);
    float g = clamp(shallow * 0.86 + (bn - 0.5) * 0.2 + (bn2 - 0.5) * 0.07, 0.0, 1.0);
    vec3 body = cDeepTeal;
    body = mix(body, cDeep, smoothstep(0.22, 0.24, g));
    body = mix(body, cCobalt, smoothstep(0.4, 0.42, g));
    body = mix(body, cEmerald, smoothstep(0.62, 0.64, g));
    body = mix(body, cSeaglass, smoothstep(0.85, 0.87, g));

    // ---------- 波纹扰动场 ----------
    float r1 = vnoise(P * 0.26 + vec2(uTime * 0.09, -uTime * 0.06));
    float r2 = vnoise(P * 0.55 + vec2(-uTime * 0.12, uTime * 0.085) + 9.0);

    // ---------- 平面倒影：投影采样 + 4 档色阶量化（深青/钴蓝/翠绿/亮白） ----------
    float hasRefl = step(0.0001, vRefl.w) * (1.0 - step(0.5, uUnderwater));
    vec2 ruv = vRefl.xy / max(vRefl.w, 0.0001);
    // 平滑相干的波状偏移：随波缓慢扭动，但不把倒影撕成碎点
    vec2 wav = vec2(
      sin(P.y * 0.4 + uTime * 0.72) + 0.45 * sin(P.x * 0.23 - P.y * 0.21 - uTime * 0.5),
      cos(P.x * 0.34 - uTime * 0.6) + 0.45 * sin(P.y * 0.27 + P.x * 0.13 + uTime * 0.46)
    );
    ruv += wav * vec2(0.0028, 0.0048);
    ruv = clamp(ruv, vec2(0.002), vec2(0.998));
    vec3 refl = vec3(0.0);
    if (hasRefl > 0.5) refl = texture2D(tReflect, ruv).rgb;

    float rl = dot(refl, vec3(0.2126, 0.7152, 0.0722));
    // 大尺度亮度扰动：让色块边界缓慢碎裂重组
    float blockN = vnoise(P * 0.1 + vec2(uTime * 0.03, -uTime * 0.02));
    rl += (blockN - 0.5) * 0.022;
    // 色阶：深青 / 钴蓝 / 翠绿 / 海玻璃青，亮白只作为极亮处的小块闪光
    float ee = 0.012;
    vec3 reflCol = cDeepTeal;
    reflCol = mix(reflCol, cCobalt, smoothstep(0.055 - ee, 0.055 + ee, rl));
    reflCol = mix(reflCol, cEmerald, smoothstep(0.145 - ee, 0.145 + ee, rl));
    reflCol = mix(reflCol, cSeaglass, smoothstep(0.36 - ee, 0.36 + ee, rl));
    float fleck = smoothstep(0.76, 0.88, vnoise(P * 0.5 + vec2(uTime * 0.05, -uTime * 0.04) + 13.0));
    float whiteAmt = smoothstep(0.74, 0.84, rl) * fleck;
    reflCol = mix(reflCol, cWhite, whiteAmt);

    if (uDebug > 1.5) { gl_FragColor = vec4(refl, 1.0); return; }
    if (uDebug > 0.5) { gl_FragColor = vec4(reflCol, 1.0); return; }

    // 倒影覆盖区：低频大色块；越远（掠射角越大）倒影越完整
    float fres = 1.0 - clamp(dot(N, V), 0.0, 1.0);
    float rpatch = vnoise(P * 0.062 + vec2(uTime * 0.022, -uTime * 0.018) + 4.0);
    float rpatch2 = vnoise(P * 0.14 - vec2(uTime * 0.03, uTime * 0.02) + 11.0);
    float rp = rpatch * 0.8 + rpatch2 * 0.2 + (fres - 0.5) * 0.34 + 0.025;
    float reflMask = smoothstep(0.51, 0.545, rp);
    float reflAmt = reflMask * 0.9 * hasRefl;

    // ---------- 泡沫：只保留岸线白浪与消波块附近的局部白沫 ----------
    float foam = 0.0;
    foam = max(foam, wallFoam(dFront, P.x, uTime, 0.0, 0.85));
    foam = max(foam, wallFoam(dArm, P.y, uTime, 2.1, 0.85));
    foam = max(foam, wallFoam(dRight, P.y, uTime, 4.2, 0.85));
    for (int i = 0; i < 16; i++) {
      vec4 c = uFoam[i];
      float rad = c.z;
      if (rad > 0.01) {
        vec2 dv = P - c.xy;
        float d = length(dv) / rad;
        float ang = atan(dv.y, dv.x);
        float wobf = (vnoise(vec2(ang * 2.2 + c.w * 3.0, uTime * 0.28 + c.w)) - 0.5) * 0.3;
        float arc = smoothstep(0.4, 0.58, vnoise(vec2(ang * 1.7 + c.w * 5.0, uTime * 0.2 + c.w * 2.0)));
        float ring = smoothstep(0.74, 0.82, d + wobf) * smoothstep(1.04, 0.92, d + wobf) * arc;
        float core = smoothstep(0.62, 0.8, vnoise(P * 0.85 + vec2(uTime * 0.22 + c.w, c.w * 2.0))) * (1.0 - smoothstep(0.1, 0.66, d)) * 0.55;
        foam = max(foam, max(ring, core));
      }
    }
    float foamM = smoothstep(0.34, 0.46, foam) * (1.0 - reflAmt * 0.35);

    // ---------- 太阳碎金高光（稀疏、成片闪烁） ----------
    float sparkle = 0.0;
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      float sc = k == 0 ? 1.0 : 1.8;
      vec2 g = P * sc + vec2(uTime * (0.12 + 0.08 * fk), -uTime * 0.09);
      vec2 id = floor(g);
      vec2 f = fract(g) - 0.5;
      float h = hash21(id + fk * 17.0);
      float tw = 0.5 + 0.5 * sin(uTime * (1.5 + h * 2.2) + h * 43.0);
      vec2 off = (hash22(id + 3.1 + fk) - 0.5) * 0.55;
      vec2 q = f - off;
      float d = length(q);
      float on = step(0.58, h);
      float dot1 = (1.0 - smoothstep(0.03, 0.062, d)) * on * smoothstep(0.42, 0.82, tw);
      float cross = max(
        (1.0 - smoothstep(0.01, 0.026, abs(q.x))) * (1.0 - smoothstep(0.07, 0.145, abs(q.y))),
        (1.0 - smoothstep(0.01, 0.026, abs(q.y))) * (1.0 - smoothstep(0.07, 0.145, abs(q.x)))
      ) * step(0.9, h) * smoothstep(0.45, 0.85, tw);
      sparkle += max(dot1, cross);
    }
    float gmask = 0.16 + 0.84 * smoothstep(0.46, 0.66, vnoise(P * 0.13 + vec2(uTime * 0.035, -uTime * 0.025) + 11.0));
    sparkle = clamp(sparkle * gmask, 0.0, 1.0) * (1.0 - foamM);

    // ---------- 合成 ----------
    vec3 col = mix(body, reflCol, reflAmt);
    col = mix(col, cFoam, foamM * 0.95);
    col += cGold * sparkle * 1.1;
    float alpha = mix(0.86, 0.62, shallow);
    alpha = mix(alpha, 0.93, reflAmt);
    alpha = mix(alpha, 0.96, foamM);
    alpha = max(alpha, sparkle * 0.9);
    col = clamp(col, 0.0, 1.8);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// ---------------------------------------------------------------------------
// 水体剖面 shader（z=60 与 x=60 切口）
// ---------------------------------------------------------------------------
const SECTION_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SECTION_FS = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 cTop;
  uniform vec3 cMid;
  uniform vec3 cBase;
  uniform vec3 cDeep;
  uniform vec3 cFoam;
  varying vec2 vUv;
  varying vec3 vWorld;

  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 hash22(vec2 p) { float n = hash21(p); return vec2(n, hash21(p + n * 17.31 + 3.7)); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    float t = uTime;
    float d = 1.0 - vUv.y; // 0 水面顶，1 海床底
    float along = vWorld.x + vWorld.z;
    float n1 = vnoise(vec2(along * 0.22 + t * 0.06, d * 3.0 - t * 0.05));
    float n2 = vnoise(vec2(along * 0.5 - t * 0.08, d * 7.0 + t * 0.12));
    float dw = clamp(d + (n1 - 0.5) * 0.11 + sin(along * 0.18 + t * 0.5) * 0.022, 0.0, 1.0);

    // 4 档翠绿→海蓝深度色块
    vec3 col = cTop;
    col = mix(col, cMid, smoothstep(0.19, 0.215, dw));
    col = mix(col, cBase, smoothstep(0.45, 0.475, dw));
    col = mix(col, cDeep, smoothstep(0.72, 0.745, dw));
    // 档内轻微明暗
    col *= 0.94 + 0.1 * sin(along * 0.13 + d * 6.0 + t * 0.35);

    // 斜向透光光柱
    float shaftN = vnoise(vec2(along * 0.5 + dw * 2.4 + t * 0.05, dw * 1.3 - t * 0.03));
    float shaft = smoothstep(0.64, 0.8, shaftN) * (1.0 - smoothstep(0.2, 0.95, dw)) * 0.6;

    // 水中光纹细线
    float rl = abs(sin(d * 21.0 - t * 1.15 + n1 * 3.6 + sin(along * 0.3 + t * 0.4)));
    float lines = smoothstep(0.965, 0.995, rl) * (1.0 - d * 0.55) * 0.55;

    // 上浮气泡
    vec2 bg = vec2(along * 0.55, d * 9.0 + t * 0.5);
    vec2 bid = floor(bg);
    vec2 bf = fract(bg) - 0.5;
    float bh = hash21(bid + 4.0);
    vec2 bo = (hash22(bid) - 0.5) * 0.5;
    float bub = (1.0 - smoothstep(0.035, 0.085, length(bf - bo))) * step(0.87, bh) * smoothstep(0.05, 0.2, d);

    // 顶缘水线高光 & 底缘细线
    float topLine = 1.0 - smoothstep(0.0, 0.028, d);
    float botLine = smoothstep(0.988, 1.0, d) * 0.5;

    col += cFoam * shaft * 0.38;
    float lightMix = clamp(lines + topLine * 0.9 + bub * 0.85 + botLine + shaft * 0.45, 0.0, 1.0);
    col = mix(col, cFoam, clamp(lightMix, 0.0, 1.0) * 0.82);
    col = clamp(col, 0.0, 1.8);

    float alpha = mix(0.16, 0.6, smoothstep(0.0, 1.0, d));
    alpha = max(alpha, topLine * 0.88);
    alpha = max(alpha, clamp(lines + bub + botLine * 0.5, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// ---------------------------------------------------------------------------
// 水下斜射光柱（additive 面片）
// ---------------------------------------------------------------------------
const RAY_VS = /* glsl */ `
  attribute float aPhase;
  varying vec2 vUv;
  varying float vPhase;
  void main() {
    vUv = uv;
    vPhase = aPhase;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const RAY_FS = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 cRay;
  varying vec2 vUv;
  varying float vPhase;
  void main() {
    float across = sin(vUv.x * 3.14159);
    across = pow(max(across, 0.0), 1.6);
    float down = pow(1.0 - vUv.y, 1.7);
    float sync = 0.62 + 0.38 * sin(uTime * 0.55 + vPhase * 2.0 + vUv.y * 3.0 + vUv.x * 2.0);
    float streak = 0.7 + 0.3 * sin(vUv.x * 11.0 + vPhase * 5.0 + uTime * 0.3);
    float a = across * down * sync * streak * 0.2;
    gl_FragColor = vec4(cRay * a, a);
  }
`;

// ---------------------------------------------------------------------------
// 主构建
// ---------------------------------------------------------------------------
export function buildSea(ctx, opts = {}) {
  const group = new THREE.Group();
  group.name = 'bw-sea';

  // 倒影通道需要隐藏的东西统一挂在 noReflectGroup 下
  const noReflectGroup = new THREE.Group();
  noReflectGroup.name = 'sea-no-reflect';
  noReflectGroup.userData.noReflect = true;
  group.add(noReflectGroup);

  // ---- 1. 海床表面 ----
  const seabedMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      cSandLight: { value: lin(0xf0d8a8) },
      cSandMid: { value: lin(0xd6b482) },
      cSandDark: { value: lin(0xa68058) },
      cCaustic: { value: lin(0xbdf0ff) },
      cTint: { value: lin(0x9ed2d2) },
      cFog: { value: lin(0x1d7896) },
    },
    vertexShader: SEABED_VS,
    fragmentShader: SEABED_FS,
  });
  const seabed = mesh(buildSeabedGeometry(), seabedMat, group, 0, 0, 0, {
    name: 'seabed',
    cast: false,
    receive: false,
  });
  seabed.userData.noReflect = true;

  // ---- 2. 海床切面（沙层断面） ----
  const strataTex = makeStrataTexture();
  const strataMat = toon(0xffffff, { map: strataTex, soft: true, side: THREE.DoubleSide });
  const strataGeos = [];
  // z=60 前切面：x -34..60, y -16.2..-19.8（v=1 顶部亮沙，v=0 底部深土）
  strataGeos.push(
    wallZGeo(-34, 60, -19.8, -16.2, 59.99, (x, y) => [(x + 34) / 7, (y + 19.8) / 3.6])
  );
  // x=60 右切面：z -60..60
  strataGeos.push(
    wallXGeo(59.99, -60, 60, -19.8, -16.2, (z, y) => [(z + 60) / 7, (y + 19.8) / 3.6])
  );
  // z=-60 后切面：x 32..60
  strataGeos.push(
    quadGeo(
      [
        [32, -19.8, -59.99],
        [60, -19.8, -59.99],
        [60, -16.2, -59.99],
        [32, -16.2, -59.99],
      ],
      [
        [92 / 7, 0],
        [120 / 7, 0],
        [120 / 7, 1],
        [92 / 7, 1],
      ]
    )
  );
  const strata = mesh(mergeAll(strataGeos), strataMat, noReflectGroup, 0, 0, 0, {
    name: 'seabed-strata',
    cast: false,
    receive: false,
  });
  strata.userData.noOutline = false;

  // ---- 3. 海床碎石（实例化） ----
  const rPeb = rng(9911);
  const pebGeo = rockGeo(0.2, 3, 1, { jitter: 0.3, sy: 0.55 });
  const pebMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRADIENT_SOFT });
  const pebItems = [];
  const tryAddPebble = (x, z, s) => {
    if (x > 58.6 || z > 58.6 || z < -58.6 || x < -33.6) return;
    if (x < 32.5 && z < 8.4) return;
    const y = seabedHeight(x, z) + 0.04 * s;
    pebItems.push({ x, y, z, s });
  };
  for (let i = 0; i < 120; i++) {
    // 港池
    tryAddPebble(lerp(-33, 59, rPeb()), lerp(9, 59, rPeb()), 0.6 + rPeb() * 1.7);
  }
  for (let i = 0; i < 50; i++) {
    // 水道
    tryAddPebble(lerp(33, 59, rPeb()), lerp(-59, 7, rPeb()), 0.6 + rPeb() * 1.6);
  }
  // 礁石周围散落几块稍大的石头
  for (let i = 0; i < 10; i++) {
    const a = rPeb() * TAU;
    const rr = 2.2 + rPeb() * 4.5;
    tryAddPebble(ANOMALY.reef.x + Math.cos(a) * rr, ANOMALY.reef.z + Math.sin(a) * rr, 1.4 + rPeb() * 1.6);
  }
  const pebbles = new THREE.InstancedMesh(pebGeo, pebMat, pebItems.length);
  const pd = new THREE.Object3D();
  const pc = new THREE.Color();
  const pebPalette = [0xb7a98f, 0x9d9382, 0xcabda0, 0x8f8a80, 0xc2b493];
  pebItems.forEach((it, i) => {
    pd.position.set(it.x, it.y, it.z);
    pd.rotation.set(rPeb() * 0.6, rPeb() * TAU, rPeb() * 0.6);
    pd.scale.set(it.s * (0.8 + rPeb() * 0.5), it.s * (0.7 + rPeb() * 0.4), it.s);
    pd.updateMatrix();
    pebbles.setMatrixAt(i, pd.matrix);
    pc.setHex(pebPalette[Math.floor(rPeb() * pebPalette.length)]);
    pebbles.setColorAt(i, pc);
  });
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  pebbles.castShadow = false;
  pebbles.receiveShadow = false;
  pebbles.frustumCulled = false;
  pebbles.name = 'seabed-pebbles';
  pebbles.userData.noReflect = true;
  pebbles.userData.noOutline = true;
  group.add(pebbles);

  // ---- 4. 水面 ----
  const wPos = [];
  const wIdx = [];
  // 港池与水道共用一整张 L 形网格（2m 步长，x=32 与 z=8 恰好落在网格线上），
  // 让接缝处共用顶点与法线，避免两片水网格在交界处出现色差细线。
  {
    const x0 = -34, x1 = 60, z0 = -60, z1 = 60;
    const nx = 47, nz = 60;
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        wPos.push(x0 + (x1 - x0) * i / nx, SEA_Y, z0 + (z1 - z0) * j / nz);
      }
    }
    for (let j = 0; j < nz; j++) {
      const zc = z0 + (z1 - z0) * (j + 0.5) / nz;
      for (let i = 0; i < nx; i++) {
        const xc = x0 + (x1 - x0) * (i + 0.5) / nx;
        if (xc < WATER.channel.minX && zc < WATER.basin.minZ) continue; // 陆地区域（x<32 且 z<8）
        const a = j * (nx + 1) + i;
        const b = a + 1;
        const c = a + nx + 1;
        const d = c + 1;
        wIdx.push(a, c, b, b, c, d);
      }
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  waterGeo.setIndex(wIdx);
  waterGeo.computeVertexNormals();

  const foamUniform = [];
  const circles = opts.foamCircles || [];
  for (let i = 0; i < 16; i++) {
    foamUniform.push(circles[i] ? circles[i].clone() : new THREE.Vector4(0, 0, 0, 0));
  }

  const surfaceMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSeaY: { value: SEA_Y },
      uUnderwater: { value: 0 },
      uDebug: { value: parseFloat((ctx && ctx.params && ctx.params.get && ctx.params.get('rwdebug')) || '0') || 0 },
      tReflect: { value: null },
      uReflMatrix: { value: new THREE.Matrix4() },
      cEmerald: { value: lin(0x12b58e) },
      cSeaglass: { value: lin(0x58e3d2) },
      cCobalt: { value: lin(0x1578b6) },
      cDeep: { value: lin(0x0c5a8f) },
      cDeepTeal: { value: lin(0x0a4259) },
      cWhite: { value: lin(0xf2fcff) },
      cGold: { value: lin(0xffd166) },
      cFoam: { value: lin(0xf2fbff) },
      uFoam: { value: foamUniform },
    },
    vertexShader: WATER_VS,
    fragmentShader: WATER_FS,
  });
  const surface = mesh(waterGeo, surfaceMat, noReflectGroup, 0, 0, 0, {
    name: 'water-surface',
    cast: false,
    receive: false,
    noOutline: true,
    renderOrder: 2,
  });
  surface.frustumCulled = false;

  // ---- 5. 透明水体剖面（z=60 前侧 + x=60 右侧） ----
  const bedBottom = -16.45;
  const secUv = (along, y) => [along, (y - bedBottom) / (SEA_Y - bedBottom)];
  const secGeos = [];
  // z=60 前侧：x -34..60，u = (x+34)/94
  secGeos.push(wallZGeo(-34, 60, bedBottom, SEA_Y, 60.0, (x, y) => [(x + 34) / 94, (y - bedBottom) / (SEA_Y - bedBottom)]));
  // x=60 右侧：z -60..60，u = (z+60)/120
  secGeos.push(wallXGeo(60.0, -60, 60, bedBottom, SEA_Y, (z, y) => [(z + 60) / 120, (y - bedBottom) / (SEA_Y - bedBottom)]));
  const sectionsMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      cTop: { value: lin(0x7ff0df) },
      cMid: { value: lin(0x27afd0) },
      cBase: { value: lin(0x1679b0) },
      cDeep: { value: lin(0x0c4f80) },
      cFoam: { value: lin(0xf0feff) },
    },
    vertexShader: SECTION_VS,
    fragmentShader: SECTION_FS,
  });
  const sections = mesh(mergeAll(secGeos), sectionsMat, noReflectGroup, 0, 0, 0, {
    name: 'water-sections',
    cast: false,
    receive: false,
    noOutline: true,
    renderOrder: 3,
  });
  sections.frustumCulled = false;

  // ---- 6. 水下斜射光柱 ----
  const rayGroup = new THREE.Group();
  rayGroup.name = 'god-rays';
  noReflectGroup.add(rayGroup);
  const rayGeos = [];
  const rRay = rng(4321);
  const shaftDefs = [
    [-26, 30, 3.2],
    [-19, 40, 2.6],
    [-12, 26, 3.6],
    [-6, 46, 2.8],
    [4, 34, 3.4],
    [12, 44, 2.4],
    [-2, 22, 2.8],
  ];
  const rayPos = [];
  const rayUv = [];
  const rayPhase = [];
  const rayIdx = [];
  let rv = 0;
  const rayTopY = SEA_Y - 0.08;
  const rayBotY = -15.4;
  for (const [cx, cz, w] of shaftDefs) {
    const ph = rRay() * TAU;
    const slantX = 3.4;
    const slantZ = -3.0;
    // 顶边两点 / 底边两点
    const P = [
      [cx - w / 2, rayTopY, cz],
      [cx + w / 2, rayTopY, cz],
      [cx + w / 2 + slantX, rayBotY, cz + slantZ],
      [cx - w / 2 + slantX, rayBotY, cz + slantZ],
    ];
    const UV = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    for (let k = 0; k < 4; k++) {
      rayPos.push(...P[k]);
      rayUv.push(...UV[k]);
      rayPhase.push(ph);
    }
    rayIdx.push(rv, rv + 1, rv + 2, rv, rv + 2, rv + 3);
    rv += 4;
  }
  // 交错面向不同方向的两组光柱
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPos, 3));
  rayGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rayUv, 2));
  rayGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(rayPhase, 1));
  rayGeo.setIndex(rayIdx);
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      cRay: { value: lin(0x9ff2ff) },
    },
    vertexShader: RAY_VS,
    fragmentShader: RAY_FS,
  });
  const rays = mesh(rayGeo, rayMat, rayGroup, 0, 0, 0, {
    name: 'god-ray-quads',
    cast: false,
    receive: false,
    noOutline: true,
    renderOrder: 5,
  });
  rays.frustumCulled = false;

  return {
    group,
    noReflectGroup,
    surface,
    surfaceMat,
    sectionsMat,
    seabedMat,
    rayMat,
    update(t) {
      seabedMat.uniforms.uTime.value = t;
      surfaceMat.uniforms.uTime.value = t;
      sectionsMat.uniforms.uTime.value = t;
      rayMat.uniforms.uTime.value = t;
    },
  };
}
