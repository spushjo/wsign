// Builds the coverage table from the files on disk, not from the definitions.
import fs from 'node:fs';
import path from 'node:path';
import { BASELINE } from './config.mjs';
import { readJson } from './lib/browser.mjs';

const BUTTON = ['s', 'm', 'l', 'xl'].flatMap((s) => ['primary', 'secondary', 'positive', 'negative', 'minimal', 'transparent', 'translucent', 'glass', 'fancy', 'subtle', 'outline', 'overlay'].map((t) => `size-${s}_type-${t}/default`));
// SPEC.md section 5, minimum coverage: label -> records that satisfy it (folder names under components/<name>/).
const SPEC = {
  'CMP-01 Button': ['button', { '48 size and type pairs': BUTTON }],
  'CMP-02 IconButton': ['icon-button', { 'sizes and types found': ['default/default', 'icon-16/default', 'active/default', 'attention/default', 'filled/default', 'negative/default', 'glass/default', 'fixed-40/default'] }],
  'CMP-03 LinkButton': ['link-button', { 'types found': ['default/default', 'small/default', 'tiny/default', 'default_fancy/default', 'default_link/default'] }],
  'CMP-04 Field': ['field', { empty: ['default/empty'], filled: ['default/filled'], focus: ['default/focus'], error: ['default/error'], disabled: ['default/disabled'] }],
  'CMP-05 Textarea': ['textarea', { empty: ['default/empty'], filled: ['default/filled'], focus: ['default/focus'], error: ['default/error'], disabled: ['default/disabled'] }],
  'CMP-06 Select': ['select', { closed: ['default/closed'], open: ['default/open'], selected: ['default/selected'], disabled: ['default/disabled'] }],
  'CMP-07 Checkbox': ['checkbox', { off: ['off/default'], on: ['on/default'], disabled: ['off/disabled', 'on/disabled'] }],
  'CMP-08 Radio': ['radio', { off: ['off/default'], on: ['on/default'], disabled: ['off/disabled', 'on/disabled'] }],
  'CMP-10 Popover menu': ['popover-menu', { open: ['with-icons/open'], 'item hover': ['with-icons/item-hover'], 'selected item': ['with-selected-item/open'] }],
  'CMP-11 Modal': ['modal', { 'open with overlay at 3 widths': ['default/open@1440', 'default/open@768', 'default/open@390'], 'two steps at 3 widths': [1440, 768, 390].flatMap((w) => [`steps_first/open@${w}`, `steps_second/open@${w}`]) }, { 'step change, both directions': [1440, 768, 390].flatMap((w) => [`motion/modal-steps/${w}.json`, ...['light', 'dark'].flatMap((m) => ['forward', 'back'].flatMap((d) => ['000', '050', '100', '150', '200'].map((t) => `motion/modal-steps/${w}.${m}.${d}.${t}ms.png`)))]) }],
  'CMP-12 Alert': ['alert', { 'types found': ['success/default', 'error/default', 'warning/default'] }],
  'CMP-13 Skeleton': ['skeleton', { bar: ['bar/default'], circle: ['circle/default'], content: ['content/default'] }],
  'CMP-14 Avatar and Author': ['author', { 'with subsite': ['post_40_with-subsite/default'], 'without subsite': ['post_40_without-subsite/default'], 'sizes found': ['comment_36/default', 'avatar_subsite-page_90/default', 'avatar_content-comment_28/default'] }],
  'CMP-15 ReactionItem': ['reaction-item', { 'unselected, with count': ['with-count/default'], selected: ['with-count_selected/default'] }],
  'CMP-16 Post card': ['post-card', { 'text only': ['text-only/default'], image: ['image/default'], 'video still': ['video-still/default'], repost: ['repost/default'] }],
  'CMP-17 News widget': ['news-widget', { default: ['default/default'] }],
  'CMP-18 Comment': ['comment', { 'top level': ['top-level_replies-collapsed/default'], nested: ['nested/default'], 'with media': ['with-media/default'], collapsed: ['top-level_replies-collapsed/default'] }],
  'CMP-19 Subsite card': ['subsite-card', { subscribed: ['subscribed/default'], 'not subscribed': ['not-subscribed/default'] }],
  'CMP-20 Header': ['header', { 'signed out': ['signed-out/default'], 'signed in': ['signed-in/default'] }],
  'CMP-21 Sidebar navigation': ['sidebar-navigation', { 'signed out': ['signed-out/default'], 'signed in': ['signed-in/default'], 'active item': ['item_active/default'] }],
  'CMP-22 Tab bar': ['tab-bar', { default: ['default/default@390'], 'active item': ['active-item/default@390'] }],
  'CMP-23 Search': ['search', { button: ['button/default', 'button/hover'], empty: ['open_empty/default'], loading: ['open_loading/default'], results: ['open_results/default', 'open_results/option-hover'], 'no results': ['open_no-results/default'], 'recent items': ['open_recent/default'] }],
  // Not a component: static parts of a screen.
  'SCR-6 Post editor': ['editor', { 'just opened at 3 widths': ['default/default@1440', 'default/default@768', 'default/default@390'] }],
};
const gaps = readJson(path.join(BASELINE, 'gaps.json'));
const root = path.join(BASELINE, 'components');
/** A record counts only if every file it names exists and is not empty. */
function load(dir) {
  const f = path.join(dir, 'record.json');
  if (!fs.existsSync(f)) return null;
  const r = readJson(f);
  const need = [...Object.values(r.html), ...r.captures.flatMap((c) => (c.sameAs ? [] : [c.styles, ...Object.values(c.screenshots ?? { none: { file: 'MISSING' } }).map((s) => s.file)]))];
  r.broken = need.filter((n) => !fs.existsSync(path.join(dir, n)) || fs.statSync(path.join(dir, n)).size === 0);
  r.modes = new Set(r.captures.map((c) => c.mode));
  r.widths = new Set(r.captures.map((c) => c.width));
  return r;
}
let bad = 0;
const rows = [];
for (const [label, [dir, want, files = {}]] of Object.entries(SPEC)) {
  const base = path.join(root, dir);
  const recs = {};
  for (const v of fs.existsSync(base) ? fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()) : []) for (const s of fs.readdirSync(path.join(base, v.name))) { const r = load(path.join(base, v.name, s)); if (r) recs[`${v.name}/${s}`] = r; }
  const missing = [];
  for (const [name, paths] of Object.entries(want)) {
    const lack = paths.filter((p) => { const [k, w] = p.split('@'); const r = recs[k]; return !r || r.broken.length || r.modes.size < 2 || (w && !r.widths.has(+w)); });
    if (lack.length) missing.push(lack.length === paths.length ? name : `${name} (${lack.length} of ${paths.length})`);
  }
  for (const [name, paths] of Object.entries(files)) { // files outside components/
    const lack = paths.filter((p) => !fs.existsSync(path.join(BASELINE, p)) || fs.statSync(path.join(BASELINE, p)).size === 0);
    if (lack.length) missing.push(lack.length === paths.length ? name : `${name} (${lack.length} of ${paths.length})`);
  }
  const total = Object.keys(want).length + Object.keys(files).length;
  const broken = Object.entries(recs).filter(([, r]) => r.broken.length);
  const known = gaps.known[dir] ?? [];
  const failed = gaps.failedCaptures.filter((f) => f.component === dir);
  bad += broken.length + failed.length + missing.length;
  const variants = new Set(Object.keys(recs).map((k) => k.split('/')[0]));
  const states = [...new Set(Object.keys(recs).map((k) => k.split('/')[1]))].sort((a, b) => (a === 'default' ? -1 : b === 'default' ? 1 : a.localeCompare(b)));
  const sources = Object.values(recs).reduce((n, r) => ({ ...n, [r.source]: (n[r.source] ?? 0) + 1 }), {});
  rows.push({ label, dir, required: `${total - missing.length}/${total}`, variants: variants.size, records: Object.keys(recs).length, site: sources.site ?? 0, probe: sources.probe ?? 0, states, missing, known, broken: broken.map(([k, r]) => `${k}: ${r.broken.join(', ')}`), failed });
}
const screens = fs.readdirSync(path.join(BASELINE, 'screens')).filter((f) => f.endsWith('.png'));
const lines = ['# Baseline coverage', '', 'Built by `capture/coverage.mjs` from the files in `baseline/`. "Site" records come from elements dtf.ru rendered; "probe" records from elements built with its own classes and markup.', '',
  '| Component | Minimum met | Variants | Records (site / probe) | States captured | Missing, and why |', '|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.label} | ${r.required} | ${r.variants} | ${r.records} (${r.site} / ${r.probe}) | ${r.states.join(', ') || 'none'} | ${[...r.missing.map((m) => `**REQUIRED, NOT CAPTURED**: ${m}`), ...r.known.map((k) => `**${k.variant}**: ${k.reason}`), ...r.failed.map((f) => `**${f.variant}/${f.state} ${f.width} ${f.mode ?? ''}**: ${f.reason}`), ...r.broken].join('<br>') || 'Nothing'} |`), '',
  `Screens: ${screens.length} of 30 images (${[...new Set(screens.map((s) => s.slice(0, 5)))].join(', ')}). `, ''];
fs.writeFileSync(path.join(BASELINE, 'COVERAGE.md'), lines.join('\n'));
console.log(lines.join('\n'));
if (bad) { console.error(`${bad} unexplained gaps or broken records`); process.exitCode = 1; }
