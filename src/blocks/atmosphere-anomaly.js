// 无主修长黑影与偶发墨色涟漪：全程序化 canvas 剪影 + 自写着色器，驱动 ctx.anomaly 状态。
import * as THREE from 'three';
import { ANOMALY } from '../core/constants.js';
import { canvasTexture, rng, TAU, clamp } from '../core/utils.js';

const TEX_W = 1024;
const TEX_H = 2048;
const PLANE_W = 6.0;
const PLANE_H = 12.0;
const PLANE_Y = 0.028;
const PULSE_DUR = 1.6;

// ---------- Catmull-Rom 采样与锥形带状笔触 ----------
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function ribbon(g, pts, widths, seg = 14) {
  const n = pts.length;
  const P = [];
  const Wd = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < seg; k++) {
      const t = k / seg;
      const s = t * t * (3 - 2 * t);
      P.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]);
      Wd.push(widths[i] + (widths[i + 1] - widths[i]) * s);
    }
  }
  P.push(pts[n - 1]);
  Wd.push(widths[n - 1]);

  const L = [];
  const R = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    L.push([P[i][0] + nx * Wd[i], P[i][1] + ny * Wd[i]]);
    R.push([P[i][0] - nx * Wd[i], P[i][1] - ny * Wd[i]]);
  }
  g.beginPath();
  g.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < L.length; i++) g.lineTo(L[i][0], L[i][1]);
  for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath();
  g.fill();
  // 圆头端点
  for (const idx of [0, P.length - 1]) {
    g.beginPath();
    g.arc(P[idx][0], P[idx][1], Wd[idx], 0, TAU);
    g.fill();
  }
}

function blob(g, x, y, rx, ry, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, TAU);
  g.fill();
}

// 画一遍完整人形剪影（逻辑坐标 512×1024，头在上、脚在下）
function paintFigure(g) {
  // ---- 兜帽/头部（略微前倾，像在望向港口方向）----
  blob(g, 264, 124, 39, 51, 0.16);
  blob(g, 240, 141, 26, 35, 0.24); // 兜帽后脑量感
  // 兜帽后上方的软折角（不做尖刺）
  g.beginPath();
  g.moveTo(234, 96);
  g.quadraticCurveTo(224, 82, 220, 76);
  g.quadraticCurveTo(238, 82, 258, 88);
  g.quadraticCurveTo(262, 94, 256, 100);
  g.closePath();
  g.fill();
  // 发丝/帽带（向后飘的两缕，呼应头发或兜帽感）
  ribbon(g, [[236, 118], [211, 146], [193, 185]], [8.5, 5, 1.5], 10);
  ribbon(g, [[243, 141], [226, 176], [216, 208]], [6.5, 3.8, 1.2], 10);
  // 颈
  ribbon(g, [[263, 160], [257, 196], [254, 224]], [19, 22, 29], 8);
  // 领口
  blob(g, 256, 214, 42, 9, 0.03);

  // ---- 肩与躯干 ----
  ribbon(g, [[184, 240], [254, 224], [328, 234]], [18, 20, 18], 10);
  blob(g, 188, 240, 26, 24, -0.2);
  blob(g, 326, 236, 27, 23, 0.2);
  ribbon(g, [[256, 236], [262, 300], [254, 372], [250, 436], [252, 490]], [58, 56, 44, 36, 42], 14);
  blob(g, 252, 492, 45, 44, 0.05);

  // ---- 手臂（左臂前摆屈肘、右臂后摆较直）----
  ribbon(g, [[186, 244], [164, 290], [142, 336], [147, 382], [166, 420], [184, 442]], [21, 20, 18, 16, 14, 13], 12);
  blob(g, 193, 453, 13, 19, 0.6);
  ribbon(g, [[198, 462], [208, 486], [212, 505]], [9.5, 7.5, 3.5], 8);
  ribbon(g, [[184, 460], [179, 475], [178, 489]], [6, 4.5, 2.5], 6);

  ribbon(g, [[326, 240], [350, 284], [376, 326], [394, 376], [406, 418], [412, 436]], [21, 20, 18, 16, 14, 12.5], 12);
  blob(g, 414, 453, 13, 20, 0.22);
  ribbon(g, [[416, 464], [418, 492], [418, 513]], [9.5, 7.5, 3.5], 8);
  ribbon(g, [[403, 462], [398, 478], [398, 490]], [6, 4.5, 2.5], 6);

  // ---- 修长双腿：迈步姿态（左腿在前屈膝、右腿在后蹬地）----
  ribbon(g, [[224, 494], [202, 556], [178, 622], [164, 700], [158, 776], [156, 836], [160, 872]], [32, 30, 26, 21, 25, 15, 12.5], 12);
  blob(g, 168, 876, 18, 15, -0.3);
  ribbon(g, [[164, 880], [146, 912], [124, 936], [106, 950]], [14, 12.5, 9.5, 6], 10);
  blob(g, 103, 951, 7, 5.5, 0.65);

  ribbon(g, [[284, 494], [308, 556], [328, 622], [340, 700], [344, 776], [346, 836], [348, 870]], [32, 30, 26, 21, 25, 15, 12.5], 12);
  blob(g, 356, 874, 18, 15, 0.25);
  ribbon(g, [[352, 878], [372, 914], [394, 942], [413, 961]], [14, 12.5, 9.5, 6], 10);
  blob(g, 415, 962, 7, 5.5, -0.65);
}

function makeShadowTexture() {
  return canvasTexture(
    TEX_W,
    TEX_H,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.save();
      g.scale(w / 512, h / 1024);
      g.fillStyle = '#ffffff';
      // 第一遍：带一点墨晕的柔边
      g.shadowColor = 'rgba(255,255,255,0.5)';
      g.shadowBlur = 26;
      paintFigure(g);
      // 第二遍：干净的硬边
      g.shadowColor = 'rgba(255,255,255,0)';
      g.shadowBlur = 0;
      paintFigure(g);
      g.restore();
    },
    { linear: true, anisotropy: 8 }
  );
}

const ANOMALY_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ANOMALY_FS = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec3 uInk;
uniform float uOpacity;
uniform float uPulse;
uniform float uProgress;
uniform float uTime;
uniform vec2 uSize;
varying vec2 vUv;

float ring(float d, float r, float w) {
  float x = (d - r) / w;
  return exp(-x * x * 1.35);
}

void main() {
  float p = clamp(uPulse, 0.0, 1.0);
  vec2 uv = vUv;
  float rush = smoothstep(0.0, 0.22, p);
  // 边缘抽动：高频细波叠加在轮廓横向，并沿身长方向轻微拉伸
  float w1 = sin(uv.y * 36.0 + uTime * 9.5) + 0.55 * sin(uv.y * 73.0 - uTime * 13.0 + 1.3);
  float zone = 0.3 + 0.7 * smoothstep(0.1, 0.9, uv.y);
  vec2 duv = uv;
  duv.x += w1 * 0.0052 * p * zone;
  duv.y = 0.5 + (uv.y - 0.5) * (1.0 + 0.032 * p);
  float a = texture2D(uMap, duv).a;

  // 墨色涟漪：从躯干中心向外扩散的两圈暗墨环（世界空间等比），按事件进度扩散并渐隐
  float u = clamp(uProgress, 0.0, 1.0);
  vec2 q = (uv - vec2(0.5, 0.63)) * uSize;
  float d = length(q);
  float r1 = 3.05 * u;
  float r2 = 3.05 * max(u - 0.26, 0.0) / 0.74;
  float ang = atan(q.y, q.x);
  float wob = 0.82 + 0.18 * sin(ang * 7.0 + uTime * 2.2) * cos(ang * 3.0 - 1.1);
  float ring1 = ring(d, r1, 0.085);
  float ring2 = ring(d, r2, 0.06) * step(0.26, u);
  float fade = pow(max(1.0 - u, 0.0), 0.85) * smoothstep(0.0, 0.05, u);
  float ripple = (ring1 * 0.84 + ring2 * 0.6) * wob * fade;

  float alpha = clamp(a * uOpacity + ripple, 0.0, 1.0);
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(uInk, alpha);
}
`;

export function createAnomaly(ctx) {
  const group = new THREE.Group();
  group.name = 'anomalyShadow';

  const tex = makeShadowTexture();
  const uniforms = {
    uMap: { value: tex },
    uInk: { value: new THREE.Color('#02050f') },
    uOpacity: { value: 0.965 },
    uPulse: { value: 0 },
    uProgress: { value: 0 },
    uTime: { value: 0 },
    uSize: { value: new THREE.Vector2(PLANE_W, PLANE_H) },
  };
  const mat = new THREE.ShaderMaterial({
    name: 'OwnerlessShadowShader',
    uniforms,
    vertexShader: ANOMALY_VS,
    fragmentShader: ANOMALY_FS,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_W, PLANE_H), mat);
  mesh.name = 'ownerlessShadow';
  const sh = ANOMALY.shadow;
  mesh.position.set(sh.x, PLANE_Y, sh.z);
  mesh.rotation.order = 'YXZ';
  // 平面局部 +y（剪影头部）指向 (sin rotY, 0, cos rotY)，即 +x,+z 朝港口方向
  mesh.rotation.set(-Math.PI / 2, sh.rotY + Math.PI, 0);
  mesh.renderOrder = 4;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.userData.noOutline = true;
  mesh.userData.noReflect = true;
  group.add(mesh);

  // 影子两端的世界坐标（供调试与回避摆放）
  const dir = new THREE.Vector2(Math.sin(sh.rotY), Math.cos(sh.rotY));
  const halfLen = sh.length * 0.5;
  const layout = {
    head: { x: sh.x + dir.x * halfLen, z: sh.z + dir.y * halfLen },
    feet: { x: sh.x - dir.x * halfLen, z: sh.z - dir.y * halfLen },
    center: { x: sh.x, z: sh.z },
    rotY: sh.rotY,
    length: sh.length,
  };

  function update(t, dt, ctx) {
    const A = ctx.anomaly;
    if (!A) return;
    // 自然触发：平时绝对静止，间隔 28~36 秒偶发一次
    if (!A.active && t >= A.nextAt) {
      A.active = true;
      A.lastAt = t;
      A.nextAt = t + 28 + Math.random() * 8;
      A.count = (A.count || 0) + 1;
    }
    let pulse = 0;
    let progress = 0;
    if (A.active) {
      const elapsed = t - A.lastAt;
      if (elapsed >= PULSE_DUR) {
        A.active = false;
        A.pulse = 0;
        pulse = 0;
      } else if (elapsed > 0) {
        const u = clamp(elapsed / PULSE_DUR, 0, 1);
        // 先快后慢的短脉冲：约 0.16 秒冲到峰值，随后平滑回落，1.6 秒收尽
        pulse = clamp(Math.sin(Math.PI * Math.pow(u, 0.62)), 0, 1);
        progress = u;
        A.pulse = pulse;
      } else {
        A.pulse = 0;
      }
    } else if (A.pulse) {
      A.pulse = 0;
    }
    uniforms.uPulse.value = pulse;
    uniforms.uProgress.value = progress;
    uniforms.uTime.value = t;
    uniforms.uOpacity.value = 0.965 + 0.035 * pulse;
  }

  return { group, update, mesh, material: mat, uniforms, layout, PULSE_DUR };
}
