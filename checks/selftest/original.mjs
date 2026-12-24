// A stand-in build made of the site's own recorded markup and stylesheets, served at the addresses of CONTRACT.md. Site
// rules can depend on the page around a component, so its chain of page elements (origins.json) is put around the story.
// It answers one question: can the checks be passed at all? A record the original fails is a record no builder could pass.
// It is not a design system: it copies the site's class names and CSS, which a real build may not do.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE, FIXTURES, SCREENS, SPRITE, TOKENS_STORY, WIDTHS, screenStoryId, storyId } from '../config.mjs';
import { allRecords, capture, defaults, loadRecord, loadStyles, outerHtml, restingState } from '../lib/baseline.mjs';
import { readJson } from '../lib/integrity.mjs';
import { COMPONENT_SELECTORS } from '../fixtures/site-map.mjs';

const origins = JSON.parse(fs.readFileSync(new URL('./origins.json', import.meta.url), 'utf8'));
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const sprite = (s) => s.replaceAll(/((?:src|srcset)="|url\((?:&quot;|")?)(?:https:\/\/dtf\.ru)?(\/assets\/spritemap\.\w+\.svg#)/g, '$1https://dtf.ru$2').replaceAll(/(?<!https:\/\/dtf\.ru)\/assets\/spritemap\.\w+\.svg#/g, `${SPRITE}#`);

export function spriteFromBaseline() {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${readJson(path.join(BASELINE, 'icons', 'index.json')).icons.map((i) => read(BASELINE, 'icons', i.file).trim().replace(/^<svg xmlns="[^"]*" xmlns:xlink="[^"]*"/, `<symbol id="sprite-${i.name}"`).replace(/<\/svg>$/, '</symbol>')).join('\n')}</svg>`;
}

/**
 * For the self-test, which plants faults. screenScript, storyScript: run on a screen or a component's story once it is drawn. swap: [where, from, to], text to
 * replace that must be there, in 'behaviour' (behaviour.js), 'css' (any stylesheet) or 'page' (the markup and values of a story).
 */
export default function original({ screenScript = '', storyScript = '', swap = [] } = {}) {
  const planted = (where, text, must = true) => { let s = text; for (const [w, from, to] of swap) if (w === where) { if (must && !s.includes(from)) throw new Error(`nothing to replace in ${where}: ${from}`); s = s.replaceAll(from, to); } return s; };
  const actions = readJson(path.join(BASELINE, 'motion', 'actions.json')).actions;
  const outer = (id) => sprite(outerHtml(id, loadRecord(id), 1440, 'light'));
  // Recorded markup of what the site's scripts add: [record, selector].
  const PARTS = { menu: ['popover-menu/with-selected-item/open', '.popover'], notifications: ['header/signed-in_notifications-empty/open', '.bell__popover'], account: ['header/signed-in_account-menu/open', '.account-button__menu'], bell: ['subsite-card/subscribed/default', '.subscribe-bell'], subscribe: ['subsite-card/not-subscribed/default', '.subsite-header-controls .button--type-primary'] };
  const behaviour = planted('behaviour', read(path.dirname(fileURLToPath(import.meta.url)), 'behaviour.js').replaceAll('\r\n', '\n'));
  const behave = `<script>{const of=${JSON.stringify(Object.fromEntries(Object.entries(PARTS).map(([k, [id, s]]) => [k, [outer(id), s]]))).replaceAll('<', '\\u003c')};const parts={};for(const [k,[h,s]] of Object.entries(of)){const t=document.createElement('template');t.innerHTML=h;const r=t.content.firstElementChild;parts[k]=(r.matches(s)?r:r.querySelector(s)).outerHTML}(${behaviour.replace(/^\/\/.*$/gm, '').trim()})({site:${JSON.stringify(actions)},parts})}</script>`;
  const linked = (html) => [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="[^"]*\/([^"/]+\.css)"/g)].map((m) => m[1]);
  const home = linked(read(FIXTURES, 'screens', 'SCR-1-1440.html'));
  const css = fs.readdirSync(path.join(BASELINE, 'css')).filter((f) => f !== 'google-fonts-roboto.css').sort((a, b) => (/^index/.test(b) ? 1 : 0) - (/^index/.test(a) ? 1 : 0));
  const inline = [...read(FIXTURES, 'screens', 'SCR-1-1440.html').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  const files = {
    [SPRITE]: { body: Buffer.from(spriteFromBaseline()), type: 'image/svg+xml' },
    '/fonts.css': { body: Buffer.from(read(BASELINE, 'css', 'google-fonts-roboto.css').replace(/https:\/\/fonts\.gstatic\.com\/[^)]*\//g, '/fonts/')), type: 'text/css' },
    '/inline.css': { body: Buffer.from(inline), type: 'text/css' },
  };
  for (const f of css) files[`/css/${f}`] = { body: Buffer.from(`/* self-test */${planted('css', read(BASELINE, 'css', f), false).replace(/url\((["']?)\/assets\//g, 'url($1https://dtf.ru/assets/')
    .replace(/--rgxy:[^;}]*;?/g, '')}`) /* defined on the store page only, so it is unset where the tokens were read */, type: 'text/css' };
  for (const f of fs.readdirSync(path.join(BASELINE, 'fonts')).filter((n) => n.endsWith('.woff2'))) files[`/fonts/${f}`] = { body: fs.readFileSync(path.join(BASELINE, 'fonts', f)), type: 'font/woff2' };

  const stories = new Map([[TOKENS_STORY, null]]);
  for (const s of SCREENS) stories.set(screenStoryId(s), { screen: s });
  for (const r of allRecords()) stories.set(storyId(r.component, r.variant, r.state), r);
  files['/index.json'] = { body: Buffer.from(JSON.stringify({ v: 5, entries: Object.fromEntries([...stories.keys()].map((id) => [id, { id, type: 'story' }])) })), type: 'application/json' };

  const { inlineOnHtml: heights, inlineChangesAt: changesAt } = readJson(path.join(BASELINE, 'tokens.json'));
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
        ${origin || rec.probeHost && ownRoot(from, globals.mode)[1440]?.['margin-bottom'] !== '0px' ? `const own=${JSON.stringify(ownRoot(from, globals.mode))},wear=()=>{for(const [k,v] of Object.entries(own[innerWidth]??{}))host.firstElementChild.style.setProperty(k,v)};wear();addEventListener('resize',wear);` : ''}
        ${rec.action ? `if(before!==after)host.addEventListener('${event}',()=>{const t=document.createElement('template');t.innerHTML=after;const keep=[...host.firstElementChild.attributes].filter(a=>a.name==='data-capture-root');merge(host.firstElementChild,t.content.firstElementChild)},{once:true});` : ''}${storyScript}`;
    }
    return { type: 'text/html; charset=utf-8', body: Buffer.from(planted('page', `<!DOCTYPE html><html lang="ru" data-theme="${globals.theme}" data-color-mode="${globals.mode}"><head>${head}</head><body><div id="storybook-root">${body}</div><script>const heights=()=>{document.documentElement.style.cssText=(${JSON.stringify(heights)})[innerWidth<=390?390:innerWidth<${changesAt}?768:1440]};heights();addEventListener('resize',heights);${script}</script></body></html>`, false).replace('</body>', () => `${behave}</body>`)) };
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
