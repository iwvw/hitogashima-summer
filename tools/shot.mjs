// 无头浏览器截图与运行时体检：node tools/shot.mjs --view=hero --t=6 --out=/tmp/opencode/hero.png
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('/opt/node/lib/node_modules/playwright'));
} catch {
  ({ chromium } = require('playwright'));
}

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    return m ? [m[1], m[2] === undefined ? '1' : m[2]] : [a, '1'];
  })
);

const view = args.view || 'hero';
const t = args.t || '6';
const width = parseInt(args.w || '1600', 10);
const height = parseInt(args.h || '1000', 10);
const out = args.out || `/tmp/opencode/shot-${view}.png`;
const freeze = args.freeze ?? '1';
const fast = args.fast ?? '0';
const q = args.q || '0.68';
const wait = parseInt(args.wait || '1200', 10);
const url = args.url || `${pathToFileURL(path.join(rootDir, 'dist/index.html')).href}?view=${view}&t=${t}&freeze=${freeze}&fast=${fast}&q=${q}`;
fs.mkdirSync(path.dirname(out), { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=gl-egl',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--disable-dev-shm-usage',
    '--no-sandbox',
  ],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const logs = [];
const errors = [];
const externalRequests = [];
page.on('console', (msg) => {
  const type = msg.type();
  if (type === 'error' || type === 'warning') logs.push(`[${type}] ${msg.text()}`);
});
page.on('pageerror', (err) => errors.push(String(err.stack || err)));
page.on('request', (req) => {
  const u = req.url();
  if (!u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('http://127.0.0.1')) externalRequests.push(u);
});
page.on('requestfailed', (req) => errors.push(`requestfailed ${req.url()} ${req.failure()?.errorText}`));

let stats = null;
try {
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 120000 });
  await page.waitForTimeout(wait);
  if (args.eval) {
    await page.evaluate(args.eval);
    await page.evaluate(() => window.__scene?.requestRender?.());
    await page.waitForTimeout(parseInt(args.after || '1800', 10));
  }
  stats = await page.evaluate(() => window.__scene?.getStats?.());
  await page.screenshot(out.endsWith('.jpg') ? { path: out, type: 'jpeg', quality: 92 } : { path: out, type: 'png' }, { timeout: 120000 });
} catch (err) {
  errors.push(String(err.stack || err));
  try {
    await page.screenshot({ path: out });
  } catch {}
}
await browser.close();

console.log(JSON.stringify({ out, view, stats, errors, logs: logs.slice(0, 30), externalRequests }, null, 2));
process.exit(errors.length ? 2 : 0);
