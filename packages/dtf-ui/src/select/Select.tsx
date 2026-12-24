import { useEffect, useRef, useState } from 'react';
import { FieldShell } from '../field/FieldShell';
import type { FieldShellProps } from '../field/FieldShell';
import { Menu, MenuItem, Popover } from '../popover/Popover';
import { SwapIcon } from '../swap-icon/SwapIcon';
import './select.css';

export interface SelectOption {
  value: string;
  label: string;
}
export interface SelectProps extends FieldShellProps {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
}

export function Select({ options, value, defaultValue, placeholder, onChange, disabled, ...shell }: SelectProps) {
  const [own, setOwn] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = value ?? own;
  const chosen = options.find((o) => o.value === current);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const list = open && (
    <Popover plain className="dtf-select__list">
      <Menu>
        {options.map((o) => (
          <MenuItem key={o.value} selected={o === chosen} onClick={(e) => { e.stopPropagation(); setOwn(o.value); setOpen(false); onChange?.(o.value); }}>{o.label}</MenuItem>
        ))}
      </Menu>
    </Popover>
  );
  return (
    <FieldShell component="select" {...shell} disabled={disabled} focused={open} after={list} root={{ ref, tabIndex: 0, onClick: () => !disabled && setOpen((o) => !o) }}>
      <div className="dtf-select">{chosen ? <div className="dtf-select__value">{chosen.label}</div> : <div className="dtf-select__placeholder">{placeholder}</div>}</div>
      <SwapIcon icons={['chevron_down', 'chevron_up']} second={open} size={22} className="dtf-field__icon" />
    </FieldShell>
  );
}
