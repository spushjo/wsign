// Pure comparisons: baseline value against build value. No browser here.
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { LIMITS } from '../config.mjs';
import { sha256 } from './integrity.mjs';

// VIS-1 leaves size to VIS-2, where every element's box is compared.
const SIZE = new Set(['width', 'height', 'inline-size', 'block-size']);
// Used values the browser works out from sizes: compared as numbers, with the VIS-2 limit.
const FROM_SIZE = /^(perspective-origin|transform-origin|grid-template-(rows|columns)|top|right|bottom|left|inset-(block|inline)-(start|end))$/;

const INSET = /^(top|right|bottom|left|inset-(block|inline)-(start|end))$/;
/**
 * Elements placed against something outside the component. The browser reports their offsets from that page element
 * (`bottom: 17680px`), so only their box says where they are. Decided from the baseline, never from the build.
 */
function placedFromOutside(elements, styles) {
  const frame = new Set(); const out = new Set();
  for (const { path, style } of elements) {
    const s = styles[style];
    if (s.position === 'absolute' && ![...frame].some((f) => path !== f && path.startsWith(f === ':root' ? ':root >' : `${f} >`))) out.add(path);
    if ((s.position && s.position !== 'static') || ['transform', 'filter', 'backdrop-filter', 'perspective', 'translate', 'scale', 'rotate'].some((k) => s[k] && s[k] !== 'none') || /paint|layout|strict|content/.test(s.contain ?? '') || /transform|filter|perspective/.test(s['will-change'] ?? '')) frame.add(path);
  }
  return out;
}

const numbers = (s) => (s.match(/-?\d*\.?\d+(e-?\d+)?/g) ?? []).map(Number);
const shape = (s) => s.replace(/-?\d*\.?\d+(e-?\d+)?/g, '#');
export const near = (a, b, limit) => shape(a) === shape(b) && numbers(a).every((n, i) => Math.abs(n - numbers(b)[i]) <= limit + 1e-6);

export const dataHash = (url) => { const at = url.indexOf(','); const body = url.slice(at + 1); return sha256(/;base64/.test(url.slice(0, at)) ? Buffer.from(body, 'base64') : Buffer.from(decodeURIComponent(body))); };

/** Makes values from two builds comparable: files by content, ids by place, animations by their keyframes. */
export function normalizer({ hashOf, ids, keyframes }) {
  const frames = (name) => { const css = keyframes?.[name]; return css ? css.slice(css.indexOf('{')).replace(/\s+/g, ' ') : `${name} (no @keyframes)`; };
  return (prop, value) => {
    if (prop === 'animation-name' && value !== 'none') return value.split(', ').map(frames).join(', ');
    if (prop === 'font-family') return value.replace(/["']/g, '');
    if (!value.includes('url(')) return value;
    return value.replace(/url\("((?:[^"\\]|\\.)*)"\)/g, (_, u) => {
      const hash = u.lastIndexOf('#');
      if (hash >= 0 && !u.startsWith('data:')) return `url(element ${ids[u.slice(hash + 1)] ?? 'missing'})`;
      return `url(${u.startsWith('data:') ? dataHash(u) : hashOf(u) ?? 'missing'})`;
    });
  };
}

/** Same elements, same order, same text (nothing is matched by name, so nothing can be matched wrongly). */
export function compareStructure(want, got, hashed) {
  const out = [];
  const byPath = new Map(got.map((e) => [e.path, e]));
  const paths = new Set(want.map((e) => e.path));
  for (const w of want) {
    const g = byPath.get(w.path);
    if (!g) { out.push({ element: w.path, what: 'element', expected: `<${w.tag}>`, actual: 'missing' }); continue; }
    if (w.text !== g.text) out.push({ element: w.path, what: 'text', expected: w.text, actual: g.text });
    for (const a of new Set([...Object.keys(w.attrs), ...Object.keys(g.attrs)])) if (w.attrs[a] !== g.attrs[a]) out.push({ element: w.path, what: a, expected: w.attrs[a] ?? 'not set', actual: g.attrs[a] ?? 'not set' });
  }
  for (const g of got) if (!paths.has(g.path)) out.push({ element: g.path, what: 'element', expected: 'none', actual: `<${g.tag}>` });
  for (const c of hashed) out.push({ element: ':root', what: 'class', expected: 'no class names from the site\'s build', actual: c });
  return out;
}

export function compareStyles(want, got, defaults, nw, ng) {
  const out = [];
  const byPath = new Map(got.elements.map((e) => [e.path, e]));
  const outside = placedFromOutside(want.elements, want.styles);
  const one = (path, w, g) => {
    for (const p of new Set([...Object.keys(w), ...Object.keys(g)])) {
      if (p.startsWith('--') || SIZE.has(p) || (outside.has(path) && INSET.test(p))) continue;
      const a = w[p] ?? defaults[p]; const b = g[p] ?? defaults[p];
      if (a === b && p !== 'animation-name' && !a?.includes('url(')) continue; // the same name can stand for other keyframes, the same address for another file
      const x = nw(p, a ?? 'not supported'); const y = ng(p, b ?? 'not supported');
      if (x === y || (FROM_SIZE.test(p) && near(x, y, LIMITS.boxPx))) continue;
      out.push({ element: path, what: p, expected: x, actual: y });
    }
  };
  for (const w of want.elements) {
    const g = byPath.get(w.path);
    if (!g) { out.push({ element: w.path, what: 'computed style', expected: 'the element', actual: 'missing' }); continue; }
    one(w.path, want.styles[w.style], got.styles[g.style]);
    for (const part of ['before', 'after', 'placeholder']) {
      const a = w[part]; const b = g[part];
      if (a === undefined && b === undefined) continue;
      if (a === undefined || b === undefined) out.push({ element: `${w.path}::${part}`, what: 'pseudo-element', expected: a === undefined ? 'none' : 'present', actual: b === undefined ? 'none' : 'present' });
      else one(`${w.path}::${part}`, want.styles[a], got.styles[b]);
    }
  }
  return out;
}

export function compareBoxes(want, got) {
  const out = [];
  const byPath = new Map(got.map((e) => [e.path, e]));
  for (const { path, box: w } of want) {
    const g = byPath.get(path)?.box;
    if (g === undefined || !w || !g) { if (g === undefined || Boolean(w) !== Boolean(g)) out.push({ element: path, what: 'box', expected: w ?? 'not rendered', actual: g === undefined ? 'missing' : g ?? 'not rendered' }); continue; }
    for (const k of ['x', 'y', 'width', 'height']) if (Math.abs(w[k] - g[k]) > LIMITS.boxPx) out.push({ element: path, what: k, expected: w[k], actual: g[k] });
  }
  return out;
}

/** Images shown by <img> and <video poster>, by the SHA-256 of the file. */
export function compareImages(want, got) {
  const out = [];
  for (const p of new Set([...Object.keys(want), ...Object.keys(got)])) if ((want[p] ?? null) !== (got[p] ?? null)) out.push({ element: p, what: 'image', expected: want[p] ?? 'no image', actual: got[p] ?? 'no image' });
  return out;
}

/** MET-3: pixelmatch, threshold 0.1, anti-aliasing ignored, masked pixels in neither count nor total, different sizes fail. */
export function comparePixels(wantPng, gotPng, limit, masks = []) {
  const a = PNG.sync.read(wantPng); const b = PNG.sync.read(gotPng);
  if (a.width !== b.width || a.height !== b.height) return { failures: [{ what: 'image size', expected: `${a.width} x ${a.height}`, actual: `${b.width} x ${b.height}` }] };
  let masked = 0;
  const seen = masks.length ? new Uint8Array(a.width * a.height) : null;
  for (const m of masks) for (let y = Math.max(0, Math.floor(m.y)); y < Math.min(a.height, Math.ceil(m.y + m.height)); y++) for (let x = Math.max(0, Math.floor(m.x)); x < Math.min(a.width, Math.ceil(m.x + m.width)); x++) {
    const i = y * a.width + x; if (seen[i]) continue; seen[i] = 1; masked++;
    a.data.fill(0, i * 4, i * 4 + 4); b.data.fill(0, i * 4, i * 4 + 4);
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const count = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: LIMITS.pixelmatch, includeAA: false });
  const total = a.width * a.height - masked; const share = total ? count / total : 0;
  return { share, failures: share > limit ? [{ what: 'pixels', expected: `at most ${limit * 100}% different`, actual: `${(share * 100).toFixed(3)}% (${count} of ${total})` }] : [], diff: share > limit ? () => PNG.sync.write(diff) : null };
}

/** PIX-2: every instance, in the same order, within 0.5 px. */
export function compareInstances(want, got, kind) {
  const out = []; const used = new Set(); let last = -1;
  const fits = (w, g) => ['x', 'y', 'width', 'height'].every((k) => Math.abs(w[k] - g[k]) <= LIMITS.boxPx);
  const text = ({ x, y, width, height }) => `${width} x ${height} at ${x}, ${y}`;
  for (const w of want) {
    const i = got.findIndex((g, n) => !used.has(n) && g[kind] === w[kind] && fits(w, g));
    if (i < 0) {
      const near = got.filter((g, n) => !used.has(n) && g[kind] === w[kind]).sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y))[0];
      out.push({ element: `${kind} ${w[kind]}`, what: 'position and size', expected: text(w), actual: near ? `nearest is ${text(near)}` : 'missing' });
      continue;
    }
    used.add(i);
    if (i < last) out.push({ element: `${kind} ${w[kind]}`, what: 'order', expected: `after the one before it (${text(w)})`, actual: 'earlier in the document' });
    last = Math.max(last, i);
  }
  got.forEach((g, n) => { if (!used.has(n) && !out.some((o) => o.actual === `nearest is ${text(g)}`)) out.push({ element: `${kind} ${g[kind]}`, what: 'extra', expected: 'none', actual: text(g) }); });
  return out;
}

/** What a screen draws outside its components: the same parts, in any order in the document, with the same values. */
export function compareParts(want, got) {
  const out = []; const used = new Set();
  const far = (w, g) => Math.hypot(w.x - g.x, w.y - g.y);
  for (const w of want) {
    const [i] = got.map((g, n) => [n, g]).filter(([n, g]) => !used.has(n) && g.part === w.part).sort((a, b) => far(w, a[1]) - far(w, b[1]))[0] ?? [];
    if (i === undefined) { out.push({ element: w.part, what: 'part of the screen', expected: `at ${w.x}, ${w.y}`, actual: 'missing' }); continue; }
    used.add(i);
    for (const k of Object.keys(w)) if (k !== 'part' && (typeof w[k] === 'number' ? !(Math.abs(w[k] - got[i][k]) <= LIMITS.boxPx) : w[k] !== got[i][k])) out.push({ element: w.part, what: k, expected: w[k], actual: got[i][k] });
  }
  got.forEach((g, n) => { if (!used.has(n)) out.push({ element: g.part, what: 'part of the screen', expected: 'none', actual: `at ${g.x}, ${g.y}` }); });
  return out;
}

const squeeze = (v) => v.trim().replace(/\s+/g, ' ').replace(/\s*([(),/])\s*/g, '$1').replace(/(^|[^\d.])0+(\.\d)/g, '$1$2').toLowerCase();
export const sameText = (a, b) => squeeze(a) === squeeze(b);
