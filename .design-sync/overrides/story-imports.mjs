// Adds one rule to the bundled story-imports.mjs and keeps the rest: the demo content of the stories.
// src/demo/components.json names pictures as /demo/<file>, which only Storybook serves, and 2x pictures on
// the site's own image host, which an artifact may not load. A preview therefore gets:
//   - only the entries that its component uses (ENTRIES). Reading another one throws, so that a story which
//     starts to use new content shows an error instead of a broken picture;
//   - the 1x pictures as data URLs, each once, and no 2x pictures. The same goes for /pictures.svg#…
import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import * as bundled from '../../.ds-sync/lib/story-imports.mjs';

export * from '../../.ds-sync/lib/story-imports.mjs';

const PUBLIC = resolve('packages/dtf-ui/public');
const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml' };
/** Beginnings of the keys in components.json, where they aren't the component's own name in kebab case. */
const ENTRIES = { Header: ['header/', 'search/'], ReactionRow: ['reactions/'], SkeletonContent: [] };
const kebab = (name) => name.replace(/(?!^)([A-Z])/g, '-$1').toLowerCase();

function demoModule(file, component) {
  const own = ENTRIES[component] ?? [`${kebab(component)}/`, kebab(component)];
  const uses = (key) => own.some((o) => (o.endsWith('/') ? key.startsWith(o) : key === o));
  const pictures = new Map();
  const picture = (address) => {
    const path = join(PUBLIC, address);
    if (!existsSync(path)) throw new Error(`${address} is not in packages/dtf-ui/public`);
    if (!pictures.has(address)) pictures.set(address, `p${pictures.size}`);
    return pictures.get(address);
  };
  const isLocal = (v) => typeof v === 'string' && v.startsWith('/demo/');
  const isPicture = (v) => isLocal(v) || (typeof v === 'string' && /^https?:\/\/leonardo\.osnova\.io\//.test(v));
  const write = (v) => {
    if (isLocal(v)) return picture(v);
    // One file of drawings, of which the part after # picks one.
    if (typeof v === 'string' && v.startsWith('/pictures.svg#')) return `${picture('/pictures.svg')}+${JSON.stringify(v.slice(v.indexOf('#')))}`;
    if (Array.isArray(v)) {
      // [1x, 2x]
      if (v.length === 2 && isLocal(v[0]) && isPicture(v[1])) return `[${picture(v[0])}]`;
      return `[${v.map(write).join(',')}]`;
    }
    if (v && typeof v === 'object') {
      const entries = Object.entries(v)
        // The fallback for browsers without WebP is on the site's host. The WebP picture takes its place.
        .map(([k, x]) => [k, k === 'src' && Array.isArray(x) && !isLocal(x[0]) && isPicture(x[0]) && Array.isArray(v.webp) && isLocal(v.webp[0]) ? [v.webp[0]] : x]);
      return `{${entries.map(([k, x]) => `${JSON.stringify(k)}:${write(x)}`).join(',')}}`;
    }
    return JSON.stringify(v);
  };
  const content = JSON.parse(readFileSync(file, 'utf8'));
  const members = Object.entries(content).filter(([k]) => uses(k)).map(([k, v]) => `${JSON.stringify(k)}:${write(v)}`);
  const data = [...pictures].map(([address, name]) => {
    const type = TYPES[address.split('.').pop()];
    if (!type) throw new Error(`${address}: unknown type of picture`);
    return `const ${name}="data:${type};base64,${readFileSync(join(PUBLIC, address)).toString('base64')}";`;
  });
  return `${data.join('\n')}
export default new Proxy({${members.join(',\n')}}, { get(o, k) {
  if (k in o || typeof k !== 'string') return o[k];
  throw new Error('The preview of ${component} has no demo content ' + k + '. Add it to ENTRIES in .design-sync/overrides/story-imports.mjs.');
} });`;
}

export function storyImportPlugins(options) {
  const result = bundled.storyImportPlugins(options);
  const demo = {
    name: 'dtf-demo-content',
    setup(b) {
      const component = basename(String(b.initialOptions.entryPoints[0])).replace(/\.tsx$/, '');
      b.onLoad({ filter: /[\\/]src[\\/]demo[\\/]components\.json$/ }, (a) => {
        try { return { contents: demoModule(a.path, component), loader: 'js' }; } catch (e) { return { errors: [{ text: e.message }] }; }
      });
    },
  };
  return { ...result, plugins: [demo, ...result.plugins] };
}
