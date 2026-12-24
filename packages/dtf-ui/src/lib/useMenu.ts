import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import './menu.css';
import { usePresence } from './usePresence';

/** A menu that opens from a button. A press outside it closes it. Esc doesn't: the site leaves it open. */
export function useMenu(openAtFirst = false) {
  const [open, setOpen] = useState(openAtFirst);
  const { ref, present, phase } = usePresence<HTMLDivElement>(open);
  /** The element that holds the button and the menu, if one does. */
  const root = useRef<HTMLDivElement>(null);
  /** The button it was opened from. */
  const anchor = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (![root.current, anchor.current, ref.current].some((inside) => inside?.contains(e.target as Node))) setOpen(false); };
    document.addEventListener('pointerdown', press);
    return () => document.removeEventListener('pointerdown', press);
  }, [open, ref]);
  return {
    open,
    /** Also true while it closes. */
    present,
    toggle: (e: MouseEvent<HTMLElement>) => { anchor.current = e.currentTarget; setOpen((o) => !o); },
    close: () => setOpen(false),
    root,
    anchor,
    /** For the element that moves. */
    surface: { ref, className: phase && `dtf-surface_${phase}` },
  };
}
export type MenuState = ReturnType<typeof useMenu>;
