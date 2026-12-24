import type { MouseEvent, ReactNode } from 'react';
import { useMenu } from '../lib/useMenu';
import { FloatingMenu } from '../popover-menu/FloatingMenu';
import type { FloatingMenuProps } from '../popover-menu/FloatingMenu';
import { SwapIcon } from '../swap-icon/SwapIcon';
import './dropdown.css';

export interface DropdownProps extends Pick<FloatingMenuProps, 'options' | 'align' | 'onSelect'> {
  /** The text of the button, or a button of another kind that gets `toggle` for its onClick. */
  label: string | ((toggle: (e: MouseEvent<HTMLElement>) => void) => ReactNode);
}

/** A button that opens a menu. */
export function Dropdown({ label, ...list }: DropdownProps) {
  const menu = useMenu();
  return (
    <div className="dtf-dropdown">
      {typeof label === 'string' ? (
        <button className="dtf-dropdown__label" onClick={menu.toggle}>{label}<SwapIcon icons={['chevron_down', 'chevron_up']} second={menu.open} size={16} className="dtf-dropdown__arrow" /></button>
      ) : label(menu.toggle)}
      <FloatingMenu menu={menu} {...list} />
    </div>
  );
}
