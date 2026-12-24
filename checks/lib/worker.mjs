// One process, one browser, two pages (most of a check is waiting for frames). Takes jobs from run.mjs until there are none.
import fs from 'node:fs';
import { actionJob, componentJob, iconsJob, screenJob, tokensJob } from './jobs.mjs';
import { openBrowser, openBuild, openLane, storyIndex } from './page.mjs';
import { tokens } from './baseline.mjs';

const JOBS = { action: actionJob, component: componentJob, icons: iconsJob, screen: screenJob, tokens: tokensJob };
const LANES = Number(process.env.CHECKS_LANES ?? 1);
let browser; let lanes; let used;

/** Site properties the build's own files refer to (TOK-4). */
function usedNames(site) {
  const names = Object.keys(tokens().themes.classic.light);
  const text = (site.files?.() ?? []).filter((f) => /\.(css|js|mjs|html)$/.test(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const used = new Set([...text.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]));
  return new Set(names.filter((n) => used.has(n)));
}

process.on('message', async (m) => {
  if (m.open) {
    try {
      const site = await openBuild(m.open);
      const stories = storyIndex(site);
      browser = await openBrowser();
      lanes = await Promise.all(Array.from({ length: LANES }, async () => ({ ...(await openLane(browser, site)), stories })));
      for (let lane = 0; lane < LANES; lane++) process.send({ lane });
    } catch (e) { process.send({ fatal: e.message }); }
    return;
  }
  if (m.close) { await browser?.close().catch(() => {}); process.exit(0); }
  const env = lanes[m.lane];
  if (m.job.kind === 'tokens') env.usedNames = used ??= usedNames(env.site);
  try { process.send({ lane: m.lane, results: await JOBS[m.job.kind](env, m.job) }); } catch (e) {
    // A job that breaks is a failure of what it was checking, never a gap in the report.
    process.send({ lane: m.lane, results: [{ group: m.job.group ?? m.job.component ?? { icons: 'icons', screen: 'screens', tokens: 'tokens' }[m.job.kind], check: 'ran to the end', where: { variant: m.job.variant, state: m.job.state, action: m.job.name, screen: m.job.screen, width: m.job.width }, failures: [{ what: 'check', expected: 'no error', actual: e.stack.split('\n').slice(0, 4).join(' | ') }] }] });
  }
});
process.on('disconnect', () => process.exit(0));
