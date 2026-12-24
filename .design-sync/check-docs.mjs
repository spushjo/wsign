// Checks what a design agent will read: every example in the published notes and in conventions.md is type-checked
// against the library, and rendered with the published bundle in light and dark. Also type-checks components/index.d.ts,
// and looks up every token, class and file that the texts name.
//   node .design-sync/check-docs.mjs
// Needs ds-bundle/ with its layout: run `node .ds-sync/artifact-layout.mjs ./ds-bundle` first. Pictures: .design-sync/.cache/check-docs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.resolve('package.json'));
const { transform } = require('esbuild');
const { chromium } = require('playwright');
const OUT = path.resolve('.design-sync/.cache/check-docs');
const PROJECT = path.resolve('ds-bundle/.artifact/project');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const problems = [];

const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const texts = [
  ...fs.readdirSync(path.join(PROJECT, 'components'), { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(PROJECT, 'components', e.name, 'README.md'))).map((e) => [e.name, path.join(PROJECT, 'components', e.name, 'README.md')]),
  ...(fs.existsSync(path.join(PROJECT, 'guidelines')) ? fs.readdirSync(path.join(PROJECT, 'guidelines')).map((f) => [`guideline-${f.replace(/\.md$/, '')}`, path.join(PROJECT, 'guidelines', f)]) : []),
  ['readme', path.join(PROJECT, 'README.md')],
].map(([name, file]) => ({ name, text: read(file) }));

// 1. Names in the prose: tokens, classes, files.
const css = read(path.join(PROJECT, 'components/bundle.css'));
const tokensCss = read(path.join(PROJECT, 'tokens.css'));
for (const { name, text } of texts) {
  for (const [, token] of text.matchAll(/(?<![\w-])(--[a-z][\w-]*\w)(?![\w*-])/g)) if (!css.includes(`${token}:`) && !tokensCss.includes(`${token}:`)) problems.push(`${name}: ${token} is not in the stylesheets`);
  for (const [, cls] of text.matchAll(/(?:className="|`\.)(dtf-[\w-]+)/g)) if (!css.includes(`.${cls}`)) problems.push(`${name}: .${cls} is not in the stylesheet`);
  for (const [, file] of text.matchAll(/`((?:components|guidelines)\/[\w./-]+\.\w+|tokens\.\w+)`/g)) if (!fs.existsSync(path.join(PROJECT, file))) problems.push(`${name}: ${file} is not in the artifact`);
}

// 2. Types.
const examples = texts.flatMap(({ name, text }) => [...text.matchAll(/```jsx\n([\s\S]*?)```/g)].map((m) => m[1]).filter((c) => /function Example\(/.test(c)).map((code, i) => ({ id: i ? `${name}-${i + 1}` : name, code })));
// As .ts, or --skipLibCheck, which the library's own declarations need, would skip it.
fs.copyFileSync(path.join(PROJECT, 'components/index.d.ts'), path.join(OUT, 'published.ts'));
fs.writeFileSync(path.join(OUT, 'globals.ts'), `import type * as Lib from '../../../packages/dtf-ui/dist/types/index';\ndeclare global { interface Window { DTF: typeof Lib } }\n`);
for (const { id, code } of examples) fs.writeFileSync(path.join(OUT, `${id}.tsx`), `${code}\nexport default Example;\n`);
const files = ['globals.ts', 'published.ts', ...examples.map(({ id }) => `${id}.tsx`)].map((f) => path.join(OUT, f));
const tsc = spawnSync(process.execPath, [require.resolve('typescript/bin/tsc'), ...files, '--noEmit', '--pretty', 'false', '--strict', '--noImplicitAny', 'false', '--skipLibCheck', '--allowUmdGlobalAccess', '--jsx', 'react-jsx', '--target', 'ES2022', '--lib', 'ES2022,DOM,DOM.Iterable', '--module', 'ESNext', '--moduleResolution', 'bundler', '--resolveJsonModule', '--types', 'vite/client'], { encoding: 'utf8', cwd: path.resolve('packages/dtf-ui') });
const groups = [];
for (const l of tsc.stdout.replace(/\r/g, '').split('\n').filter(Boolean)) { if (/^\s/.test(l) && groups.length) groups.at(-1).push(l.trim()); else groups.push([l]); }
// The examples are JavaScript. TypeScript widens 'comment' in an object there to string, which is no fault of theirs.
for (const g of groups) if (!/^Type 'string' is not assignable to type '"/.test(g.at(-1))) problems.push(`types: ${g[0]}${g.length > 1 ? ` ... ${g.at(-1)}` : ''}`);
// So names of icons, which would be widened too, are looked up by themselves.
const icons = new Set(read(path.join(PROJECT, 'guidelines/icons.md')).split('\n').at(-2).match(/\w+/g));
for (const { id, code } of examples) for (const [, icon] of code.matchAll(/\bicon(?:=|: )["'](\w+)["']/g)) if (!icons.has(icon)) problems.push(`${id}: there is no icon ${icon}`);

// 3. Rendering, as on the artifact's page: tokens.css, bundle.css, React, bundle.js, and data-mode for the theme.
const umd = (p) => read(path.join(path.dirname(require.resolve(`${p}/package.json`)), 'umd', `${p}.development.js`));
const browser = await chromium.launch();
await Promise.all(['light', 'dark'].map(async (mode) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: mode === 'dark' ? 'light' : 'dark' });
  let errors = [];
  page.on('pageerror', (e) => errors.push(String(e).split('\n')[0]));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().split('\n')[0].slice(0, 200)); });
  for (const { id, code } of examples) {
    errors = [];
    await page.setViewportSize(id === 'TabBar' ? { width: 390, height: 244 } : { width: 1280, height: 800 });
    const js = (await transform(`${code}\nReactDOM.createRoot(document.getElementById('root')).render(<Example />);`, { loader: 'jsx' })).code;
    await page.goto('about:blank');
    await page.setContent(`<!doctype html><html lang="ru" data-mode="${mode}"><head><style>${tokensCss.replace(/url\([^)]*\)/g, 'url()')}</style><style>${css}</style></head><body><div id="root"></div></body></html>`);
    for (const content of [umd('react'), umd('react-dom'), read(path.join(PROJECT, 'components/bundle.js')), js]) await page.addScriptTag({ content });
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(400);
    const seen = await page.evaluate(() => ({ size: [...document.querySelectorAll('#root *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 4 && b.height > 4 && b.top < innerHeight; }).length, bg: getComputedStyle(document.body).backgroundColor }));
    if (seen.size < 2) problems.push(`${id} (${mode}): nothing shows`);
    const [r] = seen.bg.match(/\d+/g).map(Number);
    if ((r > 128) !== (mode === 'light')) problems.push(`${id} (${mode}): the page is ${seen.bg}`);
    for (const e of new Set(errors)) problems.push(`${id} (${mode}): ${e}`);
    await page.screenshot({ path: path.join(OUT, `${id}-${mode}.png`) });
  }
  await page.close();
}));
await browser.close();

console.log(`${texts.length} texts, ${examples.length} examples: ${problems.length ? `${problems.length} problems` : 'all right'}`);
for (const p of problems) console.log(`  ${p}`);
process.exit(problems.length ? 1 : 0);
