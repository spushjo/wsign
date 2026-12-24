// Independent audit helpers. Imports nothing from capture/ or checks/.
import { chromium } from 'playwright';
export const UA_LOCALE = { locale: 'ru-RU', timezoneId: 'Europe/Moscow', deviceScaleFactor: 1 };
// Ads blocked by allow-list: only the site, its media CDN and Google Fonts may load.
const ALLOW = [/(^|\.)dtf\.ru$/, /(^|\.)osnova\.io$/, /^fonts\.(googleapis|gstatic)\.com$/, /^localhost$/, /^127\.0\.0\.1$/];
export const blocked = new Map();
export async function open(viewport = { width: 1440, height: 900 }, colorScheme = 'light') {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...UA_LOCALE, viewport, colorScheme }); // no storageState: clean and signed out
  await ctx.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (/^https?:$/.test(u.protocol) && !ALLOW.some((a) => a.test(u.hostname))) {
      blocked.set(u.hostname, (blocked.get(u.hostname) || 0) + 1);
      return r.abort();
    }
    return r.continue();
  });
  return { browser, ctx };
}
let last = 0;
export async function visit(page, url) {   // one page at a time, two seconds between loads
  const wait = last + 2000 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const res = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(2500);
  last = Date.now();
  const status = res?.status();
  const title = await page.title();
  const captcha = await page.evaluate(() => /captcha|проверка браузера|are you a robot|just a moment/i.test(document.title + ' ' + (document.body?.innerText || '').slice(0, 600)) || !!document.querySelector('iframe[src*=captcha],.g-recaptcha,#challenge-form'));
  if (status >= 400 || captcha) { const e = new Error(`BLOCKED? ${url} status=${status} title=${title} captcha=${captcha}`); e.blockedSite = [401, 403, 429, 503].includes(status) || captcha; throw e; }
  return { status, title };
}
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); export const HERE = path.join(ROOT, 'audit/numbers');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4' };
export function serve() { const dir = path.join(ROOT, 'storybook-static'); const s = http.createServer((q, r) => { const p = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); }); return new Promise((ok) => s.listen(0, '127.0.0.1', () => ok({ base: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }))); }
export const storyIds = () => Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'storybook-static/index.json'))).entries);
// runs in the page: defines window.__audit
export const INPAGE = () => {
  if (window.__audit) return; let props;
  const settle = (el) => { for (const a of el.getAnimations({ subtree: true })) { try { const t = a.effect?.getComputedTiming(); if (a instanceof CSSTransition || t?.endTime !== Infinity) a.finish(); else { a.pause(); a.currentTime = 0; } } catch {} } };
  const read = (el, pseudo) => { const s = getComputedStyle(el, pseudo); props ??= [...s].sort(); return props.map((p) => s.getPropertyValue(p)); };
  const one = (el, root, key) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ').replace(/\s+/g, ' ').trim();
    return { key, tag: el.tagName.toLowerCase(), text: own.slice(0, 80), box: [a.left - b.left, a.top - b.top, a.width, a.height].map((x) => Math.round(x * 1000) / 1000), s: read(el), b: read(el, '::before'), a: read(el, '::after'), ...(/^(input|textarea)$/i.test(el.tagName) ? { p: read(el, '::placeholder') } : {}) }; };
  const tree = (root) => { settle(root); const out = []; const walk = (e, k) => { out.push(one(e, root, k)); if (e.tagName.toLowerCase() === 'svg') return; [...e.children].forEach((c, i) => walk(c, `${k}>${c.tagName.toLowerCase()}:${i + 1}`)); }; walk(root, 'root'); return out; };
  const parts = (root, list) => { settle(root); return list.map(([n, sel]) => { const e = sel ? root.querySelector(sel) : root; return e ? one(e, root, n) : { key: n, missing: true }; }); };
  const INH = 'color font-family font-size font-weight font-style font-stretch font-variant line-height letter-spacing word-spacing text-align text-indent text-transform white-space word-break overflow-wrap hyphens cursor visibility direction list-style-type quotes tab-size pointer-events'.split(' ');
  const context = (root) => { const p = root.parentElement, s = getComputedStyle(p), o = {}; for (const k of INH) o[k] = s.getPropertyValue(k); o.width = `${p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)}px`; if (/flex|grid/.test(s.display)) for (const k of ['display', 'flex-direction', 'align-items', 'justify-content', 'gap', 'flex-wrap']) o[k] = s.getPropertyValue(k); return o; };
  const tokens = (names) => { const s = getComputedStyle(document.documentElement); return Object.fromEntries(names.map((n) => [n, s.getPropertyValue(n).trim()])); };
  const names = () => { const n = new Set(); for (const sh of document.styleSheets) { let r; try { r = sh.cssRules; } catch { continue; } for (const x of r) for (const m of x.cssText.matchAll(/(--theme-[\w-]+)\s*:/g)) n.add(m[1]); } return [...n].sort(); };
  const keyframes = () => { const o = {}; const walk = (rs) => { for (const r of rs) { if (r instanceof CSSKeyframesRule) o[r.name] = [...r.cssRules].map((k) => `${k.keyText}{${k.style.cssText}}`).join(' '); else if (r instanceof CSSMediaRule ? matchMedia(r.conditionText).matches : r.cssRules) walk(r.cssRules || []); } }; for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch {} } return o; };
  const runs = (el) => { el.style.animation = 'none'; el.getBoundingClientRect(); el.style.animation = ''; return el.getAnimations().map((a) => ({ name: a.animationName, frames: a.effect.getKeyframes().map((k) => ({ offset: k.offset, opacity: k.opacity, transform: k.transform })) })); };
  window.__audit = { keyframes, runs, tree, parts, context, tokens, names, settle, props: () => props };
};
export class Store { constructor() { this.styles = []; this.map = new Map(); } put(v) { const k = v.join('\u0001'); let i = this.map.get(k); if (i === undefined) { i = this.styles.push(v) - 1; this.map.set(k, i); } return i; } pack(els) { return els.map((e) => e.missing ? e : { ...e, s: this.put(e.s), b: this.put(e.b), a: this.put(e.a), ...(e.p ? { p: this.put(e.p) } : {}) }); } }
export async function act(page, el, kind, focusBefore) { // real pointer or keyboard
  if (kind === 'focus') { if (focusBefore) await focusBefore(); else await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Tab'); }
  else { const b = await el.evaluate((e) => { const r = e.getClientRects()[0]; return { x: r.left, y: r.top, width: r.width, height: r.height }; }); // first line box: the middle of a wrapped link can miss its text
     await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 }); if (kind === 'press') await page.mouse.down(); }
  await page.waitForTimeout(80);
}
export async function unact(page, kind) { await page.mouse.move(700, 895); if (kind === 'press') await page.mouse.up(); if (kind === 'focus') await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(40); }
export const THEMES = ['classic', 'contrast', 'gta', 'games', 'dtf', 'cinema', 'kojima', 'music', 'new-year', 'tarantino'];
