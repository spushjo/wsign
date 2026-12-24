// Live stage. Loads one page at a time with a two-second pause, takes the screens,
// and freezes each page state (DOM + assets) into .cache/ for the offline stages.
import fs from 'node:fs';
import path from 'node:path';
import { AUTH_FILE, BASELINE, BLOCKED, CACHE, CONTEXT, DISALLOWED, MASKS, MODES, ORIGIN, PAGES, PAUSE_MS, PROVISIONAL, SCREENS, SESSION_FILE, VIEWPORTS } from './config.mjs';
import { launch, setMode, settle, sha256, writeJson } from './lib/browser.mjs';
import { WATCH, appeared, finishMoves } from './lib/motion.mjs';

const only = process.argv.slice(2);
if (!only.length) for (const d of [CACHE, path.join(BASELINE, 'screens'), path.join(BASELINE, 'motion')]) fs.rmSync(d, { recursive: true, force: true }); // a full run starts clean
fs.mkdirSync(path.join(CACHE, 'pages'), { recursive: true });
fs.mkdirSync(path.join(CACHE, 'assets'), { recursive: true });
const assetsFile = path.join(CACHE, 'assets.json');
const logFile = path.join(CACHE, 'visits.json');
const assets = only.length && fs.existsSync(assetsFile) ? JSON.parse(fs.readFileSync(assetsFile)) : {};
const visits = only.length && fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile)) : [];

class Blocked extends Error {}
const browser = await launch();
let lastLoad = 0;

function store(url, type, body) {
  const sha = sha256(body);
  fs.writeFileSync(path.join(CACHE, 'assets', sha), body);
  assets[url] = { sha, type, size: body.length };
}

/** The saved session, reduced to what dtf.ru needs: no ad, Yandex or analytics cookies. */
function session() {
  const newest = [SESSION_FILE, AUTH_FILE].filter((f) => fs.existsSync(f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  if (!newest) return null;
  return trim(JSON.parse(fs.readFileSync(newest, 'utf8')));
}
const trim = (state) => ({
  cookies: state.cookies.filter((c) => /(^|\.)dtf\.ru$/.test(c.domain) && !/^_ym|^mdd$|^INGRESS/.test(c.name)),
  origins: state.origins.filter((o) => o.origin === ORIGIN).map((o) => ({ ...o, localStorage: o.localStorage.filter((x) => !/^_ym|pcode|lc-logs|boosterUid|app-appearance/.test(x.name)) })),
});

function saveSession(state) {
  fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true });
  fs.writeFileSync(SESSION_FILE, JSON.stringify(trim(state)));
}

/** answer: for a click that would write, what the page is told instead of sending it. quick: nothing is kept but the visit. */
async function open(width, url, { signedIn = false, answer, quick = false } = {}) {
  if (DISALLOWED.test(url)) throw new Error(`robots.txt disallows ${url}`);
  const context = await browser.newContext({ ...CONTEXT, viewport: VIEWPORTS[width], permissions: ['clipboard-read', 'clipboard-write'], ...(signedIn && { storageState: session() }) });
  const page = await context.newPage();
  const css = new Set();
  const pending = new Set();
  await context.addInitScript(WATCH);
  await context.route('**/*', (r) => {
    const q = r.request();
    const u = new URL(q.url());
    if (answer && !['GET', 'HEAD', 'OPTIONS'].includes(q.method()) && !/\/auth\/refresh/.test(u.pathname)) {
      const result = answer(u.pathname.replace(/^\/v[\d.]+\//, ''), (q.postData() ?? '').replace(/\s+/g, ' '));
      return result === undefined ? r.abort() : r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': ORIGIN, 'access-control-allow-credentials': 'true' }, body: JSON.stringify({ message: '', result }) });
    }
    if (BLOCKED.test(q.url())) return r.abort();
    // Signed in, nothing may change the account: only reads and the session's own token refresh go out.
    if (signedIn && !['GET', 'HEAD', 'OPTIONS'].includes(q.method()) && !/\/auth\/refresh/.test(u.pathname)) {
      console.log('  blocked', q.method(), u.hostname + u.pathname);
      return r.abort();
    }
    if (q.isNavigationRequest() && u.origin === ORIGIN && DISALLOWED.test(u.pathname + u.search)) return r.abort();
    return r.continue();
  });
  page.on('response', (r) => {
    const type = r.request().resourceType();
    if (type === 'stylesheet') css.add(r.url());
    if (quick || r.status() !== 200 || !['stylesheet', 'image', 'font', 'other'].includes(type) || r.url().startsWith('data:')) return;
    const job = r.body().then((b) => store(r.url(), r.headers()['content-type'] ?? '', b)).catch(() => {}).finally(() => pending.delete(job));
    pending.add(job);
  });
  const wait = lastLoad + PAUSE_MS - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  const res = await page.goto(ORIGIN + url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  lastLoad = Date.now();
  const title = await page.title();
  const captcha = await page.locator('iframe[src*="captcha"], form[action*="captcha"], #captcha').count();
  if ([401, 403, 429, 503].includes(res.status()) || captcha || /captcha|just a moment|доступ ограничен/i.test(title)) {
    throw new Blocked(`dtf.ru blocked the browser on ${url}: HTTP ${res.status()}, title "${title}"`);
  }
  visits.push({ url: ORIGIN + url, finalUrl: page.url(), status: res.status(), width, ...(signedIn && { signedIn }), at: new Date().toISOString(), css: [] });
  const visit = visits.at(-1);
  await page.addStyleTag({ content: '.cookie-consent-banner{display:none!important}' }).then((h) => h.evaluate((e) => e.setAttribute('data-capture', '')));
  await page.waitForLoadState('load').catch(() => {});
  // Scroll the reference area once so lazy images and comments load.
  if (quick) await page.waitForTimeout(1800);
  else for (let i = 1; i <= 5; i++) { await page.mouse.wheel(0, VIEWPORTS[width].height * 0.8); await page.waitForTimeout(350); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);
  if (signedIn) saveSession(await context.storageState()); // now, so a job that fails later cannot lose a replaced token
  return { page, context, css, visit, done: async () => { await Promise.all(pending); visit.css = [...css]; if (signedIn) saveSession(await context.storageState()); await context.close(); }, flush: () => Promise.all(pending) };
}

/** Scroll through the page so lazy images load: the site hides an image until its own script has seen it load. */
async function loadImages(page, width, steps = 12) {
  const h = VIEWPORTS[width].height;
  for (let i = 0; i < steps; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), i * h * 0.9);
    await page.waitForFunction(() => ![...document.querySelectorAll('[data-loaded="false"]')].some((e) => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; }), null, { timeout: 2500 }).catch(() => {});
    if (await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2)) break;
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}

async function stillVideos(page) {
  await page.evaluate(() => Promise.all([...document.querySelectorAll('video')].map(async (v) => {
    const until = (ok, event, ms) => ok() || new Promise((r) => { v.addEventListener(event, r, { once: true }); setTimeout(r, ms); });
    if (v.getBoundingClientRect().top + scrollY > innerHeight * 3) return v.pause();
    if (v.readyState < 2) { v.preload = 'auto'; v.load(); }
    await until(() => v.readyState >= 2, 'loadeddata', 8000);
    v.pause();
    if (v.currentTime !== 0) { v.currentTime = 0; await until(() => !v.seeking, 'seeked', 3000); }
    if (v.readyState < 2) v.setAttribute('data-capture-undecoded', '');
  })));
  const bad = await page.locator('video[data-capture-undecoded]').count();
  if (bad) console.log(`  WARNING: ${bad} video(s) never decoded a frame`);
}

async function screens(s, name, width) {
  const { height } = VIEWPORTS[width];
  const { page } = s;
  await page.mouse.move(0, 0);
  await stillVideos(page);
  for (const mode of MODES) {
    await setMode(page, mode);
    await settle(page);
    const full = await page.evaluate(() => document.documentElement.scrollHeight);
    // The editor locks the page behind it and fills one viewport, so that is where its page ends.
    const locked = await page.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden');
    const clip = { x: 0, y: 0, width, height: locked ? height : Math.min(full, height * 3) };
    const file = path.join(BASELINE, 'screens', `${SCREENS[name]}-${name}-${width}-${mode}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: `${file}.png`, fullPage: !locked, clip, animations: 'disabled', caret: 'hide' });
    const masks = await page.evaluate(([rules, h]) => rules.flatMap(({ selector, reason, island }) => [...document.querySelectorAll(selector)].map((e) => {
      const t = island ? e.closest('.sticky-stack-sidebar__section, .rotator, .content-list__item') ?? e.parentElement : e;
      const b = t.getBoundingClientRect();
      return { selector, reason, x: b.x, y: b.y + scrollY, width: b.width, height: b.height };
    })).filter((m) => m.width > 0 && m.height > 0 && m.y < h), [MASKS, clip.height]);
    writeJson(`${file}.masks.json`, { screen: SCREENS[name], url: s.visit.finalUrl, width, viewport: VIEWPORTS[width], mode, deviceScaleFactor: 1, image: clip, provisional: PROVISIONAL.includes(name) ? 'B-4 is open' : undefined, masks });
  }
  await setMode(page, 'light');
}

/** Save the DOM as it is now, so it can be measured again without the network or the site's scripts. */
async function freeze(s, name, width, note) {
  const { page } = s;
  // The site keeps an image hidden until its script has seen it load.
  await page.waitForFunction(() => ![...document.querySelectorAll('[data-loaded="false"]')].some((e) => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; }), null, { timeout: 4000 }).catch(() => console.log('  WARNING: images in view still loading on', name));
  await stillVideos(page);
  // Each video becomes a still: the drawn frame is stored as its poster.
  for (const v of await page.locator('video').all()) {
    if (!(await v.isVisible())) continue;
    const box = await v.boundingBox();
    if (!box || box.y + box.height < 0 || box.y > 3 * VIEWPORTS[width].height) continue;
    const png = await v.screenshot({ timeout: 4000 }).catch(() => null);
    if (!png) continue;
    const url = `${ORIGIN}/__still/${sha256(png).slice(0, 16)}.png`;
    store(url, 'image/png', png);
    await v.evaluate((e, u) => e.setAttribute('data-capture-poster', u), url);
  }
  const data = await page.evaluate(() => {
    for (const e of document.querySelectorAll('input, textarea')) e.setAttribute('data-capture-value', e.value);
    for (const e of document.querySelectorAll('*')) if (e.scrollTop > 0 && e !== document.documentElement) e.setAttribute('data-capture-scroll', e.scrollTop);
    const css = [...document.querySelectorAll('style')].map((e) => [...(e.sheet?.cssRules ?? [])].map((r) => r.cssText).join('\n'));
    const root = document.documentElement.cloneNode(true);
    root.querySelectorAll('style').forEach((e, i) => { if (!e.textContent.trim()) e.textContent = css[i]; });
    root.querySelectorAll('script, noscript, iframe, link[rel*="preload"], link[rel="preconnect"], link[rel="manifest"], style[data-capture], .cookie-consent-banner').forEach((e) => e.remove());
    root.querySelectorAll('img').forEach((e) => e.setAttribute('loading', 'eager'));
    root.querySelectorAll('video').forEach((e) => {
      e.removeAttribute('src'); e.removeAttribute('autoplay'); e.querySelectorAll('source').forEach((x) => x.remove());
      if (e.dataset.capturePoster) { e.setAttribute('poster', e.dataset.capturePoster); e.removeAttribute('data-capture-poster'); }
    });
    root.querySelectorAll('[data-capture-value]').forEach((e) => {
      if (e.tagName === 'TEXTAREA') e.textContent = e.dataset.captureValue; else e.setAttribute('value', e.dataset.captureValue);
      e.removeAttribute('data-capture-value');
    });
    document.querySelectorAll('[data-capture-value],[data-capture-scroll]').forEach((e) => { e.removeAttribute('data-capture-value'); e.removeAttribute('data-capture-scroll'); });
    return { html: '<!DOCTYPE html>\n' + root.outerHTML, scrollY: window.scrollY };
  });
  await s.flush();
  fs.writeFileSync(path.join(CACHE, 'pages', `${name}-${width}.html`), data.html);
  writeJson(path.join(CACHE, 'pages', `${name}-${width}.json`), { url: s.visit.url, finalUrl: page.url(), width, scrollY: data.scrollY, note, at: new Date().toISOString() });
  console.log('  froze', `${name}-${width}`);
}

/** Run one interaction, freeze the result, then put the page back. A miss is logged, not hidden. */
async function state(s, name, width, note, act, { stay = false } = {}) {
  try {
    await act(s.page);
    await s.page.waitForTimeout(600);
    await settle(s.page);
    await freeze(s, name, width, note);
  } catch (e) {
    console.log('  MISSED', `${name}-${width}`, e.message.split('\n')[0]);
  }
  if (stay) return; // Escape would close the editor
  await s.page.keyboard.press('Escape');
  await s.page.mouse.move(2, 400);
  await s.page.waitForTimeout(400);
}

const T = { timeout: 5000 };
const closeModal = (p) => p.locator('.modal-window__close').click(T).catch(() => {});
const jobs = {};
for (const width of [1440, 768, 390]) {
  jobs[`home-${width}`] = async () => {
    const s = await open(width, PAGES.home);
    await screens(s, 'home', width);
    await loadImages(s.page, width);
    await freeze(s, 'home', width, 'Home feed, signed out');
    await state(s, 'popover-selected', width, 'Feed sorting menu, opened by click', (p) => p.locator('.dropdown__label:visible').first().click(T));
    await state(s, 'popover-share', width, 'Share menu, opened by click', (p) => p.locator('.content-share button').first().click(T));
    await state(s, 'modal', width, 'Post statistics modal, opened from the view counter', (p) => p.locator('.content-stats-item').first().click(T));
    await closeModal(s.page);
    await state(s, 'alert', width, 'Alert after copying a link', async (p) => { await p.locator('.content-share button').first().click(T); await p.locator('.context-list-option', { hasText: 'ссылку' }).click(T); });
    if (width === 1440) {
      await state(s, 'reactions', width, 'Reactions row, expanded by its plus button', (p) => p.locator('.reaction-item--icon-only').first().click(T));
      await state(s, 'subsite-preview', width, 'Subsite preview card, opened by hovering an author name', async (p) => { await p.locator('.author__name').first().hover(T); await p.locator('.subsite-card--preview').waitFor(T); });
      await state(s, 'quick-search', width, 'Quick search with a focused field', (p) => p.locator('.quick-search-button').click(T));
    }
    if (width !== 768) {
      await s.page.evaluate(() => window.scrollTo(0, 0));
      await state(s, 'scrolled-down', width, 'Header after scrolling down 1200 px', async (p) => { for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 200); await p.waitForTimeout(80); } });
      await state(s, 'scrolled-up', width, 'Header after scrolling down 1200 px, then up 300 px', async (p) => { for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(80); } });
    }
    await s.done();
  };
  jobs[`post-${width}`] = async () => {
    const s = await open(width, PAGES.post);
    await screens(s, 'post', width);
    await loadImages(s.page, width);
    await freeze(s, 'post', width, 'Post with comments, collapsed replies');
    await state(s, 'comments-expanded', width, 'Replies opened with the expand buttons', async (p) => {
      const more = p.locator('.comments-limit__expand button, .comments-limit__expand').first();
      if (await more.count()) { await more.click(T).catch(() => {}); await p.waitForTimeout(1500); }
      for (let i = 0; i < 3; i++) { await p.locator('.comment-tree-item__expand:visible').nth(i).click(T).catch(() => {}); await p.waitForTimeout(700); }
      await loadImages(p, width);
    });
    if (width === 1440) await state(s, 'comment-form', width, 'Comment form after a click', (p) => p.locator('.comments__form').first().click(T));
    await s.done();
  };
  jobs[`subsite-${width}`] = async () => {
    const s = await open(width, PAGES.subsite);
    await screens(s, 'subsite', width);
    await freeze(s, 'subsite', width, 'Subsite page, signed out');
    await s.done();
  };
}
/** Away from everything that scrolls, until the site has hidden its scroll bars. */
async function atRest(page) {
  await page.mouse.move(2, 400);
  await page.waitForFunction(() => !document.querySelector('.os-scrollbar-auto-hide.os-scrollbar-visible:not(.os-scrollbar-auto-hide-hidden)'), null, { timeout: 4000 });
}
jobs['sidebar-expanded-1440'] = async () => {
  const s = await open(1440, PAGES.home);
  await state(s, 'sidebar-expanded', 1440, 'Sidebar with all topics, after «Показать все»', async (p) => {
    await p.locator('.aside--left button', { hasText: 'Показать все' }).click(T);
    await p.waitForFunction(() => ![...document.querySelectorAll('.aside--left button')].some((e) => e.textContent.trim() === 'Показать все'), null, T);
    await p.locator('.aside--left .scrollable__viewport').first().evaluate((e) => { e.scrollTop = 0; });
    await atRest(p);
  });
  await s.done();
};
jobs['subsite-preview-link-1440'] = async () => {
  // A preview card whose description has a link. Which author has one depends on the feed, so the first is taken.
  const s = await open(1440, PAGES.home);
  await state(s, 'subsite-preview-link', 1440, 'Subsite preview card with a link in its description, opened by hovering an author name', async (p) => {
    const names = p.locator('.content .author__name');
    for (let i = 0; i < 30; i++) {
      if (i >= await names.count()) { await p.mouse.wheel(0, 1500); await p.waitForTimeout(700); }
      await names.nth(i).scrollIntoViewIfNeeded(T);
      await names.nth(i).hover(T);
      await p.locator('.subsite-card--preview').waitFor(T).catch(() => {});
      await p.waitForTimeout(400);
      if (await p.locator('.subsite-card--preview .subsite-card__description a').count()) return;
      await p.mouse.move(2, 400);
      await p.locator('.subsite-card--preview').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
    }
    throw new Error('no author with a link in the description');
  });
  await s.done();
};
jobs['search-1440'] = async () => {
  // Quick search exists only from 925 px up. Enter and the first option lead to /discovery, which robots.txt disallows, so neither is used.
  const s = await open(1440, PAGES.home);
  const { page } = s;
  const field = page.locator('.quick-search input');
  let hold = null;
  await page.route(/api\.dtf\.ru\/.*search/, async (r) => { if (hold) await hold; await r.continue(); });
  await page.locator('.quick-search-button').click(T);
  await field.waitFor(T);
  const shoot = async (name, note, ready) => {
    try { await ready(); await page.waitForTimeout(400); await settle(page); await freeze(s, name, 1440, note); } catch (e) { console.log('  MISSED', name, e.message.split('\n')[0]); }
  };
  await shoot('search-empty', 'Quick search just opened, no recent items', async () => {});
  let release; hold = new Promise((r) => { release = r; });
  await field.pressSequentially('игр', { delay: 60 });
  await shoot('search-loading', 'Results loading (the API answer is held back)', () => page.locator('.quick-search__dropdown .spinner').waitFor(T));
  release(); hold = null;
  await shoot('search-results', 'Results for "игр"', () => page.locator('.quick-search-dropdown__section').nth(1).waitFor({ timeout: 8000 }));
  // The search is fuzzy and finds blogs for most nonsense, so try a few queries and keep the first that finds nothing.
  await shoot('search-no-results', 'A query nothing matches', async () => {
    const spinner = page.locator('.quick-search__dropdown .spinner');
    for (const q of ['ъъъъъъъъъъъъ', '7q0x9z4k8j2w5v', '§§§§§§']) {
      await field.fill(q);
      await spinner.waitFor(T);
      await spinner.waitFor({ state: 'detached', timeout: 8000 });
      const n = await page.locator('.quick-search-dropdown__section').count();
      console.log('  query', q, 'gave', n - 1, 'result sections');
      if (n === 1) return;
    }
    throw new Error('every query found something');
  });
  await field.fill('игр');
  await page.locator('.quick-search-dropdown__section').nth(1).waitFor({ timeout: 8000 });
  await page.locator('.quick-search-dropdown__section').last().locator('.context-list-option').first().click(T); // opens that page and makes it a recent item
  await page.waitForTimeout(PAUSE_MS);
  lastLoad = Date.now();
  if (!(await field.isVisible().catch(() => false))) await page.locator('.quick-search-button').click(T);
  await field.fill(''); // the query survives the navigation; recent items show only when it is empty
  await shoot('search-recent', 'Quick search with a recent item', () => page.waitForFunction(() => document.querySelectorAll('.quick-search-dropdown__section').length === 1 && document.querySelector('.quick-search-dropdown__heading'), null, T));
  visits.push({ url: page.url(), finalUrl: page.url(), status: 200, width: 1440, note: 'in-page navigation from a search result', at: new Date().toISOString(), css: [...s.css] });
  await s.done();
};
async function signedInOrStop({ page, done }) {
  const user = await page.evaluate(() => { try { return JSON.parse(localStorage.user)?.id; } catch { return null; } });
  if (!user || await page.locator('.header a[href^="/auth"]').count()) { await done(); throw new Error('The saved session is no longer signed in: export a new auth.json'); }
}
for (const width of [1440, 768, 390]) {
  jobs[`editor-${width}`] = async () => {
    // Nothing is typed: text makes the editor save a draft.
    if (!session()) return console.log('  SKIPPED: no auth.json');
    const s = await open(width, PAGES.editor, { signedIn: true });
    const { page } = s;
    await signedInOrStop(s);
    await page.locator('.modal-fullpage .codex-editor').waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    await screens(s, 'editor', width);
    await freeze(s, 'editor', width, 'Post editor, just opened, signed in with the demo account');
    const body = async (p) => { await p.locator('.codex-editor__bottom').click({ ...T, position: { x: 100, y: 40 } }); await p.locator('.editor .ce-block').nth(1).waitFor(T); };
    await state(s, 'editor-body', width, 'Post editor after a click below the title', body, { stay: true });
    if (width === 1440) await state(s, 'editor-insert-menu', width, 'Post editor with the insert menu open', async (p) => {
      if (await p.locator('.editor .ce-block').count() < 2) await body(p);
      await p.locator('.editor .ce-block').nth(1).click(T);
      await p.locator('.ce-toolbar__plus').click(T);
      await p.locator('.ce-toolbox__item').first().waitFor(T);
    });
    await s.done();
  };
  jobs[`home-signed-in-${width}`] = async () => {
    if (!session()) return console.log('  SKIPPED: no auth.json');
    const s = await open(width, PAGES.home, { signedIn: true });
    const { page } = s;
    await signedInOrStop(s);
    await screens(s, 'home-signed-in', width);
    await loadImages(page, width);
    await freeze(s, 'home-signed-in', width, 'Home feed, signed in with the demo account');
    if (width === 1440) {
      await state(s, 'account-menu', width, 'Account menu, opened by click', (p) => p.locator('.account-button__inner').click(T));
      await state(s, 'notifications', width, 'Notifications popover, opened by click', (p) => p.locator('.bell__button').click(T));
    }
    await s.done();
  };
}
// A modal can have steps. Each has its own ?modal= address, and the change between them is a view transition, which only
// the live page can run. It is paused as it starts and moved to fixed times, so the frames are exact.
const FRAMES = [0, 50, 100, 150, 200];
for (const width of [1440, 768, 390]) {
  jobs[`modal-steps-${width}`] = async () => {
    if (!session()) return console.log('  SKIPPED: no auth.json');
    const s = await open(width, PAGES.modal, { signedIn: true });
    const { page } = s;
    await signedInOrStop(s);
    const out = path.join(BASELINE, 'motion', 'modal-steps');
    fs.mkdirSync(out, { recursive: true });
    const win = page.locator('.modal-window');
    const promo = page.locator('.modal-window a[href*="promocode"]').first();
    await promo.waitFor({ timeout: 10000 });
    await page.waitForTimeout(1200);
    const now = () => page.evaluate(() => ({ address: location.search.replace(/&source=[^&]*/, ''), backButton: !!document.querySelector('.modal-window__back'), open: !!document.querySelector('.modal-window') }));
    await atRest(page);
    await freeze(s, 'modal-step-1', width, 'Plus modal, first step');
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (update) => {
        const t = start(update);
        window.__motion = t.ready.then(() => {
          const all = document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith('::view-transition'));
          for (const a of all) { a.pause(); a.currentTime = 0; }
          window.__animations = all;
          return {
            direction: document.documentElement.dataset.modalTransition,
            animations: all.map((a) => {
              const { duration, easing, delay, fill } = a.effect.getTiming();
              return { layer: a.effect.pseudoElement, name: a.animationName, duration, delay, fill, easing, keyframes: a.effect.getKeyframes().map(({ computedOffset, offset, composite, ...k }) => ({ at: computedOffset, ...k })) };
            }).sort((a, b) => (a.layer + a.name < b.layer + b.name ? -1 : 1)),
          };
        });
        return t;
      };
    });
    /** Do something that changes the step, and return the transition it starts. */
    const change = async (act, shoot) => {
      const before = await win.boundingBox();
      await page.evaluate(() => { window.__motion = undefined; });
      await act();
      await page.waitForFunction(() => window.__motion, null, T);
      const motion = await page.evaluate(() => window.__motion);
      const after = await win.boundingBox();
      if (shoot) {
        const x = Math.max(0, Math.floor(Math.min(before.x, after.x) - 8)); const y = Math.max(0, Math.floor(Math.min(before.y, after.y) - 8));
        const clip = { x, y, width: Math.min(width, Math.ceil(Math.max(before.x + before.width, after.x + after.width) + 8)) - x, height: Math.min(VIEWPORTS[width].height, Math.ceil(Math.max(before.y + before.height, after.y + after.height) + 8)) - y };
        motion.clip = clip; motion.window = { before, after };
        for (const t of FRAMES) {
          await page.evaluate((ms) => { for (const a of window.__animations) a.currentTime = ms; }, t);
          await page.screenshot({ path: path.join(out, `${width}.${shoot}.${motion.direction}.${String(t).padStart(3, '0')}ms.png`), clip, animations: 'allow', caret: 'hide' });
        }
      }
      await page.evaluate(() => { for (const a of window.__animations) a.finish(); });
      await page.waitForTimeout(400);
      return motion;
    };
    const record = { width, viewport: VIEWPORTS[width], frames: FRAMES, routing: [{ action: 'open the address', ...(await now()) }] };
    for (const mode of MODES) {
      await setMode(page, mode);
      await page.waitForTimeout(300);
      const forward = await change(() => promo.click(T), mode);
      if (mode === 'light') { record.forward = forward; record.routing.push({ action: 'click the link to the next step', direction: forward.direction, ...(await now()) }); await freeze(s, 'modal-step-2', width, 'Plus modal, second step (promo code) with the back button'); }
      const back = await change(() => page.locator('.modal-window__back').click(T), mode);
      if (mode === 'light') { record.back = back; record.routing.push({ action: 'click the back button of the modal', direction: back.direction, ...(await now()) }); }
    }
    if (width === 1440) {
      await change(() => promo.click(T));
      const m = await change(() => page.goBack()).catch(() => null);
      record.routing.push({ action: 'after going forward and back once with the modal button: next step, then Back in the browser', direction: m?.direction ?? 'no transition', ...(await now()) });
      await change(() => promo.click(T)).catch(() => {});
      await page.locator('.modal-window__close').click(T);
      await page.waitForTimeout(600);
      record.routing.push({ action: 'next step, then close', ...(await now()) });
    }
    await s.done();
    if (width === 1440) {
      const look = (p) => p.evaluate(() => ({ direction: document.documentElement.dataset.modalTransition, address: location.search.replace(/&source=[^&]*/, ''), backButton: !!document.querySelector('.modal-window__back'), open: !!document.querySelector('.modal-window') }));
      const f = await open(width, PAGES.modal, { signedIn: true });
      await f.page.locator('.modal-window a[href*="promocode"]').first().click(T);
      await f.page.locator('.modal-window__back').waitFor(T);
      await f.page.waitForTimeout(600);
      await f.page.goBack();
      await f.page.waitForTimeout(1000);
      record.routing.push({ action: 'freshly opened: next step, then Back in the browser', ...(await look(f.page)) });
      await f.done();
      const d = await open(width, `${PAGES.modal}/promocode`, { signedIn: true });
      await d.page.locator('.modal-window').waitFor({ timeout: 10000 });
      await d.page.waitForTimeout(800);
      record.routing.push({ action: 'open the address of the second step directly', ...(await look(d.page)) });
      await d.done();
    }
    writeJson(path.join(out, `${width}.json`), record);
    console.log('  motion', record.routing.map((r) => `\n    ${r.action}: ${r.address || '(no ?modal=)'} back button ${r.backButton} ${r.open ? 'open' : 'closed'} ${r.direction ?? ''}`).join(''));
  };
}
jobs['store-1440'] = async () => {
  const s = await open(1440, PAGES.store);
  await freeze(s, 'store', 1440, 'Store page: text fields as the site renders them');
  await state(s, 'store-focus', 1440, 'Store text field, focused by click', (p) => p.locator('.field:visible input').first().click(T));
  await s.done();
};
// What the site does after an action: what moves, and what it changes. Written to baseline/motion/actions.json, one entry per
// action. Only the ripple depends on the mode (its strength is a token), so presses are read in light and dark, the rest in light.
const ACTIONS = path.join(BASELINE, 'motion', 'actions.json');
const actions = (width, url, run, opts = {}) => async () => {
  if (opts.signedIn && !session()) return console.log('  SKIPPED: no auth.json');
  const s = await open(width, url, { ...opts, quick: true });
  const { page } = s;
  if (opts.signedIn) await signedInOrStop(s);
  await setMode(page, 'light');
  const all = fs.existsSync(ACTIONS) ? JSON.parse(fs.readFileSync(ACTIONS)) : { note: 'What dtf.ru does after an action. Read by capture/record.mjs with capture/lib/motion.mjs; capture/README.md explains the fields.', actions: {} };
  const note = (id, what) => { (all.actions[id] ??= {})[width] = { page: url, at: new Date().toISOString(), ...what }; };
  /** Does something from rest, and returns what moved inside `roots` and what came into view. */
  const doing = async (act, roots, wait = 700) => {
    await finishMoves(page);
    const before = await page.evaluate(() => { window.__clearMoves(); return window.__inView(); });
    await act();
    await page.waitForTimeout(wait);
    const [moves, ripples, after] = await page.evaluate((r) => [window.__takeMoves(r), window.__ripples(), window.__inView()], roots);
    return { moves: moves.filter((m) => !(ripples.length && /matrix\(0,0,0,0/.test(m.frames[0][1])) && !(ripples.length && m.property === 'opacity' && m.frames[0][1] === '0.07')), ripples, appears: appeared(before, after), goes: appeared(after, before) };
  };
  /** Opens a menu, tries Esc, then clicks elsewhere. */
  const menu = async (id, button, surface, icon, away = [2, 450], list = surface) => {
    const opening = await doing(() => page.locator(button).first().click(T), [surface, ...icon]);
    const shows = await page.evaluate((s) => { const e = [...document.querySelectorAll(s)].at(-1); return { texts: [...e.querySelectorAll('.context-list-option')].map((o) => o.innerText.trim().replace(/\s+/g, ' ')), selected: [...e.querySelectorAll('.context-list-option--selected')].map((o) => o.innerText.trim()) }; }, list);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const afterEsc = (await page.locator(surface).count()) > 0;
    const closing = await doing(() => page.mouse.click(...away), [surface, ...icon]);
    note(id, { opens: { moves: opening.moves, ...shows }, esc: afterEsc ? 'stays open' : 'closes', outside: { result: (await page.locator(surface).count()) ? 'stays open' : 'closes', moves: closing.moves } });
  };
  /** How long after the last move of the pointer the scroll bar of an area goes. */
  const barDelay = async (bar, x, y) => {
    const out = [];
    await page.evaluate(() => { window.__last ??= addEventListener('pointermove', () => { window.__last = performance.now(); }, true) ?? 1; });
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(x + i, y + 6 * i, { steps: 3 });
      out.push(await page.evaluate(async (b) => { const e = document.querySelector(b); const o = () => +getComputedStyle(e).opacity; const next = () => new Promise((r) => requestAnimationFrame(r)); while (o() < 1 && performance.now() - window.__last < 900) await next(); while (o() === 1 && performance.now() - window.__last < 5000) await next(); return Math.round(performance.now() - window.__last); }, bar));
    }
    return out;
  };
  try { await run({ s, page, note, doing, menu, barDelay }); } finally { writeJson(ACTIONS, all); }
  await s.done();
};
const press = (page, sel) => async () => { const e = page.locator(sel).first(); await e.scrollIntoViewIfNeeded(T); const b = await e.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150); await page.evaluate(() => window.__clearMoves()); await page.mouse.down(); };
const letGo = async (page) => { await page.mouse.move(2, 300); await page.mouse.up(); await page.waitForTimeout(250); };
const pressed = async ({ page, note, doing }, id, sel, root) => {
  const out = { ripples: {} };
  for (const mode of ['dark', 'light']) {
    await setMode(page, mode);
    const { moves, ripples } = await doing(press(page, sel), [root]);
    const b = await page.locator(sel).first().boundingBox();
    await letGo(page);
    Object.assign(out, { element: [b.width, b.height], moves }); out.ripples[mode] = ripples;
  }
  note(id, out);
};
const reads = { sessions: true, 'stats/hit': { id: 1, hitId: 1 } }; // the site waits for its visit counter before some clicks do anything
for (const width of [768, 390]) jobs[`actions-home-${width}`] = actions(width, PAGES.home, async (t) => {
  await pressed(t, 'tab bar item, pressed', '.tabbar__item:not(.tabbar__item--active)', '.tabbar');
  await pressed(t, 'feed sorting icon, pressed', '.navbar__right .icon-button', '.navbar__right');
  await t.menu('feed sorting icon, menu', '.navbar__right .icon-button', '.popover', []);
});
jobs['actions-home-1440'] = actions(1440, PAGES.home, async (t) => {
  const { page, note, doing, menu, barDelay } = t;
  await pressed(t, 'sidebar item, pressed', '.aside--left a[href]:has(> .icon):has(> span):not([href="/popular"])', '.aside--left');
  await pressed(t, 'reaction, pressed', '.reactions-row__variable .reaction-item:not([data-hidden="true"])', '.reaction-item');
  await pressed(t, 'add a reaction, pressed', '.reaction-item--icon-only', '.reaction-item--icon-only');
  await page.evaluate(() => window.scrollTo(0, 0));
  const header = page.locator('.aside--left button[aria-expanded]').first();
  const links = () => page.evaluate(() => { const b = document.querySelector('.aside--left button[aria-expanded]'); return [...b.parentElement.querySelectorAll('a')].filter((a) => a.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && a.getBoundingClientRect().height && b.getAttribute('aria-expanded') === 'true').length; });
  const section = '.aside--left div:has(> button[aria-expanded])';
  const at = { links: await links() };
  const fold = await doing(() => header.click(T), [section]); at.folded = await links();
  const unfold = await doing(() => header.click(T), [section]); at.unfolded = await links();
  note('sidebar section, folding', { ...at, fold: fold.moves, unfold: unfold.moves });
  note('scroll bar of the sidebar', { hiddenAfterMs: await barDelay('.aside--left .os-scrollbar-vertical', 110, 400) });
  await page.mouse.move(2, 400);
  await menu('feed period, menu', '.dropdown__label:visible', '.popover', ['.dropdown__label']);
  // The first option is today's date, as on its button.
  await page.locator('.content-share button').first().scrollIntoViewIfNeeded(T);
  await page.locator('.content-share button').first().click(T); await page.waitForTimeout(400);
  note('menu option, chosen', { moves: (await doing(() => page.locator('.context-list-option', { hasText: 'ссылку' }).click(T), ['.context-list'])).moves });
  await page.waitForTimeout(400);
  await page.locator('.content-stats-item').first().click(T); await page.locator('.modal-window').waitFor(T); await page.waitForTimeout(500);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const esc = (await page.locator('.modal-window').count()) ? 'stays open' : 'closes';
  const out = await doing(() => page.mouse.click(4, 450), ['.modal-overlay']);
  note('modal, closing', { esc, outside: { result: (await page.locator('.modal-window').count()) ? 'stays open' : 'closes', moves: out.moves } });
});
for (const width of [1440, 768, 390]) jobs[`actions-post-${width}`] = actions(width, PAGES.post, async (t) => {
  if (width === 1440) await pressed(t, 'header back button, pressed', '.header__back-button', '.bar--top');
  const label = t.page.locator('.comments-header .dropdown__label').first();
  await label.scrollIntoViewIfNeeded(T); await t.page.waitForTimeout(400);
  await t.menu('comment sorting, menu', '.comments-header .dropdown__label', '.popover', ['.comments-header .dropdown__label']);
});
jobs['actions-subsite-1440'] = actions(1440, PAGES.subsite, async (t) => { await t.menu('topic sorting icon, menu', '.navbar__right .icon-button, .subsite-page .icon-button:has(.icon--sort)', '.popover', []); });
const made = { own: 0, counters: [], onlyOne: false }; // the reactions of one post, as the made-up answers have them
jobs['actions-signed-in-1440'] = actions(1440, PAGES.home, async (t) => {
  await t.menu('notifications, menu', '.bell__button', '.bell__popover', ['.bell__button']);
  await t.menu('account menu, menu', '.account-button__inner', '.account-button__menu', []);
  // One reaction per reader. The answers are made up here; nothing is sent.
  const { page, note } = t;
  await page.evaluate(() => { const r = [...document.querySelectorAll('.reactions-row')].find((e) => e.querySelectorAll('.reactions-row__variable .reaction-item').length > 3); r.setAttribute('data-x', ''); r.scrollIntoView({ block: 'center' }); });
  const row = () => page.evaluate(() => [...document.querySelectorAll('[data-x] .reactions-row__variable .reaction-item')].slice(0, 2).map((e) => ({ count: +[...e.querySelectorAll(':scope > span > span')].map((d) => d.firstElementChild.textContent).join(''), selected: e.classList.contains('reaction-item--active') })));
  const item = (n) => page.locator('[data-x] .reactions-row__variable .reaction-item').nth(n);
  made.counters = await page.evaluate(() => [...document.querySelectorAll('[data-x] [data-reaction-key]')].map((e) => ({ id: +e.dataset.reactionKey.split(':')[1], count: +[...e.querySelectorAll(':scope > span > span')].map((d) => d.firstElementChild.textContent).join('') })));
  const steps = [{ click: null, first: await row() }];
  for (const n of [0, 1, 1]) { await item(n).click(T); await page.waitForTimeout(1500); await finishMoves(page); steps.push({ click: n, first: await row() }); }
  note('reactions, one per reader', { steps: steps.map(({ click, first }, i) => ({ click, change: i ? first.map((x, k) => x.count - steps[i - 1].first[k].count) : [0, 0], selected: first.map((x) => x.selected) })) });
  made.onlyOne = true;
  await item(1).click(T); await page.waitForTimeout(1500);
  const seen = () => page.locator('[data-x] .reactions-row__variable .reaction-item[data-reaction-key]:visible').count();
  const before = await seen(); await page.locator('[data-x] .reaction-item--active').click(T); await page.waitForTimeout(1200);
  note('reaction, down to 0', { before, after: await seen() });
}, { signedIn: true, answer: (p, body) => {
  if (p in reads) return reads[p];
  if (!/^content\/\d+\/react$/.test(p)) return undefined;
  const type = +(body.match(/name="type" (\d+)/)?.[1] ?? 0);
  if (made.onlyOne) return { reactionId: type, counters: type ? [{ id: 23, count: 5 }, { id: type, count: 1 }] : [{ id: 23, count: 5 }] };
  for (const [id, by] of [[made.own, -1], [type, 1]]) { const c = made.counters.find((x) => x.id === id); if (c) c.count += by; }
  made.own = type;
  return { reactionId: type, counters: made.counters };
} });
jobs['actions-subscription-1440'] = actions(1440, PAGES.subsite, async (t) => {
  const { page, note } = t;
  const controls = () => page.evaluate(() => [...document.querySelectorAll('.subsite-header-controls button')].map((e) => e.textContent.trim() || `icon ${e.querySelector('use')?.getAttribute('xlink:href').split('#sprite-')[1]}`));
  const dots = async () => { await page.locator('.subsite-header-controls button').last().click(T); await page.waitForTimeout(500); return page.evaluate(() => [...document.querySelectorAll('.popover .context-list-option')].map((e) => e.textContent.trim())); };
  const out = { notSubscribed: await controls() };
  await page.locator('.subsite-header-controls .button--type-primary').click(T); await page.waitForTimeout(3000);
  out.subscribed = await controls(); out.menuWhenSubscribed = await dots();
  await page.locator('.context-list-option', { hasText: 'Отписаться' }).click(T); await page.waitForTimeout(2500);
  out.afterUnsubscribing = await controls(); out.menuWhenNotSubscribed = await dots();
  note('subscription', out);
}, { signedIn: true, answer: (p) => ({ ...reads, 'subsite/subscription': { result: true } }[p]) });
jobs['actions-plus-1440'] = actions(1440, PAGES.modal, async ({ page, note, barDelay }) => {
  await page.locator('.promotable-option').first().waitFor({ timeout: 10000 });
  const buy = () => page.evaluate(() => [...document.querySelectorAll('.modal-window .button--size-xl')].map((e) => e.textContent.trim())[0]);
  const month = await buy(); await page.locator('.promotable-option').first().click(T); await page.waitForTimeout(400);
  note('plan, chosen', { month, year: await buy() });
  note('scroll bar of the modal', { hiddenAfterMs: await barDelay('.modal-window .os-scrollbar-vertical', 720, 350) });
}, { signedIn: true });
for (const width of [1440, 768, 390]) jobs[`actions-editor-${width}`] = actions(width, PAGES.editor, async ({ page, note }) => {
  await page.locator('.modal-fullpage .codex-editor').waitFor({ timeout: 10000 });
  note('editor, opening', { moves: (await page.evaluate(() => window.__takeMoves(['.modal-fullpage']))).filter((m) => m.on.split(' > ').length <= 2) }); // the layer and its window; the rest belongs to the text editor inside
}, { signedIn: true });

jobs.fonts = async () => {
  // Pages only pull the faces they use. The site declares nine character sets for each of the six, and loads the others when
  // a text needs them (FND-1), so fetch them all.
  const context = await browser.newContext(CONTEXT);
  for (const [url, a] of Object.entries(assets)) {
    if (!url.includes('fonts.googleapis.com')) continue;
    const css = fs.readFileSync(path.join(CACHE, 'assets', a.sha), 'utf8');
    for (const m of css.matchAll(/\/\*\s*[\w-]+\s*\*\/\s*@font-face\s*\{[^}]*url\(([^)]+)\)/g)) {
      if (assets[m[1]]) continue;
      const r = await context.request.get(m[1]);
      if (r.ok()) store(m[1], 'font/woff2', await r.body());
    }
  }
  await context.close();
};
jobs['reposts-1440'] = async () => {
  // A public list of reposts of one feed post: the only signed-out place a repost card is certain to appear.
  const html = fs.readFileSync(path.join(CACHE, 'pages', 'home-1440.html'), 'utf8');
  const url = html.match(/href="([^"]+)"[^>]*class="content-repost-replies|class="content-repost-replies[^>]*href="([^"]+)"/);
  const href = url?.[1] ?? url?.[2];
  if (!href) return console.log('  MISSED reposts: no repost link on the home feed');
  const s = await open(1440, href.replace(ORIGIN, ''));
  await freeze(s, 'reposts', 1440, 'Reposts of a feed post');
  await s.done();
};

try {
  for (const [name, job] of Object.entries(jobs)) {
    if (only.length && !only.includes(name)) continue;
    console.log(name);
    await job();
    writeJson(assetsFile, assets);
    writeJson(logFile, visits);
  }
  writeJson(path.join(CACHE, 'browser.json'), { name: 'Chromium', version: browser.version(), platform: process.platform, userAgent: await (await browser.newPage()).evaluate(() => navigator.userAgent) });
} catch (e) {
  if (e instanceof Blocked) { console.error(`STOPPED. ${e.message}`); process.exitCode = 2; } else throw e;
} finally {
  await browser.close();
}
