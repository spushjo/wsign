// Offline stage: measures every definition on the frozen pages. The parent process splits the definitions
// over child processes, each with its own browser, and merges their failure lists.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import defs, { GAPS } from './definitions.mjs';
import { BASELINE, CACHE, MODES } from './config.mjs';
import { hasPage, launch, offlineContext, openFrozen, pageMeta, setMode, settle, writeJson } from './lib/browser.mjs';
import { extract, readDefaults } from './lib/measure.mjs';

const only = process.argv.slice(2);
const OUT = path.join(BASELINE, 'components');
const PAD = 8;
const wanted = defs.filter((d) => !only.length || only.includes(d.c));
const SHARD = process.env.CAPTURE_SHARD === undefined ? null : Number(process.env.CAPTURE_SHARD);
const SHARDS = Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2)));
const defaultsFile = path.join(OUT, 'computed-defaults.json');
const shardFile = (i) => path.join(CACHE, `shard-${i}.json`);

if (SHARD === null) {
  const t0 = Date.now();
  for (const c of new Set(wanted.map((d) => d.c))) fs.rmSync(path.join(OUT, c), { recursive: true, force: true });
  const browser = await launch();
  const { context } = await offlineContext(browser);
  const page = await context.newPage();
  await openFrozen(page, 'home-1440', true);
  writeJson(defaultsFile, { note: 'Computed style of an empty <div> in <body> on the site. A full computed style is this table overlaid with an entry from a styles file.', properties: await readDefaults(page) });
  await browser.close();
  const codes = await Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((done) => {
    fs.rmSync(shardFile(i), { force: true });
    spawn(process.execPath, [fileURLToPath(import.meta.url), ...only], { env: { ...process.env, CAPTURE_SHARD: String(i) }, stdio: 'inherit' }).on('exit', done);
  })));
  if (codes.some((c) => c !== 0)) { console.error(`a capture process failed: exit codes ${codes}`); process.exit(1); }
  const parts = codes.map((_, i) => JSON.parse(fs.readFileSync(shardFile(i), 'utf8')));
  const failures = parts.flatMap((p) => p.failures);
  const missed = [...new Set(parts.flatMap((p) => p.missed))].sort();
  // Slider has CSS but no markup: keep the rules, so the gap comes with everything that is known.
  const cssDir = path.join(BASELINE, 'css');
  const rules = fs.readdirSync(cssDir).flatMap((f) => (fs.readFileSync(path.join(cssDir, f), 'utf8').match(/(?:@media[^{]+\{)?\.slider[^{}]*\{[^}]*\}/g) ?? []).map((r) => `/* ${f} */ ${r}${r.startsWith('@media') ? '}' : ''}`));
  fs.mkdirSync(path.join(OUT, 'slider'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'slider', 'authored-rules.css'), rules.join('\n') + '\n');
  // A partial run knows only its own failures, so it updates just the list of known gaps.
  const gapsFile = path.join(BASELINE, 'gaps.json');
  writeJson(gapsFile, only.length ? { ...JSON.parse(fs.readFileSync(gapsFile, 'utf8')), known: GAPS } : { known: GAPS, failedCaptures: failures, assetsMissingOffline: missed });
  console.log(`${parts.reduce((n, p) => n + p.states, 0)} states in ${Math.round((Date.now() - t0) / 1000)} s; ${failures.length} failures; ${missed.length} assets missing`);
  for (const f of failures) console.log('  FAIL', JSON.stringify(f));
  process.exit(failures.length ? 1 : 0);
}

// Spread by estimated cost: site pages are heavier than the empty probe page, and card-sized subtrees heavier still.
const cost = (d) => Object.keys(d.states).length * (d.widths?.length ?? (d.kind === 'probe' ? 3 : 1)) * (d.kind === 'probe' ? 1 : /card|comment|sidebar|modal/.test(d.c) ? 5 : 3);
const load = Array(SHARDS).fill(0);
const picked = [];
for (const d of [...wanted].sort((a, b) => cost(b) - cost(a))) { const i = load.indexOf(Math.min(...load)); load[i] += cost(d); if (i === SHARD) picked.push(d); }

const browser = await launch();
const missed = [];
const failures = [];
const records = new Map(); // dir -> record
const reference = new Map(); // dir -> comparable JSON at the first width
const defaults = JSON.parse(fs.readFileSync(defaultsFile, 'utf8')).properties;

/** Put the page in the state's DOM and mark the root and the pointer target. */
async function mount(page, d, st) {
  const ok = await page.evaluate(async ([o, mutateSrc]) => {
    let root;
    window.__scroll ??= scrollY;
    if (o.kind === 'probe') {
      const host = document.createElement('div');
      host.setAttribute('data-capture-host', '');
      host.style.cssText = `position:fixed;left:${innerWidth < 640 ? 24 : 40}px;top:80px;z-index:9999;padding:24px;background:${o.bg ?? 'var(--theme-color-background-content)'};${o.width ? `width:${Math.min(o.width, innerWidth - 96)}px;` : ''}`;
      host.innerHTML = o.html;
      document.querySelectorAll('[data-capture-host]').forEach((e) => e.remove());
      document.getElementById('app').append(host); // inherited text styles start at #app
      root = host.firstElementChild;
    } else {
      // The site skips layout of off-screen comments (content-visibility: auto), so scroll before testing the height.
      const frames = async () => { for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); };
      for (const e of document.querySelectorAll(o.sel)) {
        let b = e.getBoundingClientRect();
        if (b.width === 0 || getComputedStyle(e).visibility === 'hidden') continue;
        if (b.height === 0) { e.scrollIntoView({ block: 'center' }); await frames(); b = e.getBoundingClientRect(); }
        if (b.height > 0) { root = e; break; }
      }
      if (!root) return false;
      window.__original = root.cloneNode(true);
      if (mutateSrc) (0, eval)(`(${mutateSrc})`)(root, o.args ?? []);
      for (const e of document.querySelectorAll('.popover-overlay, .alerts-container, .modal-overlay')) if (!e.contains(root)) e.remove();
      for (const e of document.querySelectorAll('.bar, .write-button, .scroll-next-button, .scroll-to-top, .content__floating')) if (!e.contains(root) && !root.contains(e)) { e.style.visibility = 'hidden'; e.setAttribute('data-capture-hidden', ''); }
      const b = root.getBoundingClientRect();
      if (b.top < 0 || b.bottom > innerHeight) { root.scrollIntoView({ block: b.height > innerHeight ? 'start' : 'center' }); await frames(); }
    }
    root.setAttribute('data-capture-root', '');
    const target = o.target ? (root.matches(o.target) ? root : root.querySelector(o.target)) : root;
    if (!target) return false;
    target.setAttribute('data-capture-target', '');
    await Promise.all([...root.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
    // Sprite icons are drawn a moment after they are inserted; until then their box is 0 x 0.
    const undrawn = () => [...root.querySelectorAll('svg use')].filter((u) => u.closest('svg').getBoundingClientRect().width > 0 && u.getClientRects().length && u.getBoundingClientRect().width === 0 && u.getBoundingClientRect().height === 0);
    for (const t = performance.now(); undrawn().length;) {
      if (performance.now() - t > 4000) throw new Error(`icon not drawn: ${undrawn()[0].getAttribute('xlink:href') ?? undrawn()[0].getAttribute('href')}`);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return true;
  }, [{ kind: d.kind, html: st.html, sel: d.sel, bg: d.bg, width: d.width, args: d.args, target: st.target }, d.mutate?.toString()]);
  if (!ok) return 'element not found on this page';
  if (!st.act) return null;
  await settle(page); // a reinserted element replays its entrance animation
  const target = page.locator('[data-capture-target]');
  if (st.act === 'focus') {
    // The browser draws its focus ring only for keyboard focus. A focus state is reached with keyboard input (Tab, then
    // focus), a menu that people open with the pointer by a real click, after which the pointer moves away.
    const keyboard = !st.byPointer;
    if (keyboard) { await page.keyboard.press('Tab'); await target.evaluate((e) => e.focus()); } else {
      const b = await target.boundingBox();
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.move(0, 0);
    }
    const [focused, visible] = await target.evaluate((e) => [e.matches(':focus'), e.matches(':focus-visible')]);
    if (!focused) return 'element did not take focus';
    return visible === keyboard ? null : `focus is ${visible ? '' : 'not '}:focus-visible`;
  }
  await target.evaluate((e) => { const b = e.getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) e.scrollIntoView({ block: 'center' }); });
  // Aim at a point where the target is really on top.
  const pt = await target.evaluate((e) => {
    const b = e.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.1, 0.5], [0.5, 0.2], [0.5, 0.8], [0.1, 0.2]]) {
      const x = b.x + b.width * fx; const y = b.y + b.height * fy;
      if (e.contains(document.elementFromPoint(x, y))) return { x, y };
    }
    return null;
  });
  if (!pt) return 'pointer cannot reach the element';
  await page.mouse.move(pt.x - 3, pt.y, { steps: 2 });
  await page.mouse.move(pt.x, pt.y);
  if (st.act === 'press') await page.mouse.down();
  const live = await target.evaluate((e, a) => e.matches(a === 'press' ? ':active' : ':hover'), st.act);
  return live ? null : `pointer ${st.act} did not register`;
}

async function unmount(page, d) {
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await page.evaluate((kind) => {
    document.activeElement?.blur();
    if (kind === 'site' && window.__original) document.querySelector('[data-capture-root]')?.replaceWith(window.__original);
    window.__original = null;
    window.scrollTo(0, window.__scroll ?? 0); // every state starts from the recorded scroll position
    document.querySelectorAll('[data-capture-hidden]').forEach((e) => { e.style.visibility = ''; e.removeAttribute('data-capture-hidden'); });
    document.querySelectorAll('[data-capture-target],[data-capture-root]').forEach((e) => { e.removeAttribute('data-capture-target'); e.removeAttribute('data-capture-root'); });
  }, d.kind);
}

async function shot(page, union) {
  const box = await page.evaluate((u) => {
    const r = document.querySelector('[data-capture-root]');
    const bs = [r, ...(u ? r.querySelectorAll(u) : [])].map((e) => e.getBoundingClientRect());
    const x = Math.min(...bs.map((b) => b.left)); const y = Math.min(...bs.map((b) => b.top));
    return { x, y, right: Math.max(...bs.map((b) => b.right)), bottom: Math.max(...bs.map((b) => b.bottom)), sy: scrollY, vw: innerWidth, vh: innerHeight, dh: document.documentElement.scrollHeight };
  }, union);
  const full = box.y < 0 || box.bottom > box.vh;
  const oy = full ? box.sy : 0;
  const x = Math.max(0, Math.floor(box.x - PAD)); const y = Math.max(0, Math.floor(box.y + oy - PAD));
  const clip = { x, y, width: Math.min(box.vw, Math.ceil(box.right + PAD)) - x, height: Math.min(full ? box.dh : box.vh, Math.ceil(box.bottom + oy + PAD)) - y };
  return { clip, png: await page.screenshot({ clip, fullPage: full, animations: 'allow', caret: 'hide' }) };
}

/** Radii with and without corner-shape support: without it the site's --smooth-corners-scale stays 1. */
const corners = (page) => page.evaluate(() => {
  const root = document.querySelector('[data-capture-root]');
  const list = [root, ...root.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return !/^((round|superellipse\(1\))\s*)+$/.test(c.getPropertyValue('corner-shape')) && c.borderRadius !== '0px'; });
  if (!list.length) return undefined;
  const at = () => list.map((e) => getComputedStyle(e).borderRadius);
  const smooth = at();
  document.documentElement.style.setProperty('--smooth-corners-scale', '1');
  const plain = at();
  document.documentElement.style.removeProperty('--smooth-corners-scale');
  return list.map((e, i) => ({ class: e.getAttribute('class'), supported: { cornerShape: getComputedStyle(e).getPropertyValue('corner-shape'), borderRadius: smooth[i] }, notSupported: { borderRadius: plain[i] } }));
});

async function run(job) {
  const { width, items, page: name } = job;
  const lenses = [];
  const open = async (dpr) => {
    const o = await offlineContext(browser, { width, dpr });
    const page = await o.context.newPage();
    await openFrozen(page, name, job.shell);
    await settle(page);
    lenses.push({ dpr, page, ...o });
    return page;
  };
  const page = await open(1);
  for (const mode of MODES) {
    for (const l of lenses) await setMode(l.page, mode);
    for (const { d, s, st } of items) {
      const id = `${d.c}/${d.v}/${s}`;
      const dir = path.join(OUT, id);
      try {
        const why = await mount(page, d, st);
        if (why) { failures.push({ component: d.c, variant: d.v, state: s, width, mode, reason: why }); await unmount(page, d); continue; }
        await settle(page);
        const data = await extract(page, defaults);
        const rec = records.get(id) ?? { component: d.c, variant: d.v, state: s, source: d.kind === 'probe' || d.mutate ? 'probe' : 'site', basis: d.basis, page: undefined, selector: d.sel, action: st.act, target: st.target, probeHost: d.kind === 'probe' ? { background: d.bg ?? 'var(--theme-color-background-content)', width: d.width ?? 'auto' } : undefined, theme: 'classic', captures: [] };
        if (d.kind === 'site') rec.page ??= pageMeta(name).finalUrl;
        records.set(id, rec);
        const same = JSON.stringify([data.html, data.elements, data.styles]);
        const key = `${id}|${mode}`;
        const entry = { width, mode, box: data.root };
        rec.captures.push(entry);
        if (!reference.has(key)) reference.set(key, { width, same });
        else if (reference.get(key).same === same) { entry.sameAs = reference.get(key).width; await unmount(page, d); continue; }
        fs.mkdirSync(dir, { recursive: true });
        const base = `${width}.${mode}`;
        rec.html ??= {};
        if (!rec.html[width]) {
          const f = Object.values(rec.html).find((x) => fs.readFileSync(path.join(dir, x), 'utf8') === data.html) ?? (Object.keys(rec.html).length ? `outer.${width}.html` : 'outer.html');
          fs.writeFileSync(path.join(dir, f), data.html);
          rec.html[width] = f;
        }
        entry.styles = `styles.${base}.json`;
        fs.writeFileSync(path.join(dir, entry.styles), JSON.stringify({ context: data.context, elements: data.elements, styles: data.styles }));
        if (Object.keys(data.keyframes).length) rec.keyframes = data.keyframes;
        if (mode === 'light') { const c = await corners(page); if (c) (rec.corners ??= {})[width] = c; }
        // Most probes are identical at every width, so the 2x page opens only when there is something to shoot.
        if (!lenses[1]) await setMode(await open(2), mode);
        await mount2(lenses[1].page, d, st);
        await settle(lenses[1].page);
        for (const l of lenses) {
          const { clip, png } = await shot(l.page, st.union ?? d.union);
          fs.writeFileSync(path.join(dir, `${base}@${l.dpr}x.png`), png);
          (entry.screenshots ??= {})[`${l.dpr}x`] = { file: `${base}@${l.dpr}x.png`, clip };
        }
        await unmount(lenses[1].page, d);
      } catch (e) { failures.push({ component: d.c, variant: d.v, state: s, width, mode, reason: e.message.split('\n')[0] }); }
      await unmount(page, d).catch(() => {});
    }
  }
  for (const l of lenses) { for (const u of l.missed) missed.push(u); await l.context.close(); }
}
async function mount2(page, d, st) { const why = await mount(page, d, st); if (why) throw new Error(`at 2x: ${why}`); }

// Same page and width share a job. Probes need no particular page, so they are split evenly.
function plan(widths) {
  const jobs = [];
  for (const width of widths) {
    const groups = new Map();
    for (const d of picked) {
      if (!(d.widths ?? (d.kind === 'probe' ? [1440, 768, 390] : [1440])).includes(width)) continue;
      const page = d.kind === 'probe' ? `home-${width}` : `${d.page}-${width}`;
      if (!hasPage(page)) { failures.push({ component: d.c, variant: d.v, state: '*', width, reason: `page ${page} was not recorded` }); continue; }
      const key = `${d.kind}|${page}`;
      if (!groups.has(key)) groups.set(key, { page, width, shell: d.kind === 'probe', items: [] });
      for (const [s, st] of Object.entries(d.states)) if (!st.widths || st.widths.includes(width)) groups.get(key).items.push({ d, s, st });
    }
    for (const g of groups.values()) for (let i = 0, n = 24; i < g.items.length; i += n) jobs.push({ ...g, items: g.items.slice(i, i + n) });
  }
  return jobs.sort((a, b) => b.items.length - a.items.length);
}
async function pool(jobs) {
  await Promise.all([0, 1].map(async () => { for (let j; (j = jobs.shift());) await run(j); }));
}
await pool(plan([1440]));
await pool(plan([768])); // one width at a time, so "sameAs" always points to the wider one
await pool(plan([390]));
for (const [id, r] of records) {
  r.captures.sort((a, b) => b.width - a.width || (a.mode < b.mode ? 1 : -1));
  writeJson(path.join(OUT, id, 'record.json'), r);
}
writeJson(shardFile(SHARD), { states: records.size, failures, missed: [...new Set(missed)] });
await browser.close();
