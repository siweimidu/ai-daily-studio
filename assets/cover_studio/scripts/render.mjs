// Render covers from JSON using the local template and Chrome.
// Usage:
//   node scripts/render.mjs --data content/review-20.json --out out/review --scale 1.5
//   node scripts/render.mjs --data content/review-20.json --only press-06
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { launch } from './chrome.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i > -1 && args[i + 1] ? args[i + 1] : d; };
const dataPath = flag('--data', path.join(ROOT, 'content', 'review-20.json'));
const outDir = path.resolve(ROOT, flag('--out', 'out/review'));
const only = flag('--only', null);
const styleArg = flag('--style', null);
const scale = Number(flag('--scale', 1.5));
fs.mkdirSync(outDir, { recursive: true });

/* ---------- 日期 / 期号默认值 ----------
   默认使用当天（Asia/Shanghai）；期号以 2026-10-01 为第 1 期，每过一天 +1。
   用户可以在 data 中显式提供 date / issue 覆盖。 */
const TZ = 'Asia/Shanghai';
const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const ISSUE_ONE = new Date('2026-10-01T00:00:00+08:00');
function issueFor(dateStr) {
  const t = new Date(String(dateStr) + 'T00:00:00+08:00');
  if (Number.isNaN(t.getTime())) return 1;
  return Math.floor((t.getTime() - ISSUE_ONE.getTime()) / 86400000) + 1;
}
function resolveIssue(v, dateStr) {
  if (v === undefined || v === null || v === '') return '第' + issueFor(dateStr) + '期';
  const s = String(v);
  return s.startsWith('第') ? s : '第' + s + '期';
}
function applyStyleName(item, style) {
  if (!style) return item;
  const s = String(style).trim();
  if (/简洁/.test(s)) item.layout = 'swiss';
  if (/报纸双图|报纸风双图|双图标|双图|duo/i.test(s)) {
    item.layout = 'duo';
    if (!item.bg && !item.bgImage && !item.backgroundImage) item.bg = '17-skeuomorphism';
  }
  if (/报纸/.test(s)) {
    item.layout = 'press';
    if (!item.bg && !item.bgImage && !item.backgroundImage) item.bg = '17-skeuomorphism';
  }
  return item;
}
function fileToDataUri(p) {
  if (!p || /^data:/i.test(String(p))) return String(p || '');
  const raw = String(p);
  if (!/[\\/]/.test(raw) || !/\.(png|jpe?g|webp|svg)$/i.test(raw)) return null;
  const abs = path.isAbsolute(raw) ? raw : path.resolve(ROOT, raw);
  if (!fs.existsSync(abs)) return null;
  const ext = path.extname(abs).toLowerCase();
  const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
  return `data:${mime};base64,` + fs.readFileSync(abs).toString('base64');
}
function attachDefaults(item) {
  const date = item.date || todayStr;
  const issue = resolveIssue(item.issue, date);
  item.date = date;
  item.issue = issue;
  item.header = item.header || ('AI日报 | ' + issue);
  const p = item.bgImage || item.backgroundImage
    || (/[\\/]/.test(String(item.bg || '')) && /\.(png|jpe?g|webp)$/i.test(String(item.bg))) ? (item.bgImage || item.backgroundImage || item.bg) : null;
  if (p) {
    const data = fileToDataUri(p);
    if (data) item.__bgData = data;
    else console.warn('  背景文件不存在: ' + p);
  }
  if (item.iconImage) {
    const data = fileToDataUri(item.iconImage);
    if (data) item.icon = data;
    else console.warn('  图标文件不存在: ' + item.iconImage);
  }
  for (const key of ['icon', 'heroIcon']) {
    if (item[key]) {
      const data = fileToDataUri(item[key]);
      if (data) item[key] = data;
    }
  }
  if (Array.isArray(item.icons)) item.icons = item.icons.map(x => fileToDataUri(x) || x);
  for (const side of ['a', 'b']) {
    if (item[side] && typeof item[side] === 'object' && item[side].icon) {
      const d = fileToDataUri(item[side].icon);
      if (d) item[side].icon = d;
    }
  }
  return item;
}

const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.ttf':'font/ttf', '.otf':'font/otf', '.woff2':'font/woff2', '.svg':'image/svg+xml' };

const server = http.createServer((req, res) => {
  try {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = url === '/' ? '/template.html' : url;
    const abs = path.join(ROOT, rel);
    if (!abs.startsWith(ROOT) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) { res.writeHead(404); res.end('not found'); return; }
    const ext = path.extname(abs).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(abs).pipe(res);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;

const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const items = (Array.isArray(raw) ? raw : raw.items || []).filter(x => !only || x.id === only)
  .map(x => attachDefaults(applyStyleName(x, styleArg)));
const itemsExpanded = [];
items.forEach(it => {
  if (String(it.ratio) === 'both') {
    itemsExpanded.push(Object.assign({}, it, { ratio: '169' }));
    itemsExpanded.push(Object.assign({}, it, { ratio: '43' }));
  } else itemsExpanded.push(it);
});

const RATIOS = { '169': { w: 1920, h: 1080 }, '916': { w: 1080, h: 1920 }, '43': { w: 1440, h: 1080 }, '11': { w: 1080, h: 1080 }, '34': { w: 1080, h: 1440 }, '1610': { w: 1920, h: 1200 }, '67': { w: 1080, h: 1260 } };
const browser = await launch();
let ok = 0, fail = 0;
try {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('  PAGEERROR', e.message));
  for (const item of itemsExpanded) {
    try {
      const ratio = item.ratio || '169';
      const dims = RATIOS[ratio] || RATIOS['169'];
      await page.setViewport({ width: dims.w, height: dims.h, deviceScaleFactor: scale });
      await page.goto(base + '/template.html', { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction('window.__ready === true', { timeout: 15000 });
      await page.evaluate('document.fonts.ready');
      await page.evaluate(d => window.renderCover(d), item);
      await page.evaluate('document.fonts.ready');
      const dbg = await page.evaluate('window.__last');
      await new Promise(r => setTimeout(r, 180));
      const suffix = ratio === '169' ? '' : '_' + ratio;
      const file = path.join(outDir, item.id + suffix + '.png');
      await page.screenshot({ path: file, type: 'png', clip: { x: 0, y: 0, width: dims.w, height: dims.h } });
      const st = fs.statSync(file);
      console.log('  OK  ' + item.id + '.png  ' + Math.round(st.size / 1024) + ' KB  ' + JSON.stringify(dbg));
      ok++;
    } catch (e) {
      console.error('  FAIL ' + item.id + ': ' + (e && e.message));
      fail++;
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`完成：${ok} 张，失败 ${fail} 张 -> ${outDir}`);
if (fail) process.exitCode = 1;
