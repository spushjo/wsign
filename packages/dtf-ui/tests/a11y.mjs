// Runs axe on every component story in light and dark and writes the findings to docs/A11Y-GAPS.md (A11Y-1).
// Needs a built Storybook. The gaps are the site's own: they are listed, not fixed.
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const built = path.join(repo, 'storybook-static');
const doc = path.join(repo, 'docs/A11Y-GAPS.md');
const ids = { button: ['CMP-01', 'Button'], 'icon-button': ['CMP-02', 'IconButton'], 'link-button': ['CMP-03', 'LinkButton'], field: ['CMP-04', 'Field'], textarea: ['CMP-05', 'Textarea'], select: ['CMP-06', 'Select'], checkbox: ['CMP-07', 'Checkbox'], radio: ['CMP-08', 'Radio'], 'popover-menu': ['CMP-10', 'Popover menu'], modal: ['CMP-11', 'Modal'], alert: ['CMP-12', 'Alert'], skeleton: ['CMP-13', 'Skeleton'], author: ['CMP-14', 'Avatar and Author'], 'reaction-item': ['CMP-15', 'ReactionItem'], 'post-card': ['CMP-16', 'Post card'], 'news-widget': ['CMP-17', 'News widget'], comment: ['CMP-18', 'Comment'], 'subsite-card': ['CMP-19', 'Subsite card'], header: ['CMP-20', 'Header'], 'sidebar-navigation': ['CMP-21', 'Sidebar navigation'], 'tab-bar': ['CMP-22', 'Tab bar'], search: ['CMP-23', 'Search'] };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const f = path.join(built, decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(built) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; r.end(); return; }
  r.setHeader('content-type', types[path.extname(f)] ?? 'application/octet-stream'); r.end(fs.readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => { server.once('listening', r); });
const stories = Object.values(JSON.parse(fs.readFileSync(path.join(built, 'index.json'), 'utf8')).entries).filter((s) => ids[s.title]);
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const browser = await chromium.launch({ channel: 'chromium' });
const found = {};
const queue = stories.flatMap((s) => ['light', 'dark'].map((mode) => ({ ...s, mode })));
let failed = 0;
await Promise.all([1, 2, 3].map(async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.route((u) => u.hostname !== '127.0.0.1', (r) => r.abort());
  for (let job = queue.shift(); job; job = queue.shift()) {
    try {
      await page.setViewportSize({ width: job.title === 'tab-bar' ? 390 : 1440, height: 900 });
      await page.goto(`http://127.0.0.1:${server.address().port}/iframe.html?id=${job.id}&viewMode=story&globals=mode:${job.mode}`);
      await page.waitForSelector('#storybook-root > *');
      // A window that is still fading in would be measured with paler colours.
      await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); });
      await page.evaluate(axe);
      // Rules about whole pages say nothing about a component on its own.
      const violations = await page.evaluate(() => window.axe.run('#storybook-root', { resultTypes: ['violations'], rules: Object.fromEntries(['region', 'landmark-one-main', 'page-has-heading-one', 'bypass', 'document-title', 'html-has-lang'].map((r) => [r, { enabled: false }])) }).then((r) => r.violations.map((v) => ({ id: v.id, help: v.help, impact: v.impact, nodes: v.nodes.map((n) => ({ target: String(n.target.at(-1)), ratio: n.any[0]?.data?.contrastRatio })) }))));
      for (const v of violations) {
        const row = ((found[job.title] ??= {})[v.id] ??= { help: v.help, impact: v.impact, stories: new Set(), targets: new Set(), ratio: Infinity });
        row.stories.add(job.id);
        for (const n of v.nodes) { row.targets.add(n.target.replace(/:nth-child\(\d+\)/g, '').split('>').at(-1).trim()); if (n.ratio && n.ratio < row.ratio) { row.ratio = n.ratio; row.mode = job.mode; } }
      }
    } catch (e) { failed += 1; console.error(job.id, job.mode, e.message.split('\n')[0]); }
  }
}));
await browser.close(); server.close();
if (failed) { console.error(`${failed} stories could not be scanned`); process.exit(1); }
const lines = ['| Component | axe rule | Impact | What it says | Where | Stories |', '|---|---|---|---|---|---|'];
for (const [title, [id, name]] of Object.entries(ids)) {
  const rules = Object.entries(found[title] ?? {});
  if (!rules.length) lines.push(`| ${id} ${name} | none | | | | |`);
  for (const [rule, r] of rules) lines.push(`| ${id} ${name} | ${rule} | ${r.impact} | ${r.help}${r.ratio < Infinity ? `. Lowest ratio ${r.ratio} (${r.mode})` : ''} | ${[...r.targets].slice(0, 4).map((t) => `\`${t.replaceAll('|', '\\|')}\``).join(', ')}${r.targets.size > 4 ? ` and ${r.targets.size - 4} more` : ''} | ${r.stories.size} |`);
}
const text = fs.readFileSync(doc, 'utf8');
const [start, end] = ['<!-- axe: written by npm run test:a11y -->', '<!-- /axe -->'];
if (!text.includes(start) || !text.includes(end)) throw new Error(`${doc} has no place for the findings`);
fs.writeFileSync(doc, text.slice(0, text.indexOf(start) + start.length) + '\n' + lines.join('\n') + '\n' + text.slice(text.indexOf(end)));
console.log(lines.join('\n'));
