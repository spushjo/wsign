import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { MenuOption } from '../popover-menu/PopoverMenu';
import { PopoverMenu } from '../popover-menu/PopoverMenu';
import { SwapIcon } from '../swap-icon/SwapIcon';
import './dropdown.css';

export interface DropdownProps {
  /** The text of the button, or a button of another kind that gets `toggle`. */
  label: string | ((toggle: () => void) => ReactNode);
  options?: MenuOption[];
  onSelect?: (option: MenuOption) => void;
}

/** A button that opens a menu. A press outside and Esc close it. */
export function Dropdown({ label, options = [], onSelect }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key); };
  }, [open]);
  const toggle = () => setOpen((o) => !o);
  return (
    <div className="dtf-dropdown" ref={root}>
      {typeof label === 'string' ? (
        <button className="dtf-dropdown__label" onClick={toggle}>{label}<SwapIcon icons={['chevron_down', 'chevron_up']} second={open} size={16} className="dtf-dropdown__arrow" /></button>
      ) : label(toggle)}
      {open && options.length > 0 && <PopoverMenu options={options} top="calc(100% + 4px)" onSelect={(o) => { setOpen(false); onSelect?.(o); }} />}
    </div>
  );
}
