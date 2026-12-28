import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const minify = process.argv.includes('--minify');
const outDir = path.join(rootDir, 'dist');
fs.mkdirSync(outDir, { recursive: true });

const result = await build({
  entryPoints: [path.join(rootDir, 'src/main.js')],
  bundle: true,
  format: 'iife',
  write: false,
  minify,
  target: ['es2020'],
  legalComments: 'none',
  logLevel: 'info',
});

let js = result.outputFiles[0].text;
// 内联脚本中不能出现裸的闭合 script 标签
js = js.replace(/<\/script/gi, '<\\/script');

const fontPath = path.join(rootDir, 'src/core/fonts.css');
const fontCss = fs.existsSync(fontPath) ? fs.readFileSync(fontPath, 'utf8') : '';
const template = fs.readFileSync(path.join(rootDir, 'src/template.html'), 'utf8');
const html = template
  .replace('/*__FONT_CSS__*/', () => fontCss)
  .replace('/*__BUNDLE__*/', () => js);

const outFile = path.join(outDir, 'index.html');
fs.writeFileSync(outFile, html);
const kb = (Buffer.byteLength(html) / 1024).toFixed(1);
console.log(`Built ${path.relative(rootDir, outFile)} (${kb} KiB, minify=${minify})`);
