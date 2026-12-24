// Plans the jobs, shares them between browsers, and adds up the results.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SCREENS, TOKENS_STORY, WIDTHS, screenStoryId, storyId } from '../config.mjs';
import { allRecords, capture, loadRecord } from './baseline.mjs';
import { openBuild, storyIndex } from './page.mjs';
import { storiesResult } from './jobs.mjs';
import { ACTIONS } from './actions.mjs';

const WORKER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'worker.mjs');
export const WORKERS = Number(process.env.CHECKS_WORKERS ?? Math.max(1, Math.min(8, Math.floor(os.availableParallelism() * 0.67))));

/**
 * scope: { tokens: [themes], icons: null | [names] | false, records: [ids], screens: [ids], componentTheme }.
 * Narrower still, for the self-test: kinds: [job kinds], widths: [widths].
 * Every record, theme, icon and screen in scope is required. partial: the scope was narrowed.
 */
export async function run({ build, scope, partial = false, options = {}, workers = WORKERS }) {
  const records = allRecords();
  const picked = records.filter((r) => !scope.records || scope.records.includes(r.id));
  const jobs = [];
  const cost = (r) => { const rec = loadRecord(r.id); return rec.captures.length * (rec.action ? 2 : 1) * (rec.probeHost ? 1 : 3); };
  for (const theme of scope.tokens ?? []) jobs.push({ kind: 'tokens', theme, cost: 60 });
  if (scope.icons !== false) jobs.push({ kind: 'icons', names: scope.icons ?? undefined, cost: 5 });
  for (const screen of scope.screens ?? SCREENS) for (const width of WIDTHS) jobs.push({ kind: 'screen', screen, width, theme: scope.componentTheme, cost: 50 });
  for (const r of picked) jobs.push({ kind: 'component', ...r, theme: scope.componentTheme, ...options, cost: cost(r) });
  ACTIONS.forEach((a, index) => {
    if (!(a.screen ? (scope.screens ?? SCREENS).includes(a.screen) : picked.some((r) => r.id === a.record))) return;
    for (const width of a.widths) jobs.push({ kind: 'action', index, group: a.group, name: a.name, screen: a.screen, width, theme: scope.componentTheme, cost: a.screen ? 25 : 12 });
  });
  if (scope.kinds || scope.widths) jobs.splice(0, jobs.length, ...jobs.filter((j) => (!scope.kinds || scope.kinds.includes(j.kind)) && (!scope.widths || !j.width || scope.widths.includes(j.width))));
  jobs.sort((a, b) => b.cost - a.cost);

  const results = []; const timing = [];
  const site = await openBuild(build);
  const required = [...(scope.tokens?.length ? [TOKENS_STORY] : []), ...(scope.screens ?? SCREENS).map(screenStoryId), ...picked.map((r) => storyId(r.component, r.variant, r.state))];
  if (required.length) results.push(storiesResult(storyIndex(site), required, partial));

  let next = 0;
  await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, () => new Promise((done, fail) => {
    const w = fork(WORKER, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    let finished = false; let busy = 0; const started = {};
    const give = (lane) => { if (next < jobs.length) { busy++; const job = jobs[next++]; started[lane] = [performance.now(), job]; w.send({ lane, job }); } else if (!busy && !finished) { finished = true; w.send({ close: true }); } };
    w.on('message', (m) => { if (m.fatal) return fail(new Error(m.fatal)); if (m.results) { results.push(...m.results); busy--; const [t, job] = started[m.lane]; timing.push({ job: job.id ?? job.name ?? `${job.kind} ${job.screen ?? job.theme ?? ''} ${job.width ?? ''}`.trim(), ms: Math.round(performance.now() - t) }); } give(m.lane); });
    w.on('exit', (code) => (finished ? done() : fail(new Error(`a check process stopped early (exit code ${code})`))));
    w.send({ open: build });
  })));
  return { results, timing: timing.sort((a, b) => b.ms - a.ms), planned: { records: picked.length, captures: picked.reduce((n, r) => { const rec = loadRecord(r.id); return n + rec.captures.filter((c) => capture(rec, c.width, c.mode)).length; }, 0) } };
}

export function tally(results) {
  const groups = {};
  for (const r of results) { const g = (groups[r.group] ??= { pass: 0, fail: 0 }); if (r.failures.length) g.fail++; else g.pass++; }
  return groups;
}

export function writeReport(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Written in pieces: a build that fails everywhere has more failures than fit in one string.
  const fd = fs.openSync(file, 'w');
  const { failures, ...head } = data;
  fs.writeSync(fd, `${JSON.stringify(head, null, 1).slice(0, -2)},\n "failures": [`);
  failures.forEach((f, i) => fs.writeSync(fd, `${i ? ',' : ''}\n  ${JSON.stringify(f)}`));
  fs.writeSync(fd, '\n ]\n}\n');
  fs.closeSync(fd);
}
