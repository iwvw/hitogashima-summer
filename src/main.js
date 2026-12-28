import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA, VIEW_PRESETS, SUN, ISLAND_TITLE } from './core/constants.js';
import { createSharedMaterials, PALETTE } from './core/materials.js';
import { PostPipeline } from './core/post.js';
import { createBaseWater } from './blocks/base-water.js';
import { createVessels } from './blocks/vessels.js';
import { createHarbor } from './blocks/harbor.js';
import { createTown } from './blocks/town.js';
import { createInteriors } from './blocks/interiors.js';
import { createAtmosphere } from './blocks/atmosphere.js';

const params = new URLSearchParams(location.search);
const frozen = params.get('freeze') === '1';
const fastMode = params.get('fast') === '1';
const probeMode = params.get('probe') === '1';
const fastScale = Math.max(0.4, Math.min(1, parseFloat(params.get('q') || '0.68')));
let needsRender = true;
const presetName = params.get('view') || 'hero';
const initialView = VIEW_PRESETS[presetName] || VIEW_PRESETS.hero;

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
renderer.setClearColor(0x4f9ee8, 1);
document.body.appendChild(renderer.domElement);
renderer.domElement.id = 'stage';
renderer.domElement.style.touchAction = 'none';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x4f9ee8);
scene.name = 'HitogashimaDiorama';

const camera = new THREE.PerspectiveCamera(initialView.fov || CAMERA.fov, window.innerWidth / window.innerHeight, CAMERA.near, CAMERA.far);
camera.position.set(...initialView.pos);
camera.lookAt(initialView.target[0], initialView.target[1], initialView.target[2]);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...initialView.target);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.85;
controls.panSpeed = 0.75;
controls.minDistance = CAMERA.minDistance;
controls.maxDistance = CAMERA.maxDistance;
controls.minPolarAngle = CAMERA.minPolar;
controls.maxPolarAngle = CAMERA.maxPolar;
controls.screenSpacePanning = true;
controls.update();

// 灯光：高角度午后直射光 + 冷色天空环境光，阴影处保留靛蓝冷调。
const hemi = new THREE.HemisphereLight(0x82abff, 0x1a2885, 1.0);
scene.add(hemi);
const ambient = new THREE.AmbientLight(0x3654ff, 0.22);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff7ea, 3.15);
sun.position.set(...SUN.position);
sun.target.position.set(...SUN.target);
sun.castShadow = true;
const shadowSize = fastMode ? 1536 : 4096;
sun.shadow.mapSize.set(shadowSize, shadowSize);
sun.shadow.camera.left = -92;
sun.shadow.camera.right = 92;
sun.shadow.camera.top = 92;
sun.shadow.camera.bottom = -92;
sun.shadow.camera.near = 20;
sun.shadow.camera.far = 260;
sun.shadow.bias = -0.00045;
sun.shadow.normalBias = 0.055;
sun.shadow.radius = 1.4;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(0x4a78ff, 0.18);
fill.position.set(64, 38, -46);
fill.target.position.set(0, 4, -8);
scene.add(fill);
scene.add(fill.target);

const root = new THREE.Group();
root.name = 'WorldRoot';
scene.add(root);

const post = new PostPipeline(renderer, {
  ink: 0x14224e,
  outlineStrength: 0.8,
  saturation: 1.08,
  vignette: 0.11,
  samples: fastMode ? 0 : 4,
  normalScale: fastMode ? 0.55 : 1,
});

const ctx = {
  THREE,
  scene,
  camera,
  renderer,
  controls,
  root,
  mats: createSharedMaterials(),
  palette: PALETTE,
  post,
  lights: { hemi, ambient, sun, fill },
  time: parseFloat(params.get('t') || '0'),
  dt: 0,
  params,
  quality: {
    fast: fastMode,
    renderScale: fastMode ? fastScale : 1,
    reflectionScale: fastMode ? Math.min(0.5, fastScale * 0.7) : 0.68,
    reflectionHalfFloat: !fastMode,
    shadowMapSize: shadowSize,
  },
  layers: {},
  anchors: {},
  systems: {},
  errors: [],
  // 暗影异变共享状态：atmosphere 负责写入 pulse(0..1)，水下轮廓读取它做同步脉动。
  anomaly: { pulse: 0, active: false, nextAt: 24 + Math.random() * 8, lastAt: -100, count: 0 },
  onUpdate(fn) {
    if (typeof fn === 'function') this.updaters.push(fn);
  },
  updaters: [],
};

// 内嵌日文字体必须先完成加载，否则首屏用 canvas 绘制的招牌会退回系统字体。
async function loadFonts() {
  if (!document.fonts || !document.fonts.load) return;
  const sample = '盛夏離島日都ヶ島';
  const specs = ['700 32px "IslandJP"', '700 32px "IslandDisplay"', '700 32px "IslandSerif"'];
  try {
    await Promise.race([
      Promise.all(specs.map((s) => document.fonts.load(s, sample))),
      new Promise((resolve) => setTimeout(resolve, 3500)),
    ]);
  } catch (err) {
    console.warn('font preload failed, fallback to system fonts', err);
  }
}

const systems = [
  ['baseWater', createBaseWater],
  ['vessels', createVessels],
  ['harbor', createHarbor],
  ['town', createTown],
  ['interiors', createInteriors],
  ['atmosphere', createAtmosphere],
];

async function boot() {
  await loadFonts();
  for (const [name, factory] of systems) {
    try {
      const sys = factory(ctx);
      if (!sys) continue;
      if (sys.group) root.add(sys.group);
      else if (sys.groups) sys.groups.forEach((g) => g && root.add(g));
      ctx.systems[name] = sys;
      // 室内陈设被屋顶与墙体遮蔽：不参与太阳阴影与水面倒影通道，节省大量重复 draw call。
      if (name === 'interiors' && sys.group) {
        sys.group.userData.noReflect = true;
        sys.group.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            if (o.userData.noOutline === undefined) o.userData.noOutline = false;
          }
        });
      }
      if (typeof sys.update === 'function') ctx.updaters.push((t, dt) => sys.update(t, dt, ctx));
    } catch (err) {
      console.error(`[block:${name}]`, err);
      ctx.errors.push({ block: name, message: String(err && err.stack ? err.stack : err) });
    }
  }
  // 契约要求全场景点光源不超过 8 盏：超出时移除最弱的补光（不影响自发光灯罩）。
  const pointLights = [];
  root.traverse((o) => { if (o.isPointLight) pointLights.push(o); });
  if (pointLights.length > 8) {
    pointLights.sort((a, b) => a.intensity - b.intensity);
    for (let i = 0; i < pointLights.length - 8; i++) pointLights[i].parent?.remove(pointLights[i]);
  }
  requestAnimationFrame((now) => {
    lastNow = now;
    animate(now);
    window.__sceneReady = true;
  });
}

function applyPreset(name) {
  const v = VIEW_PRESETS[name] || VIEW_PRESETS.hero;
  camera.position.set(...v.pos);
  controls.target.set(...v.target);
  if (v.fov && camera.fov !== v.fov) {
    camera.fov = v.fov;
    camera.updateProjectionMatrix();
  }
  controls.update();
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = fastMode ? fastScale : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  post.setSize(w, h, dpr);
  needsRender = true;
}
window.addEventListener('resize', resize);
resize();

// 交互状态只改变鼠标指针，不显示任何界面元素。
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', () => (canvas.style.cursor = 'grabbing'));
window.addEventListener('pointerup', () => (canvas.style.cursor = 'grab'));
canvas.style.cursor = 'grab';
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
controls.addEventListener('change', () => {
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -52, 52);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.5, 30);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -52, 52);
  needsRender = true;
});

let lastNow = performance.now();
let frame = 0;

function requestRender() {
  needsRender = true;
}

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min((now - lastNow) / 1000, 0.05);
  lastNow = now;
  const dt = frozen ? 0 : rawDt;
  ctx.dt = dt;

  controls.update();
  if (probeMode) {
    frame++;
    window.__frames = frame;
    return;
  }
  // 冻结截图/暂停状态只在相机、尺寸或调试指令变化时重绘，避免无意义空转。
  if (frozen && !needsRender && frame >= 1) return;

  if (!frozen) ctx.time += dt;
  ctx.dt = dt;
  for (let i = 0; i < ctx.updaters.length; i++) {
    try {
      ctx.updaters[i](ctx.time, dt, ctx);
    } catch (err) {
      if (!ctx._updateErrLogged) {
        ctx._updateErrLogged = true;
        console.error('[update]', err);
        ctx.errors.push({ block: 'update', message: String(err && err.stack ? err.stack : err) });
      }
    }
  }
  post.render(scene, camera);
  frame++;
  needsRender = false;
  window.__frames = frame;
}

// 调试与自动化截图接口（不产生任何可见 UI）。
window.__scene = {
  title: ISLAND_TITLE,
  ctx,
  scene,
  camera,
  renderer,
  controls,
  post,
  frozen,
  preset: presetName,
  setView(name) {
    applyPreset(name);
    needsRender = true;
  },
  setCamera(pos, target, fov) {
    camera.position.set(...pos);
    controls.target.set(...target);
    if (fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    controls.update();
    needsRender = true;
  },
  setTime(t) {
    ctx.time = t;
    needsRender = true;
  },
  advance(seconds, steps = 30) {
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      ctx.time += dt;
      for (const u of ctx.updaters) u(ctx.time, dt, ctx);
    }
    needsRender = true;
  },
  triggerAnomaly() {
    ctx.anomaly.active = true;
    ctx.anomaly.lastAt = ctx.time;
    ctx.anomaly.nextAt = ctx.time + 28 + Math.random() * 8;
    ctx.anomaly.count++;
    needsRender = true;
  },
  requestRender() {
    needsRender = true;
  },
  get frames() {
    return frame;
  },
  getStats() {
    const info = post.lastInfo || { calls: 0, triangles: 0 };
    return {
      calls: info.calls,
      triangles: info.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      errors: ctx.errors,
      anomaly: { ...ctx.anomaly },
    };
  },
  analyze() {
    const out = {};
    const measure = (obj) => {
      let meshes = 0;
      let instanced = 0;
      let tris = 0;
      const mats = new Set();
      obj.traverse((o) => {
        if (!o.isMesh) return;
        meshes++;
        if (o.isInstancedMesh) instanced++;
        const g = o.geometry;
        const count = (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3;
        tris += count * (o.isInstancedMesh ? o.count : 1);
        if (o.material) mats.add(o.material.uuid);
      });
      return { meshes, instanced, tris: Math.round(tris), materials: mats.size };
    };
    for (const [name, sys] of Object.entries(ctx.systems)) {
      if (sys && sys.group) out[name] = measure(sys.group);
    }
    out.total = measure(root);
    const heavy = [];
    root.traverse((o) => {
      if (!o.children || o.children.length < 40) return;
      let n = 0;
      o.traverse((c) => {
        if (c.isMesh) n++;
      });
      if (n >= 40) heavy.push({ name: o.name || '(unnamed)', meshes: n });
    });
    heavy.sort((a, b) => b.meshes - a.meshes);
    out.heavyGroups = heavy.slice(0, 25);
    return out;
  },
};

boot();
