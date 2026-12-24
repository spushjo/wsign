// Compiles packages/dtf-ui into packages/dtf-ui/dist for /design-sync (DEL-2). The package itself has no build:
// Storybook reads its source. The source is not changed. Three addresses that only a site or Storybook can serve
// from its root are made part of the output, because a published design has no such root:
//   /spritemap.svg       the sprite is put in the page once, and <Icon> points into the page
//   /pictures.svg        data URL
//   url("/...") in CSS   data URL
// Two more changes to the CSS, neither of which changes how anything looks on a page that sets data-color-mode:
//   - the dark values also apply under [data-mode="dark"] and [data-theme="dark"], which is how the page of a Design
//     System artifact and its tokens.css switch themes, and "light" there keeps out the dark mode of the system;
//   - the 54 faces of Roboto name 18 variable fonts three times each. One face per font covers weights 400 to 700.
//     The artifact embeds each face's font in the stylesheet, so this makes it a third of the size.
// Each rewrite fails the build if the source no longer has the text it looks for.
// It also puts the usage notes together: .design-sync/docs/<Name>.md plus the library's own types.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { libraryTypes, readNote } from './lib-types.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..').replace(/^[a-z]:/, (d) => d.toUpperCase());
const pkg = path.join(root, 'packages', 'dtf-ui');
const src = path.join(pkg, 'src');
const dist = path.join(pkg, 'dist');
const require = createRequire(path.join(pkg, 'package.json'));
const { build } = require('esbuild');
const publicFile = (address) => path.join(pkg, 'public', address);

fs.rmSync(dist, { recursive: true, force: true });

function swap(text, from, to, file) {
  if (text.split(from).length !== 2) throw new Error(`${file}: expected ${JSON.stringify(from)} exactly once. Update .design-sync/build-lib.mjs.`);
  return text.replace(from, () => to);
}

const spriteModule = () => `
const sprite = ${JSON.stringify(fs.readFileSync(publicFile('/spritemap.svg'), 'utf8').trim())};
if (typeof document !== 'undefined' && !document.getElementById('dtf-spritemap')) {
  const box = document.createElement('div');
  box.innerHTML = sprite;
  const svg = box.firstElementChild;
  svg.id = 'dtf-spritemap';
  svg.setAttribute('aria-hidden', 'true');
  // Not display: none, which would switch off the gradients and clips of the icons.
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  // Beside <body>, so that a page that replaces the content of its body keeps the icons.
  document.documentElement.appendChild(svg);
}`;

const selfContained = {
  name: 'self-contained',
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/]Icon\.tsx$/ }, (a) => ({
      contents: `import 'dtf-sprite';\n${swap(fs.readFileSync(a.path, 'utf8'), '`/spritemap.svg#sprite-${name}`', '`#sprite-${name}`', a.path)}`,
      loader: 'tsx',
    }));
    b.onResolve({ filter: /^dtf-sprite$/ }, () => ({ path: 'dtf-sprite', namespace: 'dtf-sprite', sideEffects: true }));
    b.onLoad({ filter: /.*/, namespace: 'dtf-sprite' }, () => ({ contents: spriteModule(), loader: 'js' }));

    b.onLoad({ filter: /[\\/]src[\\/]modal[\\/]content\.tsx$/ }, (a) => {
      const picture = `data:image/svg+xml;base64,${fs.readFileSync(publicFile('/pictures.svg')).toString('base64')}`;
      return { contents: swap(fs.readFileSync(a.path, 'utf8'), 'src="/pictures.svg#sprite-new_static-view"', `src="${picture}#sprite-new_static-view"`, a.path), loader: 'tsx' };
    });

    b.onResolve({ filter: /^\//, namespace: 'file' }, (a) => (a.kind === 'url-token' ? { path: publicFile(a.path) } : undefined));
  },
};

const result = await build({
  stdin: { contents: `import './styles/index.css';\nexport * from './index';\n`, resolveDir: src, sourcefile: 'sync-entry.ts', loader: 'ts' },
  outfile: path.join(dist, 'index.js'),
  bundle: true, format: 'esm', platform: 'browser', target: 'es2022', jsx: 'automatic', charset: 'utf8',
  // The minifier rewrites token values and rounds transparency (checks/CONTRACT.md).
  minify: false,
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  loader: { '.woff2': 'file', '.png': 'dataurl', '.svg': 'dataurl' },
  assetNames: 'fonts/[name]',
  plugins: [selfContained],
  metafile: true, logLevel: 'warning',
});

const cssFile = path.join(dist, 'index.css');
let css = fs.readFileSync(cssFile, 'utf8');

const DARK = ':root[data-color-mode=dark]', NOT_LIGHT = ':root:not([data-color-mode=light])';
let dark = 0, notLight = 0;
css = css.replace(/^( *)(:root[^\n{]*) \{$/gm, (line, indent, selector) => {
  if (selector.startsWith(DARK)) {
    dark += 1;
    const rest = selector.slice(DARK.length);
    return `${['data-color-mode', 'data-mode', 'data-theme'].map((a) => `${indent}:root[${a}=dark]${rest}`).join(',\n')} {`;
  }
  if (selector.startsWith(NOT_LIGHT)) {
    notLight += 1;
    return `${indent}:root:not([data-color-mode=light], [data-mode=light], [data-theme=light])${selector.slice(NOT_LIGHT.length)} {`;
  }
  return line;
});
const modes = fs.readFileSync(cssFile, 'utf8').split('data-color-mode').length - 1;
if (!dark || dark !== notLight || dark + notLight !== modes) throw new Error(`index.css names data-color-mode ${modes} times, and ${dark} dark and ${notLight} not-light rules were understood.`);

const faces = new Map();
css = css.replace(/@font-face \{[^}]*\}\n/g, (face) => {
  const weight = /font-weight: (\d+);/.exec(face)?.[1];
  const key = face.replace(/font-weight: \d+;/, 'font-weight: *;');
  if (!weight) throw new Error(`A font face states no single weight:\n${face}`);
  if (faces.has(key)) { faces.get(key).push(Number(weight)); return ''; }
  faces.set(key, [Number(weight)]);
  return key;
});
for (const [key, weights] of faces) {
  if (weights.sort((a, b) => a - b).join() !== '400,500,700') throw new Error(`A font is used for the weights ${weights}, not for 400, 500 and 700. Look at the faces again.`);
  css = css.replace(key, () => key.replace('*', '400 700'));
}
// The cards of the artifact's page, which always names a theme on <html>. The converter gives them a white page and thin
// frames in fixed colours, so the dark theme's light text doesn't show. Here a card gets the colour that its component
// sits on: the page's for what is a surface itself, the surface's for the rest.
// A card with one overlay is a box with no height, which a modal would fill: it gets the height of the card, also where
// the converter's own tools open it without a theme.
const card = ':root:is([data-theme], [data-mode]) body';
const surfaces = ['alert', 'header', 'modal', 'news-widget', 'popover-menu', 'post-card', 'sidebar-navigation', 'skeleton', 'subsite-card', 'tab-bar'].map((c) => `[data-component="${c}"]`).join(', ');
css += `${card}:has(> .ds-grid, > .ds-single) {
  background: var(--theme-color-background-content);
}
${card}:has(> .ds-grid, > .ds-single):has(${surfaces}) {
  background: var(--theme-color-background);
}
${card} > .ds-grid > .ds-cell {
  border-color: var(--theme-color-border);
}
/* Parts that reach out of their story, where the frame of a card would cut them off: open menus, and avatars that overlap a cover. */
${card} .ds-cell > div:has(> .dtf-account > .dtf-account__menu) {
  min-height: 680px;
}
${card} .ds-cell > div:has(> .dtf-bell > .dtf-bell__popover) {
  min-height: 366px;
}
${card} .ds-cell > div:has(> .dtf-subsite-avatar) {
  padding-top: 32px;
}
/* The page makes the frame of a card as tall as its content. A sidebar as tall as the window would grow with it for ever, and
   comments below the frame's edge, which the browser leaves out until they are on screen, would be measured as empty. */
${card} .ds-cell .dtf-sidebar {
  height: auto;
}
${card} .ds-cell .dtf-comment {
  content-visibility: visible;
}
body > .ds-single {
  box-sizing: border-box;
  min-height: 100vh;
  padding: 24px;
  overflow: clip;
}
`;
fs.writeFileSync(cssFile, css);

const tsc = spawnSync(process.execPath, [
  require.resolve('typescript/bin/tsc'), path.join(src, 'index.ts'), path.join(src, 'vite-env.d.ts'), '--declaration', '--emitDeclarationOnly', '--outDir', path.join(dist, 'types'), '--rootDir', src,
  '--target', 'ES2022', '--lib', 'ES2022,DOM,DOM.Iterable', '--module', 'ESNext', '--moduleResolution', 'bundler', '--jsx', 'react-jsx', '--strict', '--skipLibCheck', '--isolatedModules', '--resolveJsonModule', '--types', 'vite/client',
], { cwd: pkg, stdio: 'inherit' });
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

// The converter reads the entry of the types from a package.json. The package's own names none, because its entry is source.
const { name, version, peerDependencies } = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
fs.writeFileSync(path.join(dist, 'package.json'), `${JSON.stringify({ name, version, private: true, type: 'module', main: 'index.js', module: 'index.js', types: 'types/index.d.ts', peerDependencies }, null, 2)}\n`);

const lib = libraryTypes(path.join(dist, 'types'));
const { titleMap } = JSON.parse(fs.readFileSync(path.join(root, '.design-sync', 'config.json'), 'utf8'));
// Named in the note, listed in icons.md.
const isIconList = (d) => d.name === 'IconName' || d.name === 'iconNames';
const code = (list) => `\`\`\`ts\n${list.map((d) => lib.print(d)).join('\n\n')}\n\`\`\``;
fs.mkdirSync(path.join(dist, 'docs'), { recursive: true });
for (const name of Object.values(titleMap).filter(Boolean)) {
  const note = readNote(path.join(root, '.design-sync', 'docs', `${name}.md`));
  const own = lib.closure([name], isIconList);
  const shown = new Set(own.map((d) => d.label));
  const related = note.related.length ? lib.closure(note.related, (d) => isIconList(d) || shown.has(d.label)) : [];
  const icons = [...own, ...related].some((d) => lib.uses(d).some((u) => u.to?.name === 'IconName')) ? '`IconName` is one of the names in `guidelines/icons.md`.\n\n' : '';
  const text = [`---\ncategory: ${note.category}\n---`, note.body, `## Props\n\n${icons}${code(own)}`, ...(related.length ? [`## Exports that go with it\n\n${code(related)}`] : [])].join('\n\n');
  // The converter cuts a note at 8000 characters.
  if (text.length > 8000) throw new Error(`docs/${name}.md is ${text.length} characters long, over 8000. Move names from \`related\` to \`also\`.`);
  fs.writeFileSync(path.join(dist, 'docs', `${name}.md`), `${text}\n`);
}
const { iconNames } = await import(pathToFileURL(path.join(src, 'icons.ts')).href);
fs.writeFileSync(path.join(dist, 'icons.md'), `# Icons

\`Icon\` draws one of these ${iconNames.length} icons in the colour of the text around it. The components that take an \`icon\` prop take the same names.

\`\`\`jsx
const { Icon } = window.DTF;
<Icon name="comment" size={20} />
\`\`\`

Components use 16, 20, 22, 24 and 28px. Set the colour with \`color\` on the parent, for example \`color: 'var(--theme-color-text-secondary)'\`. There are no other icons: \`Icon\` shows nothing for a name that isn't here.

${iconNames.map((n) => `\`${n}\``).join(', ')}
`);
fs.copyFileSync(path.join(root, '.design-sync', 'guidelines', 'page-layout.md'), path.join(dist, 'page-layout.md'));

const left = ['index.js', 'index.css'].flatMap((f) => [...fs.readFileSync(path.join(dist, f), 'utf8').matchAll(/["'(`]\/(?:demo\/|spritemap|pictures|qr-apps|no-notifications)[^"'`)]*/g)].map((m) => `${f}: ${m[0]}`));
if (left.length) throw new Error(`Addresses from the site's root are left:\n${left.join('\n')}`);
for (const [file, { bytes }] of Object.entries(result.metafile.outputs)) if (/\.(js|css)$/.test(file)) console.log(path.basename(file), `${Math.round(bytes / 1024)} KB`);
