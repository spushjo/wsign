// Lists every animation and transition that a real action starts, on the live site and in the build.
// node audit/visual/motion.mjs <out.json> [name;name]   No action here writes anything: presses are let go outside the element.
import fs from 'node:fs';
import { serve } from '../numbers/lib.mjs';
import { VIEW, open, setMode, visit } from './lib.mjs';
import { log as account, signedIn } from './signed.mjs';

const OUT = process.argv[2], ONLY = process.argv[3]?.split(';');
/** Runs before the page's own scripts. Looks at the running animations in every frame. */
export const WATCH = () => {
  const seen = new WeakSet(); window.__motion = { list: [], hold: null };
  const look = () => {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) {
        seen.add(a); const e = a.effect, t = e.getTiming(), el = e.target;
        window.__motion.list.push({ kind: a.constructor.name, name: a.animationName ?? a.transitionProperty ?? a.id, on: `${el?.tagName.toLowerCase()}.${el?.getAttribute('class') ?? ''}`.slice(0, 110), pseudo: e.pseudoElement, size: el ? [el.offsetWidth, el.offsetHeight] : null, duration: t.duration, delay: t.delay, easing: a.constructor.name === 'CSSAnimation' && !e.pseudoElement?.startsWith('::view') ? getComputedStyle(el, e.pseudoElement).animationTimingFunction : t.easing, iterations: t.iterations === Infinity ? 'infinite' : t.iterations, direction: t.direction, fill: t.fill,
          frames: e.getKeyframes().map(({ composite, computedOffset, ...k }) => k) });
      }
      if (window.__motion.hold != null && a.playState !== 'paused') { a.pause(); a.currentTime = window.__motion.hold; }
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const point = (page, sel) => page.evaluate((s) => { const all = [...document.querySelectorAll(s)].filter((x) => x.getBoundingClientRect().width), inView = (x) => { const b = x.getBoundingClientRect(); return b.top >= 60 && b.bottom <= innerHeight - 60; }; let e = all.find(inView) ?? all.find((x) => x.closest('.bar--top,.dtf-bar,.tabbar,.dtf-tab-bar,.modal-overlay,.dtf-modal,.modal-fullpage,.dtf-editor-layer')); if (!e && all[0]) { e = all[0]; e.scrollIntoView({ block: 'center' }); } if (!e) throw new Error(`nothing in view matches ${s}`); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, sel);
const clear = (page) => page.evaluate(() => { window.__motion.list = []; });
const press = (sel) => async (page) => { const [x, y] = await point(page, sel); await page.mouse.move(x, y); await page.waitForTimeout(400); await clear(page); await page.mouse.down(); await page.waitForTimeout(700); return async () => { await page.mouse.move(2, 2); await page.mouse.up(); }; };
const click = (sel) => async (page) => { const [x, y] = await point(page, sel); await page.mouse.move(x, y); await page.waitForTimeout(400); await clear(page); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(900); };
const hover = (sel) => async (page) => { const [x, y] = await point(page, sel); await clear(page); await page.mouse.move(x, y); await page.waitForTimeout(1500); };
const away = async (page) => { await clear(page); await page.mouse.move(2, 500); await page.waitForTimeout(900); };
const key = (k) => async (page) => { await clear(page); await page.keyboard.press(k); await page.waitForTimeout(900); };
const load = async () => {}; // whatever runs as the page or story appears
const type = (sel) => async (page) => { await page.focus(sel); await clear(page); await page.keyboard.type('игра', { delay: 30 }); await page.waitForTimeout(500); };

const copyLink = async (page) => { await clear(page); await page.locator('.context-list-option', { hasText: 'ссылку' }).click(); await page.waitForTimeout(3000); };
const outside = async (page) => { await clear(page); await page.mouse.click(2, 500); await page.waitForTimeout(900); };
// Groups don't depend on each other. In a group the state carries on. [name, live action, build action, [live selector, build selector]: still there afterwards?]
const G = (w, url, story, rows, signed) => ({ w, url, story, rows, signed });
const SORT = '.feed-sorting .icon-button, .navbar__right .icon-button', BSORT = '.dtf-navbar__right .dtf-icon-button', R = '.reactions-row__variable .reaction-item:not([data-hidden="true"])';
const MW = ['.modal-window', '.dtf-modal__window'], POP = ['.popover', '.dtf-popover__surface, .dtf-popover'];
const GROUPS = [
  G(1440, '/', 'modal--default-open', [['modal opens', click('.content-stats-item'), load, MW], ['modal closes, button', click('.modal-window__close'), click('.dtf-modal__close'), MW]]),
G(1440, '/', 'popover-menu--with-icons-open', [['share menu opens', click('.content-share button'), load, POP], ['alert appears, after a menu option is chosen', copyLink, click('.dtf-menu-item'), ['.alert', '.dtf-alert']], ['alert leaves', async (p) => { await clear(p); await p.click('.alert__close'); await p.waitForTimeout(900); }, null, ['.alert', '.dtf-alert']]]),
  G(1440, '/', 'screens--scr-1', [['day menu opens', click('.feed-sorting .dropdown__label'), click('.dtf-feed-sorting .dtf-dropdown__label, .dtf-feed-sorting__title button'), POP], ['day menu closes, press outside', outside, outside, POP], ['sidebar item pressed', press('.aside--left a[href="/new"]'), press('.dtf-sidebar a[href="/new"]')], ['sidebar section folds', click('.aside--left button[aria-expanded="true"]'), click('.dtf-sidebar button[aria-expanded="true"]')], ['sidebar section unfolds', click('.aside--left button[aria-expanded="false"]'), click('.dtf-sidebar button[aria-expanded="false"]')]]),
  G(1440, '/', 'screens--scr-1', [['search opens', click('.quick-search-button'), click('.dtf-search-button'), ['.quick-search', '.dtf-search']], ['search runs', type('.quick-search input'), type('.dtf-search input')], ['search closes, Esc', key('Escape'), key('Escape'), ['.quick-search', '.dtf-search']]]),
  G(1440, '/', 'reaction-item--with-count-default', [['reaction pressed', press(R), press('.dtf-reaction')]]), G(1440, '/', 'reaction-item--add-default', [['add reaction pressed', press('.reactions-row .reaction-item--icon-only, .reactions-row > :last-child .reaction-item:last-child'), press('.dtf-reaction')]]),
  G(1440, '/games', 'header--signed-out-with-back-button-default', [['header back button pressed', press('.bar--top .header__main .button, .bar--top .button--type-transparent'), press('.dtf-header__back')]]),
  G(1440, '/?modal=plus', 'modal--steps-first-open', [['modal step forward', click('.plus__promocode'), click('.dtf-plus__promocode')], ['modal step back', click('.modal-window__back'), click('.dtf-modal__back')]], true),
  G(768, '/', 'screens--scr-1', [['sort button pressed, tablet', press(SORT), press(BSORT)], ['sort menu opens, tablet', click(SORT), click(BSORT), POP], ['sort menu closes, press outside, tablet', outside, outside, POP]]),
  G(390, '/', 'tab-bar--active-item-default', [['tab bar pressed, phone', press('.tabbar__item:nth-child(2)'), press('.dtf-tab-bar__item:nth-child(2)')]]),
  G(390, '/', 'modal--default-open', [['modal opens, phone', click('.content-stats-item'), load, MW], ['modal closes, phone', click('.modal-window__close'), click('.dtf-modal__close'), MW]]),
  G(1440, '/', 'header--signed-in-default', [['notifications open', click('.bell__button'), click('.dtf-bell__button'), ['.bell__popover', '.dtf-bell__popover']], ['notifications close, Esc', key('Escape'), key('Escape'), ['.bell__popover', '.dtf-bell__popover']], ['notifications close, press outside', outside, outside, ['.bell__popover', '.dtf-bell__popover']],
    ['account menu opens', click('.account-button__inner'), click('.dtf-account__button'), ['.account-button__menu', '.dtf-account__menu']], ['account menu closes, Esc', key('Escape'), key('Escape'), ['.account-button__menu', '.dtf-account__menu']], ['account menu closes, press outside', outside, outside, ['.account-button__menu', '.dtf-account__menu']]], true),
  G(1440, '/', 'screens--scr-6', [['editor opens', click('.header__right .button--type-secondary'), load, ['.modal-fullpage', '.dtf-editor-layer']], ['editor closes, button', click('.modal-fullpage__controls > :last-child'), click('.dtf-editor__controls > :last-child'), ['.modal-fullpage', '.dtf-editor-layer']]], true),
];
const wanted = (g) => !ONLY || g.rows.some((x) => ONLY.includes(x[0]));
const t0 = Date.now(), out = {}, server = await serve(), a = await open(), b = GROUPS.some((g) => g.signed && wanted(g)) ? await signedIn() : null;
await a.ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await a.ctx.addInitScript(WATCH); await b?.ctx.addInitScript(WATCH);
const drive = async (g, side) => { const live = side === 'live', page = await (live && g.signed ? b : a).ctx.newPage(); page.setDefaultTimeout(6000); let broken;
  try { if (live) { await (g.signed ? b.go(page, g.url, g.w) : visit(page, g.url, g.w)); await setMode(page, 'light'); }
    else { await page.setViewportSize(VIEW[g.w]); await page.mouse.move(2, 500); await page.goto(`${server.base}/iframe.html?id=${g.story}&viewMode=story&globals=theme:classic;mode:light`); await page.waitForSelector('#storybook-root > *', { state: 'attached' }); await page.waitForTimeout(700); } } catch (e) { broken = e.message.split('\n')[0]; }
  for (const [name, l, bu, sel] of g.rows) { const f = live ? l : bu, r = {}; if (!f || (ONLY && !g.rows.some((x) => ONLY.includes(x[0])))) continue; (out[name] ??= {})[side] = r;
    try { if (broken) throw new Error(broken); const undo = await f(page); r.list = await page.evaluate(() => window.__motion.list); if (sel) r.there = await page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden'), sel[live ? 0 : 1]); await undo?.(); await page.waitForTimeout(100); } catch (e) { r.error = e.message.split('\n')[0]; if (/crash|closed/.test(r.error)) broken = r.error; } }
  await page.close().catch(() => {}); };
const lane = async (list) => { for (let j; (j = list.shift());) await drive(...j); };
const lo = GROUPS.filter((g) => !g.signed && wanted(g)).map((g) => [g, 'live']), si = GROUPS.filter((g) => g.signed && wanted(g)).map((g) => [g, 'live']), bl = GROUPS.filter(wanted).map((g) => [g, 'build']);
await Promise.all([lane(lo), lane(lo), lane(si), lane(bl)]);
await b?.save(); await a.browser.close(); await b?.browser.close(); server.close();
fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), requestsStopped: account.stopped, actions: out }, null, 1));
const line = (m) => `${m.kind.replace('CSS', '')} ${m.name} ${m.duration}ms${m.delay ? '+' + m.delay : ''} ${m.easing} ${m.iterations !== 1 ? 'x' + m.iterations : ''}`;
for (const n of GROUPS.flatMap((g) => g.rows.map((r) => r[0]))) { console.log(`\n# ${n}`); for (const s of ['live', 'build']) { const r = out[n]?.[s]; if (!r) continue; const g = {}; for (const m of r.list ?? []) if (!/loader-pulse|sb-rotate|os-scrollbar/.test(m.name + m.on)) (g[line(m)] ??= []).push((m.pseudo ? m.pseudo + ' ' : '') + m.on.slice(0, 48)); console.log(`  ${s}${r.there === undefined ? '' : r.there ? ' (on the page after)' : ' (gone after)'}${r.error ? ' ERROR ' + r.error : ''}`); for (const [k, o] of Object.entries(g).slice(0, 12)) console.log(`    ${k} [${o.length}] ${o[0]}`); } }
console.log({ seconds: Math.round((Date.now() - t0) / 1000), stopped: account.stopped });
