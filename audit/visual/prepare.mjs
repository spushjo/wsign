// Makes the image pairs. node audit/visual/prepare.mjs --out <folder of pairs> --key <answer key, outside the project> --work <folder for logs> [--pad 16] [--spec specs-2.mjs]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { act, serve, unact } from '../numbers/lib.mjs';
import { resolve } from '../numbers/plan.mjs';
import { HOLD, INPAGE, VIEW, clock, hold, open, release, setMode, settle, visit } from './lib.mjs';
import { signedIn } from './signed.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = path.resolve(arg('out')), KEY = path.resolve(arg('key')), WORK = path.resolve(arg('work')), PAD = +arg('pad', 16), TALL = 800;
const { PLANTED, REAL, SAME, LANES } = await import(`./${arg('spec', 'specs.mjs')}`);
const ROOT = path.resolve(import.meta.dirname, '../..');
if (!path.relative(ROOT, KEY).startsWith('..') && !path.isAbsolute(path.relative(ROOT, KEY))) throw new Error('The key must be outside the project');
if (REAL.length !== 60 || SAME.length !== 10 || PLANTED.length !== 10) throw new Error(`Wrong counts: ${REAL.length}, ${SAME.length}, ${PLANTED.length}`);
const old = process.argv.includes('--resume') ? JSON.parse(fs.readFileSync(path.join(WORK, 'jobs.json'))).filter((j) => j.done && !j.error) : [], oldLog = old.length ? JSON.parse(fs.readFileSync(path.join(WORK, 'log.json'))) : { pages: [], log: [] }; // keep what is already photographed
for (const d of old.length ? [OUT] : [OUT, WORK]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }

const t0 = Date.now(), pages = oldLog.pages, redo = arg('redo', '').split(',').filter(Boolean).map(Number), log = oldLog.log.filter((l) => !redo.includes(l.n));
const jobs = [...REAL.map((j) => ({ ...j, set: 'real' })), ...SAME.map((j) => ({ ...j, set: 'same' })), ...PLANTED.map((j) => ({ ...j, set: 'planted' }))].map((j, n) => ({ n, ...j, view: j.view ?? `twins-${j.mode}` })).map((j) => { const o = old.find((o) => o.n === j.n && !redo.includes(j.n)); return o ? { ...o, kept: true } : j; });
const file = (j, side) => path.join(WORK, `${j.n}-${side}.png`);
const { browser, ctx } = await open();
// Signed-in lanes are named in-*. Their build side runs in the same browser, in a context without the session.
const inside = LANES && jobs.some((j) => j.signed && !j.kept) ? await signedIn() : null;
const insideBuild = inside && await inside.browser.newContext({ locale: 'ru-RU', timezoneId: 'Europe/Moscow', deviceScaleFactor: 2, viewport: VIEW[1440] });
for (const c of [ctx, inside?.ctx, insideBuild]) await c?.addInitScript(HOLD);
const server = await serve();

const openStory = async (p, j) => {
  await p.setViewportSize(VIEW[j.w]);
  await p.emulateMedia({ colorScheme: j.mode });
  await p.mouse.move(2, 2); await p.mouse.up(); // or a button still held from the last pair would swallow the next press
  await clock(p, 1);
  await p.goto(`${server.base}/iframe.html?id=${j.id}&viewMode=story&globals=theme:classic;mode:${j.mode}`);
  await p.waitForSelector('#storybook-root > *', { state: 'attached', timeout: 10000 });
  await p.addStyleTag({ content: '.dtf-gift{visibility:hidden!important}' }); // the site animates this icon by script: even two live photographs differ
  await p.evaluate(INPAGE);
};
const clipOf = (box, j) => { const v = VIEW[j.w], x = Math.max(0, Math.floor(box[0]) - PAD), y = Math.max(0, Math.floor(box[1]) - PAD); return { x, y, width: Math.min(v.width, Math.ceil(box[0] + box[2]) + PAD) - x, height: Math.min(v.height, Math.ceil(box[1] + Math.min(box[3], j.tall ?? TALL)) + (box[3] > (j.tall ?? TALL) ? 0 : PAD)) - y }; };
const moving = []; // photographs that never came to rest
const FIXED = /account-button|bell|modal-fullpage|bar--top|tabbar|aside--left|popular|modal-overlay|quick-search|popover|preview/; // elements that keep their place, or that scrolling would close
const shot = async (p, clip, f, held) => { // taken when two photographs in a row are the same, so late pictures are in
  let last = null;
  for (let i = 0; i < 6; i++) { if (!held) await settle(p); const now = await p.screenshot({ clip, caret: 'hide', animations: 'allow' }); if (last?.equals(now)) break; last = now; if (i === 5) moving.push(path.basename(f)); await p.waitForTimeout(250); }
  fs.writeFileSync(f, last);
};
const boxOf = (el, sel) => el.evaluate((e, s) => { const l = (s ? [...e.querySelectorAll(s)] : [e]).map((x) => x.getBoundingClientRect()).filter((b) => b.width && b.height); const x = Math.min(...l.map((b) => b.left)), y = Math.min(...l.map((b) => b.top)); return [x, y, Math.max(...l.map((b) => b.right)) - x, Math.max(...l.map((b) => b.bottom)) - y]; }, sel);

// ---- live side
/** Progress, so that --resume can go on after an interruption. A pair counts only when both sides exist. */
const save = () => {
fs.writeFileSync(path.join(WORK, 'log.json'), JSON.stringify({ pages, log: [...log].sort((a, b) => a.n - b.n), errors: jobs.filter((j) => j.error).map((j) => ({ n: j.n, id: j.id, view: j.view, error: j.error })) }, null, 1));
fs.writeFileSync(path.join(WORK, 'jobs.json'), JSON.stringify(jobs.map(({ content, context, ...j }) => ({ ...j, done: j.done && fs.existsSync(path.join(WORK, `${j.n}-other.png`)) }))));
};
const queue = []; let closed = false, stopped;
/** One live page with its own state. Lanes don't depend on each other. */
async function lane(name, run, views) {
const signed = name.startsWith('in-'), C = signed ? inside?.ctx : ctx;
if (!jobs.some((j) => views.includes(j.view) && !j.kept)) return;
const live = await C.newPage(), probe = await (signed ? insideBuild : ctx).newPage(); live.setDefaultTimeout(6000);
/** The live elements whose content fits the story's shape, in page order. */
async function fitting(j) {
  const all = await live.$$(j.live);
  if (!all.length) throw new Error(`nothing matches ${j.live}`);
  if (j.set !== 'real' || j.kind === 'screen' || j.pick === undefined) return all.filter((_, i) => j.pick !== undefined || i === 0);
  const data = []; for (const e of all.slice(0, 40)) data.push(await e.evaluate((x) => ({ h: x.getBoundingClientRect().height, o: window.__shot.read(x) })));
  await openStory(probe, j);
  const ok = await probe.evaluate((l) => { const root = document.querySelector('#storybook-root > *'); return l.map(({ h, o }) => { const m = window.__shot.write(root.cloneNode(true), o); return { h, n: m.length, dropped: (m.dropped ?? 0) + 9 * (m.emptyLayers ?? 0) + 3 * (m.icons?.length ?? 0), why: m[0] }; }); }, data);
  const good = all.filter((_, i) => ok[i] && !ok[i].n && ok[i].h > 0 && ok[i].h <= TALL).sort((a, b) => ok[all.indexOf(a)].dropped - ok[all.indexOf(b)].dropped);
  if (!good.length) throw new Error(`no live element has the story's shape: ${ok.slice(0, 9).map((o) => `${o.n} ${o.why}`).join(' | ')}`);
  return good;
}
const change = (el, c) => el.evaluate((root, c) => {
  for (const e of c.sel ? root.querySelectorAll(c.sel) : [root]) {
    const s = getComputedStyle(e), put = (k, v) => e.style.setProperty(k, v, 'important'); put('transition', 'none');
    for (const [k, v] of Object.entries(c.add ?? {})) put(k, `${parseFloat(s.getPropertyValue(k)) + v}px`);
    for (const [k, v] of Object.entries(c.set ?? {})) { const w = v === '+' ? { 400: '500', 500: '700', 700: '500' }[s.fontWeight] : v; put(k, w); if (c.also) root.querySelectorAll(c.also).forEach((x) => x.style.setProperty(k, w, 'important')); }
    if (c.grey) { const m = s.color.match(/[\d.]+/g).map(Number), sum = m[0] + m[1] + m[2], d = sum > 382 ? -c.grey : c.grey; put('color', `rgb(${m[0] + d}, ${m[1] + d}, ${m[2] + d})`); }
  }
}, c);

async function photograph(j) {
  if (j.view !== 'preview') await live.mouse.move(2, 2); // nothing under the pointer
  await setMode(live, j.mode);
  let el, host = null;
  if (j.kind === 'twin') {
    const p = resolve(j.id, { count: '199' }); if (p.kind !== 'twin') throw new Error('no live markup for this variant');
    j.act = p.act; j.comp = p.comp;
    await live.evaluate((h) => { const d = document.createElement('div'); d.id = 'shot-host'; d.style.cssText = 'position:fixed;left:40px;top:120px;width:400px;z-index:2147483647'; d.innerHTML = h; document.body.append(d); }, p.html.replaceAll('xlink:href="#sprite-', `xlink:href="${await live.evaluate(() => [...document.querySelectorAll('use')].map((u) => (u.getAttribute('xlink:href') || '').split('#')[0]).find((u) => /spritemap/.test(u)))}#sprite-`));
    host = true; el = (await live.evaluateHandle(() => { const h = document.querySelector('#shot-host'); return h.querySelector('[data-audit-root]') || h.firstElementChild; })).asElement();
  } else {
    const list = await fitting(j); el = list[Math.min(j.pick ?? 0, list.length - 1)];
    if (!FIXED.test(j.live) && (j.kind === 'screen' || /^(feed|fresh|post|replies)|390|768/.test(j.view) || await el.evaluate((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > innerHeight; }))) { await el.evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -140); }); await live.waitForTimeout(500); }
  }
  if (j.mark) await el.evaluate((e, c) => e.classList.add(c), j.mark);
  if (j.kind !== 'screen' || j.alone) await el.evaluate((e) => window.__shot.isolate(e));
  await settle(live);
  j.context = await el.evaluate((e) => window.__shot.context(e));
  j.box = await boxOf(el, j.clip?.[0]); j.rect = clipOf(j.box, j);
  if (j.set === 'real' && (j.kind !== 'screen' || j.alone)) { // what is behind the element
    await el.evaluate((e) => { e.style.setProperty('opacity', '0', 'important'); e.style.setProperty('transition', 'none', 'important'); }); await settle(live);
    await live.screenshot({ path: file(j, 'plate'), clip: j.rect }); await el.evaluate((e) => { e.style.removeProperty('opacity'); e.style.removeProperty('transition'); });
  }
  await el.evaluate((e) => { document.querySelectorAll('[data-shot-card]').forEach((x) => x.removeAttribute('data-shot-card')); e.setAttribute('data-shot-card', ''); });
  if (j.kind !== 'twin' && !j.raw) j.content = await el.evaluate((e) => window.__shot.read(e));
  if (j.act) await act(live, j.on ? await el.$(j.on[0]) : el, j.act, () => live.evaluate(() => { const b = document.createElement('button'); b.id = 'shot-before'; document.querySelector('#shot-host').before(b); b.focus(); }));
  if ((j.act || j.veil) && !/popover|preview/.test(j.live ?? '')) await live.addStyleTag({ content: '.popover{visibility:hidden!important}' }).then((h) => { j.veil = h; }); // a pop-up that hovering opens is not part of the element
  const move = async (at) => { await hold(live, at, j.loop); await j.do[0](live, el); await live.waitForTimeout(200); }; // the movement, stopped at one moment
  const still = async () => { await release(live); await j.do[2]?.(live, el); await live.waitForTimeout(250); };
  const veil = j.hide && await live.addStyleTag({ content: j.hide });
  if (j.do) await move(j.at);
  await shot(live, j.rect, file(j, 'live'), j.do);
  if (j.do) await still();
  if (j.set !== 'real') { // the second photograph of the live site
    await setMode(live, j.mode === 'dark' ? 'light' : 'dark'); await setMode(live, j.mode);
    if (j.change) await change(el, j.change);
    if (j.do) await move(j.at + (j.change?.later ?? 0));
    await shot(live, j.rect, file(j, 'other'), j.do); if (j.do) await still();
    if (j.change) await el.evaluate((r, c) => { for (const e of [r, ...r.querySelectorAll('*')]) for (const k of ['padding-left', 'padding-right', 'padding-top', 'font-weight', 'border-radius', 'color', 'transition']) if (e.style.getPropertyPriority(k)) e.style.removeProperty(k); }, 0);
  }
  await veil?.evaluate((e) => e.remove());
  if (j.act) await unact(live, j.act);
  if (j.mark) await el.evaluate((e, c) => e.classList.remove(c), j.mark);
  if (j.veil) { await j.veil.evaluate((e) => e.remove()); delete j.veil; }
  await live.evaluate(() => { window.__shot.restore(); document.querySelector('#shot-host')?.remove(); document.querySelector('#shot-before')?.remove(); });
  j.done = true;
}
async function view(name, reach) {
  const list = jobs.filter((j) => j.view === name && !j.kept); if (!list.length) return;
  try { await reach?.(); } catch (e) { list.forEach((j) => { j.error = `page state: ${e.message.split('\n')[0]}`; }); return; }
  for (const j of list) { try { await photograph(j); if (j.set === 'real') queue.push(j); } catch (e) { if (/STOP/.test(e.message)) throw e; j.error = `live: ${e.message.split('\n')[0]}`; await live.evaluate(() => { window.__hold.at = null; window.__shot.restore(); document.querySelector('#shot-host')?.remove(); }).catch(() => {}); } }
}
const go = async (url, w) => pages.push(await (signed ? inside.go(live, url, w) : visit(live, url, w)));
const click = (s) => live.locator(s).first().click();
const top = async () => { await live.evaluate(() => window.scrollTo(0, 0)); await live.waitForTimeout(400); };
const esc = async () => { await live.keyboard.press('Escape'); await live.mouse.click(8, 450); await live.waitForTimeout(400); };
const wheel = async (n) => { for (let i = 0; i < n; i++) { await live.mouse.move(live.viewportSize().width / 2, 600); await live.mouse.wheel(0, 1200); await live.waitForTimeout(300); } };
const bare = () => live.addStyleTag({ content: 'body > *:not(#shot-host):not(#shot-before){display:none!important}' }); // the page itself isn't in these pictures
const start = Date.now();
try { await run({ live, hooks: inside?.hooks, bare, go, view, click, top, esc, wheel }); } catch (e) { stopped = `${name}: ${e.message.split('\n')[0]}`; }
await live.close().catch(() => {}); await probe.close().catch(() => {}); save(); console.log(`lane ${name}: ${Math.round((Date.now() - start) / 1000)} s`);
}

// ---- build side, on three pages of the same browser
async function rebuild(p, j) {
  await openStory(p, j);
  let root;
  if (j.hide) await p.addStyleTag({ content: j.hide });
  if (j.dot) await p.addStyleTag({ content: '.dtf-tabs__dot{display:none!important}' }); // the dot means new posts: it comes and goes
  if (j.kind === 'screen') {
    root = await p.$(j.build); if (!root) throw new Error(`no ${j.build} in the story`);
    if (!FIXED.test(j.live)) { await root.evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -140); }); await p.waitForTimeout(300); }
    if (j.alone) await root.evaluate((e, [r, plate]) => { window.__shot.isolate(e); document.documentElement.style.cssText += `;background:url(${plate}) ${r.x}px ${r.y}px/${r.width}px ${r.height}px no-repeat!important`; document.body.style.setProperty('background', 'transparent', 'important'); }, [j.rect, `data:image/png;base64,${fs.readFileSync(file(j, 'plate')).toString('base64')}`]);
  } else {
    await p.evaluate(({ j, r, plate }) => {
      const h = document.querySelector('#storybook-root'), c = j.context, d = document.documentElement;
      d.style.cssText += `;background:url(${plate}) ${r.x}px ${r.y}px/${r.width}px ${r.height}px no-repeat!important`; document.body.style.setProperty('background', 'transparent', 'important');
      if (j.fixed) return;
      if (j.kind === 'twin') { h.style.cssText = `position:fixed;left:40px;top:120px;width:${j.comp === 'alert' ? j.box[2] : 400}px;z-index:2147483647`; return; }
      for (const k in c.inherit) h.style.setProperty(k, c.inherit[k]);
      h.style.position = 'absolute'; h.style.left = `${c.box[0] - c.margin[0]}px`; h.style.top = `${c.box[1] - c.margin[1]}px`; h.style.width = `${c.room}px`; if (c.clip) { for (const k in c.clip) h.style.setProperty(k, c.clip[k]); h.style.overflow = 'hidden'; }
      if (c.flex) for (const k in c.flex) h.style.setProperty(k, c.flex[k]);
    }, { j: { context: j.context, fixed: j.fixed, kind: j.kind, comp: j.comp, box: j.box }, r: j.rect, plate: `data:image/png;base64,${fs.readFileSync(file(j, 'plate')).toString('base64')}` });
    root = await p.$('#storybook-root > *');
  }
  const note = { n: j.n, id: j.id, mode: j.mode, w: j.w };
  if (j.content) Object.assign(note, await root.evaluate((e, o) => { const m = window.__shot.write(e, o); return { misfits: [...m], sizes: m.sizes, lists: m.lists, dropped: m.dropped, droppedAt: m.droppedAt, emptyLayers: m.emptyLayers, icons: m.icons }; }, j.content));
  await settle(p);
  if (j.kind === 'real' && !j.fixed) { // same place as on the live page
    let b = await boxOf(root); if (Math.abs(b[2] - j.context.box[2]) > 0.5) { note.widthBefore = b[2]; await p.evaluate((w) => { const h = document.querySelector('#storybook-root'); h.style.width = `${w}px`; }, j.context.box[2] + j.context.margin[0] + j.context.margin[2]); b = await boxOf(root); }
    await p.evaluate(([x, y]) => { const s = document.querySelector('#storybook-root').style; s.left = `${parseFloat(s.left) + x}px`; s.top = `${parseFloat(s.top) + y}px`; }, [j.context.box[0] - b[0], j.context.box[1] - b[1]]);
  }
  if (j.content) { await p.waitForTimeout(150); await root.evaluate((e, o) => { window.__shot.write(e, o); }, j.content); } // the build counts hidden reactions again when its size changes
  if (j.kind === 'twin') { const b = await boxOf(root); await p.evaluate(([x, y]) => { const s = document.querySelector('#storybook-root').style; s.left = `${40 + x}px`; s.top = `${120 + y}px`; }, [j.context.box[0] - b[0], j.context.box[1] - b[1]]); }
  if (j.act) await act(p, j.on ? await root.$(j.on[1]) : root, j.act);
  const b = await boxOf(root, j.clip?.[1]); note.delta = b.map((v, i) => Math.round((v - j.box[i]) * 100) / 100);
  const rect = j.kind === 'screen' ? { ...j.rect, x: j.rect.x + Math.round(b[0] - j.box[0]), y: j.rect.y + Math.round(b[1] - j.box[1]) } : j.rect;
  if (j.do) { await hold(p, j.at, j.loop); await j.do[1](p, root); await p.waitForTimeout(200); }
  await shot(p, rect, file(j, 'other'), j.do); log.push(note);
}
const workers = [0, 1, 2, ...(inside ? [3, 4] : [])].map(async (k) => { const p = await (k > 2 ? insideBuild : ctx).newPage(); p.setDefaultTimeout(8000); const mine = (j) => Boolean(j.signed) === k > 2; for (;;) { const i = queue.findIndex(mine), j = i < 0 ? null : queue.splice(i, 1)[0]; if (!j) { if (closed) break; await new Promise((r) => setTimeout(r, 50)); continue; } try { await rebuild(p, j); } catch (e) { j.error = `build: ${e.message.split('\n')[0]}`; } } });

const POST = '/cinema/5492054-film-obssesiya-populyarnyy-na-imdb';
const lanes = {
  'twins-light': async ({ go, view, bare }) => { await go('/'); await bare(); await view('twins-light'); }, 'twins-dark': async ({ go, view, bare }) => { await go('/'); await bare(); await view('twins-dark'); },
  top: async ({ go, view, live, top, wheel, click, esc }) => { await go('/'); await view('top', async () => { await wheel(1); await top(); });
    await view('sort', async () => { await click('.feed-sorting .dropdown__label'); await live.waitForSelector('.popover'); await live.waitForTimeout(400); }); await esc();
    await view('preview', async () => { await top(); await live.hover('.content .author__name'); await live.waitForSelector('.subsite-card--preview'); await live.waitForTimeout(600); }); },
  overlays: async ({ go, view, live, top, click, esc }) => { await go('/');
    await view('share', async () => { await click('.content-footer__share button'); await live.waitForSelector('.popover'); await live.waitForTimeout(400); }); await esc();
    await view('stats', async () => { await click('.content-stats-item'); await live.waitForSelector('.modal-window'); await live.waitForTimeout(800); }); },
  search: async ({ go, view, live, top, click }) => { await go('/'); await view('searchEmpty', async () => { await top(); await click('.quick-search-button'); await live.waitForSelector('.quick-search'); await live.waitForTimeout(400); });
    await view('searchNone', async () => { await live.focus('.quick-search input'); await live.keyboard.type('ъ'.repeat(12), { delay: 40 }); await live.waitForTimeout(2500); }); },
  feed: async ({ go, view, wheel, top }) => { await go('/'); await view('feed', async () => { await wheel(6); await top(); }); },
  fresh: async ({ go, view, wheel, top }) => { await go('/read'); await view('fresh', async () => { await wheel(6); await top(); }); },
  subsite: async ({ go, view, live }) => { await go('/?modal=plus'); await view('plus', async () => { await live.waitForSelector('.modal-window'); await live.waitForFunction(() => ![...document.querySelectorAll('.modal-window [data-loaded="false"]')].some((e) => { const b = e.getBoundingClientRect(); return b.width && b.top < innerHeight; }), null, { timeout: 5000 }).catch(() => {}); }); await go('/games'); await view('subsite'); },
  post: async ({ go, view, live, click }) => { await go(POST); await view('post', async () => { await live.evaluate(() => document.querySelector('.comments')?.scrollIntoView()); await live.waitForTimeout(1500); });
    await view('replies', async () => { await click('.comment-tree-item--root .comment-tree-item__expand'); await live.waitForSelector('.comment-tree-item:not(.comment-tree-item--root)'); await live.waitForTimeout(800); }); },
  phone: async ({ go, view, wheel, top }) => { await go('/', 390); await view('home390', async () => { await wheel(3); await top(); }); await go('/games', 390); await view('subsite390'); },
  post390: async ({ go, view }) => { await go(POST, 390); await view('post390'); },
  tablet: async ({ go, view }) => { await go('/', 768); await view('home768'); await go('/games', 768); await view('subsite768'); },
};
const waiting = Object.entries(LANES ?? lanes), next = (signed) => { const i = waiting.findIndex(([n]) => n.startsWith('in-') === signed); return i < 0 ? null : waiting.splice(i, 1)[0]; };
await Promise.all([false, false, ...(LANES ? [true] : [false])].map(async (signed) => { for (let l; (l = next(signed));) await lane(...l, l[1].toString().match(/view\('([\w-]+)'/g).map((v) => v.slice(6, -1))); }));
closed = true; await Promise.all(workers); await inside?.save(); await inside?.browser.close(); await browser.close(); server.close();

save(); if (arg('only')) { console.log(jobs.filter((j) => j.error).map((j) => `${j.n} ${j.id} ${j.error}`)); process.exit(0); }
const bad = jobs.filter((j) => j.error || !j.done);
if (moving.length) console.log({ moving });
console.log({ seconds: Math.round((Date.now() - t0) / 1000), stopped, photographed: jobs.length - bad.length, failed: bad.map((j) => `${j.id} ${j.mode} ${j.w} [${j.view}]: ${j.error ?? 'not reached'}`) });
if (bad.length) process.exit(1);

// ---- shuffle
const order = jobs.map((j) => [crypto.randomBytes(8).toString('hex'), j]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, j]) => j), key = [];
order.forEach((j, i) => { const pair = String(i + 1).padStart(3, '0'), flip = crypto.randomInt(2) === 1; const [a, b] = flip ? ['other', 'live'] : ['live', 'other'];
  fs.copyFileSync(file(j, a), path.join(OUT, `${pair}-a.png`)); fs.copyFileSync(file(j, b), path.join(OUT, `${pair}-b.png`));
  key.push({ pair, set: j.set, job: j.n, id: j.id, mode: j.mode, width: j.w, kind: j.kind, view: j.view, live: flip ? 'b' : 'a', change: j.change }); });
const when = new Date(); for (const f of fs.readdirSync(OUT)) fs.utimesSync(path.join(OUT, f), when, when);
fs.mkdirSync(path.dirname(KEY), { recursive: true }); fs.writeFileSync(KEY, JSON.stringify({ browser: '2x', pad: PAD, pages, key }, null, 1));
console.log(`${order.length} pairs written, key saved outside the project`);
