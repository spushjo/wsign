// Writes baseline/manifest.json: run it last. `node manifest.mjs --check` verifies the hashes instead.
import fs from 'node:fs';
import path from 'node:path';
import { BASELINE, CACHE, CONTEXT, ORIGIN, PAGES, VIEWPORTS } from './config.mjs';
import { readJson, sha256, writeJson } from './lib/browser.mjs';

const file = path.join(BASELINE, 'manifest.json');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = Object.fromEntries(walk(BASELINE).filter((f) => f !== file).map((f) => [path.relative(BASELINE, f).replaceAll('\\', '/'), sha256(fs.readFileSync(f))]).sort(([a], [b]) => (a < b ? -1 : 1)));

if (process.argv.includes('--check')) {
  const want = readJson(file).files;
  const bad = [...new Set([...Object.keys(want), ...Object.keys(files)])].filter((f) => want[f] !== files[f]);
  console.log(bad.length ? `FAIL: ${bad.length} files differ, first: ${bad.slice(0, 5).join(', ')}` : `OK: ${Object.keys(files).length} files match the manifest`);
  process.exit(bad.length ? 1 : 0);
}
const visits = readJson(path.join(CACHE, 'visits.json'));
const css = [...new Set(visits.flatMap((v) => v.css))].sort();
writeJson(file, {
  capturedAt: { from: visits.map((v) => v.at).sort()[0], to: visits.map((v) => v.at).sort().at(-1) },
  writtenAt: new Date().toISOString(),
  browser: readJson(path.join(CACHE, 'browser.json')),
  settings: { ...CONTEXT, viewports: VIEWPORTS, componentScales: [1, 2], screenScale: 1, profile: 'clean and signed out; visits marked signedIn use the demo account session' },
  provisional: { 'B-3': 'No written approval for automated captures is on file', 'B-4': { post: ORIGIN + PAGES.post, subsite: ORIGIN + PAGES.subsite } },
  urlsVisited: visits.map(({ url, finalUrl, status, width, at }) => ({ url, ...(finalUrl !== url && { finalUrl }), status, width, at })),
  cssFiles: css.map((u) => (u.startsWith(ORIGIN) ? path.basename(new URL(u).pathname) : u)),
  siteBuilds: css.filter((u) => /\/index-[^/]+\.css$/.test(u)).map((u) => path.basename(u)),
  files,
});
console.log(`manifest: ${Object.keys(files).length} files, ${visits.length} page loads, ${css.length} stylesheets`);
if (css.filter((u) => /\/index-[^/]+\.css$/.test(u)).length > 1) { console.error('WARNING: pages come from more than one deploy of the site. Record everything again in one run.'); process.exitCode = 1; }
