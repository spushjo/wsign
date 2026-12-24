// The checks themselves. Each job returns results: { group, check, where, failures }. A result passes when failures is empty.
import fs from 'node:fs';
import path from 'node:path';
import { extract } from '../../capture/lib/measure.mjs';
import { BASELINE, FIXTURES, LIMITS, MODES, REPORTS, SPRITE, TOKENS_STORY, VIEWPORTS, WIDTHS, screenStoryId, storyId } from '../config.mjs';
import { COMPONENTS, assets, capture, contexts, defaults, expectedTokens, hashedClasses, loadRecord, loadStyles, outerHtml, replaced, restingState, tokens, widthsFor } from './baseline.mjs';
import { compareBoxes, compareImages, compareInstances, compareParts, comparePixels, compareStructure, compareStyles, dataHash, normalizer, sameText } from './compare.mjs';
import { readJson, sha256 } from './integrity.mjs';
import { actionJob as runAction, pressMotion } from './actions.mjs';
import { clip, describe, drawAlone, ownParts, place } from './inpage.mjs';
import { openStory, redraw, resizeStory, settle, settleSimple } from './page.mjs';

const problems = (log) => log.problems.map((p) => ({ ...p }));

// ---------------------------------------------------------------- components
const parsed = new Map();
/** The baseline's HTML as a tree, with the site selectors of the record turned into places in that tree. */
async function parse(env, html, selectors = []) {
  const key = JSON.stringify([html, selectors.map((x) => x ?? '')]);
  if (!parsed.has(key)) {
    parsed.set(key, await env.lab.evaluate(([html, selectors, src]) => {
      const root = new DOMParser().parseFromString(html, 'text/html').body.firstElementChild;
      const d = (0, eval)(`(${src})`)(root);
      const all = [root, ...root.querySelectorAll('*')];
      return { ...d, found: selectors.map((s) => (s ? [...(root.matches(s) ? [root] : []), ...root.querySelectorAll(s)].map((e) => d.elements[all.indexOf(e)].path) : [])) };
    }, [html, selectors.map((x) => x ?? ''), describe.toString()]));
  }
  return parsed.get(key);
}

const measure = async (env) => { const [data, tree] = await Promise.all([extract(env.page, defaults()), env.page.evaluate(`(${describe})(document.querySelector('[data-capture-root]'))`)]); return { data, tree }; };
const shownImages = (env) => env.page.evaluate(() => {
  const root = document.querySelector('[data-capture-root]');
  const pathOf = (el) => { const parts = []; for (let e = el; e !== root; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`); return parts.length ? `:root > ${parts.join(' > ')}` : ':root'; };
  return [...root.querySelectorAll('img, video')].filter((e) => e.getClientRects().length).map((e) => [pathOf(e), e.tagName === 'VIDEO' ? e.poster : e.naturalWidth ? e.currentSrc : '']);
});

/** Pointer or keyboard, the way the capture did it. */
async function act(env, action, click, target) {
  const { page } = env;
  const t = page.locator(target === ':root' ? '[data-capture-root]' : `[data-capture-root]${target.slice(5)}`);
  if (await t.count() !== 1) return [{ element: target, what: 'action target', expected: 'the element', actual: 'missing' }];
  if (action === 'focus' && !click) {
    await page.keyboard.press('Tab');
    await t.evaluate((e) => e.focus());
    const ok = await t.evaluate((e) => e.matches(':focus-visible')).catch(() => false);
    return ok ? [] : [{ element: target, what: 'keyboard focus', expected: 'the element takes focus', actual: 'no focus' }];
  }
  await t.evaluate((e) => { const b = e.getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) e.scrollIntoView({ block: 'center' }); });
  const at = await t.evaluate((e) => {
    const b = e.getBoundingClientRect();
    for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.1, 0.5], [0.5, 0.2], [0.5, 0.8], [0.1, 0.2]]) { const x = b.x + b.width * fx; const y = b.y + b.height * fy; if (e.contains(document.elementFromPoint(x, y))) return { x, y }; }
    return null;
  });
  if (!at) return [{ element: target, what: 'pointer', expected: 'can reach the element', actual: 'something covers it' }];
  if (click) { await page.mouse.click(at.x, at.y); await page.mouse.move(0, 0); return []; }
  await page.mouse.move(at.x - 3, at.y, { steps: 2 });
  await page.mouse.move(at.x, at.y);
  if (action === 'press') await page.mouse.down();
  return [];
}

export async function componentJob(env, { component, variant, state, id, theme, allowSiteClasses, skipResting }) {
  const record = loadRecord(id);
  const ctx = contexts();
  const site = ctx.records[`${component}/${variant}`];
  const more = ctx.states[id] ?? {};
  const resting = record.action ? restingState(component, variant, state) : null;
  const restRecord = resting && loadRecord(`${component}/${variant}/${resting}`);
  const story = storyId(component, variant, state);
  const rest = record.probeHost ? settleSimple : settle;
  const results = [];
  const add = (check, width, mode, failures) => results.push({ group: component, check, where: { variant, state, theme, mode, width, story }, failures });
  const wanted = [];
  for (const mode of MODES) for (const width of WIDTHS) { const c = capture(record, width, mode); if (c) wanted.push({ width, mode, c }); }
  const CHECKS = ['structure', 'styles', 'boxes', ...(site ? ['images'] : []), ...(resting && !skipResting ? ['before the action'] : []), ...(record.action === 'press' ? ['motion'] : [])];
  const failAll = (list, failure) => { for (const { width, mode, c } of list) { add('story', width, mode, [failure]); for (const k of [...CHECKS, ...(c.own.screenshots ? ['pixels'] : [])]) add(k, width, mode, [{ what: 'not measurable', expected: 'a rendered story', actual: failure.actual }]); } };

  if (!env.stories?.has(story)) { failAll(wanted, { what: 'story', expected: story, actual: env.stories ? 'missing from index.json' : 'the build has no index.json' }); return results; }

  for (const [n, { width, mode, c }] of wanted.entries()) {
    // Loaded by its URL for each mode. Another width is a resize, unless the markup differs there or a click changed it.
    const again = n > 0 && wanted[n - 1].mode === mode && !more.click && Object.keys({ ...record.html, ...restRecord?.html }).length === 1;
    const error = await (again ? resizeStory(env, width) : openStory(env, story, { theme, mode, width, still: false })).catch((e) => e.message.split('\n')[0]);
    if (error) { failAll(wanted.slice(n), { what: 'story', expected: 'the component', actual: error }); return results; }
    const { page, log } = env;
    const html = await page.evaluate(() => { const h = document.documentElement; return { theme: h.dataset.theme, mode: h.dataset.colorMode, roots: document.getElementById('storybook-root').childElementCount }; });
    const wrong = [];
    if (html.theme !== theme) wrong.push({ element: '<html>', what: 'data-theme', expected: theme, actual: html.theme ?? 'not set' });
    if (html.mode !== mode) wrong.push({ element: '<html>', what: 'data-color-mode', expected: mode, actual: html.mode ?? 'not set' });
    if (html.roots !== 1) wrong.push({ element: '#storybook-root', what: 'children', expected: 1, actual: html.roots });

    // Where it stands.
    const outer = outerHtml(id, record, width, mode);
    const at = site?.[width];
    const shot = at && (at.shots?.[state]?.[mode] ?? Object.values(at.shots ?? {}).find((x) => x[mode])?.[mode]);
    const file = at?.plates?.[state]?.[mode];
    const host = ctx.probeHost[width][mode];
    const want = shot ? { x: shot.clip.x + shot.dx, y: (shot.fullPage ? 0 : shot.clip.y) + shot.dy } : at && { x: at.at[mode].x, y: Math.max(0, at.at[mode].y) };
    await page.evaluate(place, {
      probe: record.probeHost, scroll: at?.at[mode].scroll, frame: at?.frame, stage: at && { width: at.width, height: at.height, parent: at.parent, position: at.position },
      inherited: at ? at.inherited[mode] : host.inherited, page: host.page, want,
      plate: file && { file, x: shot.clip.x, y: shot.fullPage ? 0 : shot.clip.y, width: shot.clip.width, height: shot.clip.height },
    });
    await rest(page);
    if (c.own.screenshots) await redraw(page);

    // What it is before and after the action.
    const compare = async (rid, rec, w = capture(rec, width, mode)) => {
      const m = await measure(env);
      const base = await parse(env, outerHtml(rid, rec, width, mode));
      const ref = loadStyles(rid, w.styles);
      for (const f of replaced().styles[`${rid}/${w.width}.${mode}`] ?? []) { const e = ref.elements.find((x) => x.path === f.element); e.style = ref.styles.push({ ...ref.styles[e.style], [f.property]: f.use }) - 1; }
      const used = allowSiteClasses ? [] : [...new Set(m.data.elements.flatMap((e) => e.class.split(/\s+/)))].filter((k) => hashedClasses().has(k));
      return {
        structure: compareStructure(base.elements, m.tree.elements, used),
        styles: compareStyles(ref, m.data, defaults(),
          normalizer({ hashOf: (u) => assets()[u]?.sha, ids: base.ids, keyframes: rec.keyframes }),
          normalizer({ hashOf: (u) => log.hashes.get(u), ids: m.tree.ids, keyframes: m.data.keyframes })),
        boxes: compareBoxes(ref.elements, m.data.elements),
      };
    };
    let acted = [];
    if (record.action) {
      if (resting && !skipResting && capture(restRecord, width, mode)) { const r = await compare(`${component}/${variant}/${resting}`, restRecord); add('before the action', width, mode, [...r.structure, ...r.styles, ...r.boxes]); }
      const from = resting ? outerHtml(`${component}/${variant}/${resting}`, restRecord, width, mode) : outer;
      const { found: [targets] } = await parse(env, from, [record.target]);
      if (record.action === 'press') await page.evaluate(() => window.__clearMoves());
      acted = await act(env, record.action, more.click, record.target ? targets[0] : ':root');
      if (record.action === 'press') add('motion', width, mode, acted.length ? acted : await pressMotion(page, { id, width, mode, target: record.target ? targets[0] : ':root' }));
      await rest(page);
    }
    const r = await compare(id, record, c);
    add('structure', width, mode, r.structure);
    add('styles', width, mode, r.styles);
    add('boxes', width, mode, r.boxes);
    if (site) {
      const shown = await shownImages(env);
      const got = Object.fromEntries(shown.map(([p, u]) => [p, u ? (u.startsWith('data:') ? dataHash(u) : log.hashes.get(u.split('#')[0])) ?? null : null]));
      // A part of an SVG (`file.svg#part`) can come from another file in the build, so it is compared by what it draws.
      const drawn = [];
      const want = { ...at.images };
      for (const [p, w] of Object.entries(want)) if (w?.startsWith('drawn:')) {
        const u = shown.find(([q]) => q === p)?.[1];
        delete want[p]; delete got[p];
        if (!u) { drawn.push({ element: p, what: 'image', expected: 'a picture', actual: 'no image' }); continue; }
        const { failures } = comparePixels(fs.readFileSync(path.join(FIXTURES, 'assets', w.slice(6))), await drawAlone(env.lab, u), LIMITS.componentPixels);
        drawn.push(...failures.map((f) => ({ ...f, element: p, what: `image, ${f.what}` })));
      }
      add('images', width, mode, [...compareImages(want, got), ...drawn]);
    }
    if (c.own.screenshots) {
      const key = `${id}/${c.own.screenshots['1x'].file}`;
      const reference = fs.readFileSync(replaced().images[key] ? path.join(FIXTURES, 'references', key) : path.join(COMPONENTS, key));
      const { found: [union] } = await parse(env, outer, [more.union]);
      const png = await page.screenshot({ ...(await page.evaluate(clip, { union, pad: LIMITS.paddingPx })), animations: 'allow', caret: 'hide' });
      const p = comparePixels(reference, png, LIMITS.componentPixels);
      add('pixels', width, mode, p.failures);
      if (p.failures.length) saveImages(`${story}.${width}.${mode}`, reference, png, p.diff);
    }
    if (record.action === 'press') { await page.mouse.move(0, 0); await page.mouse.up(); } // away first, so a link is not followed
    add('story', width, mode, [...wrong, ...acted, ...problems(log)]);
  }
  return results;
}
function saveImages(name, want, got, diff) {
  const dir = path.join(REPORTS, 'images'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${name}.expected.png`), want);
  fs.writeFileSync(path.join(dir, `${name}.actual.png`), got);
  if (diff) fs.writeFileSync(path.join(dir, `${name}.diff.png`), diff());
}

// ---------------------------------------------------------------- tokens and fonts
const FACES = ['normal', 'italic'].flatMap((style) => [400, 500, 700].map((weight) => ({ style, weight })));

export async function tokensJob(env, { theme }) {
  const results = [];
  const add = (check, where, failures) => results.push({ group: 'tokens', check, where: { theme, ...where, story: TOKENS_STORY }, failures });
  // Light and dark must follow the attribute, not the system; auto must follow the system (TOK-3).
  const runs = [['light', 'dark', 'light'], ['dark', 'light', 'dark'], ['auto', 'light', 'light'], ['auto', 'dark', 'dark']];
  const missing = !env.stories?.has(TOKENS_STORY) && { what: 'story', expected: TOKENS_STORY, actual: env.stories ? 'missing from index.json' : 'the build has no index.json' };
  for (const width of widthsFor(theme)) for (const [mode, system, as] of runs) {
    const where = { mode: mode === 'auto' ? `auto, ${system} system` : mode, width };
    const error = missing || await openStory(env, TOKENS_STORY, { theme, mode, width, scheme: system }).then((e) => e && { what: 'story', expected: 'any content', actual: e });
    if (error) { add('values', where, [error]); continue; }
    const want = expectedTokens(theme, as, width);
    const got = await env.page.evaluate(() => {
      const h = document.documentElement; const cs = getComputedStyle(h);
      return { theme: h.dataset.theme, mode: h.dataset.colorMode, values: Object.fromEntries([...cs].filter((p) => p.startsWith('--')).map((p) => [p, cs.getPropertyValue(p).trim()])) };
    });
    const failures = [];
    if (got.theme !== theme) failures.push({ element: '<html>', what: 'data-theme', expected: theme, actual: got.theme ?? 'not set' });
    if (got.mode !== mode) failures.push({ element: '<html>', what: 'data-color-mode', expected: mode, actual: got.mode ?? 'not set' });
    const differ = [];
    for (const [name, value] of Object.entries(want)) {
      if (!(name in got.values)) { if (value !== '' && (name.startsWith('--theme-') || env.usedNames.has(name))) failures.push({ element: '<html>', what: name, expected: value, actual: 'missing' }); } else if (!sameText(value, got.values[name])) differ.push({ element: '<html>', what: name, expected: value, actual: got.values[name] });
    }
    // The same colour may be written another way, for example by a minifier.
    const same = await env.page.evaluate((list) => list.map(([a, b]) => { if (!CSS.supports('color', a) || !CSS.supports('color', b)) return false; const e = document.createElement('i'); document.body.append(e); const c = [a, b].map((v) => { e.style.color = ''; e.style.color = v; return getComputedStyle(e).color; }); e.remove(); return c[0] === c[1]; }), differ.map((d) => [d.expected, d.actual]));
    failures.push(...differ.filter((_, i) => !same[i]));
    for (const name of Object.keys(got.values)) if (name.startsWith('--theme-') && !(name in want)) failures.push({ element: '<html>', what: name, expected: 'not a property of the site (TOK-1)', actual: got.values[name] });
    add('values', where, [...failures, ...problems(env.log)]);
  }
  if (theme === 'classic') {
    // The site's script changes the two heights of the layout between two widths, not where the CSS does. 925 to 1365 px are outside SPEC.md, so the last width before the change is checked.
    const { inlineOnHtml, inlineChangesAt } = tokens(); const before = inlineChangesAt - 1;
    for (const mode of MODES) {
      const error = missing || await openStory(env, TOKENS_STORY, { theme, mode, width: 768 });
      if (!error) await env.page.setViewportSize({ width: before, height: VIEWPORTS[768].height });
      const want = Object.fromEntries(inlineOnHtml[768].split(';').filter((x) => x.trim()).map((x) => x.split(':').map((y) => y.trim())));
      const read = () => env.page.evaluate((names) => { const c = getComputedStyle(document.documentElement); return Object.fromEntries(names.map((n) => [n, c.getPropertyValue(n).trim()])); }, Object.keys(want));
      let got = {}; if (!error) for (let i = 0; i < 20; i++) { got = await read(); if (Object.keys(want).every((k) => want[k] === got[k])) break; await env.page.waitForTimeout(25); }
      add('heights before the layout changes', { mode, width: before }, error ? [error.what ? error : { what: 'story', expected: 'any content', actual: error }] : Object.keys(want).filter((k) => want[k] !== got[k]).map((k) => ({ element: '<html>', what: k, expected: want[k], actual: got[k] || 'missing' })));
    }
    const error = missing || await openStory(env, TOKENS_STORY, { theme, mode: 'light', width: 1440 });
    const files = new Set(fs.readdirSync(path.join(BASELINE, 'fonts')).filter((f) => f.endsWith('.woff2')).map((f) => sha256(fs.readFileSync(path.join(BASELINE, 'fonts', f)))));
    for (const { style, weight } of FACES) {
      if (error) { add('fonts', { mode: 'light', width: 1440 }, [{ what: `Roboto ${weight} ${style}`, expected: 'loads', actual: error.actual ?? error }]); continue; }
      const loaded = await env.page.evaluate(async (f) => (await document.fonts.load(f, 'Яg').catch(() => [])).map((x) => `${x.style} ${x.weight} ${x.status}`), `${style} ${weight} 16px Roboto`);
      const foreign = [...env.log.hashes].filter(([u, h]) => /\.(woff2?|ttf|otf)(\?|$)/.test(u) && !files.has(h)).map(([u]) => new URL(u).pathname);
      add('fonts', { mode: 'light', width: 1440 }, [
        ...(loaded.length >= 2 && loaded.every((l) => l === `${style} ${weight} loaded`) ? [] : [{ what: `Roboto ${weight} ${style}`, expected: 'the Cyrillic and Latin faces load', actual: loaded.join(', ') || 'no such face' }]),
        ...foreign.map((u) => ({ what: 'font file', expected: 'a file from baseline/fonts', actual: u })),
      ]);
    }
    // Each of the 54 faces the site declares: a character of its set must be drawn with that face's own file.
    const { page, log } = env;
    const faces = readJson(path.join(BASELINE, 'fonts', 'index.json'));
    const first = (range) => { const [, a, b] = range.match(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/i); return [parseInt(a, 16), parseInt(b ?? a, 16)]; };
    const covers = (range, code) => range.split(',').some((x) => { const [a, b] = first(x.trim()); return code >= a && code <= b; });
    for (const f of faces) {
      const what = `Roboto ${f.weight} ${f.style}, ${f.subset}`;
      if (error) { add('font faces', { mode: 'light', width: 1440, face: what }, [{ what, expected: 'loads', actual: error.actual ?? error }]); continue; }
      const others = faces.filter((o) => o.subset !== f.subset && o.style === f.style && o.weight === f.weight);
      let code; for (const x of f.unicodeRange.split(',')) { const [a, b] = first(x.trim()); for (let k = a; k <= b && code === undefined; k++) if (k > 32 && !others.some((o) => covers(o.unicodeRange, k))) code = k; }
      const got = await page.evaluate(async ([font, text]) => (await document.fonts.load(font, text).catch(() => [])).map((x) => `${x.style} ${x.weight} ${x.status}`), [`${f.style} ${f.weight} 16px Roboto`, String.fromCodePoint(code)]);
      const file = sha256(fs.readFileSync(path.join(BASELINE, 'fonts', f.file)));
      const failures = [];
      if (got.length !== 1 || got[0] !== `${f.style} ${f.weight} loaded`) failures.push({ what, expected: 'one face loads', actual: got.join(', ') || 'no such face' });
      else if (![...log.hashes.values()].includes(file)) failures.push({ what, expected: `draws with ${f.file}`, actual: 'another file' });
      add('font faces', { mode: 'light', width: 1440, face: what }, failures);
    }
  }
  return results;
}

// ---------------------------------------------------------------- icons
export async function iconsJob(env, { names }) {
  const dir = path.join(BASELINE, 'icons');
  const list = readJson(path.join(dir, 'index.json')).icons;
  const file = env.site.get(SPRITE);
  const want = list.filter((i) => !names || names.includes(i.name)).map((i) => ({ name: i.name, svg: fs.readFileSync(path.join(dir, i.file), 'utf8') }));
  const out = await env.lab.evaluate(([sprite, want]) => {
    const parse = (s) => new DOMParser().parseFromString(s, 'image/svg+xml');
    /** Every element and attribute, in a fixed order. White space between elements draws nothing. */
    const flat = (e, at = '') => {
      const lines = [];
      const attrs = [...e.attributes].filter((a) => !/^xmlns/.test(a.name) && !(at === '' && a.name === 'id')).map((a) => [a.name, a.value.trim()]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
      for (const [k, v] of attrs) lines.push([`${at || 'symbol'} ${k}`, v]);
      const kids = [...e.children].filter((c) => !(at === '' && c.tagName === 'defs' && c === e.firstElementChild && c.hasAttribute('data-shared')));
      kids.forEach((c, i) => { lines.push([`${at}/${c.tagName}[${i + 1}]`, 'element'], ...flat(c, `${at}/${c.tagName}[${i + 1}]`)); });
      const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(''); if (t) lines.push([`${at} text`, t]);
      return lines;
    };
    const doc = sprite === null ? null : parse(sprite);
    const symbols = new Map([...(doc?.querySelectorAll('symbol') ?? [])].map((s) => [s.id, s]));
    return {
      names: [...symbols.keys()],
      icons: want.map(({ name, svg }) => {
        const s = symbols.get(`sprite-${name}`);
        if (!s) return { name, missing: true };
        const a = new Map(flat(parse(svg).documentElement)); const b = new Map(flat(s));
        return { name, diffs: [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).map((k) => ({ what: k, expected: a.get(k) ?? 'none', actual: b.get(k) ?? 'none' })) };
      }),
    };
  }, [file ? file.body.toString() : null, want]);
  const results = out.icons.map((i) => ({ group: 'icons', check: 'content', where: { icon: i.name }, failures: i.missing ? [{ what: `sprite-${i.name}`, expected: 'a <symbol>', actual: file ? 'missing' : `${SPRITE} is missing` }] : i.diffs.map((d) => ({ element: i.name, ...d })) }));
  const known = new Set(list.filter((i) => !names || names.includes(i.name)).map((i) => `sprite-${i.name}`));
  results.push({ group: 'icons', check: 'no extra icons', where: {}, failures: out.names.filter((n) => !known.has(n)).map((n) => ({ what: n, expected: 'not an icon of the site', actual: 'present' })) });
  return results;
}

// ---------------------------------------------------------------- screens
const pictures = new Map();
/** data: images that belong to a screen; anything else drawn as a picture came from somewhere else. */
function knownPictures(html) {
  if (!pictures.has('css')) pictures.set('css', new Set(fs.readdirSync(path.join(BASELINE, 'css')).flatMap((f) => dataUrls(fs.readFileSync(path.join(BASELINE, 'css', f), 'utf8')))));
  return new Set([...pictures.get('css'), ...dataUrls(html), ...Object.values(assets()).filter(Boolean).map((a) => a.sha)]);
}
const dataUrls = (s) => { const t = s.replaceAll('&quot;', '"'); return [...[...t.matchAll(/data:image\/[\w.+-]+(?:;[\w=-]+)*;base64,[A-Za-z0-9+/=]+/g)].map((m) => m[0]), ...[...t.matchAll(/url\(\s*(["'])(data:image[\s\S]*?)\1\s*\)/g)].map((m) => m[2])].map((u) => { try { return dataHash(u); } catch { return ''; } }); };

export async function screenJob(env, { screen, width, theme }) {
  const results = [];
  const story = screenStoryId(screen);
  const fixture = readJson(path.join(FIXTURES, 'screens', `${screen}-${width}.json`));
  const name = fs.readdirSync(path.join(BASELINE, 'screens')).find((f) => f.startsWith(`${screen}-`) && f.endsWith(`-${width}-light.png`)).replace('-light.png', '');
  for (const mode of MODES) {
    const add = (check, failures) => results.push({ group: 'screens', check, where: { screen, theme, mode, width, story }, failures });
    const error = !env.stories?.has(story) ? (env.stories ? 'missing from index.json' : 'the build has no index.json') : await openStory(env, story, { theme, mode, width }).catch((e) => e.message.split('\n')[0]);
    if (error) { for (const k of ['story', 'pixels', 'components', 'icons', ...(screen === 'SCR-6' ? ['own parts'] : []), 'pictures']) add(k, [{ what: 'story', expected: story, actual: error }]); continue; }
    const { page, log } = env;
    const html = await page.evaluate(() => { scrollTo(0, 0); const h = document.documentElement; return { theme: h.dataset.theme, mode: h.dataset.colorMode, locked: getComputedStyle(h).overflowY === 'hidden', height: h.scrollHeight }; });
    const wrong = [];
    if (html.theme !== theme) wrong.push({ element: '<html>', what: 'data-theme', expected: theme, actual: html.theme ?? 'not set' });
    if (html.mode !== mode) wrong.push({ element: '<html>', what: 'data-color-mode', expected: mode, actual: html.mode ?? 'not set' });
    const meta = readJson(path.join(BASELINE, 'screens', `${name}-${mode}.masks.json`));
    const vh = VIEWPORTS[width].height;
    const area = { x: 0, y: 0, width, height: html.locked ? vh : Math.min(html.height, vh * 3) };
    const reference = fs.readFileSync(path.join(BASELINE, 'screens', `${name}-${mode}.png`));
    const png = await page.screenshot({ fullPage: !html.locked, clip: area, animations: 'disabled', caret: 'hide' });
    const p = comparePixels(reference, png, LIMITS.screenPixels, meta.masks);
    add('pixels', p.failures);
    if (p.failures.length) saveImages(`${story}.${width}.${mode}`, reference, png, p.diff);
    const got = await page.evaluate((area) => {
      const r = (n) => Math.round(n * 1000) / 1000;
      const box = (e) => { const b = e.getBoundingClientRect(); return { x: r(b.x), y: r(b.y + scrollY), width: r(b.width), height: r(b.height) }; };
      const shown = (e, b) => b.width > 0 && b.height > 0 && b.y < area.height && b.y + b.height > 0 && b.x < area.width && b.x + b.width > 0 && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      const list = (sel, name, of = (e) => e) => [...document.querySelectorAll(sel)].map((e) => [e, box(of(e))]).filter(([e, b]) => shown(of(e), b)).map(([e, b]) => ({ ...name(e), ...b }));
      const urls = new Set();
      for (const e of document.querySelectorAll('#storybook-root *')) for (const pseudo of [null, '::before', '::after']) { const c = getComputedStyle(e, pseudo); for (const v of [c.backgroundImage, c.maskImage, c.borderImageSource, c.listStyleImage, c.content]) for (const m of v.matchAll(/url\("((?:[^"\\]|\\.)*)"\)/g)) if (!m[1].includes('#')) urls.add(m[1].replaceAll('\\"', '"')); }
      for (const e of document.querySelectorAll('#storybook-root img, #storybook-root video')) urls.add(e.tagName === 'VIDEO' ? e.poster : e.currentSrc);
      for (const e of document.querySelectorAll('#storybook-root image')) urls.add(new URL(e.getAttribute('href') ?? e.getAttribute('xlink:href') ?? '', location.href).href);
      return {
        instances: list('[data-component]', (e) => ({ component: e.dataset.component })),
        icons: list('svg > use', (e) => ({ icon: (e.getAttribute('href') ?? e.getAttribute('xlink:href') ?? '').split('#sprite-')[1] ?? '' }), (e) => e.closest('svg')),
        urls: [...urls].filter(Boolean), canvas: document.querySelectorAll('#storybook-root canvas').length,
      };
    }, fixture.image);
    add('components', compareInstances(fixture.instances, got.instances, 'component'));
    add('icons', compareInstances(fixture.icons, got.icons, 'icon'));
    if (screen === 'SCR-6') add('own parts', compareParts(readJson(path.join(FIXTURES, 'screens', `${screen}-${width}.parts.json`))[mode], await page.evaluate(ownParts, '[data-component]')));
    const known = knownPictures(fs.readFileSync(path.join(FIXTURES, 'screens', `${screen}-${width}.html`), 'utf8'));
    add('pictures', [
      ...got.urls.filter((u) => !(u in assets()) && !known.has(u.startsWith('data:') ? dataHash(u) : log.hashes.get(u))).map((u) => ({ what: 'picture', expected: 'an image of the snapshot (checks/fixtures/assets.json)', actual: u.slice(0, 200) })),
      ...(got.canvas ? [{ what: 'canvas', expected: 0, actual: got.canvas }] : []),
    ]);
    add('story', [...wrong, ...problems(log)]);
  }
  return results;
}

export const actionJob = (env, job) => runAction(env, { ...job, parse });

// ---------------------------------------------------------------- stories
/** STO-1: one story per record and screen, and no others under those names. */
export function storiesResult(stories, required, partial) {
  const have = stories ?? new Set();
  const failures = required.filter((id) => !have.has(id)).map((id) => ({ what: 'story', expected: id, actual: 'missing' }));
  if (!partial) for (const id of have) if (!required.includes(id)) failures.push({ what: 'story', expected: 'a record in baseline/', actual: `${id} has none` });
  return { group: 'stories', check: 'one story per record', where: {}, failures };
}
