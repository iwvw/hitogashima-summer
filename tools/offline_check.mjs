// 单文件离线校验：file:// 直接打开、零外部请求、无 UI、鼠标旋转/缩放/平移可用。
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

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage', '--no-sandbox'],
});

const external = [];
const consoleErrors = [];
const pageErrors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await context.route('**/*', (route) => {
  const u = route.request().url();
  if (u.startsWith('file://') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
  external.push(u);
  return route.abort();
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err.stack || err)));
const url = `${pathToFileURL(file).href}?view=hero&t=6&freeze=1`;
await page.goto(url, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 180000 });
await page.waitForTimeout(1200);

const dom = await page.evaluate(() => {
  const all = [...document.body.querySelectorAll('*')];
  const nonCanvas = all.filter((el) => el.tagName !== 'CANVAS' && el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE');
  const res = performance.getEntriesByType('resource').map((r) => r.name);
  return {
    visibleText: document.body.innerText.trim(),
    nonCanvas: nonCanvas.map((el) => el.tagName),
    externalScripts: document.querySelectorAll('script[src]').length,
    links: document.querySelectorAll('link[href]').length,
    images: document.querySelectorAll('img').length,
    resources: res,
    canvasCount: document.querySelectorAll('canvas').length,
    canvasRect: (() => {
      const c = document.querySelector('canvas');
      const r = c.getBoundingClientRect();
      return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight };
    })(),
    webgl: (() => {
      const gl = document.querySelector('canvas').getContext('webgl2');
      return gl ? { version: gl.getParameter(gl.VERSION), lost: gl.isContextLost() } : null;
    })(),
    fonts: {
      jp: document.fonts.check('700 32px "IslandJP"'),
      display: document.fonts.check('700 32px "IslandDisplay"'),
      serif: document.fonts.check('700 32px "IslandSerif"'),
    },
  };
});

const stats = await page.evaluate(() => window.__scene.getStats());
await page.screenshot({ path: path.join(outDir, 'hero-before.png'), timeout: 180000 });

const camBefore = await page.evaluate(() => {
  const s = window.__scene;
  return { pos: s.camera.position.toArray(), target: s.controls.target.toArray(), dist: s.camera.position.distanceTo(s.controls.target) };
});
// 左键拖拽旋转
await page.mouse.move(720, 450);
await page.mouse.down({ button: 'left' });
await page.mouse.move(900, 420, { steps: 12 });
await page.mouse.up({ button: 'left' });
await page.waitForTimeout(700);
const camRot = await page.evaluate(() => {
  const s = window.__scene;
  return { pos: s.camera.position.toArray(), target: s.controls.target.toArray(), dist: s.camera.position.distanceTo(s.controls.target) };
});
// 滚轮缩放
await page.mouse.move(720, 450);
await page.mouse.wheel(0, -800);
await page.waitForTimeout(700);
const camZoom = await page.evaluate(() => {
  const s = window.__scene;
  return { pos: s.camera.position.toArray(), target: s.controls.target.toArray(), dist: s.camera.position.distanceTo(s.controls.target) };
});
// 右键拖拽平移
await page.mouse.move(720, 450);
await page.mouse.down({ button: 'right' });
await page.mouse.move(800, 500, { steps: 10 });
await page.mouse.up({ button: 'right' });
await page.waitForTimeout(700);
const camPan = await page.evaluate(() => {
  const s = window.__scene;
  return { pos: s.camera.position.toArray(), target: s.controls.target.toArray(), dist: s.camera.position.distanceTo(s.controls.target) };
});
await page.screenshot({ path: path.join(outDir, 'hero-after-interaction.png'), timeout: 180000 });
await page.evaluate(() => window.__scene.setView('hero'));
await page.waitForTimeout(300);

const moveDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const interaction = {
  rotate: moveDist(camBefore.pos, camRot.pos) > 5,
  zoom: camZoom.dist < camRot.dist - 5,
  pan: moveDist(camRot.target, camPan.target) > 0.5,
  values: { before: camBefore, afterRotate: camRot, afterZoom: camZoom, afterPan: camPan },
};

// 移动端小屏冒烟
const mobile = await context.newPage();
const mobileErrors = [];
mobile.on('pageerror', (e) => mobileErrors.push(String(e)));
await mobile.setViewportSize({ width: 390, height: 844 });
await mobile.goto(url, { waitUntil: 'load', timeout: 180000 });
await mobile.waitForFunction(() => window.__sceneReady === true, null, { timeout: 180000 });
await mobile.waitForTimeout(1000);
await mobile.screenshot({ path: path.join(outDir, 'mobile.png'), timeout: 180000 });
const mobileStats = await mobile.evaluate(() => window.__scene.getStats());
await mobile.close();

await browser.close();
const sizeKb = (fs.statSync(file).size / 1024).toFixed(1);
const report = {
  file,
  sizeKb,
  external,
  dom,
  stats,
  interaction,
  mobile: { errors: mobileErrors, errorsCtx: mobileStats.errors },
  consoleErrors,
  pageErrors,
  pass:
    external.length === 0 &&
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    stats.errors.length === 0 &&
    interaction.rotate &&
    interaction.zoom &&
    interaction.pan &&
    dom.visibleText === '' &&
    dom.externalScripts === 0 &&
    dom.links === 0 &&
    dom.images === 0 &&
    dom.resources.length === 0 &&
    dom.fonts.jp && dom.fonts.display && dom.fonts.serif &&
    mobileErrors.length === 0 && mobileStats.errors.length === 0,
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.pass ? 0 : 1);
