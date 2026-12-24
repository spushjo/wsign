// Changes three things in what the bundled dts.mjs writes, and keeps the rest:
//   - React's types are written React.CSSProperties, React.Ref<...>: the published file imports only the namespace;
//   - a prop whose type is too long for the converter, which it writes as `unknown`, gets the library's own name for it
//     (`icon: IconName`, a union of 104 names);
//   - the types that the props name (PostData, MediaData, ...) and the exports that go with a component (`related` and
//     `also` in the front matter of .design-sync/docs/<Name>.md) are declared after it, each once in all of
//     components/index.d.ts, which joins the files of all components.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as bundled from '../../.ds-sync/lib/dts.mjs';
import { libraryTypes, readNote } from '../lib-types.mjs';

export * from '../../.ds-sync/lib/dts.mjs';

const lib = libraryTypes(resolve('packages/dtf-ui/dist/types'));
const { titleMap } = JSON.parse(readFileSync(resolve('.design-sync/config.json'), 'utf8'));
const components = new Set(Object.values(titleMap).filter(Boolean));
const owner = new Map(); // label of a declaration -> the component whose file has it
/** The converter declares these itself. */
const isTheirs = (d) => components.has(d.name) || (d.name.endsWith('Props') && components.has(d.name.slice(0, -5)));

export function propsBodyFor(name, ctx) {
  const pb = bundled.propsBodyFor(name, ctx);
  if (!pb || !components.has(name)) return pb;
  const body = pb.body.replace(/^( {2}(\w+)\??: )unknown;/gm, (line, head, prop) => {
    const type = lib.propType(name, prop);
    if (!type || !/^\w+$/.test(type)) throw new Error(`${name}.${prop} is written as unknown, and its own type is ${type}`);
    return `${head}${type};`;
  })
    .replace(/(?<![\w.])(?:CSSProperties|ReactNode)\b/g, 'React.$&')
    // Without type arguments these are the browser's own.
    .replace(/(?<![\w.])(?:Ref|RefObject|MouseEvent|KeyboardEvent|PointerEvent)(?=<)/g, 'React.$&');
  const note = join(resolve('.design-sync/docs'), `${name}.md`);
  const { related, also } = existsSync(note) ? readNote(note) : { related: [], also: [] };
  const named = [...new Set(body.match(/\b[A-Z]\w+\b/g) ?? [])].filter((n) => lib.get(n) && !isTheirs(lib.get(n)));
  const needed = lib.closure([...named, ...related, ...also], (d) => isTheirs(d));
  const mine = needed.filter((d) => { if (!owner.has(d.label)) owner.set(d.label, name); return owner.get(d.label) === name; });
  return { ...pb, body, prelude: mine.map((d) => `${lib.print(d, { declare: true })}\n\n`).join('') };
}
