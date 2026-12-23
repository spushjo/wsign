// Is a probe a fair stand-in? Take elements the site rendered, copy their markup into the probe host at the
// same width, and compare every computed property of every element. A difference means the site styles the
// component by where it sits, so a probe of it would be wrong there.
import path from 'node:path';
import { BASELINE } from './config.mjs';
import { launch, offlineContext, openFrozen, setMode, settle, writeJson } from './lib/browser.mjs';

const CHECKS = [
  ['button', 'home', '.button'], ['button', 'subsite', '.button'], ['button', 'post', '.button'], ['button', 'subsite-preview', '.subsite-card--preview .button'],
  ['icon-button', 'home', '.icon-button'], ['icon-button', 'post', '.icon-button'],
  ['link-button', 'home', '.link-button'], ['link-button', 'post', '.link-button'],
  ['field', 'store', '.field'], ['field', 'quick-search', '.field'], ['alert', 'alert', '.alert'],
  ['reaction-item', 'home', '.reaction-item'], ['popover-menu', 'popover-selected', '.context-list'], ['popover-menu', 'popover-share', '.context-list'],
];
const browsers = await Promise.all([launch(), launch(), launch()]);
const results = [];
await Promise.all(CHECKS.map(async ([component, name, sel], n) => {
  const { context } = await offlineContext(browsers[n % 3]);
  const page = await context.newPage();
  await openFrozen(page, `${name}-1440`);
  await setMode(page, 'light');
  await settle(page);
  const rows = await page.evaluate((sel) => {
    const groups = new Map();
    for (const e of document.querySelectorAll(sel)) {
      if (!e.getBoundingClientRect().width) continue;
      const k = e.className; if (!groups.has(k)) groups.set(k, []); if (groups.get(k).length < 3) groups.get(k).push(e);
    }
    // These depend on the size or position of the box, not on its styling.
    const skip = /^(perspective-origin|transform-origin|inline-size|block-size|width|height|top|left|right|bottom|inset-.*|x|y)$/;
    const read = (r) => [r, ...r.querySelectorAll('*')].map((e) => ['', '::before', '::after'].map((p) => { const c = getComputedStyle(e, p || null); const o = {}; for (const k of c) if (!skip.test(k)) o[k] = c.getPropertyValue(k); return o; }));
    const out = [];
    for (const [cls, els] of groups) for (const e of els) {
      const before = read(e);
      const parent = e.parentElement.closest('[class]')?.className ?? '';
      const w = e.getBoundingClientRect().width;
      const host = document.createElement('div');
      host.style.cssText = `position:fixed;left:40px;top:80px;width:${w}px;`;
      host.append(e.cloneNode(true));
      document.getElementById('app').append(host);
      for (const a of host.getAnimations({ subtree: true })) { try { if (a.effect.getComputedTiming().iterations === Infinity) { a.pause(); a.currentTime = 0; } else a.finish(); } catch { /* done */ } }
      const after = read(host.firstElementChild);
      const h = [e.getBoundingClientRect().height, host.firstElementChild.getBoundingClientRect().height];
      host.remove();
      const diff = {};
      const placement = {};
      const inFlex = /flex|grid/.test(getComputedStyle(e.parentElement).display);
      before.forEach((ps, i) => ps.forEach((o, j) => {
        for (const k in o) {
          const [a, b] = [o[k], after[i][j][k]];
          if (a === b) continue;
          // Expected from placement alone: custom properties inherited from ancestors, and flex or grid items being made block-level with min-size auto.
          const expected = k.startsWith('--') || (i === 0 && inFlex && ((k === 'display' && b === `inline-${a}`) || (/^min-/.test(k) && a === 'auto' && b === '0px')));
          ((expected ? placement : diff)[k] ??= [a, b ?? null, i]);
        }
      }));
      out.push({ class: cls, parent, heights: h, differences: diff, placement });
    }
    return out;
  }, sel);
  for (const r of rows) results.push({ component, page: `${name}-1440`, ...r, pass: !Object.keys(r.differences).length && Math.abs(r.heights[0] - r.heights[1]) < 0.01 });
  await context.close();
}));
await Promise.all(browsers.map((b) => b.close()));
writeJson(path.join(BASELINE, 'probe-checks.json'), { note: 'Site elements compared with a copy of themselves in the probe host. differences: property -> [on site, in probe host, element index]. placement: differences any element gets from sitting in a flex parent or inheriting variables.', results });
const by = {};
for (const r of results) { const b = (by[r.component] ??= { pass: 0, fail: 0 }); b[r.pass ? 'pass' : 'fail']++; }
console.log(by);
for (const r of results.filter((x) => !x.pass)) console.log(r.component, '|', r.class.slice(0, 90), '| in', r.parent.slice(0, 50), '|', r.heights.join('/'), JSON.stringify(r.differences).slice(0, 260));
