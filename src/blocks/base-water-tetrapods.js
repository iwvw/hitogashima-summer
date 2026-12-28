import * as THREE from 'three';
import { mesh, rng, clamp, TAU, concreteTexture } from '../core/utils.js';
import { GRADIENT_SOFT, toon } from '../core/materials.js';
import { SEA_Y, lin, mergeAll, rockGeo, smoothstep } from './base-water-util.js';

// 消波块（テトラポッド）四脚体：
// 中心球半径 0.86，四条短粗圆台腿伸向正四面体方向，总半径约 1.96（腿长:中心半径 ≈ 2.2:1），
// 腿端略外扩并平切，带一点倒角。
function makeTetrapodTemplate() {
  const parts = [];
  const hub = new THREE.IcosahedronGeometry(0.86, 1);
  parts.push(hub);
  const dirs = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  for (const d of dirs) {
    dir.set(d[0], d[1], d[2]).normalize();
    q.setFromUnitVectors(up, dir);
    // 近心段：根部粗壮，向中段略收
    const a = new THREE.CylinderGeometry(0.6, 0.76, 1.1, 12, 1);
    a.translate(0, 0.85, 0);
    a.applyQuaternion(q);
    parts.push(a);
    // 外段：中段到端部略外扩
    const b = new THREE.CylinderGeometry(0.71, 0.6, 0.56, 12, 1);
    b.translate(0, 1.62, 0);
    b.applyQuaternion(q);
    parts.push(b);
    // 端面平切 + 小倒角
    const bevel = new THREE.CylinderGeometry(0.64, 0.71, 0.07, 12, 1);
    bevel.translate(0, 1.935, 0);
    bevel.applyQuaternion(q);
    parts.push(bevel);
  }
  return mergeAll(parts);
}

// 顶点色：水线附近压暗偏绿的湿润带，水下再压一层冷色，每块略有明暗差
function paintTetrapod(geo, tone) {
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const wet = 1 - smoothstep(SEA_Y - 0.5, SEA_Y + 0.55, y);
    const under = 1 - smoothstep(SEA_Y - 2.6, SEA_Y - 0.2, y);
    const r = tone * (1 - 0.34 * wet - 0.08 * under);
    const g = tone * (1 - 0.27 * wet - 0.03 * under) + 0.04 * wet;
    const b = tone * (1 - 0.29 * wet);
    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

export function buildTetrapods(ctx) {
  const group = new THREE.Group();
  group.name = 'bw-tetrapods';
  const rnd = rng(7207);

  const template = makeTetrapodTemplate();
  const grain = concreteTexture(83, { base: '#bfc4bf', repeat: [1, 1], cracks: 3, streaks: 5 });
  const tetraMat = new THREE.MeshToonMaterial({
    color: 0xe9ece7,
    map: grain,
    vertexColors: true,
    gradientMap: GRADIENT_SOFT,
  });

  // 消波块布局 [x, y, z, scale]
  // A 组：底座右前角水域（x 43..58, z 42..58）
  const topA = [
    [46.4, -2.45, 46.6, 1.06],
    [49.8, -1.85, 45.4, 1.0],
    [53.4, -2.4, 47.6, 1.02],
    [48.0, -1.55, 50.0, 1.08],
    [51.8, -1.1, 49.8, 1.02],
    [55.0, -1.85, 51.8, 1.0],
    [46.8, -2.2, 53.6, 1.0],
    [50.2, -1.55, 54.2, 1.06],
    [53.8, -2.3, 55.2, 0.96],
    [56.2, -2.6, 48.4, 0.9],
    [44.8, -3.25, 49.4, 0.92],
    [52.4, -3.05, 46.0, 0.9],
  ];
  // B 组：防波堤堤头外侧（x -15.5..-4.5, z 49..58），与灯塔（-16.9, 52, r1.65）留出间距
  const topB = [
    [-12.7, -2.55, 51.9, 1.02],
    [-11.4, -2.05, 53.8, 1.1],
    [-12.4, -1.65, 55.0, 1.0],
    [-9.6, -1.3, 52.4, 1.08],
    [-9.0, -2.35, 54.7, 0.98],
    [-7.0, -1.75, 53.3, 1.04],
    [-7.4, -2.75, 55.9, 0.96],
    [-10.4, -1.95, 56.7, 0.96],
  ];

  // 坡脚/半水下零散块
  const loose = [
    // A 组
    [44.4, -6.0, 44.4, 0.94],
    [57.2, -5.8, 46.4, 0.9],
    [57.4, -6.4, 51.4, 0.9],
    [44.8, -6.3, 52.6, 0.95],
    [49.2, -6.0, 57.3, 0.92],
    [55.2, -6.8, 57.2, 0.9],
    [47.2, -14.35, 43.6, 0.86],
    [57.6, -14.45, 44.4, 0.82],
    [57.9, -14.25, 55.4, 0.84],
    [45.2, -14.2, 57.0, 0.86],
    // B 组
    [-13.2, -5.5, 50.2, 0.9],
    [-5.4, -5.5, 51.8, 0.9],
    [-5.8, -5.8, 56.4, 0.92],
    [-10.4, -6.0, 57.9, 0.9],
    [-13.9, -6.5, 56.2, 0.88],
    [-13.0, -14.3, 49.6, 0.84],
    [-5.2, -14.3, 55.2, 0.86],
    [-10.8, -14.2, 49.0, 0.82],
    [-5.6, -14.2, 57.6, 0.84],
    [-12.2, -14.3, 58.0, 0.8],
  ];

  const pieces = [...topA, ...loose, ...topB];
  const geos = [];
  const dummy = new THREE.Object3D();
  for (const [x, y, z, s] of pieces) {
    const g = template.clone();
    dummy.position.set(x, y, z);
    dummy.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    const tone = 0.82 + rnd() * 0.12;
    paintTetrapod(g, tone);
    geos.push(g);
  }
  template.dispose();
  const merged = mergeAll(geos);
  const tetraMesh = mesh(merged, tetraMat, group, 0, 0, 0, { name: 'tetrapods' });
  tetraMesh.castShadow = true;
  tetraMesh.receiveShadow = true;

  // ---- 块石基座（消波块堆下方的暗色抛石棱体） ----
  const moundGeos = [];
  const addMound = (cx, cz, rings) => {
    let seed = 1;
    for (const [ringR, cy, rockR, count, ySquash] of rings) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + rnd() * 0.5;
        const rr = ringR * (0.88 + rnd() * 0.22);
        const x = clamp(cx + Math.cos(a) * rr, -58.2, 58.2);
        const z = clamp(cz + Math.sin(a) * rr, -58.4, 58.4);
        const g = rockGeo(rockR * (0.85 + rnd() * 0.3), seed++, 1, {
          jitter: 0.36,
          sx: 1.0 + rnd() * 0.2,
          sy: ySquash,
          sz: 0.9 + rnd() * 0.2,
        });
        g.rotateY(rnd() * TAU);
        g.translate(x, cy + (rnd() - 0.5) * 0.5, z);
        moundGeos.push(g);
      }
    }
  };
  addMound(50.5, 50.5, [
    [5.0, -14.1, 2.5, 6, 0.82],
    [3.8, -11.4, 2.35, 5, 0.8],
    [2.6, -8.6, 2.15, 4, 0.84],
    [1.2, -6.2, 2.0, 3, 0.86],
  ]);
  addMound(-9.6, 53.7, [
    [3.8, -14.1, 2.1, 5, 0.82],
    [2.8, -11.2, 2.0, 4, 0.8],
    [1.8, -8.4, 1.9, 3, 0.84],
    [0.7, -5.8, 1.8, 2, 0.88],
  ]);
  const moundMat = toon(0x3f4f58, { soft: true });
  const mound = mesh(mergeAll(moundGeos), moundMat, group, 0, 0, 0, { name: 'tetrapod-mound' });
  mound.castShadow = true;
  mound.receiveShadow = true;

  // ---- 局部白浪：水面 shader 里的小泡沫圆 + 少量不规则泡沫弧 ----
  const foamGroup = new THREE.Group();
  foamGroup.name = 'tetra-foam';
  foamGroup.userData.noReflect = true;
  group.add(foamGroup);

  // 给水面 shader 的泡沫圆 [x, z, radius, phase]（只围绕贴近水面的块，半径较小）
  const foamCircles = [];
  for (const [x, y, z, s] of topA.slice(0, 9)) {
    if (y < -2.6) continue;
    foamCircles.push(new THREE.Vector4(x, z, 0.95 + s * 0.34, rnd() * TAU));
  }
  for (const [x, y, z, s] of topB) {
    if (foamCircles.length >= 16) break;
    if (y < -2.6) continue;
    foamCircles.push(new THREE.Vector4(x, z, 0.9 + s * 0.32, rnd() * TAU));
  }
  while (foamCircles.length < 16) foamCircles.push(new THREE.Vector4(0, 0, 0, 0));

  // 局部泡沫弧网格（同一 ShaderMaterial，逐顶点 aCenter / aPhase）
  const ringPos = [];
  const ringUv = [];
  const ringCenter = [];
  const ringPhase = [];
  const ringIdx = [];
  let vBase = 0;
  const segs = 36;
  const addFoamRing = (cx, cz, rIn, rOut, phase) => {
    const y = SEA_Y + 0.05;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ringPos.push(ca * rIn, 0, sa * rIn, ca * rOut, 0, sa * rOut);
      ringUv.push(i / segs, 0, i / segs, 1);
      ringCenter.push(cx, y, cz, cx, y, cz);
      ringPhase.push(phase, phase);
      if (i < segs) {
        const b = vBase + i * 2;
        ringIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    vBase += (segs + 1) * 2;
  };
  // 围绕露出水面的消波块只放小半径泡沫弧（不放大圆盘），越界处跳过
  const ringSpecs = [
    ...topA.filter((p) => p[1] > -2.6).map(([x, y, z, s]) => [x, z, 0.55 * s, 1.25 * s]),
    ...topB.filter((p) => p[1] > -2.6).map(([x, y, z, s]) => [x, z, 0.5 * s, 1.2 * s]),
  ];
  for (const [x, z, rIn, rOut] of ringSpecs) {
    if (x > 58.2 || z > 58.6 || z < -58) continue;
    addFoamRing(x, z, rIn, rOut, rnd() * TAU);
  }

  const foamGeo = new THREE.BufferGeometry();
  foamGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
  foamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ringUv, 2));
  foamGeo.setAttribute('aCenter', new THREE.Float32BufferAttribute(ringCenter, 3));
  foamGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(ringPhase, 1));
  foamGeo.setIndex(ringIdx);

  const foamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      cFoam: { value: lin(0xf2fcff) },
      cFoamShade: { value: lin(0x9fe8e6) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec3 p = position + aCenter;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 cFoam;
      uniform vec3 cFoamShade;
      varying vec2 vUv;
      varying float vPhase;
      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float ang = vUv.x;
        float rr = vUv.y;
        // 不规则的拍岸弧：沿角度时隐时现，半径起伏
        float arc = vnoise(vec2(ang * 4.0 + vPhase * 2.0, uTime * 0.22 + vPhase * 1.3));
        float patchOn = smoothstep(0.42, 0.6, arc);
        float wob = (vnoise(vec2(ang * 10.0 + vPhase * 3.0, uTime * 0.35 + vPhase)) - 0.5) * 0.3;
        float rw = rr + wob * (0.3 + rr * 0.7);
        // 外缘细碎浪线
        float outer = smoothstep(0.52, 0.68, rw) * smoothstep(0.95, 0.78, rw);
        float lace = smoothstep(0.42, 0.6, vnoise(vec2(ang * 34.0 + vPhase * 5.0, rw * 6.0 - uTime * 0.75 + vPhase)));
        // 内侧碎沫
        float inner = smoothstep(0.04, 0.16, rw) * smoothstep(0.5, 0.28, rw);
        float l2 = smoothstep(0.5, 0.68, vnoise(vec2(ang * 26.0 - vPhase * 4.0, rw * 8.0 + uTime * 0.9)));
        float foam = (outer * lace * 0.95 + inner * l2 * 0.6) * patchOn;
        foam *= smoothstep(0.0, 0.08, rr) * smoothstep(1.0, 0.88, rr);
        // 量化成利落色块
        foam = smoothstep(0.3, 0.46, foam);
        vec3 col = mix(cFoamShade, cFoam, smoothstep(0.4, 0.75, foam));
        float alpha = foam * 0.9;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const foamMesh = mesh(foamGeo, foamMat, foamGroup, 0, 0, 0, {
    name: 'tetra-foam-rings',
    cast: false,
    receive: false,
    noOutline: true,
    renderOrder: 4,
  });
  foamMesh.frustumCulled = false;

  return {
    group,
    foamCircles,
    foamMats: [foamMat],
    update(t) {
      foamMat.uniforms.uTime.value = t;
    },
  };
}
