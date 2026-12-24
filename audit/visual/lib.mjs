// Helpers for the blind visual comparison. Signed out, ads blocked, device scale 2.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ORIGIN = 'https://dtf.ru';
export const VIEW = { 1440: { width: 1440, height: 900 }, 768: { width: 768, height: 1024 }, 390: { width: 390, height: 844 } };
// Ads are blocked by an allow-list: only the site, its media CDN, Google Fonts and the local build may load.
const ALLOW = [/(^|\.)dtf\.ru$/, /(^|\.)osnova\.io$/, /^fonts\.(googleapis|gstatic)\.com$/, /^127\.0\.0\.1$/];
const ADS = /booster\.osnova\.io|\/stats\/(hit|views)|\/distribution(\?|\/)|hawk/;
// Paths robots.txt disallows (same list as capture/config.mjs).
const DISALLOWED = /^\/(my|notifications|editor|repost|bookmarks|drafts|auth|settings|plus|appearance|discovery|admin|m|cabinet|collectibles)(\/|$)|[?&](redesign|modal=auth|ref=|writing=|comment=)/;

export async function open() {
  const browser = await chromium.launch({ channel: 'chromium' });
  const ctx = await browser.newContext({ locale: 'ru-RU', timezoneId: 'Europe/Moscow', deviceScaleFactor: 2, viewport: VIEW[1440], colorScheme: 'light' }); // no storageState: clean and signed out
  await ctx.route('**/*', (r) => {
    const q = r.request(), u = new URL(q.url());
    if (/^https?:$/.test(u.protocol) && (!ALLOW.some((a) => a.test(u.hostname)) || ADS.test(q.url()))) return r.abort();
    if (q.isNavigationRequest() && u.origin === ORIGIN && DISALLOWED.test(u.pathname + u.search)) return r.abort();
    return r.continue();
  });
  return { browser, ctx };
}

let last = 0, turn = Promise.resolve();
export async function visit(page, url, width = 1440) { // one page at a time, two seconds between loads, whichever lane asks
  await page.setViewportSize(VIEW[width]);
  const load = turn.then(async () => {
    const wait = last + 2000 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    try { return await page.goto(ORIGIN + url, { waitUntil: 'load', timeout: 30000 }); } finally { last = Date.now(); }
  });
  turn = load.catch(() => {});
  const res = await load;
  await page.waitForTimeout(2500);
  const title = await page.title();
  if (res.status() >= 400 || /captcha|just a moment|доступ ограничен/i.test(title)) throw new Error(`STOP: ${url} answered ${res.status()} "${title}"`);
  await page.addStyleTag({ content: '.cookie-consent-banner,.header__main-distribution,.aside--left .dot{display:none!important}.gift-icon-animated{visibility:hidden!important}.author__avatar--online::after{display:none!important}' });
  await page.evaluate(INPAGE);
  return { url: page.url(), status: res.status(), at: new Date().toISOString() };
}

export async function setMode(page, mode) {
  await page.emulateMedia({ colorScheme: mode });
  await page.evaluate((m) => { document.documentElement.dataset.theme = 'classic'; document.documentElement.dataset.colorMode = m; }, mode);
  await page.waitForTimeout(80);
}

/** Loaded fonts and pictures, finished transitions, endless animations held at their first frame. */
export const settle = (page) => page.evaluate(async () => {
  await document.fonts.ready;
  // Emoji in view switch to an animated file. Keep the site's own still one, on both sides.
  for (const e of document.querySelectorAll('source[srcset*="/format/raw/"]')) { const next = e.nextElementSibling; if (next?.tagName === 'SOURCE') { e.remove(); next.media = 'all'; } }
  for (const v of document.querySelectorAll('video')) v.pause();
  const seen = [...document.images].filter((i) => { const b = i.getBoundingClientRect(); return !i.complete && !i.shotGivenUp && b.width && b.bottom > 0 && b.top < innerHeight; });
  if (seen.length) await Promise.race([Promise.all(seen.map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(() => { seen.forEach((i) => { i.shotGivenUp = true; }); r(); }, 2500))]); // a blocked picture is waited for once
  const undrawn = () => [...document.querySelectorAll('svg use')].some((u) => { const b = u.closest('svg').getBoundingClientRect(); return !u.shotGivenUp && b.width && b.bottom > 0 && b.top < innerHeight && !u.getBoundingClientRect().width; });
  for (const t = performance.now(); undrawn() && performance.now() - t < 6000;) await new Promise((r) => setTimeout(r, 50)); // icons arrive with the sprite
  for (const u of document.querySelectorAll('svg use')) if (!u.getBoundingClientRect().width) u.shotGivenUp = true;
  for (let k = 0; k < 3; k++) {
    await new Promise((r) => requestAnimationFrame(r));
    for (const a of document.getAnimations()) { try { if (a.effect?.getComputedTiming().iterations === Infinity) { a.pause(); a.currentTime = 0; } else a.finish(); } catch {} }
  }
});

/** Runs in the page. */
export const INPAGE = () => {
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && /[^ \t\r\n]/.test(n.data)); // a non-breaking space counts as text
  const kids = (e) => [...e.children].filter((c) => !/^(style|script|noscript)$/i.test(c.tagName));
  const iconName = (e) => (e.querySelector('use')?.getAttribute('href') || e.querySelector('use')?.getAttribute('xlink:href') || '').split('#sprite-')[1] || '';
  /** A paragraph's own markup (links, bold, breaks) without classes, or null if it holds anything else. */
  const plain = (e) => { if ([...e.querySelectorAll('*')].some((x) => !/^(a|b|i|br|strong|em|s|u|code)$/i.test(x.tagName))) return null; const c = e.cloneNode(true); c.querySelectorAll('*').forEach((x) => { for (const a of [...x.attributes]) if (a.name !== 'href') x.removeAttribute(a.name); }); return c.innerHTML; };
  const mark = (e) => (e.tagName.toLowerCase() === 'svg' ? iconName(e) : /^(a|button)$/i.test(e.tagName) ? [...e.querySelectorAll('svg')].map(iconName).join() : [...e.children].filter((c) => c.tagName.toLowerCase() === 'svg').map(iconName).join());
  const deep = (o) => (o.skip ? ['gift'] : o.t === 'svg' ? [o.icon] : (o.c ?? []).flatMap(deep));
  const markOf = (o) => (o.t === 'svg' ? o.icon : /^(a|button)$/.test(o.t) ? deep(o).join() : (o.c ?? []).filter((c) => c.t === 'svg').map((c) => c.icon).join());
  // What an element shows: text, pictures and the sizes the scripts set for those pictures.
  const read = (e) => {
    const t = e.tagName.toLowerCase();
    if (t === 'svg') return { t, icon: iconName(e) };
    if (e.classList.contains('gift-icon-animated')) return { t, skip: true, x: [], c: [] }; // the site draws this icon by script, the build from the sprite
    const o = { t, x: own(e).map((n) => n.data), c: kids(e).map(read) };
    if (/^(img|source|video)$/.test(t)) o.a = Object.fromEntries((/spritemap/.test(e.getAttribute('src') ?? '') ? [] : ['src', 'srcset', 'poster', 'width', 'height', 'media', 'type']).filter((k) => e.hasAttribute(k)).map((k) => [k, k === 'src' ? e.src : e.getAttribute(k)]));
    if (t === 'p') o.rich = plain(e);
    o.gone = getComputedStyle(e).display === 'none';
    if (e.getAttribute('style')) o.s = Object.fromEntries([...e.style].map((k) => [k, e.style.getPropertyValue(k)]));
    return o;
  };
  // Puts that content into another tree of the same shape. Returns every place where the shape differs.
  const write = (e, o, at = 'root', miss = []) => {
    if (e.tagName.toLowerCase() !== o.t) { miss.push(`${at}: ${e.tagName.toLowerCase()} instead of ${o.t}`); return miss; }
    if (o.skip) return miss;
    if (o.t === 'svg') { if (iconName(e) !== o.icon) { miss.icons = [...(miss.icons || []), `${at}: ${iconName(e)} -> ${o.icon}`]; if (iconName(e) && o.icon) e.querySelector('use').setAttribute('href', `/spritemap.svg#sprite-${o.icon}`); else miss.push(`${at}: icon ${iconName(e)} instead of ${o.icon}`); } return miss; }
    if (o.gone) e.style.display = 'none'; else if (e.style.display === 'none') e.style.removeProperty('display');
    if (o.a) { for (const [k, v] of Object.entries(o.a)) if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
    if (o.s && e.getAttribute('style')) { // sizes that follow the picture. The build's own variables keep their names
      const put = (k, v) => { if (v && e.style.getPropertyValue(k) !== v) { e.style.setProperty(k, v); miss.sizes = (miss.sizes || 0) + 1; } };
      put('aspect-ratio', o.s['aspect-ratio']); if (e.style.width && o.s.width) put('width', o.s['max-width'] === '100%' ? `min(${o.s.width}, 100%)` : o.s.width); if (e.style.height) put('height', o.s.height); if (e.style.backgroundImage) put('background-image', o.s['background-image']);
      if (e.style.getPropertyValue('--media-color')) put('--media-color', o.s['--background-color']); if (e.style.getPropertyValue('--cover-y')) put('--cover-y', Object.entries(o.s).find(([k, v]) => k.startsWith('--') && /%$/.test(v))?.[1]);
    }
    if (o.t === 'p' && o.rich != null && plain(e) != null) { if (plain(e) !== o.rich) e.innerHTML = o.rich; return miss; }
    const x = own(e);
    if (x.length === o.x.length) x.forEach((n, i) => { n.data = o.x[i]; }); else if (x.length && o.x.length) x.forEach((n, i) => { n.data = i ? "" : o.x.join(""); }); else miss.push(`${at}: ${x.length} texts instead of ${o.x.length}`);
    let c = kids(e);
    if (o.t === 'picture' && c.at(-1)?.tagName === 'IMG' && o.c.at(-1)?.t === 'img') { c.slice(0, -1).forEach((k) => k.remove()); o.c.slice(0, -1).forEach(() => e.lastElementChild.before(document.createElement('source'))); c = kids(e); }
    if (c.length !== o.c.length && c.length && o.c.length && new Set([...c.map((k) => k.tagName.toLowerCase()), ...o.c.map((k) => k.t)]).size === 1) { // a list: digits, reactions, paragraphs
      while (c.length < o.c.length) { c.at(-1).after(c.at(-1).cloneNode(true)); c = kids(e); }
      while (c.length > o.c.length) { c.at(-1).remove(); c = kids(e); }
      miss.lists = (miss.lists || 0) + 1;
    }
    if (c.length > o.c.length) { // parts the live element does not have, such as the last comment of a card
      let i, extra; const tags = (k) => [...k.children].map((x) => x.tagName.toLowerCase()).join(), tagsOf = (x) => (x.skip ? '' : x.c?.map((y) => y.t).join() ?? '');
      for (const strict of [true, false]) { i = 0; extra = c.filter((k) => (i < o.c.length && k.tagName.toLowerCase() === o.c[i].t && mark(k) === markOf(o.c[i]) && (!strict || o.c[i].t !== 'a' || tags(k) === tagsOf(o.c[i])) ? (i++, false) : true)); if (i === o.c.length) break; }
      if (i === o.c.length) { extra.forEach((k) => k.remove()); miss.dropped = (miss.dropped || 0) + extra.length; miss.droppedAt = [...(miss.droppedAt || []), ...extra.map((k) => `${at} ${k.className} "${k.textContent.trim().slice(0, 40)}"`)]; c = kids(e); }
    }
    if (c.length === o.c.length - 1) { // an empty layer behind a loaded picture
      const k = o.c.findIndex((x) => x.t === 'div' && !x.a && !x.x.length && !x.c.length); const rest = o.c.filter((_, i) => i !== k);
      if (k >= 0 && rest.every((x, i) => x.t === c[i].tagName.toLowerCase())) { o = { ...o, c: rest }; miss.emptyLayers = (miss.emptyLayers || 0) + 1; }
    }
    if (c.length !== o.c.length) { miss.push(`${at}: children ${c.map((k) => k.tagName.toLowerCase())} instead of ${o.c.map((k) => k.t)}`); return miss; }
    c.forEach((k, i) => write(k, o.c[i], `${at}>${k.tagName.toLowerCase()}:${i + 1}`, miss));
    return miss;
  };
  // Hides everything that is not the element or one of its parents. Opacity changes no other computed style.
  const isolate = (root) => { for (let e = root; e && e !== document.body && e.parentElement; e = e.parentElement) for (const s of e.parentElement.children) if (s !== e && !/^(style|script|link)$/i.test(s.tagName)) { s.dataset.shotHid = s.style.opacity || '-'; s.style.setProperty('opacity', '0', 'important'); s.style.setProperty('transition', 'none', 'important'); } };
  const restore = () => document.querySelectorAll('[data-shot-hid]').forEach((s) => { s.style.removeProperty('opacity'); s.style.removeProperty('transition'); if (s.dataset.shotHid !== '-') s.style.opacity = s.dataset.shotHid; delete s.dataset.shotHid; });
  const INH = 'color font-family font-size font-weight font-style line-height letter-spacing word-spacing text-align text-transform white-space word-break overflow-wrap cursor list-style-type'.split(' ');
  const context = (root) => {
    let clip = null; const near = (a, b) => ['left', 'top', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) <= 2);
    for (let e = root.parentElement, r = root.getBoundingClientRect(); e && e !== document.body && !clip; e = e.parentElement) { const c = getComputedStyle(e); if (c.overflowX !== 'visible' && parseFloat(c.borderTopLeftRadius) && near(e.getBoundingClientRect(), r)) clip = { 'border-radius': c.borderRadius, 'corner-shape': c.getPropertyValue('corner-shape') || 'round' }; } // a pop-up that rounds its content
    const p = root.parentElement, s = getComputedStyle(p), m = getComputedStyle(root), b = root.getBoundingClientRect(), o = {};
    for (const k of INH) o[k] = s.getPropertyValue(k);
    return { clip, inherit: o, position: m.position, box: [b.left, b.top, b.width, b.height], margin: [parseFloat(m.marginLeft) || 0, parseFloat(m.marginTop) || 0, parseFloat(m.marginRight) || 0], room: p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), flex: /flex|grid/.test(s.display) ? { display: s.display, 'flex-direction': s.flexDirection, 'align-items': s.alignItems, 'justify-content': s.justifyContent } : null };
  };
  window.__shot = { read, write, isolate, restore, context };
};

/** Runs before the page's scripts. While `at` is set, everything that starts to move is stopped at that millisecond. */
export const HOLD = () => {
  const m = window.__hold = { at: null, loop: false, seen: new Set(), downs: 0, ups: 0 };
  // The site ends some movements with a timer. Timers set while everything is stopped wait until it goes on.
  const later = window.setTimeout.bind(window); m.waiting = [];
  window.setTimeout = (f, ms, ...rest) => (m.at != null && ms >= 50 && typeof f === 'function' ? (m.waiting.push(() => f(...rest)), 0) : later(f, ms, ...rest));
  addEventListener('pointerdown', () => { m.downs++; }, true); addEventListener('pointerup', () => { m.ups++; }, true);
  const look = () => {
    if (m.at != null) for (const a of document.getAnimations()) {
      const endless = a.effect?.getComputedTiming().iterations === Infinity;
      try { if (endless) { a.pause(); a.currentTime = m.loop ? m.at : 0; } else if (a.transitionProperty && /^(IMG|VIDEO)$/.test(a.effect.target?.tagName)) a.finish(); // a picture fading in as it loads
        else if (!m.seen.has(a)) { m.seen.add(a); a.pause(); a.currentTime = m.at; } } catch {}
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
// The animation clock runs at 1/50 meanwhile, so nothing ends before it is stopped, however busy the computer is.
const clocks = new WeakMap();
export const clock = async (page, rate) => { let c = clocks.get(page); if (!c) { c = await page.context().newCDPSession(page); await c.send('Animation.enable'); clocks.set(page, c); } await c.send('Animation.setPlaybackRate', { playbackRate: rate }); };
export const hold = async (page, at, loop = false) => { await clock(page, 0.02); await page.evaluate(([at, loop]) => { Object.assign(window.__hold, { at, loop, seen: new Set() }); }, [at, loop]); };
export const release = async (page) => { await page.evaluate(() => { window.__hold.at = null; window.__hold.waiting.splice(0).forEach((f) => { try { f(); } catch {} }); for (const a of document.getAnimations()) try { if (a.effect.getComputedTiming().iterations === Infinity) a.play(); else a.finish(); } catch {} }); await clock(page, 1); };
/** Presses, and waits until the page has seen it. */
export const pointer = async (page, what) => { const k = what === 'down' ? 'downs' : 'ups', n = await page.evaluate((k) => window.__hold[k], k); await page.mouse[what](); await page.waitForFunction(([k, n]) => window.__hold[k] > n, [k, n], { timeout: 4000 }); };
