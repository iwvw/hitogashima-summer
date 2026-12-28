// 一次启动浏览器，按多个预设视角批量截图：node tools/views.mjs --views=hero,front,harbor
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node/lib/node_modules/playwright');
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    return m ? [m[1], m[2] === undefined ? '1' : m[2]] : [a, '1'];
  })
);
const views = (args.views || 'hero,front,harbor,town,shrine,restaurant,waiting,ferry,cabin,wheelhouse,underwater,closeup,top,back,left,low').split(',').filter(Boolean);
const prefix = args.prefix || 'v';
const outDir = args.out || '/tmp/opencode/views';
const width = parseInt(args.w || '1600', 10);
const height = parseInt(args.h || '1000', 10);
const t = args.t || '6';
const freeze = args.freeze ?? '1';
const fast = args.fast ?? '1';
const q = args.q || '0.68';
const url = args.url || `${pathToFileURL(path.join(rootDir, 'dist/index.html')).href}?view=${views[0]}&t=${t}&freeze=${freeze}&fast=${fast}&q=${q}`;
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const logs = [];
const errors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') logs.push(`[${msg.type()}] ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(String(err.stack || err)));
await page.goto(url, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 180000 });
await page.waitForTimeout(1000);
const stats = await page.evaluate(() => window.__scene.getStats());
const results = [];
for (const v of views) {
  const out = path.join(outDir, `${prefix}-${v}.png`);
  await page.evaluate((name) => window.__scene.setView(name), v);
  await page.waitForTimeout(parseInt(args.wait || '350', 10));
  await page.screenshot({ path: out });
  results.push(out);
}
await browser.close();
console.log(JSON.stringify({ stats, results, errors, logs: logs.slice(0, 20) }, null, 2));
