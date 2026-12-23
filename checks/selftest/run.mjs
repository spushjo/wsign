// npm run verify:selftest. Shows that the checks can fail (MET-4): the untouched replica must pass, and every fault planted
// in it, one at a time, must be caught by the check that is meant to catch it. Exit code 0 only then.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE, REPORTS } from '../config.mjs';
import { checkBaseline } from '../lib/integrity.mjs';
import { WORKERS, run, tally, writeReport } from '../lib/run.mjs';
import { SCOPE, replicaFiles, writeBuild } from './make-replica.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(REPORTS, 'selftest');
const AT_ONCE = Math.max(1, Math.min(4, Math.floor(WORKERS / 2)));

/** Replaces text that must be there exactly once, so a fault that was not planted cannot look like one that was missed. */
const swap = (file, from, to) => (files) => {
  const parts = files[file].split(from);
  if (parts.length !== 2) throw new Error(`${file} has "${from}" ${parts.length - 1} times, not once`);
  files[file] = parts.join(to);
};
/** Changes one token in the block of one theme and mode at 1440 px, for the attribute only. */
const token = (theme, mode, name, change) => (files) => {
  const start = files['tokens.css'].indexOf(`:root[data-theme="${theme}"][data-color-mode="${mode}"]`);
  const end = files['tokens.css'].indexOf('}', start);
  const block = files['tokens.css'].slice(start, end);
  const now = block.match(new RegExp(`${name}: ([^;]+);`))[1];
  const next = change(now, files);
  if (start < 0 || next === now) throw new Error(`${name} did not change`);
  files['tokens.css'] = files['tokens.css'].slice(0, start) + block.replace(`${name}: ${now};`, `${name}: ${next};`) + files['tokens.css'].slice(end);
};
const valueOf = (files, theme, mode, name) => { const s = files['tokens.css']; const at = s.indexOf(`:root[data-theme="${theme}"][data-color-mode="${mode}"]`); return s.slice(at).match(new RegExp(`${name}: ([^;]+);`))[1]; };
const withoutStory = (id) => (files) => { const index = JSON.parse(files['index.json']); if (!index.entries[id]) throw new Error(`no story ${id}`); delete index.entries[id]; files['index.json'] = JSON.stringify(index); };
const withoutTheme = (theme) => (files) => { const n = files['tokens.css'].length; files['tokens.css'] = files['tokens.css'].replace(new RegExp(`:root\\[data-theme="${theme}"\\][^{]*\\{[^}]*\\}`, 'g'), ''); if (files['tokens.css'].length === n) throw new Error('nothing removed'); };

// Each fault: what is planted, and the failure that must result: [component, check, property]. Other failures may come with it.
const FAULTS = [
  ['a colour off by 1 in one channel', 'Button text #ffffff to #fffffe', swap('style.css', 'color: #fff;', 'color: #fffffe;'), ['button', 'styles', 'color']],
  ['a colour off by 1 in one channel', 'token --theme-color-accent, blue channel + 1', token('classic', 'light', '--theme-color-accent', (v) => v.replace(/[0-9a-f]{2}$/i, (h) => (parseInt(h, 16) ^ 1).toString(16).padStart(2, '0'))), ['tokens', 'values', '--theme-color-accent']],
  ['padding off by 1px', 'card padding 20px to 21px', swap('style.css', '  padding: 20px;', '  padding: 21px;'), ['news-widget', 'styles', 'padding-top']],
  ['font weight 500 changed to 400', 'Button', swap('style.css', '  font-weight: 500;\n  font-size: 15px;', '  font-weight: 400;\n  font-size: 15px;'), ['button', 'styles', 'font-weight']],
  ['line height off by 1px', 'Button 15px to 16px', swap('style.css', 'line-height: 15px;', 'line-height: 16px;'), ['button', 'styles', 'line-height']],
  ['radius 9px changed to 8px', 'Button, not rounded', swap('style.css', 'border-radius: 9px;', 'border-radius: 8px;'), ['button', 'styles', 'border-top-left-radius']],
  ['a missing inset shadow', 'secondary Button, light, at rest', swap('style.css', '0 0 2px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.06);', '0 0 2px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.1);'), ['button', 'styles', 'box-shadow']],
  ['a hover colour equal to the default colour', 'primary Button', swap('style.css', '.ds-button:hover { background-color: var(--theme-color-accent-strong); }', '.ds-button:hover { background-color: var(--theme-color-accent); }'), ['button', 'styles', 'background-color']],
  ['a dark value used in light mode', 'token --theme-color-text-secondary', token('classic', 'light', '--theme-color-text-secondary', (_, files) => valueOf(files, 'classic', 'dark', '--theme-color-text-secondary')), ['tokens', 'values', '--theme-color-text-secondary']],
  ['a dark value used in light mode', 'secondary Button surface, no token involved', swap('style.css', '--button-surface: #fff;', '--button-surface: #2c2c2d;'), ['button', 'styles', 'background-color']],
  ['one theme missing', 'classic, the theme in scope', withoutTheme('classic'), ['tokens', 'values', '--theme-color-accent']],
  ['one theme missing', 'contrast, while classic is complete', withoutTheme('contrast'), ['tokens', 'values', '--theme-color-accent']],
  ['one icon path altered', 'comment, one digit of the path', (files) => { const s = files['spritemap.svg']; const at = s.indexOf(' d="', s.indexOf('id="sprite-comment"')); const i = s.slice(at).search(/\d(?=[a-zA-Z\s])/) + at; files['spritemap.svg'] = `${s.slice(0, i)}${(Number(s[i]) + 1) % 10}${s.slice(i + 1)}`; }, ['icons', 'content', /path.* d$/]],
  ['a missing focus state', 'Button shows no focus ring', swap('style.css', '.ds-button:disabled {', '.ds-button:focus-visible { outline: none; }\n.ds-button:disabled {'), ['button', 'styles', 'outline-style']],
  ['a missing focus state', 'the focus story is not there', withoutStory('button--size-m-type-primary-focus'), ['button', 'story', 'story']],
  ['plain round corners where the site uses a superellipse', 'card', swap('style.css', '  corner-shape: superellipse(1.3);\n', ''), ['news-widget', 'styles', /^corner-/]],
  // Not in the list of twelve.
  ['extra: dark mode missing', 'components stay light', swap('stories.js', 'dataset.colorMode = globals.mode', "dataset.colorMode = 'light'"), ['button', 'story', 'data-color-mode']],
  ['extra: one variant missing', 'Button, not rounded', withoutStory('button--size-m-type-primary-not-rounded-default'), ['stories', 'one story per record', 'story']],
  ['extra: one element moved by 1px', 'comment counter in the card', swap('style.css', '.ds-news-title { margin-right: 8px; }', '.ds-news-title { margin-right: 9px; }'), ['news-widget', 'boxes', /./]],
];
const visible = "[...host.querySelectorAll(SEL)].find(e=>{const b=e.getBoundingClientRect();return b.width&&b.height&&b.top>=0&&b.bottom<innerHeight})";
const SCREEN_FAULTS = [
  ['extra: one element moved by 1px on a screen', 'the first button in view on SCR-1', `(${visible.replace('SEL', "'[data-component=button]'")}).style.translate='1px 0';`, ['screens', 'components', /./]],
  ['extra: one icon removed from a screen', 'the first icon in view on SCR-1', `(${visible.replace('SEL', "'svg:has(> use)'")}).firstElementChild.remove();`, ['screens', 'icons', /./]],
];

const started = Date.now();
const failuresOf = (results) => results.flatMap((r) => r.failures.map((f) => ({ component: r.group, check: r.check, ...r.where, ...f })));
const meets = (f, [component, check, what]) => f.component === component && f.check === check && (what instanceof RegExp ? what.test(f.what) : f.what === what);
const short = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > 46 ? `${s.slice(0, 43)}...` : s; };
function judge([name, planted, , expected], failures) {
  const hits = failures.filter((f) => meets(f, expected));
  const checks = {}; for (const f of failures) (checks[`${f.component}: ${f.check}`] ??= []).push(f);
  return { fault: name, planted, caught: hits.length > 0, by: hits.length ? `${expected[0]}: ${expected[1]} (${hits[0].what}: ${short(hits[0].expected)}, found ${short(hits[0].actual)})` : 'nothing', also: Object.keys(checks).filter((k) => k !== `${expected[0]}: ${expected[1]}`), failures: failures.length };
}

fs.rmSync(OUT, { recursive: true, force: true });
const clean = replicaFiles();
const original = path.join(HERE, 'original.mjs');
const screens = { tokens: [], icons: false, records: [], screens: ['SCR-1'], componentTheme: 'classic' };
// Everything is planted before anything runs: a fault that cannot be planted stops the self-test.
const tasks = [
  { build: { dir: writeBuild(path.join(OUT, 'untouched'), clean) }, scope: SCOPE },
  { build: { module: original }, scope: screens, partial: true },
  ...FAULTS.map((fault, i) => { const files = { ...clean }; fault[2](files); return { fault, build: { dir: writeBuild(path.join(OUT, `fault-${i + 1}`), files) }, scope: SCOPE }; }),
  ...SCREEN_FAULTS.map((fault) => ({ fault, build: { module: original, options: { screenScript: fault[2] } }, scope: screens, partial: true })),
];
// The first thing verify does: a baseline file with one byte changed, one removed and one added.
async function alteredBaseline() {
  const rows = [];
  const copy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'verify-selftest-')), 'baseline');
  try {
    await fs.promises.cp(BASELINE, copy, { recursive: true });
    const [a, b] = Object.keys(JSON.parse(fs.readFileSync(path.join(copy, 'manifest.json'), 'utf8')).files);
    const steps = [
      ['one byte changed', a, (f) => { const x = fs.readFileSync(f); x[x.length >> 1] ^= 1; fs.writeFileSync(f, x); }],
      ['one file removed', b, (f) => fs.rmSync(f)],
      ['one file added', 'added.txt', (f) => fs.writeFileSync(f, 'x')],
    ];
    if ((await checkBaseline(copy)).failures.length) throw new Error('the copy of baseline/ does not match its manifest');
    for (const [, file, change] of steps) change(path.join(copy, file));
    const { failures } = await checkBaseline(copy);
    for (const [what, file] of steps) { const f = failures.find((x) => x.file === `baseline/${file}`); rows.push({ fault: `extra: baseline/ altered, ${what}`, planted: file, caught: Boolean(f), by: f ? `baseline files: SHA-256 (${short(f.expected)}, found ${short(f.actual)})` : 'nothing', also: [], failures: f ? 1 : 0 }); }
  } finally { fs.rmSync(path.dirname(copy), { recursive: true, force: true }); }
  return rows;
}
const altered = alteredBaseline();
let next = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (next < tasks.length) { const t = tasks[next++]; t.results = (await run({ build: t.build, scope: t.scope, partial: t.partial, workers: Math.max(1, Math.floor(WORKERS / AT_ONCE)) })).results; }
}));
const [replica, screen, ...faulty] = tasks;
const rows = faulty.map((t) => judge(t.fault, failuresOf(t.results)));

rows.push(...await altered);

const controls = [['replica, untouched', replica], ['SCR-1 from the site\'s own markup, untouched', screen]].map(([name, t]) => { const g = Object.values(tally(t.results)); return { name, pass: g.reduce((n, x) => n + x.pass, 0), fail: g.reduce((n, x) => n + x.fail, 0), failures: failuresOf(t.results) }; });
for (const c of controls) console.log(`${c.name}: ${c.fail ? 'FAIL' : 'PASS'}, ${c.pass} passed, ${c.fail} failed`);
for (const f of controls.flatMap((c) => c.failures).slice(0, 10)) console.log(`  ${JSON.stringify(f)}`);
console.log('\n| Fault | Planted in | Result | Caught by | Also failed |\n|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.fault} | ${r.planted} | ${r.caught ? 'caught' : 'MISSED'} | ${r.by.replaceAll('|', '\\|')} | ${r.also.join(', ') || '-'} |`);
const missed = rows.filter((r) => !r.caught).length;
const ok = !missed && controls.every((c) => c.pass > 0 && !c.fail);
console.log(`\n${ok ? 'PASS' : 'FAIL'}: ${rows.length - missed} of ${rows.length} faults caught, in ${Math.round((Date.now() - started) / 1000)} s`);
writeReport(path.join(REPORTS, 'selftest.json'), { passed: ok, controls: controls.map(({ failures, ...c }) => c), rows, failures: controls.flatMap((c) => c.failures) });
process.exit(ok ? 0 : 1);
