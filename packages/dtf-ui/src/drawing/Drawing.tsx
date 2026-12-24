import { createElement, useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import drawings from '../drawings.json';

type Shape = [tag: string, attributes: Record<string, string>, children: Shape[]];
export type DrawingName = keyof typeof drawings;

const styleOf = (css: string) => Object.fromEntries(css.split(';').map((d) => d.split(':').map((x) => x.trim())).filter((d) => d.length === 2 && d[0]).map(([k, v]) => [k.replace(/-(\w)/g, (_, c) => c.toUpperCase()), v])) as CSSProperties;
const names: Record<string, string> = { 'xlink:href': 'href', 'mask-type': 'mask-type' };
const propName = (n: string) => names[n] ?? n.replace(/-(\w)/g, (_, c) => c.toUpperCase());

const repeats = ([, attributes, children]: Shape): string[] => [...Object.entries(attributes).filter(([n]) => /href$/.test(n)).map(([, v]) => v.slice(1)), ...children.flatMap(repeats)];

/** The drawings that are not icons: the logo, and stills of the site's animated pictures. Data: drawings.json. */
export function Drawing({ name, className }: { name: DrawingName; className?: string }) {
  const own = useId().replace(/:/g, '');
  // Every copy needs its own ids for masks and clips, or one hidden copy would break the others. Shapes that <use> repeats keep theirs: they are equal in all copies.
  const unique = (v: string) => v.replace(/url\(#([^)]+)\)/g, `url(#${own}$1)`);
  const repeated = repeats(drawings[name] as unknown as Shape);
  const draw = ([tag, attributes, children]: Shape, key: number): ReactNode => {
    const props: Record<string, unknown> = { key };
    for (const [n, v] of Object.entries(attributes)) props[propName(n)] = n === 'style' ? styleOf(v) : n === 'id' ? (repeated.includes(v) ? v : own + v) : /^(fill|stroke|stop-color)$/.test(n) && !v.startsWith('url') ? v : unique(v);
    if (key < 0) props.className = className;
    return createElement(tag, props, ...children.map(draw));
  };
  return draw(drawings[name] as unknown as Shape, -1);
}
