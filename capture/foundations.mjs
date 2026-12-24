// Offline stage: tokens.json, icons/, css/ and fonts/ from the recorded pages.
import fs from 'node:fs';
import path from 'node:path';
import { BASELINE, CACHE, HEIGHTS_CHANGE_AT, MODES, ORIGIN, THEMES, WIDTHS } from './config.mjs';
import { launch, loadAssets, offlineContext, openFrozen, setMode, writeJson } from './lib/browser.mjs';

const assets = loadAssets();
const text = (a) => fs.readFileSync(path.join(CACHE, 'assets', a.sha), 'utf8');

// Stylesheets the site itself serves, plus the Google Fonts sheet it links to.
const cssDir = path.join(BASELINE, 'css');
fs.rmSync(cssDir, { recursive: true, force: true });
fs.mkdirSync(cssDir, { recursive: true });
for (const [url, a] of Object.entries(assets)) {
  if (!/text\/css/.test(a.type)) continue;
  const name = url.startsWith(ORIGIN) ? path.basename(new URL(url).pathname) : 'google-fonts-roboto.css';
  fs.writeFileSync(path.join(cssDir, name), text(a));
}

// Icons: symbol content is copied byte for byte; only the wrapper changes from <symbol> to <svg>.
const iconDir = path.join(BASELINE, 'icons');
fs.rmSync(iconDir, { recursive: true, force: true });
fs.mkdirSync(iconDir, { recursive: true });
const [spriteUrl, sprite] = Object.entries(assets).find(([u]) => /spritemap\.[^/]+\.svg$/.test(u));
const spriteText = text(sprite);
const icons = [];
for (const m of spriteText.matchAll(/<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g)) {
  const id = m[1].match(/\bid="([^"]+)"/)[1];
  const name = id.replace(/^sprite-/, '');
  const attrs = m[1].replace(/\s*\bid="[^"]+"/, '');
  // Gradients and clips can sit outside the symbol: bring in the ones this icon refers to.
  const need = [...new Set([...m[2].matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map((x) => x[1] ?? x[2]))].filter((i) => !m[2].includes(`id="${i}"`));
  const defs = need.map((i) => spriteText.match(new RegExp(`<(linearGradient|radialGradient|clipPath|mask|filter|pattern|g|path)\\b[^>]*\\bid="${i}"[\\s\\S]*?</\\1>`))?.[0]);
  const missing = need.filter((_, i) => !defs[i]);
  const file = `${name.replace(/[^\w.-]/g, '_')}.svg`;
  fs.writeFileSync(path.join(iconDir, file), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"${attrs}>${defs.some(Boolean) ? `<defs>${defs.filter(Boolean).join('')}</defs>` : ''}${m[2]}</svg>\n`);
  icons.push({ name, file, viewBox: attrs.match(/viewBox="([^"]+)"/)?.[1] ?? null, ...(missing.length && { missingRefs: missing }) });
}
writeJson(path.join(iconDir, 'index.json'), { sprite: spriteUrl, symbols: (spriteText.match(/<symbol\b/g) ?? []).length, icons });

// Tokens
const browser = await launch();
const { context } = await offlineContext(browser);
const page = await context.newPage();
await openFrozen(page, 'home-1440');

// Only <html> matters here; an empty body keeps each style recalculation cheap. Styles in the body stay: one sets a :root property.
await page.evaluate(() => { document.head.append(...document.body.querySelectorAll('style')); document.body.replaceChildren(); });
const authoredRules = await page.evaluate(() => {
  const out = [];
  const walk = (rules, conditions, sheet) => {
    for (const r of rules) {
      if (r instanceof CSSStyleRule) {
        if (!/:root|(^|[\s,])html\b/.test(r.selectorText)) continue;
        const props = {};
        for (const p of r.style) if (p.startsWith('--')) props[p] = r.style.getPropertyValue(p).trim();
        if (Object.keys(props).length) out.push({ sheet, conditions, selector: r.selectorText, props });
      } else if (r.cssRules) {
        const c = r instanceof CSSMediaRule ? `@media ${r.conditionText}` : r instanceof CSSSupportsRule ? `@supports ${r.conditionText}` : r.constructor.name;
        walk(r.cssRules, [...conditions, c], sheet);
      }
    }
  };
  const seen = new Set();
  for (const s of document.styleSheets) {
    const name = s.href?.split('/').pop() ?? 'inline';
    if (s.href && seen.has(s.href)) continue;
    seen.add(s.href);
    try { walk(s.cssRules, [], name); } catch { /* cross-origin font sheet: no custom properties */ }
  }
  return out;
});
const names = [...new Set(authoredRules.flatMap((r) => Object.keys(r.props)))].sort();

// The authored value that wins on <html>, and the fully resolved one, for the state the page is in.
const read = () => page.evaluate(({ names, rules }) => {
  const h = document.documentElement;
  const cs = getComputedStyle(h);
  const active = (c) => c.startsWith('@media ') ? matchMedia(c.slice(7)).matches : c.startsWith('@supports ') ? CSS.supports(c.slice(10)) : true;
  const spec = (sel) => { // specificity of the selectors that match <html>; :where() counts as 0
    let best = -1;
    for (const part of sel.split(/,(?![^(]*\))/)) {
      let ok = false; try { ok = h.matches(part.trim()); } catch { /* not a selector we can test */ }
      if (!ok) continue;
      const p = part.replace(/:where\([^)]*(\[[^\]]*\])?[^)]*\)/g, '').replace(/:(not|is)\(/g, '(');
      best = Math.max(best, (p.match(/\[[^\]]*\]|:root|\.[\w-]+/g) ?? []).length * 10 + (/(^|\s)html/.test(p) ? 1 : 0));
    }
    return best;
  };
  const authored = {};
  for (const r of rules) {
    if (!r.conditions.every(active)) continue;
    const s = spec(r.selector);
    if (s < 0) continue;
    for (const [k, v] of Object.entries(r.props)) if (!authored[k] || s >= authored[k].s) authored[k] = { v, s };
  }
  for (const p of h.style) if (p.startsWith('--')) authored[p] = { v: h.style.getPropertyValue(p).trim(), s: 1e4 };
  const out = {};
  for (const n of names) {
    const resolved = cs.getPropertyValue(n).trim();
    if (!authored[n] && !resolved) continue;
    out[n] = { authored: authored[n]?.v ?? null, resolved };
  }
  return out;
}, { names, rules: authoredRules });

const themes = {};
const mismatches = [];
for (const theme of THEMES) {
  themes[theme] = {};
  for (const mode of MODES) {
    await setMode(page, mode, theme);
    themes[theme][mode] = await read();
    // Cross-check: resolving the authored text on <html> must give the computed value.
    const bad = await page.evaluate((t) => {
      const h = document.documentElement;
      const cs = getComputedStyle(h);
      const list = [];
      const norm = (s) => s.replace(/\s+/g, ' ').trim();
      for (const [k, { authored, resolved }] of Object.entries(t)) {
        if (authored === null) { list.push(k); continue; }
        h.style.setProperty('--capture-check', authored);
        if (norm(cs.getPropertyValue('--capture-check')) !== norm(resolved)) list.push(k);
      }
      h.style.removeProperty('--capture-check');
      return list;
    }, themes[theme][mode]);
    if (bad.length) mismatches.push({ theme, mode, properties: bad });
  }
}

// Breakpoints: read classic light at every width where a root rule can change.
const edges = [...new Set(authoredRules.flatMap((r) => r.conditions.flatMap((c) => [...c.matchAll(/(min|max)-width:\s*(\d+)px/g)].flatMap((m) => (m[1] === 'min' ? [+m[2] - 1, +m[2]] : [+m[2], +m[2] + 1])))))];
const widths = [...new Set([...WIDTHS, ...edges])].sort((a, b) => a - b);
await setMode(page, 'light');
const byWidth = {};
for (const w of widths) { await page.setViewportSize({ width: w, height: 900 }); byWidth[w] = await read(); }
const responsive = {};
for (const n of names) {
  const values = Object.fromEntries(widths.filter((w) => byWidth[w][n]).map((w) => [w, byWidth[w][n]]));
  if (new Set(Object.values(values).map((v) => `${v.authored}|${v.resolved}`)).size > 1) responsive[n] = values;
}
// --layout-header-height and --layout-tabbar-height are also set inline on <html> by script.
const inline = {};
for (const w of WIDTHS) {
  const html = fs.readFileSync(path.join(CACHE, 'pages', `home-${w}.html`), 'utf8');
  inline[w] = html.match(/<html[^>]*style="([^"]*)"/)?.[1] ?? '';
}
writeJson(path.join(BASELINE, 'tokens.json'), {
  note: 'authored = the declaration that wins on <html>; resolved = getComputedStyle. Themes are read at 1440 px. classic, light and dark is the scope of SPEC.md; the other themes are extra.',
  themes, responsive: { theme: 'classic', mode: 'light', widths, properties: responsive }, inlineOnHtml: inline, inlineChangesAt: HEIGHTS_CHANGE_AT,
  unverified: mismatches, authoredRules,
});
console.log('tokens:', names.length, 'names; theme tokens:', names.filter((n) => n.startsWith('--theme-')).length, '; responsive:', Object.keys(responsive).length, '; authored/resolved mismatches:', JSON.stringify(mismatches).slice(0, 600));
console.log('icons:', icons.length, 'missing refs:', icons.filter((i) => i.missingRefs).length);

// Fonts: the files the pages used, with their descriptors from the Google Fonts sheet.
const fontDir = path.join(BASELINE, 'fonts');
fs.rmSync(fontDir, { recursive: true, force: true });
fs.mkdirSync(fontDir, { recursive: true });
const faces = [];
for (const [url, a] of Object.entries(assets)) {
  if (!url.includes('fonts.googleapis.com')) continue;
  for (const m of text(a).matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g)) {
    const get = (k) => m[2].match(new RegExp(`${k}:\\s*([^;]+);`))?.[1];
    const src = m[2].match(/url\(([^)]+)\)/)[1];
    const got = assets[src];
    if (got) fs.copyFileSync(path.join(CACHE, 'assets', got.sha), path.join(fontDir, path.basename(src)));
    faces.push({ subset: m[1], family: get('font-family'), style: get('font-style'), weight: get('font-weight'), unicodeRange: get('unicode-range'), url: src, file: got ? path.basename(src) : null });
  }
}
writeJson(path.join(fontDir, 'index.json'), faces);
console.log('font faces:', faces.length, 'with a file:', faces.filter((f) => f.file).length);
await browser.close();
