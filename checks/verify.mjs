// npm run verify [-- --only tokens|icons|screens|<component>] [--theme <name>]
// Compares storybook-static/ with baseline/. Exit code 0 only when everything checked passes. See checks/CONTRACT.md.
import fs from 'node:fs';
import path from 'node:path';
import { BUILD, LIMITS, REPORTS, THEMES } from './config.mjs';
import { checkBaseline } from './lib/integrity.mjs';
import { allRecords, replaced, tokens } from './lib/baseline.mjs';
import { run, tally, writeReport } from './lib/run.mjs';

const NOT_COVERED = ['BEH-1 beyond the actions listed in checks/CONTRACT.md, such as the change between modal steps, and BEH-2', 'PIX-3, PIX-4, REF, ENG-1, DEL and A11Y requirements', 'the nine themes outside the scope of SPEC.md'];

const usage = (message) => { console.error(`${message}\n\nUsage: npm run verify -- [--only tokens|icons|screens|<component>] [--theme <name>]\nComponents: ${components.join(', ')}\nThemes: ${themes.join(', ')}`); process.exit(2); };
const components = [...new Set(allRecords().map((r) => r.component))];
const themes = Object.keys(tokens().themes);
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const [, name, inline] = process.argv[i].match(/^--(only|theme)(?:=(.*))?$/) ?? usage(`Unknown argument: ${process.argv[i]}`);
  if (name in args) usage(`--${name} was given twice`);
  args[name] = inline ?? process.argv[++i] ?? usage(`--${name} needs a value`);
}
if (args.only && !['tokens', 'icons', 'screens', ...components].includes(args.only)) usage(`Nothing is called "${args.only}"`);
if (args.theme && !themes.includes(args.theme)) usage(`The baseline has no theme "${args.theme}"`);
// Components and screens were captured in the themes in scope only. The others have token values and nothing else.
const tokensOnly = args.theme && !THEMES.includes(args.theme);
if (tokensOnly && args.only && args.only !== 'tokens') usage(`The baseline has only token values for "${args.theme}": there is nothing to compare ${args.only} with`);

const t0 = Date.now();
fs.rmSync(path.join(REPORTS, 'images'), { recursive: true, force: true });
const reportFile = path.join(REPORTS, 'verify.json');
const base = { startedAt: new Date(t0).toISOString(), arguments: args, complete: !args.only && !args.theme, build: path.relative(process.cwd(), BUILD), limits: LIMITS };

const integrity = await checkBaseline();
const integrityFailures = integrity.failures.map((f) => ({ group: 'baseline files', check: 'SHA-256', ...f }));
if (integrity.failures.length) {
  writeReport(reportFile, { ...base, passed: false, stopped: 'The baseline is not the one in the manifest, so nothing was compared with it', groups: { 'baseline files': { pass: integrity.passed, fail: integrity.failures.length } }, failures: integrityFailures });
  console.error(`baseline/ does not match its manifest: ${integrity.failures.length} file(s). Nothing else was checked.`);
  for (const f of integrity.failures.slice(0, 20)) console.error(`  ${f.file}: expected ${f.expected}, found ${f.actual}`);
  process.exit(1);
}
console.log(`baseline/: ${integrity.passed} hashes match the manifest`);

const o = args.only;
const scope = {
  tokens: !o || o === 'tokens' ? (args.theme ? [args.theme] : THEMES) : [],
  icons: !tokensOnly && (!o || o === 'icons') ? null : false,
  screens: !tokensOnly && (!o || o === 'screens') ? undefined : [],
  records: tokensOnly || ['tokens', 'icons', 'screens'].includes(o) ? [] : o ? allRecords().filter((r) => r.component === o).map((r) => r.id) : undefined,
  componentTheme: tokensOnly ? null : args.theme ?? THEMES[0],
};
let outcome;
try { outcome = await run({ build: { dir: BUILD }, scope, partial: !base.complete }); } catch (e) {
  writeReport(reportFile, { ...base, passed: false, stopped: e.message, groups: {}, failures: [] });
  console.error(`The checks could not run: ${e.message}`); process.exit(1);
}
const groups = { 'baseline files': { pass: integrity.passed, fail: 0 }, ...tally(outcome.results) };
const failed = outcome.results.filter((r) => r.failures.length);
const passed = failed.length === 0;
const notes = Object.entries(replaced().images).map(([f, why]) => `baseline/components/${f} was not used: ${why}. Compared with checks/fixtures/references/${f}`);
for (const [f, list] of Object.entries(replaced().styles)) for (const x of list) notes.push(`baseline/components/${f}: ${x.property} of ${x.element} was recorded in the same blank capture as "${x.recorded}". Compared with "${x.use}"`);

console.log(`\n${'component'.padEnd(22)}${'pass'.padStart(8)}${'fail'.padStart(8)}`);
for (const [name, g] of Object.entries(groups).sort(([a], [b]) => order(a) - order(b) || (a < b ? -1 : 1))) console.log(`${name.padEnd(22)}${String(g.pass).padStart(8)}${String(g.fail).padStart(8)}`);
function order(g) { return ['baseline files', 'stories', 'tokens', 'icons'].indexOf(g) + 1 || (g === 'screens' ? 99 : 50); }

if (failed.length) {
  console.log('\nFirst failures (all are in reports/verify.json):');
  for (const r of failed.slice(0, 12)) console.log(`  ${r.group} | ${r.check} | ${Object.values(r.where).join(' ')}\n      ${[r.failures[0]].map((f) => `${f.element ? `${f.element} ` : ''}${f.what}: expected ${short(f.expected)}, found ${short(f.actual)}`)}${r.failures.length > 1 ? ` (and ${r.failures.length - 1} more)` : ''}`);
}
function short(v) { const s = typeof v === 'string' ? v : String(JSON.stringify(v)); return s.length > 90 ? `${s.slice(0, 90)}...` : s; }
for (const n of notes) console.log(`\nNote: ${n}`);
if (!base.complete) console.log(`\nPartial run (${Object.entries(args).map(([k, v]) => `--${k} ${v}`).join(' ')}): it does not show that the whole system passes.${tokensOnly ? ` "${args.theme}" is outside the scope of SPEC.md and has token values only.` : ''}`);
console.log(`\n${passed ? 'PASS' : 'FAIL'}: ${Object.values(groups).reduce((n, g) => n + g.pass, 0)} passed, ${Object.values(groups).reduce((n, g) => n + g.fail, 0)} failed, in ${Math.round((Date.now() - t0) / 1000)} s`);

writeReport(reportFile, { ...base, finishedAt: new Date().toISOString(), passed, groups, notes, notCovered: NOT_COVERED, failures: failed.flatMap((r) => r.failures.map((f) => ({ component: r.group, check: r.check, ...r.where, ...f }))) });
process.exit(passed ? 0 : 1);
