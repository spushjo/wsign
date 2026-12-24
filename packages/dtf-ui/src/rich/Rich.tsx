import { createElement } from 'react';
import './rich.css';

/** Text with links and accents, as an editor stores it. */
export type RichNode = string | { tag: string; href?: string; children?: RichNode[] };

const allowed = new Set(['p', 'a', 'b', 'strong', 'i', 'em', 'u', 's', 'br', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'span', 'mark', 'code', 'div']);

export function Rich({ nodes }: { nodes: RichNode[] }) {
  return (
    <>
      {nodes.map((n, i) => {
        if (typeof n === 'string') return n;
        const tag = allowed.has(n.tag) ? n.tag : 'span';
        return createElement(tag, { key: i, href: n.href, className: tag === 'a' ? 'dtf-rich-link' : undefined }, n.children && <Rich nodes={n.children} />);
      })}
    </>
  );
}
