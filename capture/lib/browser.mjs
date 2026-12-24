import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CACHE, CONTEXT, ORIGIN, VIEWPORTS } from '../config.mjs';

export const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
export const writeJson = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 1) + '\n'); };
export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const launch = () => chromium.launch({ channel: 'chromium' });

export const loadAssets = () => readJson(path.join(CACHE, 'assets.json'));
export const pageMeta = (name) => readJson(path.join(CACHE, 'pages', `${name}.json`));
export const hasPage = (name) => fs.existsSync(path.join(CACHE, 'pages', `${name}.json`));

const imageId = (u) => u.match(/osnova\.io\/([0-9a-f-]{36})/)?.[1];

/** A context that serves recorded pages and assets, and never touches the network. */
export async function offlineContext(browser, { width = 1440, dpr = 1 } = {}) {
  const assets = loadAssets();
  const byImage = {};
  for (const [u, a] of Object.entries(assets)) {
    const id = imageId(u);
    if (id && /^image\//.test(a.type) && (!byImage[id] || a.size > byImage[id].size)) byImage[id] = a;
  }
  const missed = new Set();
  const context = await browser.newContext({ ...CONTEXT, viewport: VIEWPORTS[width], deviceScaleFactor: dpr });
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    const frozen = url.startsWith(`${ORIGIN}/__frozen/`) && url.slice(`${ORIGIN}/__frozen/`.length).split('?')[0];
    if (frozen && url.endsWith('?shell')) { // same head, <html>, <body> and #app, no content: all a probe needs
      const html = fs.readFileSync(path.join(CACHE, 'pages', `${frozen}.html`), 'utf8');
      const at = html.indexOf('>', html.indexOf('<body')) + 1;
      return route.fulfill({ body: `${html.slice(0, at)}${(html.slice(at).match(/<style[\s\S]*?<\/style>/g) ?? []).join('')}${html.match(/<div id="app"[^>]*>/)[0]}</div></body></html>`, contentType: 'text/html; charset=utf-8' });
    }
    if (frozen) return route.fulfill({ path: path.join(CACHE, 'pages', `${frozen}.html`), contentType: 'text/html; charset=utf-8' });
    const a = assets[url] ?? byImage[imageId(url)];
    if (!a) { missed.add(url); return route.abort(); }
    return route.fulfill({ path: path.join(CACHE, 'assets', a.sha), contentType: a.type, headers: { 'access-control-allow-origin': '*' } });
  });
  return { context, missed };
}

export async function openFrozen(page, name, shell = false) {
  await page.goto(`${ORIGIN}/__frozen/${name}${shell ? '?shell' : ''}`, { waitUntil: 'load' });
  const { scrollY } = pageMeta(name);
  await page.evaluate(async (y) => {
    await document.fonts.ready;
    window.scrollTo(0, y);
    for (const e of document.querySelectorAll('[data-capture-scroll]')) e.scrollTop = +e.dataset.captureScroll;
    // The site shows a scroll bar only while the pointer moves over its area, and hides it 1 s later. A page frozen within that second still has it.
    for (const e of document.querySelectorAll('.os-scrollbar-auto-hide.os-scrollbar-visible')) e.classList.add('os-scrollbar-auto-hide-hidden');
  }, scrollY);
}

export async function setMode(page, mode, theme = 'classic') {
  await page.emulateMedia({ colorScheme: mode });
  await page.evaluate(([m, t]) => { const h = document.documentElement; h.dataset.theme = t; h.dataset.colorMode = m; }, [mode, theme]);
}

/** Finish transitions and hold CSS animations at 0, without adding any CSS that would change computed values. */
export const settle = (page) => page.evaluate(async () => {
  await document.fonts.ready;
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    for (const a of document.getAnimations()) {
      try {
        const infinite = a.effect?.getComputedTiming().iterations === Infinity;
        if (infinite) { a.pause(); a.currentTime = 0; } else a.finish();
      } catch { /* an animation that has already ended */ }
    }
  }
});
