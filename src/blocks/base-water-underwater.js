import * as THREE from 'three';
import {
  mesh,
  rng,
  lerp,
  clamp,
  TAU,
  smoothstep,
} from '../core/utils.js';
import { GRADIENT_SOFT, toon } from '../core/materials.js';
import { ANOMALY, WATER } from '../core/constants.js';
import {
  SEA_Y,
  lin,
  mergeAll,
  rockGeo,
  seabedHeight,
  buildBladesGeometry,
  makeSwayMaterial,
} from './base-water-util.js';

// ---------------------------------------------------------------------------
// 小鱼几何：身体 + 尾鳍 + 背鳍（朝 +X 游动）
// ---------------------------------------------------------------------------
function makeFishGeometry() {
  const parts = [];
  const body = new THREE.SphereGeometry(0.22, 8, 6);
  body.scale(2.15, 0.56, 0.34);
  parts.push(body);
  const head = new THREE.SphereGeometry(0.15, 8, 6);
  head.scale(1.3, 0.8, 0.5);
  head.translate(0.29, 0.0, 0);
  parts.push(head);
  // 尾鳍（分叉感：上下两片）
  for (const s of [-1, 1]) {
    const tail = new THREE.ConeGeometry(0.15, 0.38, 4, 1);
    tail.scale(1, 1, 0.12);
    tail.rotateZ(Math.PI / 2 - s * 0.46);
    tail.translate(-0.6, s * 0.045, 0);
    parts.push(tail);
  }
  // 背鳍
  const dorsal = new THREE.ConeGeometry(0.085, 0.2, 4, 1);
  dorsal.scale(1, 1, 0.14);
  dorsal.rotateZ(-0.6);
  dorsal.translate(-0.02, 0.18, 0);
  parts.push(dorsal);
  // 腹鳍
  const belly = new THREE.ConeGeometry(0.06, 0.14, 4, 1);
  belly.scale(1, 1, 0.14);
  belly.rotateZ(-2.2);
  belly.translate(-0.08, -0.15, 0);
  parts.push(belly);
  return mergeAll(parts);
}

// ---------------------------------------------------------------------------
// 沉底旧轮胎
// ---------------------------------------------------------------------------
function makeTireGeometry() {
  const parts = [];
  const tire = new THREE.TorusGeometry(0.82, 0.34, 10, 22);
  parts.push(tire);
  // 胎纹：绕外圈一圈凸起块
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const b = new THREE.BoxGeometry(0.12, 0.28, 0.5);
    b.rotateZ(a);
    b.translate(Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0);
    parts.push(b);
  }
  return mergeAll(parts);
}

// ---------------------------------------------------------------------------
// 生锈的锚
// ---------------------------------------------------------------------------
function makeAnchorGeometry() {
  const parts = [];
  // 锚干
  const shank = new THREE.CylinderGeometry(0.1, 0.13, 2.7, 8);
  shank.translate(0, 0.35, 0);
  parts.push(shank);
  // 横杆
  const stock = new THREE.CylinderGeometry(0.085, 0.085, 1.75, 8);
  stock.rotateZ(Math.PI / 2);
  stock.translate(0, 1.25, 0);
  parts.push(stock);
  for (const s of [-1, 1]) {
    const knob = new THREE.SphereGeometry(0.13, 8, 6);
    knob.translate(s * 0.88, 1.25, 0);
    parts.push(knob);
  }
  // 顶端锚环
  const ring = new THREE.TorusGeometry(0.26, 0.065, 7, 16);
  ring.translate(0, 1.86, 0);
  parts.push(ring);
  // 锚冠（底部）
  const crown = new THREE.SphereGeometry(0.2, 8, 6);
  crown.scale(1.1, 0.9, 0.9);
  crown.translate(0, -0.98, 0);
  parts.push(crown);
  // 两条弯曲锚臂 + 锚爪
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.96, 0),
      new THREE.Vector3(s * 0.7, -1.22, 0),
      new THREE.Vector3(s * 1.18, -0.96, 0),
      new THREE.Vector3(s * 1.32, -0.58, 0),
    ]);
    const arm = new THREE.TubeGeometry(curve, 14, 0.105, 6, false);
    parts.push(arm);
    const fluke = new THREE.ConeGeometry(0.34, 0.62, 4, 1);
    fluke.scale(1, 1, 0.32);
    fluke.rotateZ(s * -0.32);
    fluke.translate(s * 1.36, -0.36, 0);
    parts.push(fluke);
  }
  return mergeAll(parts);
}

// ---------------------------------------------------------------------------
// 贴沙细丝带
// ---------------------------------------------------------------------------
function sandRibbonGeo(pts, width) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [px, pz] = pts[Math.max(0, i - 1)];
    const [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
    let tx = nx - px;
    let tz = nz - pz;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    const sx = -tz;
    const sz = tx;
    const taper = 0.55 + 0.45 * Math.sin(Math.min(1, i / 3) * Math.PI * 0.5) * (1 - 0.25 * (i / pts.length));
    const hw = width * 0.5 * taper;
    const xl = x + sx * hw;
    const zl = z + sz * hw;
    const xr = x - sx * hw;
    const zr = z - sz * hw;
    pos.push(xl, seabedHeight(xl, zl) + 0.035, zl, xr, seabedHeight(xr, zr) + 0.035, zr);
    uv.push(0, i / (pts.length - 1), 1, i / (pts.length - 1));
    if (i < pts.length - 1) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 把 [x,z] 折线按 Catmull-Rom 插值成平滑曲线
function smoothPath(ctrl, per = 6) {
  const curve = new THREE.CatmullRomCurve3(ctrl.map((p) => new THREE.Vector3(p[0], 0, p[1])));
  const pts = [];
  const n = ctrl.length * per;
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n);
    pts.push([p.x, p.z]);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// 暗影中蜷缩的轮廓
// ---------------------------------------------------------------------------
const FIG_VS = /* glsl */ `
  varying vec3 vW;
  varying vec3 vN;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const FIG_FS = /* glsl */ `
  precision highp float;
  uniform float uPulse;
  uniform float uTime;
  uniform vec3 cBase;
  uniform vec3 cRim;
  uniform vec3 cGlow;
  varying vec3 vW;
  varying vec3 vN;
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float rim = pow(1.0 - ndv, 2.6);
    vec3 col = cBase + cRim * rim * (0.24 + 0.55 * uPulse);
    // 脉动时沿轮廓浮起极微弱的冷光
    float flow = 0.5 + 0.5 * sin(vW.y * 4.2 + uTime * 2.0 + vW.x * 1.3);
    col += cGlow * rim * uPulse * (0.22 + 0.28 * flow);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function makeFigure(ctx) {
  const root = new THREE.Group();
  root.name = 'anomaly-figure';

  const figMat = new THREE.ShaderMaterial({
    uniforms: {
      uPulse: { value: 0 },
      uTime: { value: 0 },
      cBase: { value: lin(0x050b12) },
      cRim: { value: lin(0x2f6c86) },
      cGlow: { value: lin(0x7fe2ee) },
    },
    vertexShader: FIG_VS,
    fragmentShader: FIG_FS,
  });

  // ---- 身体：抱膝蜷缩 ----
  const bodyParts = [];
  const addSphere = (r, sx, sy, sz, x, y, z, ws = 12, hs = 9) => {
    const g = new THREE.SphereGeometry(r, ws, hs);
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    bodyParts.push(g);
  };
  addSphere(0.42, 0.95, 1.15, 0.78, 0, 0.62, -0.04); // 背/躯干
  addSphere(0.36, 1.05, 0.82, 0.8, 0, 0.88, -0.02); // 肩背
  addSphere(0.3, 1.0, 1.05, 0.95, 0.02, 1.06, 0.14); // 低垂的头
  addSphere(0.33, 1.03, 0.95, 1.0, 0.02, 1.12, 0.09); // 覆下来的头发
  addSphere(0.24, 0.82, 1.05, 0.95, -0.23, 0.5, 0.32); // 左膝
  addSphere(0.24, 0.82, 1.05, 0.95, 0.23, 0.5, 0.32); // 右膝
  addSphere(0.2, 0.85, 0.7, 1.1, -0.22, 0.19, 0.42); // 左脚
  addSphere(0.2, 0.85, 0.7, 1.1, 0.22, 0.19, 0.42); // 右脚
  // 环抱膝盖的手臂
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.34, 0.92, 0.0),
      new THREE.Vector3(s * 0.42, 0.64, 0.18),
      new THREE.Vector3(s * 0.28, 0.42, 0.44),
      new THREE.Vector3(s * 0.07, 0.34, 0.52),
    ]);
    bodyParts.push(new THREE.TubeGeometry(curve, 12, 0.09, 6, false));
  }
  const bodyGeo = mergeAll(bodyParts);
  const body = mesh(bodyGeo, figMat, root, 0, 0, 0, { name: 'figure-body', cast: false, receive: false });
  body.userData.noOutline = true;

  // ---- 头发：从头顶垂落、在沙面铺开（可随脉动轻微舒展） ----
  const hairPivot = new THREE.Vector3(0, 1.05, 0.05);
  const hairGroup = new THREE.Group();
  hairGroup.position.copy(hairPivot);
  root.add(hairGroup);
  const hairCurves = [
    [[0.0, 1.3, 0.02], [-0.22, 1.12, 0.12], [-0.35, 0.72, 0.2], [-0.33, 0.25, 0.28], [-0.18, 0.06, 0.5], [0.12, 0.05, 0.74], [0.48, 0.04, 0.9]],
    [[0.12, 1.28, 0.0], [0.3, 1.05, 0.1], [0.43, 0.65, 0.16], [0.41, 0.22, 0.24], [0.52, 0.06, 0.46], [0.8, 0.05, 0.6], [1.06, 0.04, 0.62]],
    [[-0.05, 1.32, 0.12], [-0.12, 1.05, 0.3], [-0.05, 0.7, 0.42], [0.1, 0.3, 0.46], [0.3, 0.06, 0.64], [0.56, 0.04, 0.84]],
    [[0.06, 1.3, 0.1], [0.18, 1.0, 0.28], [0.2, 0.62, 0.38], [0.28, 0.26, 0.44], [0.5, 0.06, 0.56], [0.72, 0.04, 0.76]],
    [[-0.15, 1.24, 0.06], [-0.37, 0.95, 0.02], [-0.47, 0.55, 0.06], [-0.43, 0.12, 0.18], [-0.62, 0.05, 0.36], [-0.88, 0.04, 0.44]],
    [[0.18, 1.2, 0.04], [0.39, 0.9, -0.02], [0.51, 0.5, 0.0], [0.47, 0.1, 0.1], [0.63, 0.05, 0.3], [0.92, 0.04, 0.34]],
    [[0.0, 1.22, -0.16], [-0.1, 0.9, -0.34], [-0.05, 0.4, -0.38], [0.1, 0.08, -0.34], [0.3, 0.05, -0.2], [0.56, 0.04, -0.08]],
  ];
  const hairParts = [];
  for (const pts of hairCurves) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0] - hairPivot.x, p[1] - hairPivot.y, p[2] - hairPivot.z)));
    hairParts.push(new THREE.TubeGeometry(curve, 18, 0.055, 5, false));
  }
  const hairGeo = mergeAll(hairParts);
  const hair = mesh(hairGeo, figMat, hairGroup, 0, 0, 0, { name: 'figure-hair', cast: false, receive: false });
  hair.userData.noOutline = true;

  // ---- 眼睛：平时几乎不可见，脉动时浮出一点冷光 ----
  const eyeMat = new THREE.MeshBasicMaterial({
    color: 0xc9f2ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    toneMapped: false,
  });
  const eyeGeo = new THREE.SphereGeometry(0.042, 8, 6);
  const eyeL = mesh(eyeGeo, eyeMat, root, -0.095, 1.04, 0.405, { cast: false, receive: false, noOutline: true });
  const eyeR = mesh(eyeGeo, eyeMat, root, 0.105, 1.04, 0.405, { cast: false, receive: false, noOutline: true });
  eyeL.userData.noReflect = true;
  eyeR.userData.noReflect = true;

  return { root, figMat, eyeMat, hairGroup };
}

// ---------------------------------------------------------------------------
// 主构建
// ---------------------------------------------------------------------------
export function buildUnderwater(ctx) {
  const group = new THREE.Group();
  group.name = 'bw-underwater';
  group.userData.noReflect = true;
  const swayMats = [];

  // ---- 1. 海草丛（顶点着色器随暗流摆动） ----
  const rS = rng(3141);
  const blades = [];
  const grassClusters = [
    [-11.5, 38.5, 2.2, 14],
    [-21.2, 47.2, 1.8, 10],
    [-26.8, 37.4, 1.7, 10],
    [7.4, 43.4, 2.3, 13],
    [-14.8, 30.2, 1.6, 10],
    [16.5, 26.5, 1.9, 10],
    [-24.0, 28.0, 1.6, 9],
    [-16.5, 34.5, 1.9, 12],
    [-8.2, 33.0, 1.6, 9],
    [-13.5, 42.0, 1.8, 10],
  ];
  for (const [cx, cz, rad, count] of grassClusters) {
    for (let i = 0; i < count; i++) {
      const a = rS() * TAU;
      const rr = Math.sqrt(rS()) * rad;
      const x = cx + Math.cos(a) * rr;
      const z = cz + Math.sin(a) * rr;
      const y = seabedHeight(x, z) - 0.05;
      const len = 2.0 + rS() * 2.2;
      blades.push({
        base: [x, y, z],
        dir: [(rS() - 0.5) * 0.18, 1, (rS() - 0.5) * 0.18],
        len,
        w: 0.22 + rS() * 0.12,
        side: [Math.cos(a + 1.57), 0, Math.sin(a + 1.57)],
        bend: [(rS() - 0.5) * 0.55, 0, (rS() - 0.5) * 0.55],
        phase: rS() * TAU,
        twist: (rS() - 0.5) * 0.9,
      });
    }
  }
  const grassGeo = buildBladesGeometry(blades, 5);
  const grassMat = makeSwayMaterial({ deep: 0x125440, bright: 0xa2d964, amp: 0.46, speed: 0.85, mixBase: 0.16 });
  const grass = mesh(grassGeo, grassMat, group, 0, 0, 0, {
    name: 'seagrass',
    cast: false,
    receive: false,
    noOutline: true,
  });
  grass.frustumCulled = false;
  swayMats.push(grassMat);

  // ---- 2. 沉底的旧轮胎 ----
  const tireMat = toon(0x2b3440, { soft: true });
  const tireY = seabedHeight(-5.6, 40.4);
  const tire = mesh(makeTireGeometry(), tireMat, group, -5.6, tireY + 0.24, 40.4, {
    name: 'sunken-tire',
    rx: -Math.PI / 2 + 0.24,
    ry: 0.55,
    rz: 0.1,
  });
  tire.castShadow = true;
  tire.receiveShadow = true;

  // ---- 3. 生锈的锚 + 锚链 ----
  const anchorMat = toon(0x6e4534, { soft: true });
  const anchorLightMat = toon(0x8a563a, { soft: true });
  const anchorY = seabedHeight(-16.2, 36.8);
  const anchor = mesh(makeAnchorGeometry(), anchorMat, group, -16.2, anchorY + 0.42, 36.8, {
    name: 'sunken-anchor',
    rx: 0.05,
    ry: 0.35,
    rz: -Math.PI / 2 + 0.15,
  });
  anchor.castShadow = true;
  anchor.receiveShadow = true;
  // 锚爪略亮的锈色（小件叠加）
  const flukeA = mesh(new THREE.ConeGeometry(0.3, 0.55, 4, 1), anchorLightMat, anchor, 1.36, -0.36, 0, {
    rz: 0.32,
    sx: 1,
    name: 'anchor-fluke-a',
  });
  flukeA.scale.set(1, 1, 0.32);
  const flukeB = mesh(new THREE.ConeGeometry(0.3, 0.55, 4, 1), anchorLightMat, anchor, -1.36, -0.36, 0, {
    rz: -0.32,
    name: 'anchor-fluke-b',
  });
  flukeB.scale.set(1, 1, 0.32);

  // 锚链：沿曲线铺在沙上，链环交替 90° 扭转
  const chainCtrl = [
    [-14.35, 36.15],
    [-13.2, 35.6],
    [-11.8, 35.95],
    [-10.2, 35.2],
    [-9.0, 33.6],
    [-8.1, 31.9],
    [-8.9, 30.4],
    [-10.5, 30.0],
    [-11.8, 29.2],
  ];
  const chainPts = smoothPath(chainCtrl, 6);
  // 累积弧长
  const acc = [0];
  for (let i = 1; i < chainPts.length; i++) {
    acc.push(acc[i - 1] + Math.hypot(chainPts[i][0] - chainPts[i - 1][0], chainPts[i][1] - chainPts[i - 1][1]));
  }
  const totalLen = acc[acc.length - 1];
  const linkStep = 0.36;
  const nLinks = Math.floor(totalLen / linkStep);
  const linkGeos = [];
  const linkT = new THREE.Vector3();
  const q1 = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const dummy = new THREE.Object3D();
  let segIdx = 0;
  for (let i = 0; i < nLinks; i++) {
    const s = (i + 0.5) * linkStep;
    while (segIdx < acc.length - 2 && acc[segIdx + 1] < s) segIdx++;
    const s0 = acc[segIdx];
    const s1 = acc[segIdx + 1];
    const f = (s - s0) / Math.max(s1 - s0, 1e-5);
    const x = lerp(chainPts[segIdx][0], chainPts[segIdx + 1][0], f);
    const z = lerp(chainPts[segIdx][1], chainPts[segIdx + 1][1], f);
    linkT.set(chainPts[segIdx + 1][0] - chainPts[segIdx][0], 0, chainPts[segIdx + 1][1] - chainPts[segIdx][1]).normalize();
    q1.setFromUnitVectors(xAxis, linkT);
    q2.setFromAxisAngle(linkT, (i % 2) * Math.PI * 0.5 + 0.15);
    const lg = new THREE.TorusGeometry(0.16, 0.048, 6, 12);
    lg.applyQuaternion(q2.multiply(q1));
    // 平躺一点：绕切向稍微压扁
    lg.scale(1, 0.8, 1);
    lg.translate(x, seabedHeight(x, z) + 0.1, z);
    linkGeos.push(lg);
  }
  const chainMat = toon(0x4c5058, { soft: true });
  const chain = mesh(mergeAll(linkGeos), chainMat, group, 0, 0, 0, { name: 'anchor-chain' });
  chain.castShadow = true;
  chain.receiveShadow = true;

  // ---- 4. 三群结伴游动的小鱼 ----
  const fishGeo = makeFishGeometry();
  const fishMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRADIENT_SOFT });
  const schools = [
    {
      name: 'fish-silver',
      center: [-11.0, -10.4, 37.5],
      rx: 8.6,
      ry: 0.55,
      rz: 5.4,
      speed: 0.24,
      phase: 0.4,
      count: 20,
      colors: [0x8fd4f0, 0xbfe9f5, 0x7fc8e2, 0xd8f3fb],
    },
    {
      name: 'fish-yellow',
      center: [-11.5, -10.8, 42.5],
      rx: 4.2,
      ry: 0.45,
      rz: 3.6,
      speed: -0.36,
      phase: 2.1,
      count: 15,
      colors: [0xffd45c, 0xffe27a, 0xf7b83c, 0xfff0a0],
    },
    {
      name: 'fish-orange',
      center: [10.0, -12.0, 37.0],
      rx: 9.4,
      ry: 0.7,
      rz: 6.4,
      speed: 0.19,
      phase: 4.0,
      count: 18,
      colors: [0xff9448, 0xffb062, 0xf47a35, 0xffc07a],
    },
  ];
  const tmpColor = new THREE.Color();
  for (const sc of schools) {
    const inst = new THREE.InstancedMesh(fishGeo, fishMat, sc.count);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < sc.count; i++) {
      tmpColor.setHex(sc.colors[i % sc.colors.length]);
      inst.setColorAt(i, tmpColor);
    }
    inst.instanceColor.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.frustumCulled = false;
    inst.name = sc.name;
    group.add(inst);
    sc.inst = inst;
  }
  const updateSchools = (t) => {
    for (const sc of schools) {
      const inst = sc.inst;
      for (let i = 0; i < sc.count; i++) {
        const lag = (i % 5) * 0.045 + (i / sc.count) * 0.42;
        const ang = sc.phase + t * sc.speed + lag;
        const radJ = 0.84 + 0.24 * (((i * 7) % 5) / 4);
        const x = sc.center[0] + Math.cos(ang) * sc.rx * radJ;
        const z = sc.center[2] + Math.sin(ang) * sc.rz * radJ;
        const y = sc.center[1] + Math.sin(ang * 2 + i * 1.3) * sc.ry + (((i * 5) % 7) - 3) * 0.15;
        const vx = -Math.sin(ang) * sc.rx * sc.speed;
        const vz = Math.cos(ang) * sc.rz * sc.speed;
        const yaw = Math.atan2(-vz, vx) + Math.sin(t * (7.2 + (i % 3)) + i * 1.7) * 0.26;
        const pitch = Math.cos(ang * 2 + i * 1.3) * 0.08;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, yaw, pitch);
        const s = 0.88 + ((i * 3) % 5) * 0.12;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  };

  // ---- 5. 近岸礁石群 + 洞穴 + 暗影轮廓 + 贝壳发饰 ----
  const C = ANOMALY.reef;
  const o = [0.93, 0.37]; // 洞口朝向（偏向 +x，略偏 +z）
  const pp = [-o[1], o[0]];
  const at = (fo, fp) => [C.x + o[0] * fo + pp[0] * fp, C.z + o[1] * fo + pp[1] * fp];

  const rockMatDark = toon(0x243744, { soft: true });
  const rockMatMid = toon(0x35505f, { soft: true });
  const darkRocks = [];
  const midRocks = [];
  const addRock = (fo, fp, y, r, seed, sx, sy, sz, mid) => {
    let [x, z] = at(fo, fp);
    x = clamp(x, -32.1, 58.2);
    z = clamp(z, -58.2, 58.2);
    const g = rockGeo(r, seed, 1, { jitter: 0.34, sx, sy, sz });
    g.rotateY(seed * 1.37);
    g.translate(x, y, z);
    (mid ? midRocks : darkRocks).push(g);
  };
  // 后排/侧壁（围出凹龛）
  addRock(-2.1, -1.5, -14.8, 1.9, 11, 1.0, 1.25, 1.0, false);
  addRock(-2.2, 0.9, -14.5, 1.85, 12, 0.95, 1.3, 1.05, false);
  addRock(-1.6, 2.5, -14.8, 1.65, 13, 1.05, 1.15, 1.0, true);
  addRock(-1.9, -2.8, -15.0, 1.65, 14, 1.0, 1.1, 1.0, true);
  addRock(-0.3, -2.3, -14.7, 1.7, 15, 1.0, 1.2, 1.0, false);
  addRock(0.3, -2.15, -15.5, 1.15, 16, 1.1, 0.95, 1.0, true);
  addRock(0.1, 2.55, -14.6, 1.75, 17, 1.0, 1.2, 1.0, false);
  addRock(0.5, 2.3, -15.45, 1.15, 18, 1.05, 0.9, 1.0, true);
  // 顶盖（架在两侧，底部留出洞口高度）
  addRock(0.55, -1.2, -12.15, 1.32, 19, 1.1, 0.95, 1.0, false);
  addRock(0.6, 1.2, -12.05, 1.38, 20, 1.05, 0.95, 1.0, true);
  addRock(-0.35, 0.0, -11.75, 1.9, 21, 1.1, 0.9, 1.05, false);
  addRock(-0.9, 1.6, -12.6, 1.25, 22, 1.0, 0.9, 1.0, true);
  // 洞口前低矮岩块（半遮住轮廓）
  addRock(1.9, -0.15, -16.05, 0.78, 23, 1.25, 0.72, 1.1, true);
  addRock(1.45, -1.4, -15.85, 0.86, 24, 1.05, 0.9, 1.0, false);
  addRock(1.5, 1.45, -15.8, 0.9, 25, 1.0, 0.95, 1.05, false);
  // 外围散石
  addRock(2.7, -2.4, -16.0, 0.78, 26, 1.1, 0.8, 1.0, true);
  addRock(-0.8, -3.3, -15.95, 0.9, 27, 1.1, 0.85, 1.0, true);
  addRock(2.9, 2.2, -15.95, 0.72, 28, 1.1, 0.8, 1.0, true);
  addRock(-0.9, 3.4, -15.9, 0.88, 29, 1.05, 0.9, 1.0, true);
  addRock(0.2, -3.9, -16.0, 0.62, 30, 1.0, 0.8, 1.0, true);
  addRock(3.4, 0.9, -16.05, 0.55, 31, 1.0, 0.75, 1.0, false);
  addRock(1.0, 3.0, -16.0, 0.6, 32, 1.0, 0.8, 1.0, true);
  const reefDark = mesh(mergeAll(darkRocks), rockMatDark, group, 0, 0, 0, { name: 'reef-rocks-dark' });
  reefDark.castShadow = true;
  reefDark.receiveShadow = true;
  const reefMid = mesh(mergeAll(midRocks), rockMatMid, group, 0, 0, 0, { name: 'reef-rocks-mid' });
  reefMid.castShadow = true;
  reefMid.receiveShadow = true;

  // 洞穴深处的暗影底
  const caveCore = new THREE.IcosahedronGeometry(1.25, 1);
  caveCore.scale(1.0, 1.2, 1.25);
  const caveMat = new THREE.MeshBasicMaterial({ color: 0x04101a });
  const cave = mesh(caveCore, caveMat, group, C.x - o[0] * 1.15, -14.85, C.z - o[1] * 1.15, {
    name: 'cave-shadow-core',
    cast: false,
    receive: false,
    noOutline: true,
  });

  // 蜷缩的暗影轮廓（放在洞内，朝洞口方向）
  const figBase = at(0.8, 0.0);
  const figure = makeFigure(ctx);
  figure.root.position.set(figBase[0], -15.92, figBase[1]);
  figure.root.rotation.y = Math.atan2(o[0], o[1]);
  group.add(figure.root);

  // 白沙上的白色贝壳发饰
  const shellPos = ANOMALY.shell;
  const shellY = seabedHeight(shellPos.x, shellPos.z);
  const shellGroup = new THREE.Group();
  shellGroup.name = 'shell-ornament';
  shellGroup.position.set(shellPos.x, shellY + 0.03, shellPos.z);
  shellGroup.rotation.y = 0.7;
  shellGroup.scale.setScalar(1.6);
  group.add(shellGroup);
  // 扇贝：7 片放射肋
  const shellMat = toon(0xfff8ee, { soft: true });
  const ribGeos = [];
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.26;
    const rib = new THREE.SphereGeometry(0.075, 8, 6);
    rib.scale(0.62, 0.42, 2.35);
    rib.translate(0, 0.04 + Math.abs(i) * -0.004, 0.0);
    rib.rotateY(a);
    rib.translate(0, 0, 0.1);
    ribGeos.push(rib);
  }
  const hinge = new THREE.SphereGeometry(0.085, 8, 6);
  hinge.scale(1.25, 0.7, 0.9);
  ribGeos.push(hinge);
  const shellMesh = mesh(mergeAll(ribGeos), shellMat, shellGroup, 0, 0.0, 0, {
    name: 'scallop-shell',
    rx: 0.12,
  });
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  // 珍珠
  const pearlMat = toon(0xf6fbff, { soft: true, emissive: 0x2a5c6c, emissiveIntensity: 0.35 });
  const pearl = mesh(new THREE.SphereGeometry(0.1, 12, 9), pearlMat, shellGroup, 0.02, 0.13, 0.02, {
    name: 'shell-pearl',
  });
  pearl.castShadow = true;
  // 细丝带：两条贴沙拖出
  const ribPinkMat = toon(0xffb4c2, { soft: true, side: THREE.DoubleSide });
  const ribTealMat = toon(0x9fe0dc, { soft: true, side: THREE.DoubleSide });
  const ribbon1 = smoothPath(
    [
      [shellPos.x - 0.02, shellPos.z + 0.04],
      [shellPos.x + 0.42, shellPos.z + 0.32],
      [shellPos.x + 0.86, shellPos.z + 0.26],
      [shellPos.x + 1.18, shellPos.z + 0.62],
      [shellPos.x + 1.62, shellPos.z + 0.58],
    ],
    6
  );
  const ribbon2 = smoothPath(
    [
      [shellPos.x + 0.02, shellPos.z - 0.02],
      [shellPos.x - 0.3, shellPos.z + 0.34],
      [shellPos.x - 0.22, shellPos.z + 0.82],
      [shellPos.x - 0.56, shellPos.z + 1.14],
    ],
    6
  );
  const r1 = mesh(sandRibbonGeo(ribbon1, 0.1), ribPinkMat, group, 0, 0, 0, {
    name: 'shell-ribbon-pink',
    cast: false,
    receive: true,
    noOutline: true,
  });
  const r2 = mesh(sandRibbonGeo(ribbon2, 0.085), ribTealMat, group, 0, 0, 0, {
    name: 'shell-ribbon-teal',
    cast: false,
    receive: true,
    noOutline: true,
  });
  r1.userData.noReflect = true;
  r2.userData.noReflect = true;

  // ---- 6. 水下气泡（实例化小点，缓慢上浮） ----
  const rBub = rng(5551);
  const bubbleGeo = new THREE.IcosahedronGeometry(0.055, 0);
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: 0xd8f6ff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    toneMapped: false,
  });
  const bubbleCount = 20;
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bubbles.frustumCulled = false;
  bubbles.castShadow = false;
  bubbles.receiveShadow = false;
  bubbles.name = 'underwater-bubbles';
  bubbles.userData.noOutline = true;
  bubbles.userData.noReflect = true;
  bubbles.renderOrder = 1;
  group.add(bubbles);
  const bubbleData = [];
  for (let i = 0; i < bubbleCount; i++) {
    const inChannel = i >= 15;
    const bx = inChannel ? lerp(36, 56, rBub()) : lerp(-30, 22, rBub());
    const bz = inChannel ? lerp(-40, 0, rBub()) : lerp(16, 54, rBub());
    bubbleData.push({
      x: bx,
      z: bz,
      phase: rBub() * 11,
      speed: 0.45 + rBub() * 0.5,
      size: 0.55 + rBub() * 1.1,
      wob: rBub() * TAU,
    });
  }
  const updateBubbles = (t) => {
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleData[i];
      const yy = -15.9 + ((t * b.speed + b.phase) % 11.2);
      const x = b.x + Math.sin(t * 0.7 + b.wob + i) * 0.32;
      const z = b.z + Math.cos(t * 0.55 + b.wob) * 0.28;
      dummy.position.set(x, yy, z);
      dummy.rotation.set(0, 0, 0);
      const s = b.size * (0.7 + 0.3 * Math.sin(t * 1.3 + i));
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };

  // ---- 更新 ----
  return {
    group,
    figure,
    update(t, dt, ctx) {
      for (const m of swayMats) m.uniforms.uTime.value = t;
      updateSchools(t);
      updateBubbles(t);
      const pulse = clamp(ctx && ctx.anomaly ? ctx.anomaly.pulse || 0 : 0, 0, 1);
      const f = figure;
      f.figMat.uniforms.uPulse.value = pulse;
      f.figMat.uniforms.uTime.value = t;
      f.eyeMat.opacity = clamp(pulse * 0.72, 0, 1);
      // 脉动时极轻微地舒展、呼吸
      const breath = Math.sin(t * 1.9) * 0.5 + 0.5;
      f.root.scale.set(1 + 0.03 * pulse, 1 + pulse * (0.045 + 0.02 * breath), 1 + 0.03 * pulse);
      f.root.rotation.z = -0.035 * pulse + Math.sin(t * 1.6) * 0.008 * pulse;
      f.hairGroup.rotation.x = -0.07 * pulse - 0.02 * pulse * Math.sin(t * 1.4) + Math.sin(t * 0.8) * 0.012;
      f.hairGroup.rotation.z = Math.sin(t * 0.65 + 1.0) * 0.018 + 0.03 * pulse * Math.sin(t * 1.1);
    },
  };
}
