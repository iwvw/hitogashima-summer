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
import { createHUD } from './game/ui.js';
import { FirstPersonController, prefersTouch } from './game/player.js';
import { createAudio } from './game/audio.js';
import { zoneAt, findPOI, POIS, sampleGround, canStand } from './game/world.js';

const params = new URLSearchParams(location.search);
const frozen = params.get('freeze') === '1';
const fastMode = params.get('fast') === '1';
const probeMode = params.get('probe') === '1';
const fastScale = Math.max(0.4, Math.min(1, parseFloat(params.get('q') || '0.68')));
let needsRender = true;
const viewParam = params.get('view');
const modeParam = params.get('mode');
const fpParam = params.get('fp');
const legacyOrbit = !!viewParam || modeParam === 'orbit';
const presetName = viewParam || 'hero';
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

// 竖屏下保持 hero 等预设视角的横向构图：按宽高比把相机沿视线略微后拉，避免微缩场景两侧被裁掉。
function narrowFit(pos, target) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect >= 0.85) return pos;
  const k = 1 + (0.85 - aspect) * 0.45;
  return [
    target[0] + (pos[0] - target[0]) * k,
    target[1] + (pos[1] - target[1]) * k,
    target[2] + (pos[2] - target[2]) * k,
  ];
}

const camera = new THREE.PerspectiveCamera(initialView.fov || CAMERA.fov, window.innerWidth / window.innerHeight, CAMERA.near, CAMERA.far);
camera.position.set(...narrowFit(initialView.pos, initialView.target));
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
  finishBoot();
  requestAnimationFrame((now) => {
    lastNow = now;
    animate(now);
    window.__sceneReady = true;
  });
}

function applyPreset(name) {
  const v = VIEW_PRESETS[name] || VIEW_PRESETS.hero;
  camera.position.set(...narrowFit(v.pos, v.target));
  controls.target.set(...v.target);
  const nextFov = v.fov || CAMERA.fov;
  if (camera.fov !== nextFov || camera.near !== CAMERA.near) {
    camera.fov = nextFov;
    camera.near = CAMERA.near;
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

// ---------------------------------------------------------------------------
// 模式与界面状态：loading / start / paused / playing / orbit
// ---------------------------------------------------------------------------
let appState = 'loading';
let mode = 'orbit';
let currentPOI = null;
let activePOI = null;
let currentZone = { jp: '日都港', en: 'DAITO PORT' };
let suppressUnlock = false;
let pointerWasLocked = false;

const canvasEl = renderer.domElement;
const audio = createAudio();
const fp = new FirstPersonController({ camera, canvas: canvasEl, audio, params });
const hud = createHUD({
  onStart: () => startFP({ lockPointer: true, gesture: true }),
  onOrbit: () => enterOrbit(),
  onResume: () => resumeFP(),
  onRestart: () => startFP({ reset: true, lockPointer: true, gesture: true }),
  onPause: () => pauseFP(),
  onMobileFP: () => startFP({ gesture: true }),
  onPromptClick: () => interact(),
  onCloseInspect: () => closeInspect(),
});

let orbitSaved = {
  pos: camera.position.clone(),
  target: controls.target.clone(),
  fov: camera.fov,
};

function saveOrbitView() {
  orbitSaved = {
    pos: camera.position.clone(),
    target: controls.target.clone(),
    fov: camera.fov,
  };
}

function requestPointerLock() {
  if (fp.touchMode) return;
  if (document.pointerLockElement === canvasEl) return;
  try {
    const ret = canvasEl.requestPointerLock && canvasEl.requestPointerLock();
    if (ret && typeof ret.catch === 'function') ret.catch(() => {});
  } catch {}
}

function releasePointerLock() {
  if (document.pointerLockElement === canvasEl) {
    suppressUnlock = true;
    try { document.exitPointerLock && document.exitPointerLock(); } catch { suppressUnlock = false; }
  }
}

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvasEl;
  if (locked) {
    pointerWasLocked = true;
    suppressUnlock = false;
    return;
  }
  const wasSuppressed = suppressUnlock;
  suppressUnlock = false;
  const hadLock = pointerWasLocked;
  pointerWasLocked = false;
  if (hadLock && !wasSuppressed && mode === 'fp' && appState === 'playing' && !activePOI) {
    pauseFP();
  }
});

function setAppState(state) {
  appState = state;
  hud.setState(state);
  needsRender = true;
}

function updateHUD(dt = 0) {
  if (mode !== 'fp') return;
  hud.updateCompass(fp.yaw);
  const zone = zoneAt(fp.x, fp.z);
  if (zone.jp !== currentZone.jp) {
    currentZone = zone;
    hud.setZone(zone);
  }
  if (appState !== 'playing') {
    currentPOI = null;
    hud.setPrompt(null);
    return;
  }
  currentPOI = findPOI(fp.x, fp.z, fp.yaw);
  hud.setPrompt(activePOI ? null : currentPOI);
  audio.update(dt, { zoneEn: zone.en, time: ctx.time });
}

function startFP({ reset = false, lockPointer = false, gesture = false } = {}) {
  if (mode === 'orbit') saveOrbitView();
  if (activePOI) closeInspect(true);
  if (gesture) audio.start();
  mode = 'fp';
  controls.enabled = false;
  hud.root.dataset.clean = '0';
  canvasEl.style.cursor = 'crosshair';
  fp.activate({ reset });
  currentZone = { jp: '', en: '' };
  setAppState('playing');
  updateHUD(0);
  if (lockPointer) requestPointerLock();
  needsRender = true;
}

function pauseFP() {
  if (appState !== 'playing' || mode !== 'fp') return;
  if (activePOI) closeInspect(true);
  fp.setFrozen(true);
  releasePointerLock();
  canvasEl.style.cursor = '';
  setAppState('paused');
}

function resumeFP() {
  if (mode !== 'fp' || appState !== 'paused') return;
  if (fp.touchMode) {
    startFP({ gesture: true });
  } else {
    startFP({ gesture: true, lockPointer: true });
  }
}

function enterOrbit() {
  if (activePOI) closeInspect(true);
  if (mode === 'orbit' && appState === 'orbit') {
    // 已在俯瞰状态，只需恢复提示
    hud.root.dataset.clean = '0';
    return;
  }
  if (mode === 'fp') {
    releasePointerLock();
    fp.deactivate();
  }
  mode = 'orbit';
  controls.enabled = true;
  canvasEl.style.cursor = 'grab';
  const saved = orbitSaved;
  camera.rotation.order = 'XYZ';
  camera.position.copy(saved.pos);
  controls.target.copy(saved.target);
  const lensChanged = Math.abs(camera.fov - saved.fov) > 0.001 || camera.near !== CAMERA.near;
  camera.fov = saved.fov;
  camera.near = CAMERA.near;
  if (lensChanged) camera.updateProjectionMatrix();
  controls.update();
  hud.root.dataset.clean = '0';
  setAppState('orbit');
}

function openInspect(poi) {
  if (!poi || appState !== 'playing' || mode !== 'fp') return;
  activePOI = poi;
  fp.setFrozen(true);
  hud.setPrompt(null);
  hud.showInspect(poi);
  audio.click();
  if (poi.action === 'anomaly') {
    triggerAnomalyInternal();
    hud.toast('岸壁に、長い影が伸びた…', 2300);
  }
  needsRender = true;
}

function closeInspect(silent = false) {
  if (!activePOI) return;
  activePOI = null;
  hud.hideInspect();
  if (mode === 'fp' && appState === 'playing') {
    fp.setFrozen(false);
    currentPOI = null; // 强制下一帧重新刷新提示
  }
  needsRender = true;
}

function interact() {
  if (appState !== 'playing' || mode !== 'fp') return;
  if (activePOI) {
    closeInspect();
    return;
  }
  const poi = findPOI(fp.x, fp.z, fp.yaw);
  if (poi) openInspect(poi);
}

function triggerAnomalyInternal() {
  ctx.anomaly.active = true;
  ctx.anomaly.lastAt = ctx.time;
  ctx.anomaly.nextAt = ctx.time + 28 + Math.random() * 8;
  ctx.anomaly.count++;
  needsRender = true;
}

function toggleMute() {
  const on = audio.toggle();
  hud.toast(on ? '環境音：オン' : '環境音：オフ', 1300);
}

function onGlobalKeyDown(e) {
  if (e.repeat) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  const code = e.code;
  if (mode === 'fp' && appState === 'playing') {
    if (code === 'KeyE') {
      e.preventDefault();
      interact();
    } else if (code === 'Escape') {
      if (activePOI) {
        e.preventDefault();
        closeInspect();
      } else if (document.pointerLockElement !== canvasEl) {
        e.preventDefault();
        pauseFP();
      }
    } else if (code === 'KeyV') {
      e.preventDefault();
      enterOrbit();
    } else if (code === 'KeyM') {
      e.preventDefault();
      toggleMute();
    }
  } else if (mode === 'orbit' && appState === 'orbit') {
    if (code === 'KeyV') {
      e.preventDefault();
      startFP({ lockPointer: true, gesture: true });
    } else if (code === 'KeyM') {
      e.preventDefault();
      toggleMute();
    }
  } else if (appState === 'paused') {
    if (code === 'Escape') {
      e.preventDefault();
      resumeFP();
    } else if (code === 'KeyM') {
      e.preventDefault();
      toggleMute();
    }
  }
}
window.addEventListener('keydown', onGlobalKeyDown);

function finishBoot() {
  if (legacyOrbit) {
    mode = 'orbit';
    controls.enabled = true;
    canvasEl.style.cursor = 'grab';
    hud.root.dataset.clean = viewParam ? '1' : '0';
    if (viewParam) {
      // ?view= 为兼容旧截图工具，保持纯画面、不显示俯瞰提示
      hud.setState('orbit');
      appState = 'orbit';
    } else {
      setAppState('orbit');
    }
  } else if (fpParam) {
    startFP();
    const nums = fpParam.split(',').map((v) => parseFloat(v));
    if (Number.isFinite(nums[0]) && Number.isFinite(nums[1])) {
      fp.teleport(nums[0], nums[1], Number.isFinite(nums[2]) ? nums[2] : fp.yaw, Number.isFinite(nums[3]) ? nums[3] : fp.pitch);
    }
    updateHUD(0);
    needsRender = true;
  } else if (params.get('autostart') === '1') {
    startFP();
  } else {
    // 默认展示开始菜单，背景是 hero 视角；玩家点击后进入第一人称
    setAppState('start');
  }
}

function requestRender() {
  needsRender = true;
}

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min((now - lastNow) / 1000, 0.05);
  lastNow = now;
  const dt = frozen ? 0 : rawDt;
  ctx.dt = dt;

  if (mode === 'orbit' && appState !== 'loading') {
    controls.update();
  } else if (mode === 'fp' && appState === 'playing' && !activePOI) {
    fp.update(dt);
    updateHUD(dt);
  } else if (mode === 'fp' && appState === 'playing') {
    updateHUD(dt);
  }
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
  fp,
  hud,
  audio,
  world: { POIS, zoneAt, findPOI, sampleGround, canStand },
  enterFP(opts = {}) {
    const o = typeof opts === 'object' && opts ? opts : {};
    startFP({ reset: !!o.reset, lockPointer: false, gesture: false });
    if (Number.isFinite(o.x) && Number.isFinite(o.z)) {
      fp.teleport(o.x, o.z, Number.isFinite(o.yaw) ? o.yaw : fp.yaw, Number.isFinite(o.pitch) ? o.pitch : fp.pitch, Number.isFinite(o.y) ? o.y : null);
    }
    updateHUD(0);
    needsRender = true;
  },
  exitFP() {
    enterOrbit();
  },
  setFP(x, z, yaw, pitch, y) {
    if (mode !== 'fp') startFP({ gesture: false });
    fp.teleport(x, z, Number.isFinite(yaw) ? yaw : fp.yaw, Number.isFinite(pitch) ? pitch : fp.pitch, Number.isFinite(y) ? y : null);
    updateHUD(0);
    needsRender = true;
  },
  getFP() {
    return {
      ...fp.getPose(),
      mode,
      state: appState,
      poi: activePOI ? activePOI.id : (currentPOI ? currentPOI.id : null),
      inspect: !!activePOI,
      zone: zoneAt(fp.x, fp.z),
      fov: camera.fov,
    };
  },
  stepFP(seconds = 1, steps = 30) {
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      if (mode === 'fp' && appState === 'playing' && !activePOI) fp.update(dt);
      ctx.time += dt;
      updateHUD(dt);
    }
    needsRender = true;
    return fp.getPose();
  },
  openPOI(id) {
    const poi = POIS.find((p) => p.id === id);
    if (poi) openInspect(poi);
    return !!poi;
  },
  closeInspect() {
    closeInspect();
  },
  setView(name) {
    if (mode === 'fp') {
      releasePointerLock();
      fp.deactivate();
      mode = 'orbit';
      controls.enabled = true;
      hud.root.dataset.clean = '0';
      setAppState('orbit');
    }
    applyPreset(name);
    saveOrbitView();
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
    triggerAnomalyInternal();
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
