import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { cx } from '../lib/cx';
import './tabs.css';

export interface Tab { label: string; href?: string; dot?: boolean }

/** Tabs with a line under the active one. The line slides when the tab changes. */
export function Tabs({ tabs, active, className, onSelect }: { tabs: Tab[]; active: string; className?: string; onSelect?: (tab: Tab) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState({ x: 0, width: 0, moves: false });
  useLayoutEffect(() => {
    const measure = () => {
      const tab = root.current?.querySelector<HTMLElement>('.dtf-tabs__tab_active');
      if (tab) setLine((l) => (l.x === tab.offsetLeft && l.width === tab.offsetWidth ? l : { x: tab.offsetLeft, width: tab.offsetWidth, moves: l.width > 0 }));
    };
    measure();
    const seen = new ResizeObserver(measure);
    if (root.current) for (const e of [root.current, ...root.current.children]) seen.observe(e);
    return () => seen.disconnect();
  }, [active, tabs]);
  return (
    <div ref={root} className={cx('dtf-tabs', className)} style={{ '--line-width': `${line.width}px`, '--line-x': `${line.x}px`, '--line-time': line.moves ? '.2s' : '0s' } as CSSProperties}>
      {tabs.map((t) => {
        const common = { key: t.label, className: cx('dtf-tabs__tab', t.label === active && 'dtf-tabs__tab_active') };
        const content = <>{t.label}{t.dot && <div className="dtf-tabs__dot" />}</>;
        return t.href ? <a {...common} href={t.href} onClick={(e) => { if (onSelect) { e.preventDefault(); onSelect(t); } }}>{content}</a> : <button {...common} type="button" onClick={() => onSelect?.(t)}>{content}</button>;
      })}
    </div>
  );
}
