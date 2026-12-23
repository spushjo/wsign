// What baseline/ requires: one entry per component, variant and state, found by reading the folder, so nothing can be left out by a list.
import fs from 'node:fs';
import path from 'node:path';
import { BASELINE, FIXTURES, WIDTHS } from '../config.mjs';
import { readJson, sha256 } from './integrity.mjs';

const dirs = (d) => fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
export const COMPONENTS = path.join(BASELINE, 'components');

// Static parts of SCR-6, kept in baseline/components/ as data. SPEC.md section 1: the editor has no components of its own, so it is checked as a screen.
const NOT_COMPONENTS = ['editor'];

export function allRecords() {
  const out = [];
  for (const c of dirs(COMPONENTS).filter((d) => !NOT_COMPONENTS.includes(d))) for (const v of dirs(path.join(COMPONENTS, c))) for (const s of dirs(path.join(COMPONENTS, c, v))) out.push({ component: c, variant: v, state: s, id: `${c}/${v}/${s}` });
  return out;
}
export const loadRecord = (id) => readJson(path.join(COMPONENTS, id, 'record.json'));

/** The capture that holds the measurements for a width and mode (`sameAs` points to the wider, identical one). */
export function capture(record, width, mode) {
  const own = record.captures.find((c) => c.width === width && c.mode === mode);
  return own?.sameAs ? { ...record.captures.find((c) => c.width === own.sameAs && c.mode === mode), own } : own && { ...own, own };
}
export function outerHtml(id, record, width, mode) {
  const w = capture(record, width, mode).width;
  return fs.readFileSync(path.join(COMPONENTS, id, record.html[w] ?? record.html[Math.max(...Object.keys(record.html).map(Number))]), 'utf8');
}
export const loadStyles = (id, file) => readJson(path.join(COMPONENTS, id, file));

/** The state a story shows before the pointer or keyboard acts on it. */
export function restingState(component, variant, state) {
  const states = dirs(path.join(COMPONENTS, component, variant));
  if (state === 'open-selected') return 'selected';
  return ['default', 'open', 'empty', 'closed'].filter((s) => s !== state && states.includes(s)).find((s) => !loadRecord(`${component}/${variant}/${s}`).action) ?? null;
}

const lazy = (f) => { let v; return () => (v ??= f()); };
export const defaults = lazy(() => readJson(path.join(COMPONENTS, 'computed-defaults.json')).properties);
export const contexts = lazy(() => readJson(path.join(FIXTURES, 'contexts.json')));
export const assets = lazy(() => readJson(path.join(FIXTURES, 'assets.json')).urls);
export const replaced = lazy(() => readJson(path.join(FIXTURES, 'references', 'index.json')));
export const tokens = lazy(() => readJson(path.join(BASELINE, 'tokens.json')));

/** Class names the site's build generated. CLAUDE.md: never in component code. */
export const hashedClasses = lazy(() => {
  const set = new Set();
  for (const { id } of allRecords()) for (const f of fs.readdirSync(path.join(COMPONENTS, id)).filter((n) => n.startsWith('outer'))) {
    for (const m of fs.readFileSync(path.join(COMPONENTS, id, f), 'utf8').matchAll(/ class="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (/^_?[\w-]{7,8}$/.test(c) && /[A-Z]/.test(c)) set.add(c);
  }
  return set;
});

/** Bytes that must never be part of a build: the baseline's and the checks' own pictures of the answer, and the site's stylesheets. */
export const answerHashes = lazy(() => {
  const set = new Map();
  for (const [f, h] of Object.entries(readJson(path.join(BASELINE, 'manifest.json')).files)) if (/\.png$|^css\/(?!google)/.test(f)) set.set(h, `baseline/${f}`);
  for (const d of ['plates', 'references']) for (const e of fs.readdirSync(path.join(FIXTURES, d), { recursive: true })) if (e.endsWith('.png')) set.set(sha256(fs.readFileSync(path.join(FIXTURES, d, e))), `checks/fixtures/${d}/${e}`);
  return set;
});

const token = (t, name, width) => {
  const inline = Object.fromEntries((t.inlineOnHtml[width] ?? '').split(';').filter(Boolean).map((x) => x.split(':').map((y) => y.trim())));
  return inline[name];
};
/** Resolved value of every root property for a theme, mode and width. Other widths were read for `classic` only. */
export function expectedTokens(theme, mode, width) {
  const t = tokens();
  const out = {};
  for (const [name, { authored, resolved }] of Object.entries(t.themes[theme][mode])) {
    let v = resolved;
    if (width !== 1440) {
      v = t.responsive.properties[name]?.[width]?.resolved ?? v;
      // The site's script sets two heights on <html>; what is built from them follows.
      if (/var\(--layout-(tabbar|header)-height\)/.test(authored ?? '')) v = authored.replace(/var\((--layout-(?:tabbar|header)-height)\)/g, (_, n) => token(t, n, width)).replace(/env\([^)]*\)/g, '0px');
      v = token(t, name, width) ?? v;
    }
    out[name] = v;
  }
  return out;
}
export const widthsFor = (theme) => (theme === 'classic' ? WIDTHS : [1440]);
