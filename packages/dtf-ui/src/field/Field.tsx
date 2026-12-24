import { useEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { FieldShell } from './FieldShell';
import type { FieldShellProps } from './FieldShell';

export interface FieldProps extends FieldShellProps, Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'disabled'> {
  icon?: IconName;
  /** Shows a cross on the right that calls this. */
  onClear?: () => void;
  /** Colours of the site's search field, for a field over a dark page. */
  onSearch?: boolean;
}

export function Field({ size = 'default', disabled, invalid, message, messageLook, reserveMessage, icon, onClear, onSearch, type = 'text', autoFocus, onFocus, onBlur, ...input }: FieldProps) {
  const [focused, setFocused] = useState(Boolean(autoFocus));
  // A field that takes the focus by itself looks focused until the person does something, even if the page moves it while it opens.
  const acted = useRef(false);
  useEffect(() => {
    if (!autoFocus) return;
    const act = () => { acted.current = true; };
    document.addEventListener('pointerdown', act, true);
    document.addEventListener('keydown', act, true);
    return () => { document.removeEventListener('pointerdown', act, true); document.removeEventListener('keydown', act, true); };
  }, [autoFocus]);
  const waits = () => autoFocus && !acted.current;
  const iconSize = size === 'tiny' || size === 'small' ? 16 : 22;
  return (
    <FieldShell component="field" {...{ size, disabled, invalid, message, messageLook, reserveMessage, focused }} withIcon={Boolean(icon)} root={onSearch ? { className: 'dtf-field_search' } : undefined}>
      {icon && <Icon name={icon} size={iconSize} className="dtf-field__icon dtf-field__icon_left" />}
      <input
        {...input}
        type={type}
        disabled={disabled}
        autoFocus={autoFocus}
        className="dtf-field__input"
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { if (!waits()) setFocused(false); onBlur?.(e); }}
      />
      {onClear && <Icon name="cross" size={iconSize} className="dtf-field__icon dtf-field__icon_clickable" onClick={onClear} />}
    </FieldShell>
  );
}
