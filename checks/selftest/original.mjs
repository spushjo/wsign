// A stand-in build made of the site's own recorded markup and stylesheets, served at the addresses of CONTRACT.md. Site
// rules can depend on the page around a component, so its chain of page elements (origins.json) is put around the story.
// It answers one question: can the checks be passed at all? A record the original fails is a record no builder could pass.
// It is not a design system: it copies the site's class names and CSS, which a real build may not do.
import fs from 'node:fs';
import path from 'node:path';
import { BASELINE, FIXTURES, SCREENS, SPRITE, TOKENS_STORY, WIDTHS, screenStoryId, storyId } from '../config.mjs';
import { allRecords, capture, defaults, loadRecord, loadStyles, outerHtml, restingState } from '../lib/baseline.mjs';
import { readJson } from '../lib/integrity.mjs';
import { COMPONENT_SELECTORS } from '../fixtures/site-map.mjs';

const origins = JSON.parse(fs.readFileSync(new URL('./origins.json', import.meta.url), 'utf8'));
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const sprite = (s) => s.replaceAll(/\/assets\/spritemap\.\w+\.svg#/g, `${SPRITE}#`);

export function spriteFromBaseline() {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${readJson(path.join(BASELINE, 'icons', 'index.json')).icons.map((i) => read(BASELINE, 'icons', i.file).trim().replace(/^<svg xmlns="[^"]*" xmlns:xlink="[^"]*"/, `<symbol id="sprite-${i.name}"`).replace(/<\/svg>$/, '</symbol>')).join('\n')}</svg>`;
}

/** options.screenScript: run on a screen once it is drawn, so the self-test can plant a fault there. */
export default function original({ screenScript = '' } = {}) {
  const linked = (html) => [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="[^"]*\/([^"/]+\.css)"/g)].map((m) => m[1]);
  const home = linked(read(FIXTURES, 'screens', 'SCR-1-1440.html'));
  const css = fs.readdirSync(path.join(BASELINE, 'css')).filter((f) => f !== 'google-fonts-roboto.css').sort((a, b) => (/^index/.test(b) ? 1 : 0) - (/^index/.test(a) ? 1 : 0));
  const inline = [...read(FIXTURES, 'screens', 'SCR-1-1440.html').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  const files = {
    [SPRITE]: { body: Buffer.from(spriteFromBaseline()), type: 'image/svg+xml' },
    '/fonts.css': { body: Buffer.from(read(BASELINE, 'css', 'google-fonts-roboto.css').replace(/https:\/\/fonts\.gstatic\.com\/[^)]*\//g, '/fonts/')), type: 'text/css' },
    '/inline.css': { body: Buffer.from(inline), type: 'text/css' },
  };
  for (const f of css) files[`/css/${f}`] = { body: Buffer.from(`/* self-test */${read(BASELINE, 'css', f).replace(/url\((["']?)\/assets\//g, 'url($1https://dtf.ru/assets/')
    .replace(/--rgxy:[^;}]*;?/g, '')}`) /* defined on the store page only, so it is unset where the tokens were read */, type: 'text/css' };
  for (const f of fs.readdirSync(path.join(BASELINE, 'fonts')).filter((n) => n.endsWith('.woff2'))) files[`/fonts/${f}`] = { body: fs.readFileSync(path.join(BASELINE, 'fonts', f)), type: 'font/woff2' };

  const stories = new Map([[TOKENS_STORY, null]]);
  for (const s of SCREENS) stories.set(screenStoryId(s), { screen: s });
  for (const r of allRecords()) stories.set(storyId(r.component, r.variant, r.state), r);
  files['/index.json'] = { body: Buffer.from(JSON.stringify({ v: 5, entries: Object.fromEntries([...stories.keys()].map((id) => [id, { id, type: 'story' }])) })), type: 'application/json' };

  const heights = readJson(path.join(BASELINE, 'tokens.json')).inlineOnHtml;
  const page = (query) => {
    const globals = Object.fromEntries((query.get('globals') ?? '').split(';').map((x) => x.split(':')));
    const story = stories.get(query.get('id'));
    const origin = story && !story.screen && origins[`${story.component}/${story.variant}`];
    const sheets = origin ? [...new Set(Object.values(origin).flatMap((o) => o.sheets))] : story?.screen ? [...new Set(WIDTHS.flatMap((w) => linked(read(FIXTURES, 'screens', `${story.screen}-${w}.html`))))] : home;
    const head = `<meta charset="utf-8"><link rel="stylesheet" href="/fonts.css">${sheets.map((f) => `<link rel="stylesheet" href="/css/${f}">`).join('')}<link rel="stylesheet" href="/inline.css"><style>#storybook-root{background:none;border:0!important;box-shadow:none!important;filter:none!important;backdrop-filter:none!important;transform:none!important;overflow:visible!important;min-width:0!important;max-width:none!important;min-height:0!important;max-height:none!important;animation:none!important;opacity:1!important;contain:none!important;content-visibility:visible!important;gap:0!important;clip-path:none!important}#storybook-root::before,#storybook-root::after{content:none!important}</style>`;
    let body = '<p>Tokens</p>'; let script = '';
    if (story?.screen) {
      const at = {};
      for (const w of WIDTHS) { const h = sprite(read(FIXTURES, 'screens', `${story.screen}-${w}.html`)); at[w] = { html: h.slice(h.indexOf('>', h.indexOf('<body')) + 1, h.lastIndexOf('</body>')), body: h.match(/<body([^>]*)>/)[1], root: h.match(/<html([^>]*)>/)[1] }; }
      body = '';
      script = `const at=${JSON.stringify(at).replaceAll('<', '\\u003c')}[innerWidth];
        const t=document.createElement('template');t.innerHTML='<div '+at.root+'></div><div '+at.body+'></div>';
        const [r,b]=t.content.children;for(const a of r.attributes)if(!/^data-(theme|color-mode)/.test(a.name))document.documentElement.setAttribute(a.name,a.value);for(const a of b.attributes)document.body.setAttribute(a.name,a.value);
        const host=document.getElementById('storybook-root');host.innerHTML=at.html;
        for(const e of host.querySelectorAll('*'))for(const [c,s] of ${JSON.stringify(Object.entries(COMPONENT_SELECTORS))})if(e.matches(s)){e.dataset.component=c;break}
        for(const e of host.querySelectorAll('[data-capture-scroll]'))e.scrollTop=+e.dataset.captureScroll;${screenScript}`;
    } else if (story) {
      const rec = loadRecord(story.id);
      const rest = rec.action && restingState(story.component, story.variant, story.state);
      const from = rest ? `${story.component}/${story.variant}/${rest}` : story.id;
      const html = (id) => { const r = loadRecord(id); return Object.fromEntries(WIDTHS.map((w) => [w, r.captures.some((c) => c.width === w) ? sprite(outerHtml(id, r, w, 'light')) : ''])); };
      const event = { hover: 'pointerover', press: 'pointerdown', focus: readJson(path.join(FIXTURES, 'contexts.json')).states[story.id]?.click ? 'click' : 'focusin' }[rec.action];
      body = '';
      // Where the site's script changes the markup (an open menu, a focused field), the recorded result is merged in.
      script = `const before=${JSON.stringify(html(from)).replaceAll('<', '\\u003c')}[innerWidth],after=${JSON.stringify(html(story.id)).replaceAll('<', '\\u003c')}[innerWidth];
        const host=document.getElementById('storybook-root');
        ${origin ? `const chain=${JSON.stringify(Object.fromEntries(Object.entries(origin).map(([w, o]) => [w, o.ancestors])))}[innerWidth]??[];
        const plain='display:contents!important;';let at=document.body;
        for(const [tag,cls,style,id] of chain.slice(1,-1)){const e=document.createElement(tag);e.className=cls;e.style.cssText=style+';'+plain;if(id)e.id=id;at.append(e);at=e}
        if(chain.length){document.body.className=chain[0][1];const [,cls,style]=chain.at(-1);if(chain.length>1){host.className=cls;for(const m of style.matchAll(/(--[\\w-]+):([^;]+)/g))host.parentElement.style.setProperty(m[1],m[2]);}
          if(at!==document.body)at.append(host);}` : ''}
        host.innerHTML=before;
        const merge=(a,b)=>{for(const n of b.attributes)if(a.getAttribute(n.name)!==n.value)a.setAttribute(n.name,n.value);
          const x=[...a.children],y=[...b.children];y.forEach((c,i)=>x[i]?x[i].tagName===c.tagName?merge(x[i],c):x[i].replaceWith(c.cloneNode(true)):a.append(c.cloneNode(true)));};
        ${origin ? `const own=${JSON.stringify(ownRoot(from, globals.mode))},wear=()=>{for(const [k,v] of Object.entries(own[innerWidth]??{}))host.firstElementChild.style.setProperty(k,v)};wear();addEventListener('resize',wear);` : ''}
        ${rec.action ? `if(before!==after)host.addEventListener('${event}',()=>{const t=document.createElement('template');t.innerHTML=after;const keep=[...host.firstElementChild.attributes].filter(a=>a.name==='data-capture-root');merge(host.firstElementChild,t.content.firstElementChild)},{once:true});` : ''}`;
    }
    return { type: 'text/html; charset=utf-8', body: Buffer.from(`<!DOCTYPE html><html lang="ru" data-theme="${globals.theme}" data-color-mode="${globals.mode}"><head>${head}</head><body><div id="storybook-root">${body}</div><script>const heights=()=>{document.documentElement.style.cssText=(${JSON.stringify(heights)})[innerWidth]};heights();addEventListener('resize',heights);${script}</script></body></html>`) };
  };
  return { get: (p, query) => (p === '/iframe.html' ? page(query) : files[p] ?? null) };
}


/** Site rules such as :first-child depend on siblings the story does not have. A build would set these on its root. */
function ownRoot(id, mode) {
  const r = loadRecord(id); const out = {};
  for (const w of WIDTHS) {
    const c = capture(r, w, mode); if (!c) continue;
    const { elements, styles } = loadStyles(id, c.styles); const s = { ...defaults(), ...styles[elements[0].style] };
    out[w] = Object.fromEntries(Object.entries(s).filter(([k]) => /^(margin-(top|right|bottom|left)|border-(top|bottom)-(left|right)-radius|box-shadow)$/.test(k)));
  }
  return out;
}
