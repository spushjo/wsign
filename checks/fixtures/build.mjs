// Builds the fixtures the checks need but baseline/ does not hold, from the capture's own recording (capture/.cache/).
// Run once per baseline: node checks/fixtures/build.mjs. The result is committed; verify never runs this.
// After a partial capture, name what changed: node checks/fixtures/build.mjs modal alert/error. Everything else is kept,
// and only pictures the named components show are added.
//
//   contexts.json   for each component record taken from a page: where it stood, what it inherited, which images it showed
//   plates/         what was behind and around it (the page with the component hidden)
//   assets/         the image files the recorded pages showed, by SHA-256; assets.json maps URLs to them. A part of an SVG
//                   (`file.svg#part`) is stored as a picture of that part, because its file holds all the others too
//   references/     replacements for baseline images that were captured blank
//   screens/        for each screen: the recorded markup, and every component and icon with its box (PIX-2). SCR-6 also has
//                   parts.json: the texts, fields and icons that belong to no component (SCR-6). Name it `editor-parts` here
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import defs from '../../capture/definitions.mjs';
import { BASELINE, CACHE, MODES, SCREENS, WIDTHS } from '../../capture/config.mjs';
import { launch, loadAssets, offlineContext, openFrozen, setMode, settle, sha256, writeJson } from '../../capture/lib/browser.mjs';
import { extract } from '../../capture/lib/measure.mjs';
import { compareStyles } from '../lib/compare.mjs';
import { drawAlone, ownParts } from '../lib/inpage.mjs';
import { INHERITED, COMPONENT_SELECTORS } from './site-map.mjs';

const OUT = path.dirname(fileURLToPath(import.meta.url));
const SHARDS = 6;
const shard = process.env.FIXTURE_SHARD === undefined ? null : Number(process.env.FIXTURE_SHARD);
const partFile = (i) => path.join(CACHE, `fixture-${i}.json`);
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const only = process.argv.slice(2);
const named = (d) => !only.length || only.includes(d.c) || only.includes(`${d.c}/${d.v}`);
if (only.length && !defs.some(named) && !only.includes('editor-parts')) throw new Error(`nothing is called ${only.join(', ')}`);

if (shard === null) {
  if (!only.length) for (const d of ['plates', 'assets', 'screens', 'references']) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });
  for (const d of ['plates', 'assets', 'screens', 'references']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
  const codes = await Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...only], { env: { ...process.env, FIXTURE_SHARD: String(i) }, stdio: 'inherit' }).on('exit', done))));
  if (codes.some(Boolean)) process.exit(1);
  const parts = codes.map((_, i) => readJson(partFile(i)));
  // Only the self-test's stand-in build reads this: the page elements around each component, with the site's class names.
  const before = only.length ? { origins: readJson(path.join(OUT, '..', 'selftest', 'origins.json')), contexts: readJson(path.join(OUT, 'contexts.json')), assets: readJson(path.join(OUT, 'assets.json')), references: readJson(path.join(OUT, 'references', 'index.json')) } : null;
  const origins = before?.origins ?? {};
  for (const p of parts) for (const id of Object.keys(p.origins)) delete origins[id];
  for (const p of parts) for (const [id, w] of Object.entries(p.origins)) Object.assign(origins[id] ??= {}, w);
  writeJson(path.join(OUT, '..', 'selftest', 'origins.json'), origins);
  const contexts = before?.contexts.records ?? {};
  for (const p of parts) for (const id of Object.keys(p.contexts)) delete contexts[id];
  for (const p of parts) for (const [id, w] of Object.entries(p.contexts)) Object.assign(contexts[id] ??= {}, w);
  const urls = Object.assign({}, before?.assets.urls, ...parts.map((p) => p.urls));
  // Elements the capture built itself stood in a plain host inside #app: note what that host inherited.
  const browser = await launch();
  const probeHost = {};
  for (const width of WIDTHS) {
    const { context } = await offlineContext(browser, { width });
    const page = await context.newPage();
    await openFrozen(page, `home-${width}`, true);
    for (const mode of MODES) {
      await setMode(page, mode); await settle(page);
      (probeHost[width] ??= {})[mode] = await page.evaluate((k) => { const c = getComputedStyle(document.getElementById('app')); const bg = (e) => getComputedStyle(e).backgroundColor; return { inherited: Object.fromEntries(k.map((x) => [x, c.getPropertyValue(x)])), page: bg(document.documentElement) !== 'rgba(0, 0, 0, 0)' ? bg(document.documentElement) : bg(document.body) }; }, INHERITED);
    }
    await context.close();
  }
  await browser.close();
  // Two things record.json leaves out: what the image includes beyond the root, and menus opened by a click.
  const states = {};
  for (const d of defs) for (const [s, st] of Object.entries(d.states)) { const union = st.union ?? d.union; if (union || st.byPointer) states[`${d.c}/${d.v}/${s}`] = { ...(union && { union }), ...(st.byPointer && { click: true }) }; }
  const manifestSha256 = sha256(fs.readFileSync(path.join(BASELINE, 'manifest.json')));
  writeJson(path.join(OUT, 'assets.json'), { note: 'URL on the recorded page -> file in assets/. null: the recording has no such file, and the baseline shows the image as missing.', manifestSha256, urls: Object.fromEntries(Object.entries(urls).sort()) });
  fs.writeFileSync(path.join(OUT, 'contexts.json'), `{"manifestSha256":"${manifestSha256}",\n"probeHost":${JSON.stringify(probeHost)},\n"states":${JSON.stringify(states)},\n"records":{\n${Object.keys(contexts).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(contexts[k])}`).join(',\n')}\n}}\n`);
  writeJson(path.join(OUT, 'references', 'index.json'), { note: 'Baseline images that cannot serve as a reference, each with a render of the same element from the same recording to use instead.', manifestSha256, images: Object.assign({}, before?.references.images, ...parts.map((p) => p.replaced)), styles: Object.assign({}, before?.references.styles, ...parts.map((p) => p.styleFixes)) });
  const plates = new Set(Object.values(contexts).flatMap((w) => Object.values(w)).flatMap((e) => Object.values(e.plates).flatMap((m) => Object.values(m))));
  for (const f of fs.readdirSync(path.join(OUT, 'plates'))) if (!plates.has(f)) fs.rmSync(path.join(OUT, 'plates', f)); // of a replaced record
  const problems = parts.flatMap((p) => p.problems);
  console.log(`${Object.keys(contexts).length} records, ${Object.keys(urls).length} URLs, ${problems.length} problems`);
  for (const p of problems) console.log('  ', p);
  process.exit(problems.length ? 1 : 0);
}

const browser = await launch();
const assets = loadAssets();
const contexts = {}; const urls = {}; const problems = []; const replaced = {}; const origins = {}; const styleFixes = {};
const known = new Set(fs.readdirSync(path.join(CACHE, 'assets')));
const keep = (sha) => { const f = path.join(OUT, 'assets', sha); if (!fs.existsSync(f)) fs.copyFileSync(path.join(CACHE, 'assets', sha), f); };

/** A recorded page that also notes which file each image URL was answered with. */
async function openPage(name, width) {
  const { context } = await offlineContext(browser, { width });
  const page = await context.newPage();
  const seen = {};
  const jobs = [];
  page.on('requestfailed', (r) => { if (r.resourceType() === 'image') seen[r.url()] = null; });
  page.on('response', (r) => { if (r.request().resourceType() !== 'image' || r.url().startsWith('data:')) return; jobs.push(r.body().then((b) => { seen[r.url()] = sha256(b); }).catch(() => {})); });
  await openFrozen(page, `${name}-${width}`);
  await settle(page);
  return { context, page, async images() { await Promise.all(jobs); return seen; } };
}
const typeOf = (sha) => Object.values(assets).find((a) => a.sha === sha)?.type ?? 'image/png';
function publish(url, sha) {
  if (sha && !known.has(sha)) return problems.push(`no file for ${url}`);
  if (sha) keep(sha);
  urls[url] = sha && { sha, type: typeOf(sha) };
}

/** Same steps as mount() in capture/components.mjs for elements of a page. */
const mount = (page, d) => page.evaluate(async ([o, mutateSrc]) => {
  window.__scroll ??= scrollY;
  const frames = async () => { for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); };
  let root;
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
  root.setAttribute('data-capture-root', '');
  await Promise.all([...root.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  return true;
}, [{ sel: d.sel, args: d.args }, d.mutate?.toString()]);
const unmount = (page) => page.evaluate(() => {
  document.querySelector('[data-capture-root]')?.replaceWith(window.__original);
  window.scrollTo(0, window.__scroll);
  document.querySelectorAll('[data-capture-hidden]').forEach((e) => { e.style.visibility = ''; e.removeAttribute('data-capture-hidden'); });
});

/** The capture's shot(): the element, plus what `union` names inside it, plus 8 px. */
const clipOf = (page, union) => page.evaluate((u) => {
  const r = document.querySelector('[data-capture-root]');
  const bs = [r, ...(u ? r.querySelectorAll(u) : [])].map((e) => e.getBoundingClientRect());
  const x0 = Math.min(...bs.map((b) => b.left)); const y0 = Math.min(...bs.map((b) => b.top)); const bottom = Math.max(...bs.map((b) => b.bottom));
  const full = y0 < 0 || bottom > innerHeight; const oy = full ? scrollY : 0;
  const x = Math.max(0, Math.floor(x0 - 8)); const y = Math.max(0, Math.floor(y0 + oy - 8));
  const b = r.getBoundingClientRect();
  return { full, dx: b.x - x, dy: b.y + oy - y, clip: { x, y, width: Math.min(innerWidth, Math.ceil(Math.max(...bs.map((k) => k.right)) + 8)) - x, height: Math.min(full ? document.documentElement.scrollHeight : innerHeight, Math.ceil(bottom + oy + 8)) - y } };
}, union);

const surroundings = (page) => page.evaluate((inherited) => {
  const root = document.querySelector('[data-capture-root]');
  const b = root.getBoundingClientRect();
  const cs = getComputedStyle(root);
  const p = getComputedStyle(root.parentElement);
  const m = (s) => parseFloat(cs.getPropertyValue(`margin-${s}`)) || 0;
  const path = (el) => { const parts = []; for (let e = el; e !== root; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`); return parts.length ? `:root > ${parts.join(' > ')}` : ':root'; };
  // position: fixed is relative to an ancestor that has a transform, filter or containment.
  let frame;
  if ([root, ...root.querySelectorAll('*')].some((e) => getComputedStyle(e).position === 'fixed')) for (let e = root.parentElement; e && !frame; e = e.parentElement) {
    const c = getComputedStyle(e);
    if (c.transform !== 'none' || c.filter !== 'none' || c.backdropFilter !== 'none' || c.perspective !== 'none' || /paint|layout|strict|content/.test(c.contain) || /transform|filter|perspective/.test(c.willChange)) { const f = e.getBoundingClientRect(); frame = { x: f.x, y: f.y, width: f.width, height: f.height }; }
  }
  const parentKind = /flex/.test(p.display) ? 'flex' : /grid/.test(p.display) ? 'grid' : 'block';
  return {
    x: b.x, y: b.y, frame,
    scroll: [root, ...root.querySelectorAll('*')].filter((e) => e.scrollTop > 0).map((e) => [path(e), e.scrollTop]), position: cs.position, width: b.width + m('left') + m('right'), height: b.height + m('top') + m('bottom'),
    parent: { display: parentKind, ...(parentKind !== 'block' && { 'flex-direction': p.flexDirection, 'align-items': p.alignItems }) },
    origin: {
      ancestors: (() => { const out = []; for (let e = root.parentElement; e && e !== document.documentElement; e = e.parentElement) out.unshift([e.tagName.toLowerCase(), e.getAttribute('class') ?? '', e.getAttribute('style') ?? '', e.id]); return out; })(),
      before: [...root.parentElement.children].indexOf(root), after: root.parentElement.childElementCount - [...root.parentElement.children].indexOf(root) - 1,
      sheets: [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href.split('/').pop()).filter((h) => h.endsWith('.css')),
    },
    inherited: Object.fromEntries(inherited.map((k) => [k, p.getPropertyValue(k)])),
    images: Object.fromEntries([...root.querySelectorAll('img, video')].filter((e) => e.getClientRects().length).map((e) => [path(e), e.tagName === 'VIDEO' ? e.poster : e.currentSrc])),
  };
}, INHERITED);

const diffShare = (a, b, blank = []) => {
  if (a.width !== b.width || a.height !== b.height) return 1;
  for (const k of blank) for (let y = Math.max(0, Math.floor(k.y)); y < Math.min(a.height, Math.ceil(k.y + k.height)); y++) for (let x = Math.max(0, Math.floor(k.x)); x < Math.min(a.width, Math.ceil(k.x + k.width)); x++) { const i = (y * a.width + x) * 4; a.data.fill(0, i, i + 4); b.data.fill(0, i, i + 4); }
  return pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 }) / (a.width * a.height);
};

/** What `file.svg#part` shows, drawn alone at 96 x 96. */
async function fragmentPicture(url) {
  const { context } = await offlineContext(browser);
  const page = await context.newPage();
  const png = await drawAlone(page, url);
  await context.close();
  const sha = sha256(png);
  fs.writeFileSync(path.join(OUT, 'assets', sha), png);
  return sha;
}

async function componentJob({ name, width, items }) {
  const { context, page, images } = await openPage(name, width);
  for (const mode of MODES) {
    await setMode(page, mode);
    for (const { d } of items) {
      const vdir = path.join(BASELINE, 'components', d.c, d.v);
      const states = fs.readdirSync(vdir).map((s) => ({ s, rec: readJson(path.join(vdir, s, 'record.json')) })).filter(({ rec }) => rec.captures.some((c) => c.width === width && c.mode === mode));
      if (!states.length) continue;
      if (!(await mount(page, d))) { problems.push(`${d.c}/${d.v} ${width}: not found`); continue; }
      await settle(page);
      const at = await surroundings(page);
      const { width: w0, height: h0 } = states[0].rec.captures.find((c) => c.width === width && c.mode === mode).box;
      const rb = await page.evaluate(() => { const b = document.querySelector('[data-capture-root]').getBoundingClientRect(); return [b.width, b.height]; });
      if (Math.abs(rb[0] - w0) > 0.01 || Math.abs(rb[1] - h0) > 0.01) problems.push(`${d.c}/${d.v} ${width}.${mode}: replay is ${rb}, baseline is ${w0},${h0}`);
      for (const [p, u] of Object.entries(at.images)) at.images[p] = u && !u.startsWith('data:') ? u : u ? sha256(Buffer.from(u.split(',')[1] ?? '', 'base64')) : null;
      const id = `${d.c}/${d.v}`;
      const entry = (contexts[id] ??= {})[width] ??= { position: at.position, ...(at.frame && { frame: at.frame }), width: at.width, height: at.height, parent: at.parent, images: at.images, at: {}, inherited: {}, plates: {} };
      entry.at[mode] = { x: at.x, y: at.y, ...(at.scroll.length && { scroll: at.scroll }) };
      entry.inherited[mode] = at.inherited;
      (origins[id] ??= {})[width] ??= at.origin;
      // The same clip can serve several states; plates differ only by clip.
      for (const { s, rec } of states) {
        const shot = rec.captures.find((c) => c.width === width && c.mode === mode).screenshots?.['1x'];
        if (!shot) continue;
        // Focus can scroll what is behind the component, so the picture is taken after it.
        if (rec.action === 'focus') { await page.keyboard.press('Tab'); await page.evaluate((t) => { const r = document.querySelector('[data-capture-root]'); (r.matches(t) ? r : r.querySelector(t)).focus(); }, rec.target); await settle(page); }
        const own = await clipOf(page, d.union);
        if (own.clip.width !== shot.clip.width || own.clip.height !== shot.clip.height) { problems.push(`${id}/${s} ${width}.${mode}: clip ${JSON.stringify(own.clip)}, baseline ${JSON.stringify(shot.clip)}`); continue; }
        const opts = { clip: own.clip, fullPage: own.full, animations: 'allow', caret: 'hide' };
        if (!rec.action || rec.action === 'focus') {
          // The recording must reproduce the baseline image. Where it does not, the image itself is at fault (a blank
          // capture): the recording's render becomes the reference for it, and verify reports the substitution.
          const png = await page.screenshot(opts);
          const share = diffShare(PNG.sync.read(fs.readFileSync(path.join(vdir, s, shot.file))), PNG.sync.read(png));
          if (share > 0.005) {
            const file = `${id}/${s}/${shot.file}`;
            fs.mkdirSync(path.dirname(path.join(OUT, 'references', file)), { recursive: true });
            fs.writeFileSync(path.join(OUT, 'references', file), png);
            // Its measurements were taken in the same moment: replace what the recording measures differently.
            const cap = rec.captures.find((c) => c.width === width && c.mode === mode);
            const table = readJson(path.join(BASELINE, 'components', 'computed-defaults.json')).properties;
            const data = await extract(page, table);
            const same = (_, v) => v;
            const off = compareStyles(readJson(path.join(vdir, s, cap.styles)), data, table, same, same);
            if (off.length) styleFixes[`${id}/${s}/${width}.${mode}`] = off.map((o) => ({ element: o.element, property: o.what, recorded: o.expected, use: o.actual }));
            replaced[file] = `The baseline image differs from its own recording by ${(share * 100).toFixed(1)}% of pixels`;
          }
        }
        const hide = await page.addStyleTag({ content: '[data-capture-root], [data-capture-root] *, [data-capture-root]::before, [data-capture-root]::after, [data-capture-root] *::before, [data-capture-root] *::after { visibility: hidden !important; transition: none !important }' });
        const png = await page.screenshot(opts);
        await hide.evaluate((e) => e.remove());
        await settle(page);
        if (rec.action === 'focus') await page.evaluate(() => document.activeElement.blur());
        const file = `${sha256(png).slice(0, 24)}.png`;
        fs.writeFileSync(path.join(OUT, 'plates', file), png);
        (entry.plates[s] ??= {})[mode] = file;
        ((entry.shots ??= {})[s] ??= {})[mode] = { dx: own.dx, dy: own.dy, clip: own.clip, ...(own.full && { fullPage: true }) };
      }
      await unmount(page);
    }
  }
  const seen = await images();
  for (const { d } of items) {
    const e = contexts[`${d.c}/${d.v}`]?.[width];
    if (e) for (const [p, u] of Object.entries(e.images)) {
      if (!u || !/^https?:/.test(u)) continue;
      if (u.includes('.svg#')) { const sha = await fragmentPicture(u); urls[u] = { sha, type: 'image/png', drawn: true }; e.images[p] = `drawn:${sha}`; publish(u.split('#')[0], assets[u.split('#')[0]].sha); continue; } // the whole file too, for a build that asks for it by its address
      publish(u, seen[u] ?? null); e.images[p] = seen[u] ?? null;
    }
  }
  if (!only.length) for (const [u, sha] of Object.entries(seen)) if (!/spritemap/.test(u)) publish(u, sha);
  await context.close();
}

async function screenJob({ name, width }) {
  const { context, page, images } = await openPage(name, width);
  await page.evaluate(() => window.scrollTo(0, 0));
  const id = SCREENS[name];
  const base = path.join(BASELINE, 'screens', `${id}-${name}-${width}`);
  const meta = readJson(`${base}-light.masks.json`);
  const want = { light: PNG.sync.read(fs.readFileSync(`${base}-light.png`)), dark: PNG.sync.read(fs.readFileSync(`${base}-dark.png`)) };
  // A video kept playing between the screen and the recording, so its recorded still can be another frame. The baseline
  // image has the right one. Each still is tried in light and dark, and the closest is kept. Where light and dark
  // differ, something themed covers the video, so the recorded still fills that part.
  const stills = {};
  const masks = readJson(`${base}-light.masks.json`).masks;
  const part = (png, r) => { const o = new PNG({ width: r.w, height: r.h }); PNG.bitblt(png, o, r.x, r.y, r.w, r.h, 0, 0); return o; };
  const setPoster = (v, src) => v.evaluate(async (e, u) => { e.poster = u; const i = new Image(); i.src = u; await i.decode(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, src);
  for (const v of name === 'editor' ? [] : await page.locator('video').all()) {
    const b = await v.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height, poster: e.poster }; });
    const r = { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: 0 };
    r.h = Math.min(Math.round(b.height), want.light.height - r.y);
    if (!b.poster || r.w <= 0 || r.y < 0 || r.h < 10 || r.x + r.w > want.light.width) continue;
    const worst = async () => {
      let max = 0;
      for (const mode of MODES) {
        await setMode(page, mode); await settle(page);
        const got = PNG.sync.read(await page.screenshot({ fullPage: true, clip: meta.image, animations: 'disabled', caret: 'hide' }));
        max = Math.max(max, diffShare(part(want[mode], r), part(got, r), masks.map((m) => ({ ...m, x: m.x - r.x, y: m.y - r.y }))));
      }
      return max;
    };
    const now = await worst();
    if (now < 0.01) continue;
    const old = PNG.sync.read(fs.readFileSync(path.join(CACHE, 'assets', assets[b.poster].sha)));
    let best = { share: now };
    for (const h of new Set([Math.floor(b.height), Math.ceil(b.height)])) {
      const out = new PNG({ width: r.w, height: h });
      for (let y = 0; y < h; y++) for (let x = 0; x < r.w; x++) {
        const sy = y + r.y; const s = (sy * want.light.width + x + r.x) * 4; const o = (y * r.w + x) * 4; const f = (Math.min(y, old.height - 1) * old.width + Math.min(x, old.width - 1)) * 4;
        const themed = sy >= want.light.height || [0, 1, 2].some((c) => Math.abs(want.light.data[s + c] - want.dark.data[s + c]) > 6);
        if (themed) old.data.copy(out.data, o, f, f + 4); else want.light.data.copy(out.data, o, s, s + 4);
      }
      const png = PNG.sync.write(out);
      await setPoster(v, `data:image/png;base64,${png.toString('base64')}`);
      const share = await worst();
      if (share < best.share) best = { share, png };
    }
    console.log(`  ${id} ${width}: video at ${r.y}, recorded still ${(now * 100).toFixed(1)}% off, kept one ${(best.share * 100).toFixed(1)}% off`);
    if (!best.png) { await setPoster(v, b.poster); continue; }
    await setPoster(v, `data:image/png;base64,${best.png.toString('base64')}`);
    const sha = sha256(best.png); const url = `https://dtf.ru/__still/${sha.slice(0, 16)}.png`;
    fs.writeFileSync(path.join(OUT, 'assets', sha), best.png);
    urls[url] = { sha, type: 'image/png' }; stills[b.poster] = url;
  }
  for (const mode of MODES) {
    await setMode(page, mode); await settle(page); await page.waitForTimeout(100);
    const m = readJson(`${base}-${mode}.masks.json`);
    const share = diffShare(want[mode], PNG.sync.read(await page.screenshot({ fullPage: name !== 'editor', clip: m.image, animations: 'disabled', caret: 'hide' })), m.masks);
    console.log(`  ${id} ${width}.${mode}: recording differs from the baseline by ${(share * 100).toFixed(3)}%`);
    if (share > 0.015) problems.push(`${id} ${width}.${mode}: ${(share * 100).toFixed(2)}%`);
  }
  await setMode(page, 'light'); await settle(page);
  const { instances, icons } = await page.evaluate(({ selectors, area }) => {
    const r = (n) => Math.round(n * 1000) / 1000;
    const box = (e) => { const b = e.getBoundingClientRect(); return { x: r(b.x), y: r(b.y + scrollY), width: r(b.width), height: r(b.height) }; };
    const shown = (e, b) => b.width > 0 && b.height > 0 && b.y < area.height && b.y + b.height > 0 && b.x < area.width && b.x + b.width > 0 && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const instances = [];
    for (const e of document.querySelectorAll('body *')) for (const [component, sel] of selectors) if (e.matches(sel)) { const b = box(e); if (shown(e, b)) instances.push({ component, ...b }); break; }
    const icons = [];
    for (const u of document.querySelectorAll('svg > use')) { const s = u.closest('svg'); const b = box(s); if (shown(s, b)) icons.push({ icon: (u.getAttribute('href') ?? u.getAttribute('xlink:href')).split('#sprite-')[1], ...b }); }
    return { instances, icons };
  }, { selectors: Object.entries(COMPONENT_SELECTORS), area: meta.image });
  let html = fs.readFileSync(path.join(CACHE, 'pages', `${name}-${width}.html`), 'utf8');
  for (const [a, b] of Object.entries(stills)) html = html.replaceAll(a, b);
  html = html.replace(/ data-gtm-click="[^"]*"/g, '').replace(/<!--[\s\S]*?-->/g, '');
  fs.writeFileSync(path.join(OUT, 'screens', `${id}-${width}.html`), html);
  writeJson(path.join(OUT, 'screens', `${id}-${width}.json`), { screen: id, width, image: meta.image, instances, icons });
  for (const [u, sha] of Object.entries(await images())) if (!/spritemap/.test(u)) publish(u, sha);
  await context.close();
}

/** The editor's own parts. The rest of SCR-6 is library components, which are compared as such. */
async function partsJob({ width }) {
  const { context, page } = await openPage('editor', width);
  const parts = {};
  for (const mode of MODES) { await setMode(page, mode); await settle(page); parts[mode] = await page.evaluate(ownParts, Object.values(COMPONENT_SELECTORS).join(', ')); }
  fs.writeFileSync(path.join(OUT, 'screens', `SCR-6-${width}.parts.json`), `{\n${MODES.map((m) => ` "${m}": [\n${parts[m].map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n ]`).join(',\n')}\n}\n`);
  await context.close();
}

const jobs = [];
for (const width of WIDTHS) {
  if (!only.length || only.includes('editor-parts')) jobs.push({ run: partsJob, name: 'editor-parts', width });
  const groups = new Map();
  for (const d of defs) if (d.kind === 'site' && named(d) && (d.widths ?? [1440]).includes(width)) (groups.get(d.page) ?? groups.set(d.page, []).get(d.page)).push({ d });
  for (const [name, items] of groups) for (let i = 0; i < items.length; i += 6) jobs.push({ run: componentJob, name, width, items: items.slice(i, i + 6) });
  if (!only.length) for (const name of Object.keys(SCREENS)) jobs.push({ run: screenJob, name, width });
}
for (const [i, j] of jobs.entries()) if (i % SHARDS === shard) { try { await j.run(j); } catch (e) { problems.push(`${j.name} ${j.width}: ${e.message.split('\n')[0]}`); } }
writeJson(partFile(shard), { contexts, urls, problems, replaced, origins, styleFixes });
await browser.close();
