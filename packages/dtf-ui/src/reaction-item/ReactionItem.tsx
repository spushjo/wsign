import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '../Icon';
import { cx } from '../lib/cx';
import { ripple } from '../lib/ripple';
import { AnimatedImage } from '../media/Media';
import type { AnimatedImageData } from '../media/Media';
import './reaction-item.css';

export interface ReactionData {
  key?: string;
  image: AnimatedImageData;
  count: number;
  /** The reader chose this one. */
  active?: boolean;
  /** Own colours of the reaction. */
  light?: string;
  dark?: string;
}

/** A number whose digits have one width, so it doesn't jump when it changes. */
export const Counter = ({ value }: { value: number }) => (
  <span className="dtf-counter">
    {[...String(value)].map((d, i) => <span key={i} className="dtf-counter__digit"><span className="dtf-counter__room">{d}</span><span className="dtf-counter__value">{d}</span></span>)}
  </span>
);

interface ItemProps {
  children: ReactNode;
  active?: boolean;
  iconOnly?: boolean;
  expanded?: boolean;
  gone?: boolean;
  style?: CSSProperties;
  onClick?: () => void;
}
const Item = ({ children, active, iconOnly, expanded, gone, style, onClick }: ItemProps) => (
  <div className={cx('dtf-reaction', active && 'dtf-reaction_active', iconOnly && 'dtf-reaction_icon-only', expanded && 'dtf-reaction_expanded')} style={gone ? { display: 'none' } : style} onClick={onClick} data-component="reaction-item">
    {children}
    <div className="dtf-reaction__overlay" onPointerDown={ripple()} />
  </div>
);

export const Reaction = ({ image, count, active, light, dark, gone, onClick }: Omit<ReactionData, 'key'> & { gone?: boolean; onClick?: () => void }) => (
  <Item active={active} gone={gone} onClick={onClick} style={{ '--reaction-light': light, '--reaction-dark': dark } as CSSProperties}>
    <div className="dtf-reaction__image"><AnimatedImage {...image} /></div>
    <Counter value={count} />
  </Item>
);
export const AddReaction = ({ expanded, onClick }: { expanded?: boolean; onClick?: () => void }) => (
  <Item iconOnly expanded={expanded} onClick={onClick}><div className="dtf-reaction__icon"><Icon name="plus" size={20} /></div></Item>
);

export interface ReactionRowProps {
  /** Shows all of them, on as many lines as they need. */
  expanded?: boolean;
  /** False leaves out the «Ещё» button, which is otherwise there but hidden while everything fits. */
  more?: boolean;
  reactions: ReactionData[];
  className?: string;
  onToggle?: (reaction: ReactionData) => void;
}

/** Shows the reactions that fit in one line and counts the rest. A reader has one: choosing another takes the first back. */
export function ReactionRow({ reactions, className, expanded: expandedAtFirst = false, more: canHide = true, onToggle }: ReactionRowProps) {
  const row = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(reactions.length);
  const [expanded, setExpanded] = useState(expandedAtFirst);
  const widths = useRef<number[]>([]);
  // The place of the reader's reaction in the row, null for none, undefined until the reader changes it.
  const [mine, setMine] = useState<number | null>();
  const shownReactions = reactions
    .map((x, i) => {
      const active = mine === undefined ? Boolean(x.active) : mine === i;
      return { ...x, place: i, active, count: x.count + Number(active) - Number(Boolean(x.active)) };
    })
    .filter((x) => x.count > 0);

  useLayoutEffect(() => {
    const r = row.current; const l = line.current;
    if (!r || !l) return;
    const gap = 8;
    const measure = () => {
      const items = [...l.children] as HTMLElement[];
      // A hidden item has no width, so each is measured while it shows.
      items.forEach((e, i) => { const shown = e.style.display; e.style.display = ''; widths.current[i] = e.offsetWidth; e.style.display = shown; });
      const [add, more] = [...r.lastElementChild!.children].reverse() as HTMLElement[];
      if (!more) { setFits(items.length); return; }
      const shown = more.style.display; more.style.display = ''; const moreWidth = more.offsetWidth; more.style.display = shown;
      // The items can hold a parent wider than it wants to be, so the room is measured without them.
      l.style.display = 'none'; const room = r.clientWidth; l.style.display = '';
      const total = widths.current.slice(0, items.length).reduce((a, w) => a + w + gap, 0);
      if (total + add.offsetWidth <= room) { setFits(items.length); return; }
      let left = room - add.offsetWidth - gap - moreWidth; let n = 0;
      while (n < items.length && left - widths.current[n] - gap >= 0) { left -= widths.current[n] + gap; n += 1; }
      setFits(n);
    };
    measure();
    // Applied at once, or a frame with the old count would show.
    const again = () => flushSync(measure);
    const seen = new ResizeObserver(again);
    seen.observe(r);
    window.addEventListener('resize', again);
    return () => { seen.disconnect(); window.removeEventListener('resize', again); };
  }, [reactions, mine, expanded, canHide]);

  const rest = expanded ? 0 : Math.max(0, shownReactions.length - fits);
  return (
    <div ref={row} className={cx('dtf-reactions', expanded && 'dtf-reactions_expanded', className)}>
      <div ref={line} className="dtf-reactions__line">
        {shownReactions.map(({ place, ...x }, i) => <Reaction {...x} key={x.key ?? String(place)} gone={!expanded && i >= fits} onClick={() => { setMine(x.active ? null : place); onToggle?.({ ...x, active: !x.active }); }} />)}
      </div>
      <div className="dtf-reactions__end">
        {canHide && !expanded && <Item gone={rest === 0} onClick={() => setExpanded(true)}>{`Ещё ${rest}`}</Item>}
        <AddReaction />
      </div>
    </div>
  );
}
