// Puts the replica together: hand-written files from replica/, plus tokens, icons, fonts and text generated from baseline/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE, TOKENS_STORY, WIDTHS, storyId } from '../config.mjs';
import { allRecords, expectedTokens, loadRecord, outerHtml, tokens } from '../lib/baseline.mjs';
import { spriteFromBaseline } from './original.mjs';

const SOURCE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'replica');
const VARIANTS = ['button/size-m_type-primary', 'button/size-m_type-secondary', 'button/size-m_type-primary_not-rounded', 'news-widget/default'];
export const SCOPE = {
  tokens: ['classic', 'contrast'], // SPEC.md has one theme in scope; two are needed to show that a missing one is noticed
  icons: ['comment', 'chevron_down'], // the ones the card uses
  screens: [],
  records: allRecords().filter((r) => VARIANTS.includes(`${r.component}/${r.variant}`)).map((r) => r.id),
  componentTheme: 'classic',
};

function tokensCss() {
  const block = (theme, mode, width) => Object.entries(expectedTokens(theme, mode, width)).filter(([, v]) => v !== '').map(([k, v]) => `  ${k}: ${v};`).join('\n');
  const out = [];
  for (const theme of SCOPE.tokens) for (const width of theme === 'classic' ? WIDTHS : [1440]) {
    const wrap = (condition, selector, body) => `@media ${condition} {\n${selector} {\n${body}\n}\n}`;
    const at = width === 1440 ? '(min-width: 0)' : `(max-width: ${width === 768 ? tokens().inlineChangesAt - 1 : width}px)`;
    for (const mode of ['light', 'dark']) {
      out.push(wrap(at, `:root[data-theme="${theme}"][data-color-mode="${mode}"]`, block(theme, mode, width)));
      out.push(wrap(`${at} and (prefers-color-scheme: ${mode})`, `:root[data-theme="${theme}"][data-color-mode="auto"]`, block(theme, mode, width)));
    }
  }
  return out.join('\n');
}

/** Returns the build as { path: contents }, so a fault can be planted before it is written. */
export function replicaFiles() {
  const files = Object.fromEntries(fs.readdirSync(SOURCE).map((f) => [f, fs.readFileSync(path.join(SOURCE, f), 'utf8')]));
  files['tokens.css'] = tokensCss();
  files['fonts.css'] = fs.readFileSync(path.join(BASELINE, 'css', 'google-fonts-roboto.css'), 'utf8').replace(/https:\/\/fonts\.gstatic\.com\/[^)]*\//g, './fonts/');
  for (const f of fs.readdirSync(path.join(BASELINE, 'fonts')).filter((n) => n.endsWith('.woff2'))) files[`fonts/${f}`] = fs.readFileSync(path.join(BASELINE, 'fonts', f));
  files['spritemap.svg'] = spriteFromBaseline().replace(/<symbol id="sprite-([^"]+)"[\s\S]*?<\/symbol>\n?/g, (all, name) => (SCOPE.icons.includes(name) ? all : ''));
  const record = loadRecord('news-widget/default/default');
  files['news.json'] = JSON.stringify(Object.fromEntries(WIDTHS.map((w) => [w, [...outerHtml('news-widget/default/default', record, w, 'light').replace(/<!--[\s\S]*?-->/g, '').matchAll(/news-widget__title"[^>]*>([^<]+)<[\s\S]*?button__label">([^<]+)</g)].map(([, title, count]) => ({ title, count }))])), null, 1);
  const ids = [TOKENS_STORY, ...SCOPE.records.map((id) => storyId(...id.split('/')))];
  files['index.json'] = JSON.stringify({ v: 5, entries: Object.fromEntries(ids.map((id) => [id, { id, type: 'story' }])) }, null, 1);
  return files;
}
export function writeBuild(dir, files) {
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [f, body] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); }
  return dir;
}
