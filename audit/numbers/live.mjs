// Live side. One page at a time, two seconds between loads, signed out. Saves raw values only.
import fs from 'node:fs'; import path from 'node:path';
import { open, visit, blocked, serve, storyIds, INPAGE, Store, act, unact, THEMES, HERE } from './lib.mjs'; import { build, CONDS } from './plan.mjs';
const { browser, ctx } = await open(); const store = new Store(); const notes = [];
let info = {}; { const s = await serve(), p = await ctx.newPage(); await p.goto(`${s.base}/iframe.html?id=reaction-item--with-count-default&viewMode=story`); await p.waitForSelector('#storybook-root > *'); info.count = await p.evaluate(() => [...document.querySelectorAll('.dtf-counter__value')].map((e) => e.textContent).join('')); await p.close(); s.close(); }
const { jobs } = build(storyIds(), info); jobs.forEach((j, i) => { j.i = i; });
const page = await ctx.newPage(); const css = new Set(), pages = [];
const cond = async (c) => { const [m, sys] = CONDS[c]; await page.emulateMedia({ colorScheme: sys }); await page.evaluate((m) => { document.documentElement.dataset.theme = 'classic'; document.documentElement.dataset.colorMode = m; }, m); await page.waitForTimeout(60); };
const go = async (url, vp = [1440, 900]) => { await page.setViewportSize({ width: vp[0], height: vp[1] }); const r = await visit(page, url); await page.evaluate(INPAGE); (await page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href))).forEach((h) => css.add(h)); pages.push({ url, final: page.url(), ...r, viewport: vp, at: new Date().toISOString() }); };
const byCond = (list) => Object.keys(CONDS).map((c) => [c, list.filter((j) => j.cond === c)]).filter(([, l]) => l.length);
async function view(name) { const list = jobs.filter((j) => j.view === name).sort((a, b) => (a.act === 'press') - (b.act === 'press'));
  for (const [c, l] of byCond(list)) { await cond(c); for (const j of l) { try { const root = await page.$(j.root); if (!root) { j.error = 'not on the page'; continue; }
    if (j.act) { const sel = j.parts.find((p) => p[0] === j.on)?.[1]; const el = sel ? await root.$(sel) : root; if (!el) { j.error = `part "${j.on}" not on the page`; continue; } await el.scrollIntoViewIfNeeded({ timeout: 3000 }); await act(page, el, j.act); }
    const r = await root.evaluate((e, l) => ({ els: window.__audit.parts(e, l), ctx: window.__audit.context(e) }), j.parts); j.context = r.ctx; j.live = store.pack(r.els); if (j.act) await unact(page, j.act); } catch (e) { j.error = e.message.split('\n')[0]; } } } }
const step = async (name, f) => { try { await f(); await view(name); } catch (e) { if (e.blockedSite) throw e; notes.push(`${name}: ${e.message.split('\n')[0]}`); jobs.filter((j) => j.view === name && !j.live).forEach((j) => { j.error ??= 'page state could not be reached: ' + e.message.split('\n')[0]; }); } };
const click = (s) => page.click(s, { timeout: 4000 }); const esc = async () => { await page.keyboard.press('Escape'); await page.mouse.click(8, 450); await page.waitForTimeout(400); };
const out = { startedAt: new Date().toISOString(), browser: browser.version(), themes: THEMES };
try {
  await go('https://dtf.ru/');
  out.tokenNames = await page.evaluate(() => window.__audit.names()); out.tokens = {};
  for (const t of THEMES) { out.tokens[t] = {}; for (const c of Object.keys(CONDS)) { const [m, sys] = CONDS[c]; await page.emulateMedia({ colorScheme: sys }); out.tokens[t][c] = await page.evaluate(([t, m, n]) => { const d = document.documentElement.dataset; d.theme = t; d.colorMode = m; return window.__audit.tokens(n); }, [t, m, out.tokenNames]); } }
  // twins: live markup in an empty host at the end of <body>
  for (const [c, l] of byCond(jobs.filter((j) => j.kind === 'twin'))) { await cond(c);
    const still = l.filter((j) => !j.act); const res = await page.evaluate((list) => list.map((h) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:40px;top:120px;width:400px;z-index:2147483647'; d.innerHTML = h; document.body.append(d); const r = window.__audit.tree(d.querySelector('[data-audit-root]') || d.firstElementChild); d.remove(); return r; }), still.map((j) => j.html)); still.forEach((j, k) => { j.live = store.pack(res[k]); });
    for (const j of l.filter((x) => x.act)) { await page.evaluate((h) => { const d = document.createElement('div'); d.id = 'audit-host'; d.style.cssText = 'position:fixed;left:40px;top:120px;width:400px;z-index:2147483647'; d.innerHTML = h; document.body.append(d); }, j.html);
      const root = await page.evaluateHandle(() => { const h = document.querySelector('#audit-host'); return h.querySelector('[data-audit-root]') || h.firstElementChild; }); const el = j.onLive ? await page.$('#audit-host ' + j.onLive) : root.asElement();
      await act(page, el, j.act, () => page.evaluate(() => { const b = document.createElement('button'); b.id = 'audit-before'; document.querySelector('#audit-host').before(b); b.focus(); })); j.focused = j.act === 'focus' ? await page.evaluate(() => document.querySelector('#audit-host').contains(document.activeElement)) : undefined;
      j.live = store.pack(await root.evaluate((e) => window.__audit.tree(e))); await unact(page, j.act); await page.evaluate(() => { document.querySelector('#audit-host').remove(); document.querySelector('#audit-before')?.remove(); }); } }
  await step('home', async () => {});
  await step('preview', async () => { await page.evaluate(() => scrollTo(0, 0)); await page.hover('.content .author__name'); await page.waitForSelector('.subsite-card--preview', { timeout: 5000 }); await page.waitForTimeout(500); }); await page.mouse.move(8, 450); await page.waitForTimeout(500);
  await step('sort', async () => { await click('.feed-sorting .dropdown__label'); await page.waitForSelector('.popover', { timeout: 4000 }); await page.waitForTimeout(400); }); await esc();
  await step('share', async () => { await click('.content-footer__share button'); await page.waitForSelector('.popover', { timeout: 4000 }); await page.waitForTimeout(400); }); await esc();
  await step('stats', async () => { await click('.content-stats-item'); await page.waitForSelector('.modal-window', { timeout: 5000 }); await page.waitForTimeout(700); }); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  await step('homeExpanded', async () => { await page.evaluate(() => scrollTo(0, 0)); const b = page.locator('.aside--left button._1jPJHnAB'); for (let i = await b.count(); i-- > 0;) await b.nth(i).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(500); });
  await step('homeDown', async () => { await page.mouse.move(700, 600); for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(60); } await page.waitForTimeout(500); });
  await step('homeUp', async () => { await page.mouse.move(700, 600); await page.mouse.wheel(0, -300); await page.waitForTimeout(500); });
  let hold = false; const held = []; await page.route('**/*', (r) => (hold && /xhr|fetch/.test(r.request().resourceType()) ? held.push(r) : r.fallback()));
  const type = async (t) => { await page.keyboard.type(t, { delay: 40 }); };
  await step('searchEmpty', async () => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await click('.quick-search-button'); await page.waitForSelector('.quick-search', { timeout: 4000 }); await page.waitForTimeout(400); });
  await step('searchLoading', async () => { hold = true; await type('sony'); await page.waitForSelector('.quick-search .spinner', { timeout: 5000 }); await page.waitForTimeout(300); }); hold = false; for (const r of held.splice(0)) await r.fallback().catch(() => {});
  await step('searchResults', async () => { await page.waitForSelector('.quick-search .context-list-option__label', { timeout: 8000 }); await page.waitForTimeout(900); });
  await step('searchNone', async () => { await page.focus('.quick-search input'); await page.keyboard.press('Control+A'); await type('qzxwvjkq'); await page.waitForTimeout(2500); });
  await go('https://dtf.ru/games'); await step('subsite', async () => {});
  const post = 'https://dtf.ru/cinema/5492426-oboroten-roberta-eggersa'; await go(post); await page.evaluate(() => document.querySelector('.comments')?.scrollIntoView()); await page.waitForTimeout(1200);
  await step('post', async () => {});
  await step('postExpanded', async () => { await page.locator('.comment-tree-item--root .comment-tree-item__expand').first().click({ timeout: 4000 }); await page.waitForSelector('.comment-tree-item:not(.comment-tree-item--root)', { timeout: 6000 }); await page.waitForTimeout(700); });
  await go('https://dtf.ru/?modal=plus'); await step('plus', async () => { await page.waitForSelector('.modal-window', { timeout: 6000 }); await page.waitForTimeout(500); });
  await go('https://dtf.ru/', [390, 844]); await step('home390', async () => {});
  await go('https://dtf.ru/games', [390, 844]); await step('subsite390', async () => {});
} catch (e) { out.stopped = e.message; console.log('STOPPED', e.message); if (e.blockedSite) console.log('SITE BLOCKED THE AUDIT'); }
out.props = await page.evaluate(() => window.__audit?.props()).catch(() => null); out.stylesheets = [...css]; out.pages = pages; out.notes = notes; out.blockedHosts = Object.fromEntries(blocked); out.info = info; out.finishedAt = new Date().toISOString();
fs.writeFileSync(path.join(HERE, 'raw-live.json'), JSON.stringify({ ...out, jobs, styles: store.styles })); await browser.close();
const n = (f) => jobs.filter(f).length; console.log({ jobs: jobs.length, live: n((j) => j.live), nm: n((j) => j.kind === 'nm'), failed: n((j) => j.kind !== 'nm' && !j.live), notes, tokens: out.tokenNames?.length, css: [...css].map((c) => c.split('/').pop()) }); console.log([...new Set(jobs.filter((j) => j.error).map((j) => `${j.id}@${j.cond}: ${j.error}`))].join('\n'));
