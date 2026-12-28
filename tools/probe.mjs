// 无渲染体检：只构建场景，检查模块异常、警告与各区块网格/三角面/材质规模。
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node/lib/node_modules/playwright');
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2] || path.join(rootDir, 'dist/index.html');
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const warnings = new Map();
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
  if (msg.type() === 'warning') warnings.set(msg.text(), (warnings.get(msg.text()) || 0) + 1);
});
page.on('pageerror', (err) => errors.push(String(err.stack || err)));
const t0 = Date.now();
await page.goto(pathToFileURL(file).href + '?probe=1', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 120000 });
const data = await page.evaluate(() => ({
  stats: window.__scene.getStats(),
  analyze: window.__scene.analyze(),
  systems: Object.keys(window.__scene.ctx.systems),
}));
await browser.close();
console.log(JSON.stringify({ ms: Date.now() - t0, errors, warnings: [...warnings.entries()], ...data }, null, 2));
