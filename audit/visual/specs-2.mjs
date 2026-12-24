// Second set: signed-in parts, pressed states and motion. Same kinds of pair as specs.mjs.
// do: [live, build, afterwards]: a movement, stopped on both sides `at` that many milliseconds after it starts.
import { clock, pointer } from './lib.mjs';

const t = (id, mode, extra) => ({ kind: 'twin', id, mode, w: 1440, ...extra });
const r = (id, mode, view, live, extra) => ({ kind: 'real', id, mode, w: 1440, view, live, ...extra });
const s = (id, w, mode, view, live, build, extra) => ({ kind: 'screen', id, mode, w, view, live, build, ...extra });
const IN = (j) => ({ ...j, signed: true });

// ---- movements
const middle = (p, sel, root) => p.evaluate(([s, root]) => { const e = [...document.querySelectorAll(s)].find((x) => (!root || root.contains(x) || root === x) && x.getBoundingClientRect().width); if (!e) throw new Error(`no ${s}`); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, [sel, root]);
/** Something that must be over before the part that is stopped begins. */
const before = async (p, f) => { const was = await p.evaluate(() => { const w = window.__hold.at; window.__hold.at = null; return w; }); await clock(p, 1); await f(); await p.waitForTimeout(450); await clock(p, 0.02); await p.evaluate((w) => { for (const a of document.getAnimations()) try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch {} window.__hold.at = w; }, was); };
const tap = async (p, sel, root) => { await p.mouse.move(...await middle(p, sel, root)); await pointer(p, 'down'); await pointer(p, 'up'); };
const down = (sel) => async (p, root) => { const at = await middle(p, sel ?? '*', root); await before(p, () => p.mouse.move(...at)); await pointer(p, 'down'); };
const press = (live, build) => [down(live), down(build), async (p) => { await p.mouse.move(2, 2); await p.mouse.up(); await p.waitForTimeout(200); }]; // let go outside the element: no click
/** Starts an element's own CSS animation again. motion.mjs shows that a real opening runs the same one. */
const again = (sels, must) => async (p) => { const n = await p.evaluate((l) => { let n = 0; for (const x of l) { const e = document.querySelector(x); if (!e) throw new Error(`no ${x}`); e.style.animation = 'none'; e.getBoundingClientRect(); e.style.removeProperty('animation'); n += e.getAnimations().length; } return n; }, sels); if (must && n < sels.length) throw new Error(`${n} animations for ${sels}`); };
const replay = (live, build) => [again(live, true), again(build)];
const loop = { do: [async () => {}, async () => {}], loop: true };
const away = async (p) => { await p.mouse.move(8, 450); await pointer(p, 'down'); await pointer(p, 'up'); };
const opens = (l, b) => [l, b].map((sel) => async (p) => { await before(p, () => away(p)); await tap(p, sel); });
const closes = (l) => [async (p) => { await away(p); }, async (p) => { await away(p); }, async (p) => { await tap(p, l); await p.waitForTimeout(500); }];
const folds = [async (p) => tap(p, '.aside--left button[aria-expanded]'), async (p) => tap(p, '.dtf-sidebar button[aria-expanded]')];
const unfolds = folds.map((f) => async (p) => { await before(p, () => f(p)); await f(p); });
const PF = '.plus__promocode', PB = '.dtf-plus__promocode', BF = '.modal-window__back', BB = '.dtf-modal__back';

const CARD = '.content.content--short', IMAGE = `${CARD}:has(.block-media .andropov-image):not(:has(video,.gallery))`;
const NAV = '.aside--left a[href="/new"]', WIN = ['.modal-window', '.dtf-modal__window'], REACTION = '.reactions-row__variable .reaction-item:not([data-hidden="true"])', ADD = '.reactions-row > :last-child .reaction-item:last-child';
const BACK = '.bar--top .button--type-transparent', SORT = ['.navbar:has(.tabs) .navbar__right', '.dtf-navbar:has(.dtf-tabs) .dtf-navbar__right'];
const BELL = { clip: ['.bell__popover', '.dtf-bell__popover'] }, MENU = { clip: ['.account-button__menu', '.dtf-account__menu'] };
const PHOTO = '.user-card .andropov-media,.dtf-user-card .dtf-media{visibility:hidden!important}'; // loads again at every opening
const EDITOR = ['.modal-fullpage', '.dtf-editor-layer'], INNER = { alone: true, clip: ['.modal-fullpage__inner', '.dtf-editor'], tall: 420, raw: true };
const FOOT = '.content-footer > button.content-footer__item', BFOOT = '.dtf-post-footer > button.dtf-post-footer__item';
const TABS = ['.navbar:has(.tabs)', '.dtf-navbar:has(.dtf-tabs)'];

const SIGNED = [
  r('header--signed-in-default', 'light', 'in-home', '.bar--top'), r('header--signed-in-account-hover', 'dark', 'in-home', '.bar--top', { act: 'hover', on: ['.account-button__inner', '.dtf-account__button'] }), r('header--signed-in-bell-hover', 'light', 'in-home', '.bar--top', { act: 'hover', on: ['.bell__button', '.dtf-bell__button'] }),
  r('header--signed-in-write-hover', 'dark', 'in-home', '.bar--top', { act: 'hover', on: ['.header__right .button--type-secondary', '.dtf-header__right .dtf-button_secondary'] }), r('header--signed-in-search-hover', 'light', 'in-home', '.bar--top', { act: 'hover', on: ['.quick-search-button', '.dtf-search-button'] }),
  r('sidebar-navigation--signed-in-default', 'dark', 'in-home', '.aside--left'), r('post-card--image-signed-in-default', 'light', 'in-home', IMAGE, { pick: 0 }), s('post-card--image-bookmarked-default', 1440, 'dark', 'in-marked', `.content ${FOOT}`, BFOOT, { alone: true }),
  r('header--signed-in-notifications-empty-open', 'light', 'in-bell', '.bell', BELL), r('header--signed-in-account-menu-open', 'light', 'in-menu', '.account-button', MENU), r('header--signed-in-account-menu-item-hover', 'dark', 'in-menu', '.account-button', { ...MENU, act: 'hover', on: ['.account-menu > :nth-child(1) a, .account-menu > :nth-child(1) button', '.dtf-account__sections .dtf-nav-item'] }),
  r('subsite-card--subscribed-default', 'light', 'in-subs', '.subsite-card'), r('subsite-card--subscribed-notifications-on-default', 'dark', 'in-notify', '.subsite-card'),
  r('modal--steps-second-open', 'light', 'in-step2', '.modal-overlay', { fixed: true, clip: WIN }), r('modal--steps-second-back-hover', 'dark', 'in-step2', '.modal-overlay', { fixed: true, clip: WIN, act: 'hover', on: [BF, BB] }),
  r('tab-bar--signed-in-active-item-default', 'light', 'in-home390', '.tabbar', { w: 390 }), r('tab-bar--signed-in-active-item-default', 'dark', 'in-home768', '.tabbar', { w: 768 }),
  s('screens--scr-4', 768, 'light', 'in-home768', ...TABS, { dot: true }), s('screens--scr-4', 390, 'dark', 'in-home390', ...TABS, { dot: true }),
  s('screens--scr-6', 1440, 'light', 'in-editor', ...EDITOR, INNER), s('screens--scr-6', 768, 'light', 'in-editor768', ...EDITOR, INNER), s('screens--scr-6', 390, 'dark', 'in-editor390', ...EDITOR, INNER),
].map(IN);
const P = { act: 'press' };
const PRESSED = [
  ...[['size-m-type-primary', 'light'], ['size-l-type-secondary', 'dark'], ['size-s-type-minimal', 'light'], ['size-xl-type-negative', 'dark'], ['size-m-type-outline', 'light'], ['size-l-type-glass', 'dark']].map(([v, m]) => t(`button--${v}-pressed`, m)),
  t('icon-button--filled-pressed', 'light'), t('icon-button--default-pressed', 'dark'), t('link-button--default-pressed', 'light'), t('link-button--small-fancy-pressed', 'dark'),
  r('reaction-item--with-count-selected-pressed', 'light', 'feed', REACTION, { pick: 0, ...P, mark: 'reaction-item--active' }), // choosing one needs an account, so the live one gets the site's own class for it
  r('reaction-item--with-count-pressed', 'light', 'feed', REACTION, { pick: 0, ...P }), r('search--button-pressed', 'dark', 'top', '.quick-search-button', P), r('sidebar-navigation--item-pressed', 'light', 'top', NAV, P), r('sidebar-navigation--item-active-pressed', 'dark', 'top', '.aside--left .e2dEwfuq', P), r('sidebar-navigation--section-header-pressed', 'light', 'top', '.aside--left .MaoZbL6q', P),
  // while the circle spreads
  r('reaction-item--with-count-pressed', 'dark', 'feed', REACTION, { pick: 0, at: 150, do: press(REACTION, '.dtf-reaction'), veil: true }), r('reaction-item--add-pressed', 'dark', 'feed', ADD, { at: 150, veil: true, do: press(ADD, '.dtf-reaction') }), r('sidebar-navigation--item-pressed', 'dark', 'top', NAV, { at: 150, do: press(NAV, '.dtf-nav-item') }),
  r('header--signed-out-with-back-button-default', 'dark', 'subsite', '.bar--top', { at: 150, do: press(BACK, '.dtf-header__back'), clip: [BACK, '.dtf-header__back'] }), s('screens--scr-1', 768, 'dark', 'home768', ...SORT, { at: 150, do: press(`${SORT[0]} .icon-button`, `${SORT[1]} .dtf-icon-button`) }),
];
const bar = press('.tabbar__item:nth-child(2)', '.dtf-tab-bar__item:nth-child(2)');
const MOTION = [
  r('tab-bar--active-item-default', 'light', 'home390', '.tabbar', { w: 390, at: 60, do: bar }), r('tab-bar--active-item-default', 'dark', 'home390', '.tabbar', { w: 390, at: 170, do: bar }),
  r('modal--default-open', 'light', 'stats', '.modal-overlay', { fixed: true, clip: WIN, at: 60, do: replay(['.modal-overlay', '.modal-window'], ['.dtf-modal', '.dtf-modal__window']) }), r('modal--default-open', 'dark', 'stats390', '.modal-overlay', { w: 390, fixed: true, clip: WIN, at: 60, do: replay(['.modal-overlay', '.modal-window'], ['.dtf-modal', '.dtf-modal__window']) }),
  r('popover-menu--with-selected-item-open', 'dark', 'sort', '.popover', { at: 40, do: replay(['.popover__surface'], ['.dtf-popover__surface']) }), r('search--open-empty-default', 'light', 'searchEmpty', '.quick-search', { clip: ['.quick-search__container', '.dtf-search__container'], at: 80, do: replay(['.quick-search__underlay'], ['.dtf-search__underlay']) }),
  r('sidebar-navigation--signed-out-default', 'light', 'top', '.aside--left', { tall: 480, at: 50, do: [...folds, folds[0]] }), r('sidebar-navigation--signed-out-default', 'dark', 'top', '.aside--left', { tall: 480, at: 50, do: unfolds }),
  s('sidebar-navigation--signed-out-default', 1440, 'light', 'top', '.aside--left a:has(.HxI9YlyL)', '.dtf-sidebar a:has(.dtf-nav-item__note_shining)', { at: 900, ...loop }), t('skeleton--content-default', 'dark', { at: 500, ...loop }), t('button--size-m-type-primary-loading-default', 'light', { at: 125, ...loop }),
  ...[r('modal--steps-first-open', 'light', 'in-step1', '.modal-overlay', { fixed: true, raw: true, clip: WIN, at: 100, do: [(p) => p.click(PF), (p) => p.click(PB), async (p) => { await p.click(BF); await p.waitForTimeout(700); }] }),
    s('post-card--image-bookmarked-default', 1440, 'light', 'in-marked', `.content ${FOOT}`, BFOOT, { alone: true, at: 160, do: replay(['[data-shot-card] svg:nth-child(2)'], [`${BFOOT} svg:nth-child(2)`]) }),
    r('header--signed-in-notifications-empty-open', 'dark', 'in-bell', '.bell', { ...BELL, at: 40, do: opens('.bell__button', '.dtf-bell__button') }), r('header--signed-in-account-menu-open', 'light', 'in-menu', '.account-button', { ...MENU, hide: PHOTO, at: 40, do: opens('.account-button__inner', '.dtf-account__button') }),
    r('header--signed-in-account-menu-open', 'dark', 'in-menu', '.account-button', { ...MENU, hide: PHOTO, at: 15, do: closes('.account-button__inner') }),
    s('screens--scr-6', 1440, 'dark', 'in-editor', ...EDITOR, { ...INNER, at: 60, do: replay(['.modal-fullpage', '.modal-fullpage__inner'], ['.dtf-editor-layer', '.dtf-editor']) })].map(IN),
];
export const REAL = [...SIGNED, ...PRESSED, ...MOTION];

export const SAME = [
  t('button--size-m-type-secondary-pressed', 'dark'), t('icon-button--glass-pressed', 'light'), t('link-button--small-pressed', 'light'), r('nav', 'light', 'top', NAV, P),
  r('reaction', 'light', 'feed', REACTION, { pick: 1, at: 150, veil: true, do: press(REACTION, '') }), r('tab bar', 'light', 'home390', '.tabbar', { w: 390, at: 100, do: bar }),
  ...[r('account menu', 'light', 'in-menu', '.account-button', MENU), r('subscribed', 'dark', 'in-subs', '.subsite-card'), r('tabs', 'light', 'in-home390', TABS[0], { w: 390 }), r('editor', 'dark', 'in-editor768', EDITOR[0], { w: 768, clip: INNER.clip, tall: 420 })].map(IN),
];
export const PLANTED = [
  t('button--size-m-type-positive-pressed', 'light', { change: { sel: '', add: { 'padding-left': 1, 'padding-right': 1 } } }), t('button--size-l-type-minimal-pressed', 'dark', { change: { sel: '', set: { 'font-weight': '+' } } }),
  t('icon-button--filled-pressed', 'dark', { change: { sel: '', set: { 'border-radius': '8px' } } }), t('link-button--default-pressed', 'dark', { change: { sel: '', grey: 24 } }),
  r('reaction', 'dark', 'feed', REACTION, { pick: 1, at: 150, veil: true, do: press(REACTION, ''), change: { later: 60 } }), r('modal', 'light', 'stats', '.modal-overlay', { clip: WIN, at: 60, do: replay(['.modal-overlay', '.modal-window'], []), change: { later: 15 } }),
  ...[r('bell', 'light', 'in-bell', '.bell', { ...BELL, change: { sel: '.notifications__placeholder > :nth-child(1)', grey: 28 } }), r('account menu', 'dark', 'in-menu', '.account-button', { ...MENU, change: { sel: '.user-card', add: { 'padding-top': 1 } } }),
    r('tabs', 'dark', 'in-home768', TABS[0], { w: 768, change: { sel: '.tabs__tab:nth-child(2)', set: { 'font-weight': '+' } } }), r('subscribed', 'light', 'in-subs', '.subsite-card', { change: { sel: '.subsite-header-controls__inner > :nth-child(1)', set: { 'border-radius': '10px' } } })].map(IN),
];

// ---- live pages. Lanes named in-* are signed in and run one after another.
const answer = (hooks) => { let set = null; hooks.push(async (route, q, u) => { const f = q.method() === 'GET' && u.hostname === 'api.dtf.ru' && set?.[u.pathname.split('/').slice(2).join('/')]; if (!f) return false; const res = await route.fetch(), j = await res.json(); f(j); await route.fulfill({ response: res, json: j }); return true; }); return (x) => { set = x; }; };
const GAMES = 64953, subscribed = (bell) => ({ 'subsite/subscriptionsIds': (j) => { j.result.ids.push(GAMES); }, subsite: (j) => { j.result.isSubscribed = true; j.result.isSubscribedToNewPosts = bell; } });
const favorite = (j) => { for (const i of j.result?.items || []) if (i.data) i.data.isFavorited = true; };
const editor = (live) => async () => { await live.waitForSelector('.editor-tool-input'); await live.waitForTimeout(700); };
export const LANES = {
  'in-main': async ({ go, view, live, wheel, top, esc }) => { await go('/'); await view('in-home', async () => { await wheel(3); await top(); });
    await view('in-bell', async () => { await top(); await tap(live, '.bell__button'); await live.waitForSelector('.notifications__placeholder'); await live.waitForFunction(() => [...document.querySelectorAll('.bell__popover img')].some((i) => i.complete && i.naturalWidth)).catch(() => {}); await live.waitForTimeout(400); }); await esc();
    await view('in-menu', async () => { await tap(live, '.account-button__inner'); await live.waitForSelector('.account-button__menu .andropov-media[data-loaded="true"]'); await live.waitForTimeout(400); }); },
  'in-states': async ({ go, view, live, hooks, wheel, top }) => { const set = answer(hooks); set({ feed: favorite, timeline: favorite }); await go('/'); await view('in-marked', async () => { await wheel(3); await top(); });
    set(subscribed(false)); await go('/games'); await view('in-subs'); set(subscribed(true)); await go('/games'); await view('in-notify'); set(null); },
  'in-modals': async ({ go, view, live }) => { await go('/?modal=plus'); await view('in-step1', async () => { await live.waitForSelector(PF); await live.waitForTimeout(800); }); await view('in-step2', async () => { await live.click(PF); await live.waitForSelector('.plus-promocode'); await live.waitForTimeout(800); }); await go('/?modal=editor'); await view('in-editor', editor(live)); },
  'in-small': async ({ go, view, live }) => { await go('/', 390); await view('in-home390'); await go('/', 768); await view('in-home768'); await go('/?modal=editor', 768); await view('in-editor768', editor(live)); await go('/?modal=editor', 390); await view('in-editor390', editor(live)); },
  'twins-light': async ({ go, view, bare }) => { await go('/'); await bare(); await view('twins-light'); }, 'twins-dark': async ({ go, view, bare }) => { await go('/'); await bare(); await view('twins-dark'); },
  top: async ({ go, view, live, top, wheel, click }) => { await go('/'); await view('top', async () => { await wheel(1); await top(); }); await view('sort', async () => { await click('.feed-sorting .dropdown__label'); await live.waitForSelector('.popover'); await live.waitForTimeout(400); }); },
  feed: async ({ go, view, live, wheel, top, click }) => { await go('/'); await view('feed', async () => { await wheel(4); await top(); }); await view('stats', async () => { await click('.content-stats-item'); await live.waitForSelector('.modal-window'); await live.waitForTimeout(1200); }); },
  search: async ({ go, view, live, click }) => { await go('/games'); await view('subsite'); await view('searchEmpty', async () => { await click('.quick-search-button'); await live.waitForSelector('.quick-search'); await live.waitForTimeout(500); }); },
  phone: async ({ go, view, live, click }) => { await go('/', 390); await view('home390'); await view('stats390', async () => { await click('.content-stats-item'); await live.waitForSelector('.modal-window'); await live.waitForTimeout(1200); }); await go('/', 768); await view('home768'); },
};
