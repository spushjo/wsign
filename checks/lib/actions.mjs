// What the build does after an action, against what the site did (baseline/motion/actions.json): what moves, what opens and
// what stays. Each movement is compared by duration, delay, easing and keyframes, however it was made.
import fs from 'node:fs';
import path from 'node:path';
import { appeared, finishMoves } from '../../capture/lib/motion.mjs';
import { BASELINE, LIMITS, MODES, screenStoryId, storyId } from '../config.mjs';
import { loadRecord, outerHtml } from './baseline.mjs';
import { openStory } from './page.mjs';

let recorded;
export const siteAction = (id, width) => { recorded ??= JSON.parse(fs.readFileSync(path.join(BASELINE, 'motion', 'actions.json'), 'utf8').replaceAll('\u00a0', ' ')).actions; // window.__inView gives plain spaces too
  const a = recorded[id]?.[width]; if (!a) throw new Error(`baseline/motion/actions.json has no "${id}" at ${width}`); return a; };

// ---------------------------------------------------------------- movements
const signature = ({ property, ms, delay, times, direction, frames }) => JSON.stringify([property, ms, delay, times, direction, frames]);
export const inWords = (m) => `${m.property} ${m.frames.map((f) => f[1]).join(' to ')} in ${m.ms} ms${m.delay ? ` after ${m.delay} ms` : ''}, ${m.frames[0][2]}`;
/** Every movement of the site must be there. `placed`: on the same element too. */
export function compareMoves(want, got, { placed = false, what = 'movement' } = {}) {
  const out = []; const seen = new Set();
  for (const w of want) {
    const where = placed ? w.on : ''; const key = where + signature(w);
    if (seen.has(key)) continue; seen.add(key);
    const here = got.filter((g) => !placed || g.on === w.on);
    if (here.some((g) => signature(g) === signature(w))) continue;
    const like = here.filter((g) => g.property === w.property && g.frames.at(-1)[1] === w.frames.at(-1)[1])[0] ?? (placed ? here.find((g) => g.property === w.property) : null);
    out.push({ element: w.on ?? '', what, expected: inWords(w), actual: like ? inWords(like) : 'nothing moves' });
  }
  return out;
}

// Which recorded press shows the ripple and the bounce of which story. The ripple follows from the element's own size.
const PRESSED = {
  'tab-bar/active-item/item-pressed': 'tab bar item, pressed', 'icon-button/on-site_feed-sorting/pressed': 'feed sorting icon, pressed',
  'sidebar-navigation/item/pressed': 'sidebar item, pressed', 'sidebar-navigation/item_active/pressed': 'sidebar item, pressed',
  'reaction-item/with-count/pressed': 'reaction, pressed', 'reaction-item/with-count_selected/pressed': 'reaction, pressed', 'reaction-item/add/pressed': 'add a reaction, pressed',
};
/** What a press starts. Called with the button still down; the page has noted every movement since. */
export async function pressMotion(page, { id, width, mode, target, root = '[data-capture-root]' }) {
  const name = PRESSED[id] ?? id;
  const site = PRESSED[id] || id === 'header back button, pressed' ? siteAction(name, name.startsWith('reaction') || name.startsWith('add') ? 1440 : width) : null;
  const want = site ? { ...site, ripples: site.ripples[mode] } : { moves: [], ripples: [] };
  const read = async () => { const [moves, ripples, box] = await page.evaluate(([r, t]) => { const e = t === ':root' ? document.querySelector(r) : document.querySelector(r).querySelector(`:scope${t.slice(5)}`); const b = e.getBoundingClientRect(); return [window.__takeMoves([r]), window.__ripples(), [b.width, b.height]]; }, [root, target]); return { moves, ripples, box }; };
  const check = ({ moves, ripples, box }) => {
    const out = compareMoves(want.moves, moves, { placed: true });
    if (ripples.length !== want.ripples.length) out.push({ element: target, what: 'ripple', expected: want.ripples.length ? 'one' : 'none', actual: ripples.length ? String(ripples.length) : 'none' });
    else if (ripples.length) {
      const size = Math.round((want.ripples[0].size[0] / Math.max(...want.element)) * Math.max(...box)); // the site: twice the longer side
      for (const k of [0, 1]) if (Math.abs(ripples[0].size[k] - size) > 1) out.push({ element: target, what: `ripple ${k ? 'height' : 'width'}, on an element of ${box.map((n) => Math.round(n)).join(' x ')} px`, expected: size, actual: ripples[0].size[k] });
      const flat = (r) => JSON.stringify(r.tracks.map((t) => (t.property === 'transform' ? { ...t, frames: t.frames.map(([o, v, e]) => [o, v.replace(/(-?[\d.]+),(-?[\d.]+)\)$/, '-half,-half)'), e]) } : t)));
      if (flat(ripples[0]) !== flat(want.ripples[0])) out.push({ element: target, what: 'ripple movement', expected: want.ripples[0].tracks.map(inWords).join('; '), actual: ripples[0].tracks.map(inWords).join('; ') });
    }
    return out;
  };
  let failures;
  for (const t = Date.now(); ;) { failures = check(await read()); if (!failures.length || Date.now() - t > 500) return failures; await page.waitForTimeout(40); }
}

// ---------------------------------------------------------------- actions
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** What a story's page offers an action. */
function tools(env, ctx) {
  const { page } = env;
  const cdp = ctx.cdp;
  const until = async (ok, ms = 1500) => { for (const t = Date.now(); ;) { if (await ok()) return true; if (Date.now() - t > ms) return false; await pause(40); } };
  /** From rest, does something, and gives it time to start everything the site starts. Movements run at a fifth of their speed, so a busy computer can't miss one. */
  const doing = async (act, expected = [], placed = false) => {
    await finishMoves(page);
    const before = await page.evaluate(() => { window.__clearMoves(); return window.__inView(); });
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.2 });
    await act();
    let moves = [];
    await until(async () => { moves = await page.evaluate(() => window.__takeMoves(['#storybook-root > *', 'body'])); return expected.length && !compareMoves(expected, moves, { placed }).length; }, expected.length ? 900 : 300);
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
    await finishMoves(page); await pause(250); await finishMoves(page); // an element taken away by a timer
    const after = await page.evaluate(() => window.__inView());
    return { moves, before, after, appears: appeared(before, after), goes: appeared(after, before) };
  };
  const inView = () => page.evaluate(() => window.__inView());
  const locate = async (selector, record) => { // the site's selector in the recording, then the same place here
    const { found: [paths] } = await ctx.parse(env, outerHtml(record, loadRecord(record), ctx.width, 'light'), [selector]);
    if (!paths?.length) throw new Error(`${record} has no ${selector}`);
    return paths.map((p) => page.locator(p === ':root' ? '#storybook-root > *' : `#storybook-root > * ${p.slice(5)}`));
  };
  const button = (text) => page.locator('button').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) }).first();
  const withIcon = (name) => page.locator(`button:has(use[href$="#sprite-${name}"]), button:has(use[*|href$="#sprite-${name}"])`).first();
  return { page, until, doing, inView, locate, button, withIcon };
}
const fail = (what, expected, actual, element) => ({ ...(element && { element }), what, expected, actual });
const words = (list) => list.filter((x) => !x.startsWith('icon '));
const hasAll = (list, some) => appeared(list, some).length === 0;

/** A menu: what it opens, that Esc leaves it, that a click elsewhere closes it, and both movements. */
async function menuAction(t, { open, site, texts, exact, tick }) {
  const out = [];
  if (!(await open.count())) return [fail('button that opens the menu', 'present', 'missing')];
  await open.scrollIntoViewIfNeeded({ timeout: 3000 });
  await finishMoves(t.page);
  const o = await t.doing(() => open.click({ timeout: 3000 }), site.opens.moves);
  const got = words(o.appears);
  if (!hasAll(got, texts)) return [fail('menu after a click', texts.join(', '), got.length ? got.join(', ').slice(0, 300) : 'nothing opens')];
  if (exact && got.join('|') !== texts.join('|')) out.push(fail('options', texts.join(', '), got.join(', ')));
  if (tick) { const at = o.appears.findIndex((x) => x.startsWith('icon ')); const marked = at < 0 ? 'none' : o.appears[at - 1]; if (marked !== tick) out.push(fail('option with the tick', tick, marked)); }
  out.push(...compareMoves(site.opens.moves, o.moves, { what: 'movement, opening' }));
  const open_ = async () => hasAll(words(appeared(o.before, await t.inView())), texts);
  await t.page.keyboard.press('Escape'); await pause(400); await finishMoves(t.page);
  if (!(await open_())) { out.push(fail('menu after Esc', site.esc, 'closes')); await open.click({ timeout: 3000 }); await finishMoves(t.page); await pause(250); }
  const c = await t.doing(() => t.page.mouse.click(2, 450), site.outside.moves);
  if (!(await t.until(async () => !(await open_())))) out.push(fail('menu after a click elsewhere', site.outside.result, 'stays open'));
  out.push(...compareMoves(site.outside.moves, c.moves, { what: 'movement, closing' }));
  return out;
}
const textsOf = async (env, ctx, record, selector) => { const html = outerHtml(record, loadRecord(record), 1440, 'light'); const tree = await ctx.parse(env, html, [selector]); const root = tree.found[0][0]; return tree.elements.filter((e) => e.path === root || e.path.startsWith(`${root} >`)).map((e) => e.text).filter(Boolean); };
const headerMenu = (name, button, record, list) => async (t, env, ctx) => menuAction(t, { open: (await t.locate(button, 'header/signed-in/default'))[0], site: siteAction(name, 1440), texts: await textsOf(env, ctx, record, list) });
/** «23 декабря» on the recorded screens: the first option is the day itself, as on the button. */
const screenMenu = (name, how, first) => async (t, env, ctx) => { const site = siteAction(name, ctx.width); const day = (x) => (first && x === site.opens.texts[0] ? first : x); return menuAction(t, { open: how.icon ? t.withIcon(how.icon) : t.button(how.text), site, texts: site.opens.texts.map(day), exact: true, tick: day(site.opens.selected[0]) }); };

/** How long a scroll bar stays after the pointer's last move. The best of three, because a busy computer only adds time. */
async function barAction(t, name, record, at, width) {
  const site = siteAction(name, width).hiddenAfterMs; const want = Math.min(...site);
  const [bar] = await t.locate('.os-scrollbar-vertical', record);
  const got = [];
  for (let i = 0; i < 3; i++) {
    await t.page.mouse.move(at[0] + i, at[1] + 6 * i, { steps: 3 });
    got.push(await bar.evaluate(async (e) => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(performance.now()))); const o = () => +getComputedStyle(e).opacity;
      const t0 = await frame(); while (o() < 1) if ((await frame()) - t0 > 900) return null;
      const last = window.__lastMove; let now = t0; while (o() === 1) { now = await frame(); if (now - t0 > 4000) return Infinity; } return Math.round(now - last);
    }));
    if (got.at(-1) === null) return [fail('scroll bar while the pointer moves', 'shows', 'stays hidden')];
  }
  const best = Math.min(...got);
  return Math.abs(best - want) <= LIMITS.barDelayMs ? [] : [fail('scroll bar after the pointer\'s last move', `hides after ${want} ms, ${LIMITS.barDelayMs} ms either way`, best === Infinity ? 'stays' : `hides after ${best} ms`)];
}
const count = (row, n) => row.evaluateAll((list, n) => { const e = list[n]; return e ? +[...e.querySelectorAll(':scope > span > span')].map((d) => d.firstElementChild?.textContent ?? d.textContent).join('') : null; }, n);

// group: the component it counts for. record or screen: the story. Widths are those the site was recorded at.
export const ACTIONS = [
  { group: 'header', name: 'back button, pressed', record: 'header/signed-out_with-back-button/default', widths: [1440], async run(t, env, ctx) {
    const [b] = await t.locate('.header__back-button', this.record);
    await finishMoves(t.page); await b.hover(); await t.page.evaluate(() => window.__clearMoves()); await t.page.mouse.down();
    const { found: [[target]] } = await ctx.parse(env, outerHtml(this.record, loadRecord(this.record), ctx.width, 'light'), ['.header__back-button']);
    const out = await pressMotion(t.page, { id: 'header back button, pressed', width: 1440, mode: ctx.mode, target, root: '#storybook-root > *' });
    await t.page.mouse.move(2, 400); await t.page.mouse.up(); return out;
  } },
  { group: 'header', name: 'notifications', record: 'header/signed-in/default', widths: [1440], run: headerMenu('notifications, menu', '.bell__button', 'header/signed-in_notifications-empty/open', '.bell__popover') },
  { group: 'header', name: 'account menu', record: 'header/signed-in/default', widths: [1440], run: headerMenu('account menu, menu', '.account-button__inner', 'header/signed-in_account-menu/open', '.account-button__menu') },
  { group: 'sidebar-navigation', name: 'a section folds and unfolds', record: 'sidebar-navigation/signed-out/default', widths: [1440], async run(t) {
    const site = siteAction('sidebar section, folding', 1440); const out = [];
    const [head] = await t.locate('button[aria-expanded]', this.record);
    const links = await textsOfNext(head);
    const strip = (list) => list.map(({ on, ...m }) => m);
    const shown = async () => words(await t.inView()).filter((x) => links.includes(x)).length;
    const before = await shown();
    const fold = await t.doing(() => head.click(), site.fold);
    if (await shown()) out.push(fail('links after folding', 'gone', `${await shown()} of ${before} in view`));
    out.push(...compareMoves(strip(site.fold), fold.moves, { what: 'movement, folding' }));
    const unfold = await t.doing(() => head.click(), site.unfold);
    if ((await shown()) !== before) out.push(fail('links after unfolding', before, await shown()));
    return [...out, ...compareMoves(strip(site.unfold), unfold.moves, { what: 'movement, unfolding' })];
  } },
  { group: 'sidebar-navigation', name: 'scroll bar', record: 'sidebar-navigation/signed-out/default', widths: [1440], async run(t) { const b = await t.page.locator('#storybook-root > *').boundingBox(); return barAction(t, 'scroll bar of the sidebar', this.record, [b.x + b.width / 2, 400], 1440); } },
  { group: 'popover-menu', name: 'an option is chosen', record: 'popover-menu/with-icons/open', widths: [1440], async run(t) {
    const site = siteAction('menu option, chosen', 1440);
    const [option] = await t.locate('div.context-list-option', this.record);
    return compareMoves(site.moves.map(({ on, ...m }) => m), (await t.doing(() => option.click(), site.moves)).moves);
  } },
  { group: 'modal', name: 'Esc and a click outside', record: 'modal/default/open', widths: [1440], async run(t) {
    const site = siteAction('modal, closing', 1440); const out = [];
    const title = words(await t.inView());
    const open = async () => hasAll(await t.inView(), title);
    await t.page.keyboard.press('Escape'); await pause(400); await finishMoves(t.page);
    if (!(await open())) return [fail('modal after Esc', site.esc, 'closes')];
    const c = await t.doing(() => t.page.mouse.click(4, 450));
    if (await open()) out.push(fail('modal after a click outside', site.outside.result, 'stays open'));
    for (const m of c.moves) if (m.property === 'opacity' || m.property === 'transform') out.push(fail('movement, closing', 'none', inWords(m)));
    return out;
  } },
  { group: 'modal', name: 'the yearly plan', record: 'modal/steps_first/open', widths: [1440], async run(t) {
    const site = siteAction('plan, chosen', 1440);
    const [year] = await t.locate('.promotable-option', this.record); const at = words(await t.inView()).includes(site.month);
    await year.click(); await pause(200); const now = words(await t.inView());
    return [...(at ? [] : [fail('button before choosing', site.month, 'missing')]), ...(now.includes(site.year) ? [] : [fail('button after choosing the year', site.year, now.find((x) => /^Купить/.test(x)) ?? 'missing')])];
  } },
  { group: 'modal', name: 'scroll bar', record: 'modal/steps_first/open', widths: [1440], run(t) { return barAction(t, 'scroll bar of the modal', this.record, [720, 350], 1440); } },
  { group: 'subsite-card', name: 'subscribing and unsubscribing', record: 'subsite-card/not-subscribed/default', widths: [1440], async run(t) {
    const site = siteAction('subscription', 1440); const out = [];
    const controls = async () => (await t.locate('.subsite-header-controls__inner', this.record))[0].locator('button').evaluateAll((l) => l.filter((e) => e.checkVisibility()).map((e) => e.textContent.trim() || `icon ${(e.querySelector('use')?.getAttribute('href') ?? e.querySelector('use')?.getAttribute('xlink:href') ?? '').split('#sprite-')[1]}`));
    const same = async (what, want) => { let got; const ok = await t.until(async () => (got = await controls()).join() === want.join(), 1000); if (!ok) out.push(fail(what, want.join(', '), got.join(', '))); return ok; };
    const all = async () => (await t.locate('.subsite-header-controls__inner', this.record))[0].locator('button');
    if (!(await same('buttons at first', site.notSubscribed))) return out;
    await (await all()).first().click();
    if (!(await same('buttons after «Подписаться»', site.subscribed))) return out;
    const { appears } = await t.doing(async () => (await all()).last().click());
    if (words(appears).join() !== site.menuWhenSubscribed.join()) { out.push(fail('menu of the last button, subscribed', site.menuWhenSubscribed.join(', '), words(appears).join(', ') || 'nothing opens')); return out; }
    await t.page.getByText('Отписаться', { exact: true }).last().click();
    await same('buttons after «Отписаться»', site.afterUnsubscribing);
    return out;
  } },
  { group: 'reaction-item', name: 'one reaction per reader', record: 'reaction-item/row/default', widths: [1440], async run(t) {
    const { steps } = siteAction('reactions, one per reader', 1440); const out = [];
    const items = t.page.locator('#storybook-root > * > div:nth-child(1) > div'); const start = [await count(items, 0), await count(items, 1)]; const want = [...start];
    for (const { click, change } of steps.slice(1)) {
      change.forEach((c, i) => { want[i] += c; });
      await items.nth(click).click(); await pause(150); await finishMoves(t.page);
      let got; await t.until(async () => (got = [await count(items, 0), await count(items, 1)]).join() === want.join(), 700);
      if (got.join() !== want.join()) { out.push(fail(`counts after a click on reaction ${click + 1}`, `${want.join(' and ')} (from ${start.join(' and ')})`, got.join(' and '))); break; }
    }
    return out;
  } },
  { group: 'reaction-item', name: 'the last of its kind is taken back', record: 'reaction-item/row_own-is-last/default', widths: [1440], async run(t) {
    const site = siteAction('reaction, down to 0', 1440); const items = t.page.locator('#storybook-root > * > div:nth-child(1) > div');
    const shown = () => items.evaluateAll((l) => l.filter((e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && e.getBoundingClientRect().width).length);
    const before = await shown(); if (before !== site.before) return [fail('reactions at first', site.before, before)];
    await items.nth(1).click();
    return (await t.until(async () => { await finishMoves(t.page); return (await shown()) === site.after; }, 1000)) ? [] : [fail('reactions after taking it back', site.after, await shown())];
  } },
  ...['SCR-1', 'SCR-4'].flatMap((screen) => [
    { group: 'screens', name: 'period of the feed', screen, widths: [1440], run: screenMenu('feed period, menu', { text: '23 декабря' }, '23 декабря') },
    { group: 'screens', name: 'sorting of the feed', screen, widths: [768, 390], run: screenMenu('feed sorting icon, menu', { icon: 'sort' }, '23 декабря') },
  ]),
  { group: 'screens', name: 'sorting of the comments', screen: 'SCR-2', widths: [1440, 768, 390], run: screenMenu('comment sorting, menu', { text: 'Популярные' }) },
  { group: 'screens', name: 'sorting of the topic', screen: 'SCR-3', widths: [1440], run: screenMenu('topic sorting icon, menu', { icon: 'sort' }) },
  { group: 'screens', name: 'the editor opens', screen: 'SCR-6', widths: [1440, 768, 390], opening: true, async run(t, env, ctx) {
    const site = siteAction('editor, opening', ctx.width); let out;
    await t.until(async () => { const got = await t.page.evaluate(() => window.__takeMoves(['body'])); out = compareMoves(site.moves.map(({ on, ...m }) => ({ ...m, on: on === ':root' ? 'the layer' : 'the window' })), got); return !out.length; }, 1000);
    return out;
  } },
];
const textsOfNext = (head) => head.evaluate((e) => [...(e.parentElement.querySelectorAll('a'))].flatMap((a) => [...a.querySelectorAll('*')].map((x) => [...x.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').replace(/\s+/g, ' ').trim())).filter(Boolean));

export async function actionJob(env, { index, width, theme, parse }) {
  const a = ACTIONS[index]; const results = [];
  const story = a.screen ? screenStoryId(a.screen) : storyId(...a.record.split('/'));
  const cdp = (env.cdp ??= await env.page.context().newCDPSession(env.page).then(async (c) => { await c.send('Animation.enable'); return c; }));
  for (const mode of MODES) {
    const failures = [];
    const add = () => results.push({ group: a.group, check: 'behaviour', where: { action: a.name, ...(a.screen && { screen: a.screen }), theme, mode, width, story }, failures });
    if (!env.stories?.has(story)) { failures.push(fail('story', story, env.stories ? 'missing from index.json' : 'the build has no index.json')); add(); continue; }
    try {
      if (a.opening) await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.2 });
      const error = await openStory(env, story, { theme, mode, width, still: !a.opening });
      if (error) failures.push(fail('story', 'the component', error));
      else {
        await env.page.evaluate(() => addEventListener('pointermove', () => { window.__lastMove = performance.now(); }, true));
        failures.push(...await a.run(tools(env, { cdp, width, mode, parse }), env, { cdp, width, mode, parse }));
        failures.push(...env.log.problems.map((p) => ({ ...p })));
      }
    } catch (e) { failures.push(fail('action', 'can be done', e.message.split('\n').slice(0, 2).join(' '))); }
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
    await env.page.mouse.up().catch(() => {});
    add();
  }
  return results;
}
