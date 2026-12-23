// Functions that run inside the page.

/** Elements of a component: place in the tree, own text, and the attributes that change what is drawn. */
export function describe(root) {
  const SVG = ['viewBox', 'points', 'transform', 'preserveAspectRatio', 'gradientTransform', 'gradientUnits', 'x1', 'x2', 'y1', 'y2', 'offset', 'fx', 'fy', 'patternUnits', 'maskUnits', 'clipPathUnits'];
  const pathOf = (el) => { const parts = []; for (let e = el; e !== root; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`); return parts.length ? `:root > ${parts.join(' > ')}` : ':root'; };
  const ids = {};
  const elements = [root, ...root.querySelectorAll('*')].map((el) => {
    const path = pathOf(el);
    if (el.id) ids[el.id] = path;
    const attrs = {};
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea') Object.assign(attrs, { placeholder: el.getAttribute('placeholder') ?? '', value: el.value, ...(tag === 'input' && { type: el.type, checked: el.checked }) });
    if ('disabled' in el) attrs.disabled = el.disabled;
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') for (const a of SVG) if (el.hasAttribute(a)) attrs[a] = el.getAttribute(a).trim().replace(/[\s,]+/g, ' ');
    if (tag === 'use') { const h = el.getAttribute('href') ?? el.getAttribute('xlink:href') ?? ''; attrs.icon = h.split('#')[1] ?? ''; }
    const text = tag === 'textarea' || tag === 'style' ? '' : [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').replace(/[ \t\r\n]+/g, ' ').trim();
    return { path, tag, text, attrs };
  });
  return { elements, ids };
}

/** Puts the story where the component stood on the site: same place, same inherited text styles, same picture behind it. */
export async function place({ probe, scroll, frame, stage, inherited, plate, page, want }) {
  const host = document.getElementById('storybook-root');
  document.body.style.margin = '0';
  document.querySelectorAll('[data-checks]').forEach((e) => e.remove());
  const back = document.createElement('div');
  back.setAttribute('data-checks', '');
  back.style.cssText = plate ? `position:absolute;left:${plate.x}px;top:${plate.y}px;width:${plate.width}px;height:${plate.height}px;z-index:0;pointer-events:none` : `position:fixed;inset:0;z-index:0;pointer-events:none;background:${page ?? 'none'}`;
  if (plate) { const i = new Image(plate.width, plate.height); i.style.cssText = 'all:initial;display:block'; i.src = `/__checks/${plate.file}`; back.append(i); }
  document.body.prepend(back);
  if (plate) await back.firstChild.decode();
  host.style.cssText = probe
    ? `box-sizing:border-box;position:fixed;left:${innerWidth < 640 ? 24 : 40}px;top:80px;z-index:1;padding:24px;background:${probe.background};${probe.width === 'auto' ? '' : `width:${Math.min(probe.width, innerWidth - 96)}px;`}`
    : `box-sizing:border-box;position:absolute;left:${want.x}px;top:${want.y}px;z-index:1;margin:0;padding:0;width:${stage.width}px;${stage.parent.display === 'block' ? '' : `height:${stage.height}px;`}`;
  for (const [k, v] of Object.entries(stage?.parent ?? {})) host.style.setProperty(k, v);
  for (const [k, v] of Object.entries(inherited)) host.style.setProperty(k, v);
  if (frame) { // an ancestor on the site that position: fixed inside the component is relative to
    const f = document.createElement('div');
    f.style.cssText = `position:absolute;left:${frame.x}px;top:${frame.y}px;width:${frame.width}px;height:${frame.height}px;z-index:1;contain:layout`;
    host.replaceWith(f); f.append(host);
    host.style.left = `${want.x - frame.x}px`; host.style.top = `${want.y - frame.y}px`;
  }
  const root = host.firstElementChild;
  root.setAttribute('data-capture-root', '');
  for (const [path, top] of scroll ?? []) { const e = path === ':root' ? root : root.querySelector(`:scope${path.slice(5)}`); if (e) e.scrollTop = top; } // scrolled inside when it was recorded
  if (!probe && stage.position !== 'fixed') {
    const b = root.getBoundingClientRect();
    host.style.left = `${parseFloat(host.style.left) + want.x - b.x}px`;
    host.style.top = `${parseFloat(host.style.top) + want.y - (b.y + scrollY)}px`;
  }
}

/** The capture's crop: the root, what else belongs to the picture, and 8 px around. */
export function clip({ union, pad }) {
  const root = document.querySelector('[data-capture-root]');
  const at = (p) => (p === ':root' ? root : root.querySelector(`:scope${p.slice(5)}`));
  const bs = [root, ...union.map(at).filter(Boolean)].map((e) => e.getBoundingClientRect());
  const top = Math.min(...bs.map((b) => b.top)); const bottom = Math.max(...bs.map((b) => b.bottom));
  const full = top < 0 || bottom > innerHeight; const oy = full ? scrollY : 0;
  const x = Math.max(0, Math.floor(Math.min(...bs.map((b) => b.left)) - pad)); const y = Math.max(0, Math.floor(top + oy - pad));
  return { fullPage: full, clip: { x, y, width: Math.min(innerWidth, Math.ceil(Math.max(...bs.map((b) => b.right)) + pad)) - x, height: Math.min(full ? document.documentElement.scrollHeight : innerHeight, Math.ceil(bottom + oy + pad)) - y } };
}
