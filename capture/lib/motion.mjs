// What moves after an action, and what appears. The recorder (record.mjs) and the checks both use it, so both sides are
// read the same way.

/** Runs in the page before its scripts. Notes every movement from the first frame it exists. */
export const WATCH = () => {
  const MOVES = /^(opacity|transform|translate|scale|rotate|filter|clipPath|height|width|maxHeight|minHeight|maxWidth)$/; // where and how much; colours are in the styles
  const seen = new WeakSet();
  const state = (window.__moves = { list: [] });
  const n = (v) => String(Math.round(v * 1000) / 1000 + 0);
  const matrix = (v, [w, h]) => { // the same transform can be written in several ways
    if (v === 'none') return 'none';
    const px = v.replace(/translate(3d)?\(([^)]*)\)/g, (_, d3, a) => `translate${d3 ?? ''}(${a.split(',').map((x, i) => (/%/.test(x) ? `${(parseFloat(x) / 100) * (i ? h : w)}px` : x.trim())).join(',')})`);
    try { const m = new DOMMatrix(px); return m.isIdentity ? 'none' : `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(n)})`; } catch { return v; }
  };
  // Every parent and the way down from it, noted at once: what closes is gone by the time it is read.
  const above = (el) => { const out = []; const parts = []; for (let e = el; e; e = e.parentElement) { out.push([e, parts.length ? `:root > ${parts.join(' > ')}` : ':root']); if (e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`); } return out; };
  const bar = (el) => { for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) if (/size/.test(getComputedStyle(e).contain) && /layout/.test(getComputedStyle(e).contain)) return true; return false; }; // scroll bars
  window.__noteMoves = () => {
    for (const a of document.getAnimations()) {
      if (seen.has(a)) continue; seen.add(a);
      const e = a.effect; const el = e?.target; const t = e?.getTiming();
      if (!el || t.iterations === Infinity || (a.timeline && a.timeline !== document.timeline) || /^(img|video|picture|source)$/i.test(el.tagName) || bar(el)) continue;
      const size = [el.offsetWidth || el.getBoundingClientRect().width, el.offsetHeight || el.getBoundingClientRect().height];
      const frames = e.getKeyframes(); const tracks = {};
      for (const f of frames) for (const [k, v] of Object.entries(f)) if (MOVES.test(k)) (tracks[k] ??= []).push([f.computedOffset, k === 'transform' ? matrix(v, size) : k === 'opacity' || k === 'scale' ? v.replace(/[\d.]+/g, (x) => n(+x)) : v, t.easing === 'linear' ? f.easing : t.easing]);
      for (const [k, list] of Object.entries(tracks)) {
        if (list.at(-1)[0] !== 1) list.push([1, k === 'opacity' ? '1' : 'none', 'end']); // a keyframe that is left out is the element's own style
        list.at(-1)[2] = 'end';
        state.list.push({ at: performance.now(), el, above: above(el), pseudo: e.pseudoElement ?? null, size, kind: a.constructor.name, property: k, ms: t.duration, delay: t.delay, times: t.iterations, direction: t.direction, frames: list });
      }
    }
  };
  const loop = () => { window.__noteMoves(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  /** Moves since the last clear, inside any of `roots` (selectors), or anywhere. `on`: place from that root. */
  window.__takeMoves = (roots) => {
    window.__noteMoves();
    const strip = ({ el, at, above: _, kind, ...m }) => m;
    return state.list.flatMap((m) => {
      if (!roots) return [strip(m)];
      for (const s of roots) { const r = m.above.find(([e]) => e.matches(s)); if (r) return [{ ...strip(m), on: r[1] }]; }
      return [];
    });
  };
  window.__clearMoves = () => { window.__noteMoves(); state.list = []; };
  /** Every ripple since the last clear: a new element that grows from nothing and fades. */
  window.__ripples = () => {
    window.__noteMoves();
    const by = new Map(); for (const m of state.list) (by.get(m.el) ?? by.set(m.el, {}).get(m.el))[m.property] = m;
    return [...by].filter(([, t]) => t.opacity && t.transform && /matrix\(0,0,0,0/.test(t.transform.frames[0][1])).map(([, t]) => ({
      size: t.transform.size, tracks: ['opacity', 'transform'].map((k) => { const { el, at, above: _, size, kind, pseudo, ...m } = t[k]; return m; }),
    }));
  };
  /** Text and icons in view, in document order. What an action opens is what is here afterwards and was not before. */
  window.__inView = () => {
    const out = [];
    const visible = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); };
    for (const e of document.body.querySelectorAll('*')) {
      if (/^(style|script|template)$/i.test(e.tagName)) continue;
      if (e.tagName.toLowerCase() === 'use') { if (visible(e.closest('svg'))) out.push(`icon ${(e.getAttribute('href') ?? e.getAttribute('xlink:href') ?? '').split('#sprite-')[1]}`); continue; }
      const t = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.data).join('').replace(/\s+/g, ' ').trim();
      if (t && visible(e)) out.push(t);
    }
    return out;
  };
};

/** What `after` has that `before` doesn't, in the order of `after`. */
export function appeared(before, after) {
  const left = new Map(); for (const x of before) left.set(x, (left.get(x) ?? 0) + 1);
  return after.filter((x) => { const n = left.get(x) ?? 0; if (n) left.set(x, n - 1); return !n; });
}
/** Finishes everything that ends, so what follows starts from rest. */
export const finishMoves = (page) => page.evaluate(async () => { for (let i = 0; i < 3; i++) { await new Promise((r) => requestAnimationFrame(r)); for (const a of document.getAnimations()) try { if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); } catch { /* over */ } } await new Promise((r) => requestAnimationFrame(r)); });
