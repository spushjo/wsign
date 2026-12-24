// Opens every component's card the way the page of the Design System artifact does: tokens.css, bundle.css, React and the
// bundle first, a theme on <html>, and a frame that grows to fit. The converter's own checks open the cards without all that,
// so they don't see an empty modal, a menu cut off by its frame, light text on a white page or a card that grows for ever.
//   node .design-sync/check-cards.mjs
// Needs ds-bundle/ with its layout: run `node .ds-sync/artifact-layout.mjs ./ds-bundle` first. Pictures: .design-sync/.cache/check-cards
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.resolve('package.json'));
const { chromium } = require('playwright');
const PROJECT = path.resolve('ds-bundle/.artifact/project'), OUT = path.resolve('.design-sync/.cache/check-cards');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const read = (f) => fs.readFileSync(f, 'utf8');
const umd = (p) => read(path.join(path.dirname(require.resolve(`${p}/package.json`)), 'umd', `${p}.production.min.js`));
const styles = [read(`${PROJECT}/tokens.css`).replace(/url\([^)]*\)/g, 'url()'), read(`${PROJECT}/components/bundle.css`)];
const scripts = [umd('react'), umd('react-dom'), read(`${PROJECT}/components/bundle.js`)];
const frame = styles.map((s) => `<style>${s}</style>`).join('') + scripts.map((s) => `<script>${s}</script>`).join('');

const names = fs.readdirSync(`${PROJECT}/components`).filter((n) => fs.existsSync(`${PROJECT}/components/${n}/preview.html`));
const jobs = names.flatMap((name) => ['light', 'dark'].map((theme) => ({ name, theme })));
const problems = [];
const browser = await chromium.launch();
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job; (job = jobs.shift());) {
    const { name, theme } = job;
    const say = (what) => problems.push(`${name} (${theme}): ${what}`);
    const card = read(`${PROJECT}/components/${name}/preview.html`);
    const [marker] = card.split('\n');
    const width = Number(/ width=(\d+)/.exec(marker)?.[1] ?? 900), height = Number(/ height=(\d+)/.exec(marker)?.[1] ?? 600);
    // The system is set to the other theme, which must not matter.
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: theme === 'dark' ? 'light' : 'dark' });
    page.on('pageerror', (e) => say(String(e).split('\n')[0]));
    const file = path.join(OUT, `${name}-${theme}.html`);
    fs.writeFileSync(file, card.replace(/<html[^>]*>/, `<html data-theme="${theme}" class="${theme} ${theme}" data-mode="${theme}">`).replace('<head>', () => `<head>${frame}`));
    await page.goto(`file:///${file.replace(/\\/g, '/')}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    const look = () => page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ds-cell > div, .ds-single')];
      // The part of the cell that something fills, and what its frame cuts off.
      const inside = (c) => [...c.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 3 && b.height > 3 && getComputedStyle(e).visibility !== 'hidden'; });
      const cut = (c) => { const f = (c.closest('.ds-cell') ?? c).getBoundingClientRect(); return Math.max(0, ...inside(c).filter((e) => e.matches('[class*="dtf-"]') && !e.closest('.dtf-search__underlay') && !e.closest('.dtf-scroll-area, [class*="scroll"]')).map((e) => { const b = e.getBoundingClientRect(); return Math.max(b.bottom - f.bottom, f.top - b.top); })); };
      const label = (c) => c.closest('.ds-cell')?.querySelector('h4').textContent ?? 'the card';
      return {
        height: document.documentElement.scrollHeight,
        page: getComputedStyle(document.body).backgroundColor,
        empty: cells.filter((c) => !inside(c).length).map(label),
        cut: cells.map((c) => [label(c), Math.round(cut(c))]).filter(([, n]) => n > 4),
        broken: [...document.images].filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth).map((i) => i.currentSrc.slice(0, 60)),
        cells: cells.length,
      };
    });
    const first = await look();
    if (!first.cells) say('there is nothing in the card');
    for (const e of first.empty) say(`${e} is empty`);
    for (const [e, n] of first.cut) say(`${e} is cut off by ${n}px`);
    for (const b of first.broken) say(`a picture doesn't load: ${b}`);
    if ((Number(first.page.match(/\d+/)[0]) > 128) !== (theme === 'light')) say(`the page is ${first.page}`);
    await page.setViewportSize({ width, height: Math.min(Math.max(first.height, height), 8000) });
    await page.waitForTimeout(150);
    const grown = await look();
    if (grown.height > Math.max(first.height, height) + 2) say(`it grows with its frame: ${first.height}px, then ${grown.height}px`);
    await page.screenshot({ path: path.join(OUT, `${name}-${theme}.png`), clip: { x: 0, y: 0, width, height: Math.min(Math.max(first.height, height), 2400) } });
    fs.rmSync(file);
    await page.close();
  }
}));
await browser.close();
console.log(`${names.length} cards in light and dark: ${problems.length ? `${problems.length} problems` : 'all right'}`);
for (const p of problems.sort()) console.log(`  ${p}`);
process.exit(problems.length ? 1 : 0);
