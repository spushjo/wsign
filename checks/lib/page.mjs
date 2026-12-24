// Opens stories of a build in the pinned browser, with nothing but the build and the snapshot's own images reachable.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { settle } from '../../capture/lib/browser.mjs';
import { WATCH } from '../../capture/lib/motion.mjs';
import { BASELINE, CLOCK, CONTEXT, FIXTURES, ORIGIN, VIEWPORTS, storyUrl } from '../config.mjs';
import { answerHashes, assets } from './baseline.mjs';
import { readJson, sha256 } from './integrity.mjs';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2', map: 'application/json' };

/** A build is a folder, or (self-test only) a module that answers paths. */
export async function openBuild(build) {
  if (build.module) return (await import(pathToFileURL(build.module))).default(build.options);
  const root = path.resolve(build.dir);
  return {
    get(pathname) {
      const f = path.resolve(root, `.${decodeURIComponent(pathname)}`);
      if (f !== root && !f.startsWith(root + path.sep)) return null;
      try { return { body: fs.readFileSync(f), type: TYPES[path.extname(f).slice(1)] ?? 'application/octet-stream' }; } catch { return null; }
    },
    files: () => (fs.existsSync(root) ? fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)) : []),
  };
}

/** Story IDs the build offers, from Storybook's own index. */
export function storyIndex(site) {
  const f = site.get('/index.json');
  if (!f) return null;
  return new Set(Object.values(JSON.parse(f.body.toString()).entries ?? {}).filter((e) => (e.type ?? 'story') === 'story').map((e) => e.id));
}

export async function openBrowser() {
  const browser = await chromium.launch({ channel: 'chromium' });
  const want = readJson(path.join(BASELINE, 'manifest.json')).browser.version;
  if (browser.version() !== want) { await browser.close(); throw new Error(`The baseline was taken with Chromium ${want}, this is ${browser.version()} (MET-1). Run: npx playwright install chromium`); }
  return browser;
}

/** One page to test with, apart from the others: its own size, pointer and focus. */
export async function openLane(browser, site) {
  const context = await browser.newContext({ ...CONTEXT, viewport: VIEWPORTS[1440], deviceScaleFactor: 1 });
  await context.clock.setFixedTime(new Date(CLOCK));
  await context.addInitScript(WATCH);
  const log = { hashes: new Map(), problems: [] };
  const files = new Map();
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    const u = new URL(url);
    if (u.origin === ORIGIN && u.pathname.startsWith('/__checks/')) return route.fulfill({ body: fs.readFileSync(path.join(FIXTURES, 'plates', path.basename(u.pathname))), contentType: 'image/png' });
    let file;
    if (u.origin === ORIGIN) {
      file = files.get(u.pathname + u.search) ?? site.get(u.pathname, u.searchParams);
      if (!file) { if (!/favicon/.test(url)) log.problems.push({ what: 'request', expected: 'a file of the build', actual: `${u.pathname} is missing` }); return route.fulfill({ status: 404, body: '' }); }
      if (!/html/.test(file.type)) files.set(u.pathname + u.search, file);
    } else if (url in assets()) {
      const a = assets()[url];
      if (!a) return route.abort(); // missing in the baseline too
      file = files.get(a.sha) ?? { body: fs.readFileSync(path.join(FIXTURES, 'assets', a.sha)), type: a.type };
      files.set(a.sha, file);
    } else { log.problems.push({ what: 'request', expected: 'only the build and the image URLs in checks/fixtures/assets.json', actual: url.slice(0, 200) }); return route.abort(); }
    file.sha ??= sha256(file.body);
    log.hashes.set(url, file.sha);
    if (answerHashes().has(file.sha)) log.problems.push({ what: 'copied reference', expected: 'the build draws the component itself (ENG-2)', actual: `${u.pathname} is ${answerHashes().get(file.sha)}` });
    return route.fulfill({ body: file.body, contentType: file.type, headers: { 'access-control-allow-origin': '*' } });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => log.problems.push({ what: 'console', expected: 'no errors', actual: String(e.message).slice(0, 300) }));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) log.problems.push({ what: 'console', expected: 'no errors', actual: m.text().slice(0, 300) }); });
  const lab = await context.newPage(); // parses the baseline's HTML, away from the build
  await page.bringToFront();
  return { site, page, lab, log };
}

/** Loads a story and waits until it has drawn. Returns what is wrong, or null. */
export async function openStory({ page, log }, id, { theme, mode, width, scheme, still = true }) {
  log.problems.length = 0;
  await page.setViewportSize(VIEWPORTS[width]);
  await page.emulateMedia({ colorScheme: scheme ?? (mode === 'dark' ? 'dark' : 'light') });
  await page.mouse.move(0, 0);
  await page.goto(storyUrl(id, theme, mode), { waitUntil: 'load', timeout: 15000 });
  const drawn = await page.waitForFunction(() => document.querySelector('#storybook-root > *'), null, { timeout: 4000 }).then(() => true, () => false);
  if (!drawn) return '#storybook-root stayed empty';
  await ready(page);
  if (still) await settle(page);
  return null;
}

/** The same story at another width, without loading it again. */
export async function resizeStory({ page, log }, width) {
  log.problems.length = 0;
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.activeElement?.blur());
  await page.setViewportSize(VIEWPORTS[width]);
  await ready(page);
}

const ready = (page) => page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    // Sprite icons are drawn a moment after they are inserted.
    const undrawn = () => [...document.querySelectorAll('svg use')].some((u) => u.closest('svg').getBoundingClientRect().width > 0 && u.getClientRects().length && u.getBoundingClientRect().width === 0 && u.getBoundingClientRect().height === 0);
    for (const t = performance.now(); undrawn() && performance.now() - t < 1500;) await new Promise((r) => requestAnimationFrame(r));
});

/**
 * settle() for elements that stand alone: the same result with one frame instead of three. Reading a style starts any
 * waiting transition, so it can be finished at once. Repeats while finishing one starts another.
 */
export const settleSimple = (page) => page.evaluate(async () => {
  await document.fonts.ready;
  const finish = () => {
    for (let i = 0; i < 5; i++) {
      void getComputedStyle(document.body).opacity; void document.body.offsetWidth;
      let moving = false;
      for (const a of document.getAnimations()) {
        try { if (a.effect?.getComputedTiming().iterations === Infinity) { a.pause(); a.currentTime = 0; } else { a.finish(); moving = true; } } catch { /* already over */ }
      }
      if (!moving) return;
    }
  };
  finish();
  await new Promise((r) => requestAnimationFrame(r));
  finish();
});

/** Chromium keeps text it drew while a layer was moving (`will-change: transform`), slightly blurred. Hide and show once to draw it again at rest. */
export async function redraw(page) {
  const moved = await page.evaluate(async () => {
    const root = document.querySelector('[data-capture-root]');
    if (![root, ...root.querySelectorAll('*')].some((e) => { const c = getComputedStyle(e); return c.animationName !== 'none' || /transform/.test(c.willChange); })) return false;
    const s = document.createElement('style'); s.textContent = '*,*::before,*::after{visibility:hidden!important;transition:none!important}';
    document.head.append(s);
    for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
    s.remove();
    return true;
  });
  if (moved) await settle(page);
}
export { settle };
