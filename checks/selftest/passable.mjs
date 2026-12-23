// node checks/selftest/passable.mjs [component...|tokens|icons|screens]: the site's own markup must pass every check.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPORTS, THEMES } from '../config.mjs';
import { allRecords } from '../lib/baseline.mjs';
import { run, tally, writeReport } from '../lib/run.mjs';

const only = process.argv.slice(2);
const has = (k) => !only.length || only.includes(k);
const t0 = Date.now();
const { results, timing } = await run({
  build: { module: path.join(path.dirname(fileURLToPath(import.meta.url)), 'original.mjs') },
  scope: { tokens: has('tokens') ? THEMES : [], icons: has('icons') ? null : false, screens: has('screens') ? undefined : [], records: only.length ? allRecords().filter((r) => only.includes(r.component)).map((r) => r.id) : undefined, componentTheme: 'classic' },
  partial: only.length > 0, options: { allowSiteClasses: true },
});
const failed = results.filter((r) => r.failures.length);
const groups = tally(results);
writeReport(path.join(REPORTS, 'passable.json'), { groups, timing, failures: failed.flatMap((r) => r.failures.map((f) => ({ component: r.group, check: r.check, ...r.where, ...f }))) });
for (const [n, g] of Object.entries(groups)) console.log(n.padEnd(22), String(g.pass).padStart(6), String(g.fail).padStart(6));
console.log(`${failed.length ? 'FAIL' : 'PASS'} in ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(failed.length ? 1 : 0);
