// Compares every published preview with its Storybook story, pixel by pixel, in light and dark (DEL-3).
// Both are opened at the same size, with the card's own frame taken off, so that text wraps alike.
//   node .design-sync/pixel-check.mjs [--components A,B] [--save]
// Needs ds-bundle/ and .design-sync/sb-reference/. Exits 1 if a pair differs by more than 0.5% (VIS-3).
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.resolve('package.json'));
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const pixelmatch = (await import(new URL(`file:///${path.resolve('node_modules/pixelmatch/index.js').replace(/\\/g, '/')}`))).default;

const only = process.argv.includes('--components') ? process.argv[process.argv.indexOf('--components') + 1].split(',') : null;
const save = process.argv.includes('--save');
const LIMIT = 0.5, WORKERS = 5, OUT = '.design-sync/.cache/pixel-check';
const NARROW = { TabBar: { width: 390, height: 844 } };
/** Shown at another place of the page than in the story, so the element alone is compared. */
const ELEMENT = { PopoverMenu: '.dtf-popover' };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };

const serve = (root) => new Promise((done) => {
  const server = http.createServer((q, r) => {
    const file = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    fs.readFile(file, (e, data) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[file.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(e ? '' : data); });
  }).listen(0, '127.0.0.1', () => done(server));
});
const [sb, ds] = await Promise.all([serve('.design-sync/sb-reference'), serve('ds-bundle')]);
const at = (s) => `http://127.0.0.1:${s.address().port}`;

const map = JSON.parse(fs.readFileSync('ds-bundle/.stories-map.json', 'utf8'));
const jobs = [];
for (const c of map.components) {
  if (only && !only.includes(c.name)) continue;
  // The map has no export for the stories of a hand-written preview. There it is the story's name without spaces.
  for (const s of c.stories) for (const mode of ['light', 'dark']) jobs.push({ c, label: s.emitted ?? s.export ?? s.name.replace(/\s/g, ''), s, mode });
}

const missing = [...(only ?? []), ...map.components.filter((c) => !only && !c.stories.length).map((c) => c.name)].filter((n) => !jobs.some((j) => j.c.name === n));
if (missing.length || !jobs.length) throw new Error(`There is nothing to compare for ${missing.join(', ') || 'any component'}.`);

const browser = await chromium.launch();
const FRAME_OFF = 'body{padding:0!important;background:var(--theme-color-background)!important}.ds-single{transform:none!important;min-height:0!important;padding:0!important;overflow:visible!important}';
async function shoot(page, url, mode, isPreview, element) {
  const errors = [];
  const listen = (e) => errors.push(String(e).split('\n')[0]);
  page.on('pageerror', listen);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction((sel) => document.querySelector(sel)?.childNodes.length, isPreview ? '#r0' : '#storybook-root', { timeout: 10_000 });
  if (isPreview) { await page.evaluate((m) => { document.documentElement.dataset.colorMode = m; document.documentElement.dataset.theme = 'classic'; document.documentElement.lang = 'ru'; }, mode); await page.addStyleTag({ content: FRAME_OFF }); }
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))); });
  await page.waitForTimeout(150);
  let clip;
  if (element) {
    // On whole pixels, so that text falls on the same grid on both sides.
    const box = await page.evaluate((sel) => { const e = document.querySelector(sel); const b = e.getBoundingClientRect(); return { x: Math.round(b.x + scrollX), y: Math.round(b.y + scrollY), width: Math.ceil(b.width), height: Math.ceil(b.height) }; }, element);
    clip = { x: box.x, y: box.y, width: box.width, height: box.height };
  }
  const png = PNG.sync.read(await page.screenshot({ animations: 'disabled', caret: 'hide', ...(clip && { clip, fullPage: true }) }));
  if (isPreview) {
    const broken = await page.evaluate(() => [...document.images].filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth).map((i) => i.currentSrc.slice(0, 80)));
    for (const b of broken) errors.push(`a picture doesn't load: ${b}`);
  }
  page.off('pageerror', listen);
  return { png, errors };
}

fs.rmSync(OUT, { recursive: true, force: true });
if (save) fs.mkdirSync(OUT, { recursive: true });
const results = [];
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ru-RU', timezoneId: 'Europe/Moscow', reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (let job; (job = jobs.shift());) {
    const { c, label, s, mode } = job;
    await page.setViewportSize(NARROW[c.name] ?? { width: 1440, height: 900 });
    const row = { name: c.name, story: label, mode };
    try {
      const a = await shoot(page, `${at(sb)}/iframe.html?id=${s.id}&viewMode=story&globals=mode:${mode}`, mode, false, ELEMENT[c.name]);
      const b = await shoot(page, `${at(ds)}/components/${c.group}/${c.name}/${c.name}.html?story=${label}`, mode, true, ELEMENT[c.name]);
      if (a.png.width !== b.png.width || a.png.height !== b.png.height) throw new Error(`the story is ${a.png.width}x${a.png.height}, the preview ${b.png.width}x${b.png.height}`);
      const { width, height } = a.png;
      const diff = new PNG({ width, height });
      const n = pixelmatch(a.png.data, b.png.data, diff.data, width, height, { threshold: 0.1 });
      // Of the pixels that show something, so that a small component on a large page can't hide a difference.
      let shown = 0;
      const bg = a.png.data.subarray((height * width - 1) * 4, height * width * 4);
      for (let i = 0; i < a.png.data.length; i += 4) if (a.png.data[i] !== bg[0] || a.png.data[i + 1] !== bg[1] || a.png.data[i + 2] !== bg[2]) shown++;
      Object.assign(row, { pixels: n, shown, percent: (100 * n) / Math.max(shown, 1), errors: b.errors });
      if (save && n) for (const [k, p] of [['sb', a.png], ['ds', b.png], ['diff', diff]]) fs.writeFileSync(path.join(OUT, `${c.name}-${label}-${mode}-${k}.png`), PNG.sync.write(p));
    } catch (e) { row.failed = String(e.message ?? e).split('\n')[0]; }
    results.push(row);
  }
  await context.close();
}));
await browser.close(); sb.close(); ds.close();

const bad = results.filter((r) => r.failed || r.errors?.length || r.percent > LIMIT || r.shown < 20).sort((a, b) => (b.percent ?? 999) - (a.percent ?? 999));
const same = results.filter((r) => r.pixels === 0).length;
console.log(`${results.length} comparisons: ${same} identical, ${results.length - same - bad.filter((r) => r.pixels !== 0).length} within ${LIMIT}% of the pixels shown, ${bad.length} to look at`);
for (const r of results) if (r.pixels && !bad.includes(r)) console.log(`  within the limit: ${r.name} ${r.story} ${r.mode}: ${r.percent.toFixed(3)}% (${r.pixels} of ${r.shown})`);
for (const r of bad) console.log(`  ${r.name} ${r.story} ${r.mode}: ${r.failed ?? `${r.percent.toFixed(2)}% (${r.pixels} of ${r.shown})`}${r.errors?.length ? ` ${r.errors[0]}` : ''}`);
process.exit(bad.length ? 1 : 0);
