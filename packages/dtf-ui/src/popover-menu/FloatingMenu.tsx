import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { MenuState } from '../lib/useMenu';
import { PopoverMenu } from './PopoverMenu';
import type { MenuOption } from './PopoverMenu';

export interface FloatingMenuProps {
  menu: MenuState;
  options: MenuOption[];
  /** Which edge of the button the menu lines up with. */
  align?: 'left' | 'right';
  onSelect?: (option: MenuOption) => void;
}

/** A menu under the button that opened it. It sits at the end of the page, so nothing cuts it off. */
export function FloatingMenu({ menu, options, align = 'left', onSelect }: FloatingMenuProps) {
  const { present, anchor, surface, close } = menu;
  const [place, setPlace] = useState<{ left: string; top: string }>();
  useLayoutEffect(() => {
    if (!present) return;
    const put = () => {
      const box = anchor.current?.getBoundingClientRect();
      if (box) setPlace({ left: `${box[align] + window.scrollX}px`, top: `${box.bottom + window.scrollY + 8}px` });
    };
    put();
    window.addEventListener('resize', put);
    return () => window.removeEventListener('resize', put);
  }, [present, anchor, align]);
  if (!present || !place) return null;
  return createPortal(
    <div className="dtf-floating"><PopoverMenu {...place} width="max-content" transform={align === 'right' ? 'translate3d(-100%, 0, 0)' : undefined} surface={surface} options={options} onSelect={(o) => { close(); onSelect?.(o); }} /></div>,
    document.body,
  );
}
