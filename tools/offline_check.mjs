// 单文件离线校验：file:// 直接打开、零外部请求、第一人称步行/调查/室内/石阶/防波堤/俯瞰/移动端全部可用。
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node/lib/node_modules/playwright');
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2] || path.join(rootDir, 'dist/index.html');
const outDir = '/tmp/opencode/offline-check';
fs.mkdirSync(outDir, { recursive: true });
const startedAt = Date.now();
const mark = (msg) => process.stderr.write(`[check ${((Date.now() - startedAt) / 1000).toFixed(1)}s] ${msg}\n`);
const fileUrl = pathToFileURL(file).href;

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage', '--no-sandbox'],
});

const external = [];
const consoleErrors = [];
const pageErrors = [];
async function blockedRoute(route) {
  const u = route.request().url();
  if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
  external.push(u);
  return route.abort();
}
function watch(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${label}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${label}] ${String(err.stack || err)}`));
  page.setDefaultTimeout(120000);
}

const renderOnce = async (page) => {
  const f = await page.evaluate(() => window.__scene.frames);
  await page.evaluate(() => window.__scene.requestRender());
  await page.waitForFunction((prev) => window.__scene.frames > prev, f, { timeout: 120000 });
  await page.waitForTimeout(120);
};
const snapFast = async (page, name) => {
  await renderOnce(page);
  await page.screenshot({ path: path.join(outDir, name), timeout: 120000 });
};

// ===========================================================================
// 1) 桌面全质量：旧俯瞰预设兼容、无外部请求、无界面纯净画面、OrbitControls 交互
// ===========================================================================
mark('orbit full-quality start');
const orbitCtx = await browser.newContext({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 1 });
await orbitCtx.route('**/*', blockedRoute);
const orbitPage = await orbitCtx.newPage();
watch(orbitPage, 'orbit');
await orbitPage.goto(`${fileUrl}?view=hero&t=6&freeze=1`, { waitUntil: 'load', timeout: 180000 });
await orbitPage.waitForFunction(() => window.__sceneReady === true, null, { timeout: 180000 });
await orbitPage.waitForTimeout(1000);

mark('orbit page ready');
const dom = await orbitPage.evaluate(() => {
  const res = performance.getEntriesByType('resource').map((r) => r.name);
  const c = document.querySelector('canvas');
  const r = c.getBoundingClientRect();
  const gl = c.getContext('webgl2');
  return {
    externalScripts: document.querySelectorAll('script[src]').length,
    links: document.querySelectorAll('link[href]').length,
    images: document.querySelectorAll('img').length,
    resources: res,
    canvasCount: document.querySelectorAll('canvas').length,
    canvasRect: { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight },
    webgl: gl ? { version: gl.getParameter(gl.VERSION), lost: gl.isContextLost() } : null,
    fonts: {
      jp: document.fonts.check('700 32px "IslandJP"'),
      display: document.fonts.check('700 32px "IslandDisplay"'),
      serif: document.fonts.check('700 32px "IslandSerif"'),
    },
    legacy: {
      state: document.getElementById('ui').dataset.state,
      clean: document.getElementById('ui').dataset.clean,
      hudDisplay: getComputedStyle(document.getElementById('hud')).display,
      overlayVisibility: getComputedStyle(document.getElementById('overlay')).visibility,
      overlayOpacity: getComputedStyle(document.getElementById('overlay')).opacity,
    },
    hudText: {
      title: document.getElementById('inspect-title')?.textContent || '',
      lead: document.querySelector('.menu-lead')?.textContent || '',
    },
  };
});

const stats = await orbitPage.evaluate(() => window.__scene.getStats());
await orbitPage.screenshot({ path: path.join(outDir, 'hero-before.png'), timeout: 180000 });
const camState = () => orbitPage.evaluate(() => {
  const s = window.__scene;
  return { pos: s.camera.position.toArray(), target: s.controls.target.toArray(), dist: s.camera.position.distanceTo(s.controls.target) };
});
const camBefore = await camState();
await orbitPage.mouse.move(550, 350);
await orbitPage.mouse.down({ button: 'left' });
await orbitPage.mouse.move(720, 320, { steps: 12 });
await orbitPage.mouse.up({ button: 'left' });
await orbitPage.waitForTimeout(700);
const camRot = await camState();
await orbitPage.mouse.move(550, 350);
await orbitPage.mouse.wheel(0, -800);
await orbitPage.waitForTimeout(700);
const camZoom = await camState();
await orbitPage.mouse.move(550, 350);
await orbitPage.mouse.down({ button: 'right' });
await orbitPage.mouse.move(630, 400, { steps: 10 });
await orbitPage.mouse.up({ button: 'right' });
await orbitPage.waitForTimeout(700);
const camPan = await camState();
await orbitPage.screenshot({ path: path.join(outDir, 'hero-after-interaction.png'), timeout: 180000 });
const moveDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const orbitInteraction = {
  rotate: moveDist(camBefore.pos, camRot.pos) > 5,
  zoom: camZoom.dist < camRot.dist - 5,
  pan: moveDist(camRot.target, camPan.target) > 0.5,
};
const anomaly = await orbitPage.evaluate(() => {
  const s = window.__scene;
  s.triggerAnomaly();
  s.advance(0.5, 30);
  return { ...s.getStats().anomaly, pulse: s.ctx.anomaly.pulse };
});
await orbitPage.close();
await orbitCtx.close();
mark('orbit part done');

// ===========================================================================
// 2) 桌面快速冻结模式：开始菜单、第一人称移动/奔跑/跳跃/碰撞/室内/石阶/防波堤/调查/暂停/俯瞰
// ===========================================================================
mark('desktop fp start');
const desktopCtx = await browser.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
await desktopCtx.route('**/*', blockedRoute);
const page = await desktopCtx.newPage();
watch(page, 'desktop');
await page.goto(`${fileUrl}?fast=1&q=0.3&freeze=1`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 180000 });
await page.waitForTimeout(500);
mark('desktop page ready');

const fp = () => page.evaluate(() => window.__scene.getFP());
const setFP = (x, z, yaw, pitch = 0) => page.evaluate(([a, b, c, d]) => window.__scene.setFP(a, b, c, d), [x, z, yaw, pitch]);
const stepFP = (sec) => page.evaluate((s) => window.__scene.stepFP(s, Math.round(s * 60)), sec);
const hold = async (keys, sec) => {
  for (const k of keys) await page.keyboard.down(k);
  await stepFP(sec);
  for (const k of keys) await page.keyboard.up(k);
  return fp();
};

const startup = await page.evaluate(() => ({
  state: document.getElementById('ui').dataset.state,
  overlayVisibility: getComputedStyle(document.getElementById('overlay')).visibility,
  startBtn: !!document.getElementById('btn-start'),
  orbitBtn: !!document.getElementById('btn-orbit'),
}));
await snapFast(page, 'start-menu.png');
await page.click('#btn-start');
await page.waitForTimeout(600);
const afterStart = await page.evaluate(() => ({
  state: document.getElementById('ui').dataset.state,
  mode: window.__scene.getFP().mode,
  fov: window.__scene.getFP().fov,
  hudDisplay: getComputedStyle(document.getElementById('hud')).display,
  overlayPointerEvents: getComputedStyle(document.getElementById('overlay')).pointerEvents,
  locked: document.pointerLockElement === document.getElementById('stage'),
}));
// 指针锁定生效瞬间不应出现视角跳变
const startPose = await fp();

// M 键切换程序化环境音
await page.keyboard.press('KeyM');
const muteOff = await page.evaluate(() => ({ enabled: window.__scene.audio.enabled, toast: document.getElementById('toast').textContent }));
await page.keyboard.press('KeyM');
const muteOn = await page.evaluate(() => ({ enabled: window.__scene.audio.enabled, toast: document.getElementById('toast').textContent }));

// 视角：指针锁定时用 movementX 合成事件；未锁定时用拖拽兜底
const yaw0 = (await fp()).yaw;
if (afterStart.locked) {
  await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { movementX: 120, movementY: -30, bubbles: true })));
} else {
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.mouse.move(760, 380, { steps: 8 });
  await page.mouse.up();
}
const afterLook = await fp();
const lookOk = Math.abs(afterLook.yaw - yaw0) > 0.08 && afterLook.pitch !== 0;

// 指针锁定被释放（Esc 或失焦）时进入暂停；点击继续后恢复散策
if (afterStart.locked) await page.evaluate(() => document.exitPointerLock());
else await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const paused = await page.evaluate(() => ({ state: document.getElementById('ui').dataset.state }));
if (paused.state === 'paused') {
  await page.click('#btn-resume');
  await page.waitForTimeout(500);
}
const resumed = await page.evaluate(() => ({ state: document.getElementById('ui').dataset.state, mode: window.__scene.getFP().mode }));

// V 切换到俯瞰（释放指针），验证 HUD 显隐与提示；再切回第一人称
await page.keyboard.press('KeyV');
await page.waitForTimeout(300);
const orbitMode = await page.evaluate(() => ({
  state: document.getElementById('ui').dataset.state,
  mode: window.__scene.getFP().mode,
  hud: getComputedStyle(document.getElementById('hud')).display,
  hudFp: getComputedStyle(document.getElementById('hud-fp')).display,
  hint: getComputedStyle(document.getElementById('orbit-hint')).display,
  overlayPointerEvents: getComputedStyle(document.getElementById('overlay')).pointerEvents,
  locked: !!document.pointerLockElement,
  fov: window.__scene.getFP().fov,
}));
await snapFast(page, 'orbit-mode.png');
await page.keyboard.press('KeyV');
await page.waitForTimeout(300);
const backToFP = await page.evaluate(() => ({ state: document.getElementById('ui').dataset.state, mode: window.__scene.getFP().mode }));
// 再切到俯瞰释放指针，然后用调试入口无锁回到第一人称，后续截图避免无头浏览器在指针锁定下卡顿
await page.keyboard.press('KeyV');
await page.waitForTimeout(250);
await page.evaluate(() => window.__scene.enterFP());
await page.waitForTimeout(250);
const noLockPlaying = await page.evaluate(() => ({ state: document.getElementById('ui').dataset.state, mode: window.__scene.getFP().mode, locked: !!document.pointerLockElement }));
// 无指针锁定时的左键拖拽转向兜底
const dragYaw0 = (await fp()).yaw;
await page.mouse.move(480, 300);
await page.mouse.down({ button: 'left' });
await page.mouse.move(580, 290, { steps: 8 });
await page.mouse.up({ button: 'left' });
await page.waitForTimeout(100);
const dragLook = { yaw0: dragYaw0, yaw1: (await fp()).yaw };
const dragOk = Math.abs(dragLook.yaw1 - dragLook.yaw0) > 0.08;

// 以下为无指针锁定的确定性步进测试与截图
// 前进 / 奔跑
await setFP(17.5, 5.7, 0, 0);
const walk = await hold(['KeyW'], 1.0);
await setFP(17.5, 5.7, 0, 0);
const sprint = await hold(['ShiftLeft', 'KeyW'], 1.0);

// 跳跃
await setFP(17.5, 5.7, 0, 0);
await page.keyboard.press('Space');
await stepFP(0.25);
const midJump = await fp();
await stepFP(0.8);
const landed = await fp();

// 碰撞：水边与待合所外墙
await setFP(17.5, 7.2, Math.PI);
const waterEdge = await hold(['KeyW'], 1.5);
await setFP(-10.0, 1.2, 0);
const wall = await hold(['KeyW'], 1.5);

// 调查提示与卡片
await setFP(8.6, 2.2, 0, 0);
const promptBefore = await page.evaluate(() => ({ off: document.getElementById('prompt').classList.contains('off'), text: document.getElementById('prompt-text').textContent }));
await page.keyboard.press('KeyE');
const inspectOpen = await page.evaluate(() => ({
  inspect: document.getElementById('ui').dataset.inspect,
  hidden: document.getElementById('inspect').classList.contains('hidden'),
  title: document.getElementById('inspect-title').textContent,
  frozen: window.__scene.getFP().inspect,
}));
await page.waitForTimeout(260);
await snapFast(page, 'inspect-card.png');
await page.keyboard.press('KeyE');
await page.waitForFunction(() => !document.getElementById('prompt').classList.contains('off'), null, { timeout: 5000 });
const inspectClosed = await page.evaluate(() => ({
  inspect: document.getElementById('ui').dataset.inspect,
  hidden: document.getElementById('inspect').classList.contains('hidden'),
  promptOff: document.getElementById('prompt').classList.contains('off'),
  promptText: document.getElementById('prompt-text').textContent,
}));

// 待合所：真实门洞进入 + 室内截图
await setFP(-3.9, 1.4, 0, 0);
const waitingWalkIn = await hold(['KeyW'], 1.7);
await setFP(-10.5, -6.2, 0.35, -0.04);
const waitingInside = await fp();
await snapFast(page, 'waiting-room.png');

// 洋食コフネ：真实门洞进入 + 室内截图
await setFP(22.4, -10.2, 0, 0);
const restaurantWalkIn = await hold(['KeyW'], 2.1);
await setFP(21.4, -18.2, 0.15, -0.02);
const restaurantInside = await fp();

// 石阶 F1 与山顶 F4
await setFP(5.5, -15.8, 0, 0);
const stairsF1 = await hold(['KeyW'], 3.0);
await setFP(-5.5, -45.5, 0, 0);
const stairsF4 = await hold(['KeyW'], 3.2);

// 防波堤：从码头臂冲刺起跳登上堤顶
await setFP(-35.6, 52, -Math.PI / 2, 0);
await page.keyboard.down('ShiftLeft');
await page.keyboard.down('KeyW');
await page.keyboard.press('Space');
await stepFP(1.0);
await page.keyboard.up('KeyW');
await page.keyboard.up('ShiftLeft');
const breakwaterJump = await fp();

// 异变调查点
await setFP(2.0, 5.2, 0, 0);
await page.keyboard.press('KeyE');
const anomalyPoi = await page.evaluate(() => ({ fp: window.__scene.getFP(), anomaly: window.__scene.getStats().anomaly }));
await page.keyboard.press('KeyE');

const desktopStats = await page.evaluate(() => window.__scene.getStats());
mark('desktop part done');
await page.close();
await desktopCtx.close();

// ===========================================================================
// 3) 移动端 390×844 触屏冒烟：开始、摇杆、视角、跳跃、调查点按、俯瞰切换
// ===========================================================================
mark('mobile start');
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await mobileCtx.route('**/*', blockedRoute);
const mp = await mobileCtx.newPage();
watch(mp, 'mobile');
await mp.goto(`${fileUrl}?fast=1&q=0.3&freeze=1`, { waitUntil: 'load', timeout: 180000 });
await mp.waitForFunction(() => window.__sceneReady === true, null, { timeout: 180000 });
await mp.waitForTimeout(300);
mark('mobile page ready');
const mobileStartScreen = await mp.evaluate(() => ({ touch: document.body.classList.contains('is-touch'), state: document.getElementById('ui').dataset.state }));
await snapFast(mp, 'mobile-start.png');
await mp.tap('#btn-start');
await mp.waitForTimeout(300);
const mobilePlaying = await mp.evaluate(() => ({
  state: document.getElementById('ui').dataset.state,
  mode: window.__scene.getFP().mode,
  locked: !!document.pointerLockElement,
  jumpDisplay: getComputedStyle(document.getElementById('btn-mobile-jump')).display,
}));
// 合成左摇杆（向正前方推满 1 秒）
await mp.evaluate(() => {
  const c = document.getElementById('stage');
  const mk = (id, x, y) => new Touch({ identifier: id, target: c, clientX: x, clientY: y, pageX: x, pageY: y });
  const a = mk(1, 90, 650);
  c.dispatchEvent(new TouchEvent('touchstart', { changedTouches: [a], touches: [a], targetTouches: [a], bubbles: true, cancelable: true }));
  const b = mk(1, 90, 585);
  c.dispatchEvent(new TouchEvent('touchmove', { changedTouches: [b], touches: [b], targetTouches: [b], bubbles: true, cancelable: true }));
});
await mp.evaluate(() => window.__scene.stepFP(1.0, 60));
const mobileJoy = await mp.evaluate(() => {
  const c = document.getElementById('stage');
  const t = new Touch({ identifier: 1, target: c, clientX: 90, clientY: 585, pageX: 90, pageY: 585 });
  c.dispatchEvent(new TouchEvent('touchend', { changedTouches: [t], touches: [], targetTouches: [], bubbles: true, cancelable: true }));
  return window.__scene.getFP();
});
// 合成右半屏拖动视角
const myaw0 = await mp.evaluate(() => window.__scene.getFP().yaw);
await mp.evaluate(() => {
  const c = document.getElementById('stage');
  const mk = (id, x, y) => new Touch({ identifier: id, target: c, clientX: x, clientY: y, pageX: x, pageY: y });
  const a = mk(2, 280, 420);
  c.dispatchEvent(new TouchEvent('touchstart', { changedTouches: [a], touches: [a], targetTouches: [a], bubbles: true, cancelable: true }));
  const b = mk(2, 340, 420);
  c.dispatchEvent(new TouchEvent('touchmove', { changedTouches: [b], touches: [b], targetTouches: [b], bubbles: true, cancelable: true }));
  c.dispatchEvent(new TouchEvent('touchend', { changedTouches: [b], touches: [], targetTouches: [], bubbles: true, cancelable: true }));
});
const myaw1 = await mp.evaluate(() => window.__scene.getFP().yaw);
// 跳跃按钮
await mp.evaluate(() => window.__scene.setFP(17.5, 5.7, 1.12, -0.02));
await mp.tap('#btn-mobile-jump');
await mp.evaluate(() => window.__scene.stepFP(0.25, 15));
const mobileJump = await mp.evaluate(() => window.__scene.getFP());
await mp.evaluate(() => window.__scene.stepFP(0.9, 54));
// 调查提示点按
await mp.evaluate(() => window.__scene.setFP(8.6, 2.2, 0, 0));
await mp.waitForTimeout(250);
await snapFast(mp, 'mobile-playing.png');
await mp.tap('#prompt');
await mp.waitForTimeout(180);
const mobileInspect = await mp.evaluate(() => ({ inspect: document.getElementById('ui').dataset.inspect, title: document.getElementById('inspect-title').textContent, buttons: getComputedStyle(document.getElementById('mobile-buttons')).display }));
await snapFast(mp, 'mobile-inspect.png');
await mp.tap('#inspect');
await mp.waitForTimeout(180);
const mobileInspectClosed = await mp.evaluate(() => ({ inspect: document.getElementById('ui').dataset.inspect }));
// 俯瞰切换
await mp.tap('#btn-mobile-orbit');
await mp.waitForTimeout(300);
const mobileOrbit = await mp.evaluate(() => ({ state: document.getElementById('ui').dataset.state, fpBtn: getComputedStyle(document.getElementById('btn-mobile-fp')).display }));
await snapFast(mp, 'mobile-orbit.png');
await mp.tap('#btn-mobile-fp');
await mp.waitForTimeout(300);
const mobileBack = await mp.evaluate(() => ({ state: document.getElementById('ui').dataset.state, mode: window.__scene.getFP().mode }));
const mobileStats = await mp.evaluate(() => window.__scene.getStats());
await mp.close();
await mobileCtx.close();
mark('mobile part done');

await browser.close();

const checks = {
  zeroExternal: external.length === 0,
  noErrors: consoleErrors.length === 0 && pageErrors.length === 0,
  sceneClean: stats.errors.length === 0 && desktopStats.errors.length === 0 && mobileStats.errors.length === 0,
  singleFileDom: dom.externalScripts === 0 && dom.links === 0 && dom.images === 0 && dom.resources.length === 0 && dom.canvasCount === 1,
  fullViewportCanvas: Math.abs(dom.canvasRect.w - dom.canvasRect.vw) < 1 && Math.abs(dom.canvasRect.h - dom.canvasRect.vh) < 1,
  webglOk: !!dom.webgl && !dom.webgl.lost,
  fontsLoaded: dom.fonts.jp && dom.fonts.display && dom.fonts.serif,
  legacyOrbitPure: dom.legacy.state === 'orbit' && dom.legacy.clean === '1' && dom.legacy.hudDisplay === 'none' && dom.legacy.overlayVisibility === 'hidden' && dom.legacy.overlayOpacity === '0',
  orbitInteraction: orbitInteraction.rotate && orbitInteraction.zoom && orbitInteraction.pan,
  anomalyOk: anomaly.active && anomaly.count >= 1 && anomaly.pulse > 0.9,
  startMenu: startup.state === 'start' && startup.overlayVisibility === 'visible' && startup.startBtn && startup.orbitBtn,
  fpStarted: afterStart.state === 'playing' && afterStart.mode === 'fp' && afterStart.hudDisplay === 'block' && afterStart.overlayPointerEvents === 'none' && afterStart.fov > 60
    && Math.abs(startPose.yaw - 1.12) < 0.02 && Math.abs(startPose.pitch + 0.02) < 0.02
    && noLockPlaying.state === 'playing' && noLockPlaying.mode === 'fp' && !noLockPlaying.locked,
  muteWorks: muteOff.enabled === false && muteOff.toast === '環境音：オフ' && muteOn.enabled === true && muteOn.toast === '環境音：オン',
  lookWorks: lookOk && dragOk,
  walkWorks: Math.hypot(walk.x - 17.5, walk.z - 5.7) > 2.5 && Math.hypot(walk.x - 17.5, walk.z - 5.7) < 3.6,
  sprintFaster: sprint.z < walk.z - 1.5 && Math.hypot(sprint.x - 17.5, sprint.z - 5.7) > 4.8,
  jumpWorks: !midJump.grounded && midJump.y > 0.8 && landed.grounded && Math.abs(landed.y) < 0.02,
  collisionWorks: waterEdge.z <= 8.05 && wall.z > -0.2 && wall.z < 0.1,
  promptWorks: !promptBefore.off && promptBefore.text === '掲示板を読む',
  inspectWorks: inspectOpen.inspect === '1' && !inspectOpen.hidden && inspectOpen.title === '町のお知らせ掲示板' && inspectOpen.frozen
    && inspectClosed.inspect === '0' && inspectClosed.hidden && !inspectClosed.promptOff && inspectClosed.promptText === '掲示板を読む',
  waitingRoom: waitingWalkIn.x === -3.9 && waitingWalkIn.z < -3.5 && Math.abs(waitingWalkIn.y - 0.2) < 0.01 && waitingWalkIn.zone.jp === '日都港フェリー待合所'
    && Math.abs(waitingInside.y - 0.2) < 0.01 && waitingInside.zone.jp === '日都港フェリー待合所',
  restaurant: restaurantWalkIn.x === 22.4 && restaurantWalkIn.z < -12.5 && Math.abs(restaurantWalkIn.y - 0.2) < 0.01 && restaurantWalkIn.zone.jp === '洋食コフネ'
    && Math.abs(restaurantInside.y - 0.2) < 0.01 && restaurantInside.zone.jp === '洋食コフネ',
  stairs: Math.abs(stairsF1.y - 4.2) < 0.02 && stairsF1.z < -25 && stairsF1.zone.jp === '潮風の坂 一丁目'
    && Math.abs(stairsF4.y - 19.5) < 0.02 && stairsF4.zone.jp === '日都神社 境内',
  breakwater: breakwaterJump.x > -34 && Math.abs(breakwaterJump.y - 1.1) < 0.02 && breakwaterJump.grounded && breakwaterJump.zone.jp === '日都港 防波堤',
  anomalyPoi: anomalyPoi.anomaly.active && anomalyPoi.anomaly.count >= 1 && anomalyPoi.fp.poi === 'shadow' && anomalyPoi.fp.inspect,
  orbitToggle: orbitMode.state === 'orbit' && orbitMode.mode === 'orbit' && orbitMode.hud === 'block' && orbitMode.hudFp === 'none' && orbitMode.hint === 'block' && orbitMode.overlayPointerEvents === 'none' && !orbitMode.locked
    && backToFP.state === 'playing' && backToFP.mode === 'fp',
  pauseResume: paused.state === 'paused' && resumed.state === 'playing' && resumed.mode === 'fp',
  mobileStart: mobileStartScreen.touch && mobileStartScreen.state === 'start' && mobilePlaying.state === 'playing' && !mobilePlaying.locked && mobilePlaying.jumpDisplay === 'flex',
  mobileControls: Math.hypot(mobileJoy.x - 17.5, mobileJoy.z - 5.7) > 2.5 && Math.abs(myaw1 - myaw0) > 0.05 && !mobileJump.grounded && mobileJump.y > 0.8,
  mobileInspect: mobileInspect.inspect === '1' && mobileInspect.buttons === 'none' && mobileInspectClosed.inspect === '0',
  mobileOrbit: mobileOrbit.state === 'orbit' && mobileOrbit.fpBtn === 'flex' && mobileBack.state === 'playing' && mobileBack.mode === 'fp',
};

const report = {
  file,
  sizeKb: (fs.statSync(file).size / 1024).toFixed(1),
  external,
  dom,
  stats: { calls: stats.calls, triangles: stats.triangles, geometries: stats.geometries, textures: stats.textures, errors: stats.errors },
  orbitInteraction,
  anomaly,
  startup,
  afterStart,
  startPose,
  mute: { off: muteOff, on: muteOn },
  look: { yaw0, yawAfter: afterLook.yaw, pitchAfter: afterLook.pitch },
  walk: { x: walk.x, z: walk.z, moved: +Math.hypot(walk.x - 17.5, walk.z - 5.7).toFixed(2) },
  sprint: { x: sprint.x, z: sprint.z, moved: +Math.hypot(sprint.x - 17.5, sprint.z - 5.7).toFixed(2) },
  jump: { midY: midJump.y, midGrounded: midJump.grounded, landY: landed.y, landedGrounded: landed.grounded },
  collision: { waterEdge: { z: waterEdge.z }, wall: { z: wall.z } },
  promptBefore,
  inspectOpen,
  inspectClosed,
  waitingWalkIn: waitingWalkIn.zone,
  restaurantWalkIn: restaurantWalkIn.zone,
  stairsF1: { x: stairsF1.x, y: stairsF1.y, z: stairsF1.z, zone: stairsF1.zone },
  stairsF4: { x: stairsF4.x, y: stairsF4.y, z: stairsF4.z, zone: stairsF4.zone },
  breakwaterJump: { x: breakwaterJump.x, y: breakwaterJump.y, z: breakwaterJump.z, zone: breakwaterJump.zone },
  anomalyPoi: { poi: anomalyPoi.fp.poi, anomaly: anomalyPoi.anomaly },
  noLockPlaying,
  dragLook,
  orbitMode,
  backToFP,
  paused,
  resumed,
  mobileStartScreen,
  mobilePlaying,
  mobileJoy: { x: mobileJoy.x, y: mobileJoy.y, z: mobileJoy.z },
  mobileLook: { yaw0: myaw0, yaw1: myaw1 },
  mobileJump: { y: mobileJump.y, grounded: mobileJump.grounded },
  mobileInspect,
  mobileInspectClosed,
  mobileOrbit,
  mobileBack,
  checks,
  consoleErrors,
  pageErrors,
  pass: Object.values(checks).every(Boolean),
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.pass ? 0 : 1);
