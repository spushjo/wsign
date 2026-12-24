// Behaviour of every component (BEH-1), one test per behaviour in SPEC.md section 5. Usage: npm run test:behaviour [-- CMP-11]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const server = await createServer({ configFile: false, root: here, publicDir: path.join(here, '../public'), logLevel: 'error', server: { port: 0, fs: { allow: [path.join(here, '../../..')] } }, optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime'] } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chromium' });
const tests = [];
const test = (id, what, demo, run, width = 1440) => tests.push({ id, what, demo, run, width });
const same = (actual, expected, what) => { if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); };
const said = (p) => p.evaluate(() => window.said);
const outside = (p) => p.click('#outside');
/** Waits until `count` elements are left: menus and sections go when their movement ends. */
const left = (p, selector, count) => p.waitForFunction(([s, n]) => document.querySelectorAll(s).length === n, [selector, count], { timeout: 2000 }).catch(() => { throw new Error(`${selector}: ${count} expected`); });
const moving = (p) => p.evaluate(() => document.getAnimations().map((a) => a.animationName).filter(Boolean));
const address = (p) => new URL(p.url()).searchParams.get('modal');
/** The page follows links only after the test has seen where they lead. */
const leadsTo = async (p, link) => { const to = await p.locator(link).first().getAttribute('href'); if (!to) throw new Error(`${link} has no address`); await p.evaluate(() => document.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); window.said.push(a.getAttribute('href')); } })); await p.locator(link).first().click(); same(await said(p), [to], 'followed'); };

for (const [id, demo] of [['CMP-01', 'button'], ['CMP-02', 'icon-button']]) {
  test(id, 'click; disabled blocks click', demo, async (p) => { const b = p.locator('#root button'); await b.nth(0).click(); await b.nth(1).click({ force: true }); same(await said(p), ['on'], 'clicks'); });
}
test('CMP-03', 'renders a link', 'link-button', async (p) => { await p.click('a.dtf-link-button'); same(new URL(p.url()).hash, '#there', 'address'); });
test('CMP-04', 'accepts input', 'field', async (p) => { await p.click('.dtf-field'); await p.keyboard.type('игра'); same(await p.inputValue('input'), 'игра', 'value'); });
test('CMP-05', 'accepts input', 'textarea', async (p) => { await p.click('textarea'); await p.keyboard.type('игра'); same(await p.inputValue('textarea'), 'игра', 'value'); });
test('CMP-05', 'grows with the text and shrinks back', 'textarea', async (p) => {
  const height = () => p.locator('textarea').evaluate((e) => e.offsetHeight); const before = await height();
  await p.fill('textarea', 'а\n'.repeat(12)); const after = await height(); await p.fill('textarea', '');
  if (!(after > before)) throw new Error(`height stayed ${before}`); same(await height(), before, 'height without text');
});
test('CMP-06', 'opens, selects, closes', 'select', async (p) => {
  await p.click('.dtf-field'); await p.getByText('Сначала старые').click(); same(await said(p), ['old'], 'value'); same(await p.locator('.dtf-popover').count(), 0, 'lists after choosing'); same(await p.locator('.dtf-select__value').textContent(), 'Сначала старые', 'shown');
  await p.click('.dtf-field'); same(await p.locator('.dtf-popover').count(), 1, 'lists after opening'); await outside(p); same(await p.locator('.dtf-popover').count(), 0, 'lists after a click outside');
});
test('CMP-07', 'toggles', 'checkbox', async (p) => { const on = () => p.locator('input').isChecked(); await p.click('label'); same(await on(), true, 'on'); await p.click('label'); same(await on(), false, 'off'); });
test('CMP-08', 'one choice per group', 'radio', async (p) => { const on = () => p.locator('input').evaluateAll((all) => all.map((e) => e.checked)); await p.locator('label').nth(0).click(); same(await on(), [true, false], 'first'); await p.locator('label').nth(1).click(); same(await on(), [false, true], 'second'); });
test('CMP-10', 'opens; Esc leaves it open; closes on outside click, with a movement', 'dropdown', async (p) => {
  const lists = () => p.locator('.dtf-popover').count(); await p.click('.dtf-dropdown__label'); same(await lists(), 1, 'menus after opening'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); same(await lists(), 1, 'menus after Esc');
  await outside(p); same((await moving(p)).includes('dtf-toggle-leave'), true, 'closing moves'); await left(p, '.dtf-popover', 0);
  await p.click('.dtf-dropdown__label'); await p.getByText('Неделя').click(); same(await said(p), ['Неделя'], 'chosen'); await left(p, '.dtf-popover', 0);
});
test('CMP-10', 'the button closes the menu, and opens it again while it is still closing', 'dropdown', async (p) => {
  await p.click('.dtf-dropdown__label'); await p.click('.dtf-dropdown__label'); await left(p, '.dtf-popover', 0);
  await p.evaluate(() => { const b = document.querySelector('.dtf-dropdown__label'); b.click(); setTimeout(() => b.click(), 60); setTimeout(() => b.click(), 100); }); await p.waitForTimeout(600); same(await p.locator('.dtf-popover').count(), 1, 'menus');
});
test('CMP-10', 'with reduced motion the menu goes at once', 'dropdown', async (p) => { await p.emulateMedia({ reducedMotion: 'reduce' }); await p.click('.dtf-dropdown__label'); await outside(p); same(await p.locator('.dtf-popover').count(), 0, 'menus'); });
test('CMP-10', 'an option gives way each time it is chosen', 'menu', async (p) => { for (const n of [1, 2]) { await p.getByText('Сегодня').click(); same((await moving(p)).includes('dtf-menu-item-press'), true, `press ${n}`); await p.waitForTimeout(300); } });
test('CMP-11', 'opens and closes', 'modal', async (p) => {
  const open = () => p.locator('.dtf-modal').count(); same(await open(), 0, 'at first'); await p.click('#show'); same(await open(), 1, 'opened'); await p.click('.dtf-modal__close'); same(await open(), 0, 'after the cross');
  await p.click('#show'); await p.mouse.click(5, 5); same(await open(), 0, 'after a click on the overlay'); await p.click('#show'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); same(await open(), 1, 'after Esc');
});
const next = async (p) => { await p.getByText('У меня есть промокод').click(); await p.waitForFunction(() => location.search.includes('promocode')); };
const state = async (p) => { await p.waitForFunction(() => !document.documentElement.dataset.modalTransition); return { address: address(p), back: await p.locator('.dtf-modal__back').count(), open: await p.locator('.dtf-modal').count() }; };
const plus = 'demo=steps&modal=plus';
test('CMP-11', 'steps: forward, the back button, the browser\'s Back, closing (baseline/motion/modal-steps)', plus, async (p) => {
  same(await state(p), { address: 'plus', back: 0, open: 1 }, 'open the address');
  await next(p); same(await state(p), { address: 'plus/promocode', back: 1, open: 1 }, 'next step');
  await p.click('.dtf-modal__back'); await p.waitForFunction(() => !location.search.includes('promocode')); same(await state(p), { address: 'plus', back: 0, open: 1 }, 'back button');
  await next(p); await state(p); await p.goBack(); await p.waitForFunction(() => !location.search.includes('promocode')); same(await state(p), { address: 'plus', back: 1, open: 1 }, 'the browser\'s Back');
  same(await p.evaluate(() => window.slides), ['forward', 'back', 'forward', 'back'], 'slides');
  await next(p); await state(p); await p.click('.dtf-modal__close'); same(await state(p), { address: null, back: 0, open: 0 }, 'close');
});
test('CMP-11', 'steps: Back right after opening, and the second address opened directly', plus, async (p) => {
  await next(p); await state(p); await p.goBack(); await p.waitForFunction(() => !location.search.includes('promocode')); same(await state(p), { address: 'plus', back: 1, open: 1 }, 'the browser\'s Back');
  await p.goto(`${base}?demo=steps&modal=plus/promocode`); await p.waitForSelector('.dtf-modal'); same(await state(p), { address: 'plus/promocode', back: 0, open: 1 }, 'opened directly');
});
test('CMP-12', 'appears and dismisses', 'alert', async (p) => { const n = () => p.locator('.dtf-alert').count(); await p.click('#show'); same(await n(), 1, 'shown'); await p.click('.dtf-alert__close'); same(await n(), 0, 'dismissed'); });
test('CMP-13', 'animates as on the site', 'skeleton', async (p) => same(await p.evaluate(() => document.getAnimations().map((a) => { const t = a.effect.getTiming(); return [t.duration, t.iterations === Infinity, t.direction, a.effect.getKeyframes().map((k) => k.opacity).length]; })), [[1000, true, 'alternate', 2]], 'animation'));
test('CMP-14', 'links', 'author', (p) => leadsTo(p, 'a.dtf-author__name'));
test('CMP-15', 'toggles; count updates', 'reactions', async (p) => {
  const first = () => p.locator('.dtf-reaction').first().evaluate((e) => [e.classList.contains('dtf-reaction_active'), [...e.querySelectorAll('.dtf-counter__value')].map((d) => d.textContent).join('')]);
  const [, count] = await first(); await p.locator('.dtf-reaction').first().click(); same(await first(), [true, String(Number(count) + 1)], 'chosen'); await p.locator('.dtf-reaction').first().click(); same(await first(), [false, count], 'taken back');
});
test('CMP-15', 'one reaction per reader; one that falls to 0 disappears', 'reactions', async (p) => {
  const row = () => p.locator('.dtf-reactions__line .dtf-reaction').evaluateAll((all) => all.slice(0, 2).map((e) => [e.classList.contains('dtf-reaction_active'), Number([...e.querySelectorAll('.dtf-counter__value')].map((d) => d.textContent).join(''))]));
  const [[, a], [, b]] = await row(); const at = (n) => p.locator('.dtf-reaction').nth(n).click();
  await at(0); await at(1); same(await row(), [[false, a], [true, b + 1]], 'after choosing the second'); await at(1); same(await row(), [[false, a], [false, b]], 'after taking it back');
});
test('CMP-15', 'the only reaction of its kind goes when it is taken back', 'last-reaction', async (p) => { const n = () => p.locator('.dtf-reactions__line .dtf-reaction').count(); same(await n(), 2, 'at first'); await p.locator('.dtf-reaction').nth(1).click(); same(await n(), 1, 'after'); });
test('CMP-16', 'links', 'post', (p) => leadsTo(p, '.dtf-post-title a'));
test('CMP-16', 'bookmark and reactions toggle', 'post', async (p) => {
  const b = p.getByTitle('Добавить в закладки'); const on = () => b.evaluate((e) => e.classList.contains('dtf-footer-button_active')); await b.click(); same(await on(), true, 'bookmarked'); await b.click(); same(await on(), false, 'bookmark removed');
  await p.locator('.dtf-reaction').first().click(); same(await p.locator('.dtf-reaction_active').count(), 1, 'reactions');
});
test('CMP-17', 'links', 'news', (p) => leadsTo(p, 'a.dtf-news__title'));
test('CMP-18', 'collapses and expands', 'comments', async (p) => {
  const n = () => p.locator('.dtf-comment').count(); const all = await n(); const button = p.locator('.dtf-comment__replies').first();
  await button.click(); same(await n(), all - 2, 'collapsed'); same(await button.textContent(), '2 ответа', 'label'); await button.click(); same(await n(), all, 'expanded');
  await p.locator('.dtf-comment__branch').first().click({ force: true }); same(await n(), all - 2, 'collapsed by the line');
});
test('CMP-19', 'subscribes, then turns notifications on and off', 'subsite', async (p) => {
  await p.getByRole('button', { name: 'Подписаться' }).click(); same(await p.getByRole('button', { name: 'Подписаться' }).count(), 0, 'buttons to subscribe');
  const icon = () => p.locator('.dtf-subsite__buttons use').first().getAttribute('href').then((h) => h.split('sprite-')[1]); same(await icon(), 'bell_strike', 'icon'); await p.locator('.dtf-subsite__buttons button').first().click(); same(await icon(), 'bell', 'icon');
});
test('CMP-19', 'the menu unsubscribes', 'subsite', async (p) => {
  const dots = p.locator('.dtf-subsite__buttons button').last(); const options = () => p.locator('.dtf-menu-item').allTextContents(); const subscribe = p.getByRole('button', { name: 'Подписаться' });
  await dots.click(); same(await options(), ['Скрыть'], 'options, not subscribed'); await outside(p); await left(p, '.dtf-popover', 0);
  await subscribe.click(); await dots.click(); same(await options(), ['Отписаться', 'Скрыть'], 'options, subscribed'); await p.getByText('Отписаться').click(); same(await subscribe.count(), 1, 'buttons to subscribe'); await left(p, '.dtf-popover', 0);
});
test('CMP-20', 'menu opens and closes; the bar stays while the page scrolls', 'header', async (p) => {
  const n = () => p.locator('.dtf-account__menu').count(); await p.locator('.dtf-account__button').first().click(); same(await n(), 1, 'menus'); await outside(p); await left(p, '.dtf-account__menu', 0);
  await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(400); same(await p.locator('.dtf-bar_top').evaluate((e) => [e.getBoundingClientRect().top, scrollY]), [0, 1500], 'place');
});
test('CMP-21', 'links', 'sidebar', (p) => leadsTo(p, 'a.dtf-nav-item'));
test('CMP-21', 'sections expand', 'sidebar', async (p) => {
  const h = p.locator('.dtf-nav-header').first(); const height = () => p.locator('.dtf-scroll__view > *').first().evaluate((e) => e.scrollHeight); const before = await height();
  await h.click(); await p.waitForTimeout(500); const changed = await height(); if (changed === before) throw new Error('nothing changed'); await h.click(); await p.waitForTimeout(500); same(await height(), before, 'height');
});
test('CMP-21', 'a folded section is gone from the page', 'sidebar', async (p) => { const h = p.locator('.dtf-nav-header').first(); const all = await p.locator('.dtf-nav-list').count(); await h.click(); same((await moving(p)).includes('dtf-nav-fold'), true, 'folding moves'); await left(p, '.dtf-nav-list', all - 1); same(await h.getAttribute('aria-expanded'), 'false', 'aria-expanded'); await h.click(); await left(p, '.dtf-nav-list', all); });
test('CMP-22', 'bounces as soon as it is touched', 'tab-bar', async (p) => { await p.locator('.dtf-tab-bar__item').nth(1).hover(); await p.mouse.down(); const names = await moving(p); same(['dtf-tab-bar-bounce', 'dtf-tab-icon-bounce', 'dtf-ripple'].filter((n) => !names.includes(n)), [], 'movements that are missing'); await p.waitForTimeout(500); same((await moving(p)).length, 0, 'left over'); await p.mouse.up(); }, 390);
test('CMP-22', 'the ripple is gone as soon as it ends, also when it is cut short', 'tab-bar', async (p) => {
  const n = () => p.locator('.dtf-ripple__circle').count(); const ends = (how) => p.evaluate(async (how) => { const c = document.querySelector('.dtf-ripple__circle'); for (const a of c.getAnimations()) a[how](); await new Promise((r) => setTimeout(r)); return document.querySelectorAll('.dtf-ripple__circle').length; }, how);
  await p.locator('.dtf-tab-bar__item').nth(1).hover(); for (const how of ['finish', 'cancel']) { await p.mouse.down(); same(await n(), 1, 'circles while pressed'); same(await ends(how), 0, `circles after ${how}`); await p.mouse.up(); }
}, 390);
test('CMP-22', 'switches the active item', 'tab-bar', async (p) => { await p.locator('.dtf-tab-bar__item').nth(1).click(); same(await p.locator('.dtf-tab-bar__item').evaluateAll((all) => all.map((e) => e.classList.contains('dtf-tab-bar__item_active'))), [false, true], 'active'); }, 390);
const panel = (p) => p.locator('.dtf-search').count();
test('CMP-23', 'opens from the button and with Ctrl+K; closes on Esc and outside click', 'header', async (p) => {
  await p.locator('.dtf-search-button').click(); same(await panel(p), 1, 'opened by the button'); await p.keyboard.press('Escape'); same(await panel(p), 0, 'closed by Esc');
  await p.keyboard.press('Control+k'); same(await panel(p), 1, 'opened by Ctrl+K'); await p.mouse.click(200, 850); same(await panel(p), 0, 'closed by a click outside');
});
test('CMP-23', 'the cross clears the query; arrow keys move the selection', 'header', async (p) => {
  await p.keyboard.press('Control+k'); await p.keyboard.type('игр'); await p.waitForTimeout(600);
  const selected = () => p.locator('.dtf-search').evaluate((e) => [...e.querySelectorAll('.dtf-menu-item')].findIndex((i) => i.matches('[class*=_focused]'))); const first = await selected(); await p.keyboard.press('ArrowDown'); const second = await selected();
  if (second === first || second < 0) throw new Error(`the selection stayed at ${first}`); await p.keyboard.press('ArrowUp'); same(await selected(), first, 'after ArrowUp');
  await p.locator('.dtf-search .dtf-field__icon_clickable').click(); same(await p.inputValue('.dtf-search input'), '', 'query');
});
test('extra', 'the thumb of a scroll area follows the scrolling', 'scroll', async (p) => {
  const y = () => p.locator('.dtf-scroll__bar_y .dtf-scroll__thumb').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).f); same(await y(), 0, 'at the top');
  const room = await p.locator('.dtf-scroll__view').evaluate((v) => { v.scrollTop = 1e6; const t = document.querySelector('.dtf-scroll__bar_y .dtf-scroll__track'); return t.clientHeight - t.firstElementChild.offsetHeight; }); await p.waitForTimeout(100);
  if (Math.abs(await y() - room) > 0.5) throw new Error(`at the end: expected ${room}, got ${await y()}`);
});

const only = process.argv[2];
let failed = 0;
for (const t of tests) {
  if (only && t.id !== only) continue;
  const page = await browser.newPage({ viewport: { width: t.width, height: 900 } });
  page.setDefaultTimeout(5000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  try {
    await page.goto(`${base}?${t.demo.includes('=') ? t.demo : `demo=${t.demo}`}`); await page.waitForSelector('#root > *', { timeout: 20000 }); await page.waitForTimeout(150);
    await t.run(page); if (errors.length) throw new Error(errors[0]);
    console.log(`pass  ${t.id}  ${t.what}`);
  } catch (e) { failed += 1; console.log(`FAIL  ${t.id}  ${t.what}\n      ${e.message.split('\n').slice(0, 3).join(' ')}`); }
  await page.close();
}
await browser.close(); await server.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);
