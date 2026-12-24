// Reads the declarations that build-lib.mjs has compiled to packages/dtf-ui/dist/types, so that the usage notes and
// components/index.d.ts quote the library's own types and can't drift from the code.
// Used by build-lib.mjs (the notes) and overrides/dts.mjs (the published types).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const ts = createRequire(import.meta.url)('typescript');

/** Front matter of a note in .design-sync/docs: `category`, `related` (shown in the note), `also` (only in the types). */
export function readNote(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) throw new Error(`${file}: no front matter`);
  const fields = Object.fromEntries(m[1].split('\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  const list = (v) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);
  return { category: fields.category, related: list(fields.related), also: list(fields.also), body: text.slice(m[0].length).trim() };
}

export function libraryTypes(typesDir) {
  const files = new Map(); // file -> { own: Map(name -> decl), react: Set(names imported from react) }
  const shared = new Map(); // exported name -> decl
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.d.ts') ? [path.join(dir, e.name)] : []));
  for (const file of walk(typesDir).sort()) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true);
    const own = new Map(); const react = new Set();
    for (const s of source.statements) {
      if (ts.isImportDeclaration(s) && s.moduleSpecifier.text === 'react') s.importClause?.namedBindings?.elements?.forEach((e) => react.add(e.name.text));
      const name = ts.isVariableStatement(s) ? s.declarationList.declarations[0].name.text : s.name?.text;
      if (!name) continue;
      const exported = Boolean(s.modifiers?.some((x) => x.kind === ts.SyntaxKind.ExportKeyword));
      const kind = ts.isInterfaceDeclaration(s) ? 'interface' : ts.isTypeAliasDeclaration(s) ? 'type' : ts.isFunctionDeclaration(s) ? 'function' : 'const';
      const d = { name, node: s, file, exported, kind, source, label: exported ? name : `${path.basename(file, '.d.ts')}${name}` };
      own.set(name, d);
      if (exported) {
        if (shared.has(name)) throw new Error(`${name} is exported by two files: ${shared.get(name).file} and ${file}`);
        shared.set(name, d);
      }
    }
    files.set(file, { own, react });
  }

  const find = (name, file) => files.get(file)?.own.get(name) ?? shared.get(name);
  /** Every use of another declaration inside this one, as { at, end, to } or, for React's types, { at, end, react }. */
  function uses(d) {
    const out = [];
    const { react } = files.get(d.file);
    const see = (id) => {
      if (react.has(id.text)) out.push({ at: id.getStart(), end: id.end, react: id.text });
      else { const to = find(id.text, d.file); if (to && to !== d) out.push({ at: id.getStart(), end: id.end, to }); }
    };
    const visit = (n) => {
      if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName)) see(n.typeName);
      else if (ts.isTypeQueryNode(n) && ts.isIdentifier(n.exprName)) see(n.exprName);
      else if (ts.isExpressionWithTypeArguments(n) && ts.isIdentifier(n.expression)) see(n.expression);
      ts.forEachChild(n, visit);
    };
    visit(d.node);
    return out;
  }
  /** The declaration as text that stands on its own: React's types are written React.X, and a function has one `props`. */
  function print(d, { declare = false } = {}) {
    const start = d.node.getStart(d.source, true);
    const text = d.source.text;
    const edits = uses(d).map((u) => (u.react ? [u.at, u.end, `React.${u.react}`] : [u.at, u.end, u.to.label])).filter(([a, b, t]) => text.slice(a, b) !== t);
    if (!d.exported) { const n = d.node.name; edits.push([n.getStart(), n.end, d.label]); }
    if (d.kind === 'function') for (const p of d.node.parameters) if (ts.isObjectBindingPattern(p.name)) edits.push([p.name.getStart(), p.name.end, 'props']);
    if (d.kind === 'const') {
      const fn = d.node.declarationList.declarations[0].type;
      if (fn && ts.isFunctionTypeNode(fn)) for (const p of fn.parameters) if (ts.isObjectBindingPattern(p.name)) edits.push([p.name.getStart(), p.name.end, 'props']);
    }
    let out = ''; let from = start;
    for (const [a, b, t] of edits.sort((x, y) => x[0] - y[0])) { out += text.slice(from, a) + t; from = b; }
    out += text.slice(from, d.node.end);
    out = out.replace(/import\("react"\)\./g, 'React.').replace(/\r\n/g, '\n').replace(/^( {4})+/gm, (s) => ' '.repeat(s.length / 2));
    const word = d.kind === 'function' || d.kind === 'const';
    return out.replace(/^(\/\*\*[\s\S]*?\*\/\n)?(?:export )?(?:declare )?/, (_, doc = '') => `${doc}${declare ? `export ${word ? 'declare ' : ''}` : ''}`);
  }
  /** The declarations that these need, themselves first, each once. `stop` cuts a branch off. */
  function closure(names, stop = () => false) {
    const seen = new Map();
    const add = (d) => { if (seen.has(d.label) || stop(d)) return; seen.set(d.label, d); for (const u of uses(d)) if (u.to) add(u.to); };
    for (const n of names) { const d = shared.get(n); if (!d) throw new Error(`The library exports no ${n}`); add(d); }
    return [...seen.values()];
  }
  /** What the props of a component say about one of them, as text: its type as written in the source. */
  function propType(component, prop) {
    for (const d of closure([component])) {
      let found;
      const visit = (n) => { if (!found && ts.isPropertySignature(n) && n.name.getText() === prop && n.type) found = n.type.getText(); ts.forEachChild(n, visit); };
      if (d.kind !== 'const' || d.name === component) visit(d.node);
      if (found) return found;
    }
    return undefined;
  }
  return { get: (n) => shared.get(n), closure, print, propType, uses };
}
