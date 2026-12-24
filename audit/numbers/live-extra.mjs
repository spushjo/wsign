// Second, short live pass for states the first pass could not reach. Same rules, same browser build.
import fs from 'node:fs'; import path from 'node:path';
import { open, visit, INPAGE, Store, act, unact, HERE } from './lib.mjs'; import { CONDS } from './plan.mjs';
const f = path.join(HERE, 'raw-live.json'), raw = JSON.parse(fs.readFileSync(f)); const store = new Store(); raw.styles.forEach((v) => store.put(v));
const { browser, ctx } = await open(); if (browser.version() !== raw.browser) throw new Error('browser differs'); const page = await ctx.newPage(); page.setDefaultTimeout(5000);
const todo = (v) => raw.jobs.filter((j) => j.view === v && !j.live);
const go = async (url) => { const r = await visit(page, url); await page.evaluate(INPAGE); raw.pages.push({ url, final: page.url(), ...r, viewport: [1440, 900], at: new Date().toISOString() }); };
async function take(list, rootSel) { for (const j of list) { try { const [m, sys] = CONDS[j.cond]; await page.emulateMedia({ colorScheme: sys }); await page.evaluate((m) => { document.documentElement.dataset.colorMode = m; }, m); await page.waitForTimeout(60);
  const root = await page.$(rootSel || j.root); if (!root) { j.error = 'not on the page'; continue; }
  if (j.act) { const el = await root.$(j.parts.find((p) => p[0] === j.on)[1]); if (!el) { j.error = `part "${j.on}" not on the page`; continue; } await act(page, el, j.act); }
  const r = await root.evaluate((e, l) => ({ els: window.__audit.parts(e, l), ctx: window.__audit.context(e) }), j.parts); j.context = r.ctx; j.live = store.pack(r.els); delete j.error; if (j.act) await unact(page, j.act); } catch (e) { j.error = e.message.split('\n')[0]; } } }
const step = async (n, fn) => { try { await fn(); console.log('ok', n); } catch (e) { if (e.blockedSite) { console.log('SITE BLOCKED THE AUDIT', e.message); process.exit(3); } console.log('fail', n, e.message.split('\n')[0]); } };
if (!process.argv.includes('--repost')) {
await go('https://dtf.ru/'); let hold = false; const held = []; await page.route('**/*', (r) => (hold && /xhr|fetch/.test(r.request().resourceType()) ? held.push(r) : r.fallback()));
await step('empty', async () => { await page.click('.quick-search-button'); await page.waitForSelector('.quick-search input'); await page.waitForTimeout(500); await take(todo('searchEmpty')); });
await step('loading', async () => { hold = true; await page.focus('.quick-search input'); await page.keyboard.type('sony', { delay: 40 }); await page.waitForSelector('.quick-search .spinner'); await page.waitForTimeout(300); await take(todo('searchLoading')); }); hold = false; for (const r of held.splice(0)) await r.fallback().catch(() => {});
await step('results', async () => { await page.waitForSelector('.quick-search .context-list-option__details'); await page.waitForTimeout(700); await take(todo('searchResults')); });
await step('none', async () => { await page.focus('.quick-search input'); await page.keyboard.press('Control+A'); await page.keyboard.type('qzxwvjkq', { delay: 40 }); await page.waitForTimeout(2500); await take(todo('searchNone')); });
await step('media comment', async () => { await go('https://dtf.ru/gameindustry/5492728-sony-uregulirovala-spor-s-naughty-cat'); await page.evaluate(() => document.querySelector('.comments')?.scrollIntoView()); await page.waitForTimeout(1200); await take(raw.jobs.filter((j) => j.id.startsWith('comment--with-media') && !j.live)); });
}
await step('repost', async () => { const plan = (await import('./plan.mjs')).resolve('post-card--repost-default'); await go('https://dtf.ru/new'); for (let i = 0; i < 10 && !(await page.$(plan.root)); i++) { await page.mouse.move(700, 600); await page.mouse.wheel(0, 2500); await page.waitForTimeout(500); }
  const l = raw.jobs.filter((j) => j.id === plan.id && !j.live); l.forEach((j) => Object.assign(j, { view: plan.view, root: plan.root, parts: plan.parts })); await take(l); });
raw.props ??= await page.evaluate(() => window.__audit.props()); raw.styles = store.styles; fs.writeFileSync(f, JSON.stringify(raw)); await browser.close();
console.log({ live: raw.jobs.filter((j) => j.live).length, failed: raw.jobs.filter((j) => j.kind !== 'nm' && !j.live).map((j) => `${j.id}@${j.cond}: ${j.error}`) });
