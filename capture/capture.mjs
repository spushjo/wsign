// node capture.mjs            live run, then everything else
// node capture.mjs --offline  reuse the last recording in .cache/
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const stages = [...(process.argv.includes('--offline') ? [] : ['record.mjs']), 'foundations.mjs', 'components.mjs', 'probe-check.mjs', 'coverage.mjs', 'manifest.mjs'];
for (const s of stages) {
  console.log(`\n== ${s}`);
  const { status } = spawnSync(process.execPath, [path.join(here, s)], { stdio: 'inherit' });
  // A blocked browser must stop the run. Failed captures and gaps still belong in the coverage table.
  if (status !== 0) { process.exitCode = 1; if (s === 'record.mjs' || s === 'foundations.mjs') process.exit(status ?? 1); }
}
