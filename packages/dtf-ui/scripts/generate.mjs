// Generates tokens, fonts and icons from baseline/ (TOK-5, FND-1, FND-2). The only code here that may read baseline/ (ENG-2).
//   npm run generate              writes the files
//   npm run generate -- --check   writes nothing; exit code 1 if a file differs from what baseline/ gives
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = path.resolve(PKG, '../../baseline');
const read = (f) => fs.readFileSync(path.join(BASELINE, f), 'utf8');
const NOTE = 'Generated from baseline/ by scripts/generate.mjs. Do not edit.';
const out = new Map(); // path in the package -> string or Buffer

// ---------------------------------------------------------------- tokens
const recorded = JSON.parse(read('tokens.json'));
const { light, dark } = recorded.themes.classic;

/** raw: plain values. theme: roles that point to them and change with the mode. layout: sizes that change with the width. */
const layerOf = (name) => (/^--(gray|color)-/.test(name) ? 'raw' : /^--(theme|plus)-/.test(name) ? 'theme' : 'layout');

/** The site's rule, narrowed to <html> in the classic theme. Null if nothing of it is left. */
function rootSelector(selector) {
  const parts = selector.split(/,\s*/).filter((s) => s.startsWith(':root') && !/\s/.test(s) && !s.includes('[data-theme='));
  return parts.join(', ') || null;
}

const rules = { raw: [], theme: [], layout: [] };
for (const { conditions, selector, props } of recorded.authoredRules) {
  const root = rootSelector(selector);
  if (!root || /data-theme="/.test(selector)) continue;
  for (const layer of Object.keys(rules)) {
    const own = Object.entries(props).filter(([n]) => layerOf(n) === layer);
    if (own.length) rules[layer].push({ conditions, selector: root, props: own });
  }
}
const css = ({ conditions, selector, props }) => {
  const pad = '  '.repeat(conditions.length);
  const body = `${pad}${selector} {\n${props.map(([n, v]) => `${pad}  ${n}: ${v};`).join('\n')}\n${pad}}`;
  return [...conditions.map((c, i) => `${'  '.repeat(i)}${c} {`), body, ...conditions.map((_, i) => `${'  '.repeat(conditions.length - 1 - i)}}`)].join('\n');
};

// The site's script writes two heights on <html>, and changes them at one width.
const inline = (width) => recorded.inlineOnHtml[width].split(';').map((x) => x.trim()).filter(Boolean).map((x) => x.split(/:\s*/));
if (recorded.inlineOnHtml[390] !== recorded.inlineOnHtml[768]) throw new Error('inlineOnHtml differs between 390 and 768: the rules for it need another look');
const scripted = [
  { conditions: [`@media (max-width: ${recorded.inlineChangesAt - 1}px)`], selector: ':root', props: inline(768) },
  { conditions: [`@media (min-width: ${recorded.inlineChangesAt}px)`], selector: ':root', props: inline(1440) },
];

out.set('src/styles/tokens-raw.css', `/* ${NOTE} Raw values. */\n${rules.raw.map(css).join('\n')}\n`);
out.set('src/styles/tokens-theme.css', `/* ${NOTE} Theme tokens: classic, light and dark. */\n${rules.theme.map(css).join('\n')}\n`);
out.set('src/styles/tokens-layout.css', `/* ${NOTE} Layout tokens. */\n${rules.layout.map(css).join('\n')}\n\n/* Written on <html> by the site's script. */\n${scripted.map(css).join('\n')}\n`);

const bare = (n) => n.replace(/^--/, '');
const reference = (v) => v.replace(/var\(--([\w-]+)\s*\)/g, '{$1}');
const names = (layer) => Object.keys(light).filter((n) => layerOf(n) === layer);
const at = (n, width) => inline(width).find(([k]) => k === n)?.[1] ?? recorded.responsive.properties[n]?.[width]?.authored ?? light[n].authored;
for (const layer of ['raw', 'layout']) for (const n of names(layer)) if (light[n].authored !== dark[n].authored) throw new Error(`${n} changes with the mode: it belongs in the theme layer`);
const table = (o) => JSON.stringify(o, null, 2);
out.set('src/tokens.ts', `// ${NOTE}
// Names are the site's own, without the leading dashes. {name} points to another token.

export const raw = ${table(Object.fromEntries(names('raw').map((n) => [bare(n), light[n].authored])))} as const;

export const theme = ${table(Object.fromEntries(names('theme').map((n) => [bare(n), { light: reference(light[n].authored), dark: reference(dark[n].authored) }])))} as const;

/** Values at the three widths of SPEC.md section 7. */
export const layout = ${table(Object.fromEntries(names('layout').map((n) => [bare(n), Object.fromEntries([390, 768, 1440].map((w) => [w, reference(at(n, w))]))])))} as const;

export type RawToken = keyof typeof raw;
export type ThemeToken = keyof typeof theme;
export type LayoutToken = keyof typeof layout;

/** A token as a CSS value. Components take theme and layout tokens only. */
export const cssVar = (name: ThemeToken | LayoutToken) => \`var(--\${name})\`;
`);

// ---------------------------------------------------------------- fonts
const faces = JSON.parse(read('fonts/index.json'));
if (faces.some((f) => !f.file)) throw new Error('baseline/fonts/index.json has a face without a file');
out.set('src/styles/fonts.css', `/* ${NOTE} */\n${faces.map((f) => `/* ${f.subset} */
@font-face {
  font-family: ${f.family};
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-stretch: 100%;
  font-display: swap;
  src: url('../fonts/${f.file}') format('woff2');
  unicode-range: ${f.unicodeRange};
}`).join('\n')}\n`);
for (const file of new Set(faces.map((f) => f.file))) out.set(`src/fonts/${file}`, fs.readFileSync(path.join(BASELINE, 'fonts', file)));

// ---------------------------------------------------------------- icons
const { icons } = JSON.parse(read('icons/index.json'));
const symbols = icons.map(({ name, file }) => {
  const m = read(`icons/${file}`).trim().match(/^<svg([^>]*)>([\s\S]*)<\/svg>$/);
  if (!m) throw new Error(`${file} is not a single <svg>`);
  return `<symbol id="sprite-${name}"${m[1].replace(/ xmlns(:\w+)?="[^"]*"/g, '')}>${m[2]}</symbol>`;
});
out.set('public/spritemap.svg', `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">\n${symbols.join('\n')}\n</svg>\n`);
out.set('src/icons.ts', `// ${NOTE}\nexport const iconNames = [\n${icons.map((i) => `  '${i.name}',`).join('\n')}\n] as const;\n\nexport type IconName = (typeof iconNames)[number];\n`);

// ---------------------------------------------------------------- write or compare
const check = process.argv.includes('--check');
const text = (b) => b.toString('utf8').replace(/\r\n/g, '\n');
const stale = [];
for (const [file, content] of out) {
  const target = path.join(PKG, file);
  if (check) {
    const now = fs.existsSync(target) ? fs.readFileSync(target) : null;
    if (!now || (Buffer.isBuffer(content) ? !now.equals(content) : text(now) !== content)) stale.push(file);
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}
if (stale.length) { console.error(`Differs from baseline/:\n  ${stale.join('\n  ')}\nRun: npm run generate`); process.exit(1); }
console.log(`${out.size} files ${check ? 'match baseline/' : 'written'}: ${Object.keys(light).length} tokens (${names('raw').length} raw, ${names('theme').length} theme, ${names('layout').length} layout), ${faces.length} font faces, ${icons.length} icons`);
