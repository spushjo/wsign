// In-page measuring. Styles are stored as differences from one shared table, which loses nothing:
// full computed style = { ...computed-defaults.json, ...entry }.

export const readDefaults = (page) => page.evaluate(() => {
  const e = document.createElement('div');
  document.body.append(e);
  const cs = getComputedStyle(e);
  const out = {};
  for (const p of cs) if (!p.startsWith('--')) out[p] = cs.getPropertyValue(p); // this Chromium lists custom properties too
  e.remove();
  return out;
});

/** Everything about the subtree of [data-capture-root]: HTML, boxes, computed styles, pseudo-elements, keyframes. */
export const extract = (page, defaults) => page.evaluate((defaults) => {
  const root = document.querySelector('[data-capture-root]');
  const rootBox = root.getBoundingClientRect();
  const rootVars = getComputedStyle(document.documentElement);
  const table = [];
  const index = new Map();
  const names = new Set();
  const round = (n) => Math.round(n * 1000) / 1000;
  const add = (el, pseudo) => {
    const cs = getComputedStyle(el, pseudo);
    if (pseudo === '::before' || pseudo === '::after') { if (cs.content === 'none' || cs.content === 'normal') return null; }
    const out = {};
    for (const p of cs) { if (p.startsWith('--')) continue; const v = cs.getPropertyValue(p); if (v !== defaults[p]) out[p] = v; }
    // Custom properties only where they are set, not on every descendant that inherits them.
    if (!pseudo) {
      const parent = getComputedStyle(el.parentElement);
      for (const [p] of el.computedStyleMap()) if (p.startsWith('--')) { const v = cs.getPropertyValue(p); if (v !== parent.getPropertyValue(p)) out[p] = v; }
    }
    for (const n of cs.animationName.split(', ')) if (n !== 'none') names.add(n);
    const key = JSON.stringify(out);
    if (!index.has(key)) { index.set(key, table.length); table.push(out); }
    return index.get(key);
  };
  const path = (el) => {
    const parts = [];
    for (let e = el; e !== root; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`);
    return parts.length ? `:root > ${parts.join(' > ')}` : ':root';
  };
  const elements = [root, ...root.querySelectorAll('*')].map((el) => {
    const b = el.getBoundingClientRect();
    const o = { path: path(el), tag: el.tagName.toLowerCase(), class: el.getAttribute('class') ?? '', box: el.getClientRects().length === 0 ? null : { x: round(b.x - rootBox.x), y: round(b.y - rootBox.y), width: round(b.width), height: round(b.height) }, style: add(el) };
    const before = add(el, '::before'); if (before !== null) o.before = before;
    const after = add(el, '::after'); if (after !== null) o.after = after;
    if (el.matches('input, textarea')) o.placeholder = add(el, '::placeholder');
    return o;
  });
  // Custom properties the component inherits from the page around it, where they differ from <html>.
  const context = {};
  const around = getComputedStyle(root.parentElement);
  for (const [p] of root.parentElement.computedStyleMap()) if (p.startsWith('--')) { const v = around.getPropertyValue(p); if (v !== rootVars.getPropertyValue(p)) context[p] = v; }
  const keyframes = {};
  const walk = (rules) => { for (const r of rules) { if (r instanceof CSSKeyframesRule) { if (names.has(r.name)) keyframes[r.name] = r.cssText; } else if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) { try { walk(s.cssRules); } catch { /* font sheet */ } }
  const clone = root.cloneNode(true);
  clone.removeAttribute('data-capture-root');
  clone.querySelectorAll('[data-capture-target]').forEach((e) => e.removeAttribute('data-capture-target'));
  clone.removeAttribute('data-capture-target');
  return {
    html: clone.outerHTML,
    root: { x: round(rootBox.x), y: round(rootBox.y + scrollY), width: round(rootBox.width), height: round(rootBox.height) },
    elements, styles: table, context, keyframes,
  };
}, defaults);
