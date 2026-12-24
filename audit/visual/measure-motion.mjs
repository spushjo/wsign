// Compares the animations that motion.mjs recorded. node audit/visual/measure-motion.mjs <probe.json> [...]  Later files win. Writes measured-motion.json
import fs from 'node:fs'; import path from 'node:path';
const all = {}; for (const f of process.argv.slice(2)) for (const [n, v] of Object.entries(JSON.parse(fs.readFileSync(f)).actions)) for (const s in v) if (!v[s].error || !all[n]?.[s]) (all[n] ??= {})[s] = v[s];
// Content that loads, icons that turn on hover, scrollbars and Storybook's own spinner are not part of the action.
const NOISE = /loader-pulse|sb-rotate|os-scrollbar|dtf-scroll|scroll-to-top|andropov-media|dtf-media|^img|^video|animated-image|_1c6ot4vq|update-in|cdx-inline|skeleton|h6EBfz|mclkVN|dtf-nav-header__arrow|shin|HxI9/;
const norm = (m) => ({ name: m.kind === 'CSSTransition' ? `transition ${m.name}` : m.name.replace(/^dtf-/, ''), layer: m.pseudo ?? undefined, ms: m.duration, delay: m.delay, easing: m.easing, frames: m.frames.map(({ offset, easing, pointerEvents, ...k }) => ({ offset, ...k })), size: /ripple/.test(m.name) ? m.size : undefined, on: m.on });
const out = {}; for (const [n, v] of Object.entries(all)) out[n] = Object.fromEntries(['live', 'build'].filter((s) => v[s]).map((s) => [s, { stillThere: v[s].there, error: v[s].error, moves: (v[s].list ?? []).filter((m) => !NOISE.test(`${m.on.replace(/^\w+\./, (x) => (/^(img|video)/.test(x) ? 'img' : ''))} ${m.name}`)).map(norm) }]));
fs.writeFileSync(path.join(import.meta.dirname, 'measured-motion.json'), JSON.stringify(out, null, 1));
const short = (x) => x && (x.error ? `ERROR ${x.error}` : `${x.stillThere === undefined ? '' : x.stillThere ? '[there] ' : '[gone] '}${[...new Set(x.moves.map((m) => `${m.name} ${m.ms}${m.size ? ' Ø' + m.size[0] : ''}`))].join(', ') || 'nothing moves'}`);
for (const [n, v] of Object.entries(out)) console.log(`${n}\n   live  ${short(v.live)}\n   build ${short(v.build) ?? '(not tried)'}`);
