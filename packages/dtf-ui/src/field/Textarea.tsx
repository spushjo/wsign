import { useLayoutEffect, useRef, useState } from 'react';
import type { TextareaHTMLAttributes } from 'react';
import { FieldShell } from './FieldShell';
import type { FieldShellProps } from './FieldShell';

export interface TextareaProps extends Omit<FieldShellProps, 'size'>, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'disabled' | 'value'> {
  value?: string;
  defaultValue?: string;
  /** Shows how many characters are left of `maxLength`. */
  counter?: boolean;
}

/** Grows with its text. */
export function Textarea({ disabled, invalid, message, messageLook, reserveMessage, counter, maxLength, value, defaultValue = '', onChange, onFocus, onBlur, ...area }: TextareaProps) {
  const [focused, setFocused] = useState(false);
  const [own, setOwn] = useState(defaultValue);
  const text = value ?? own;
  const ref = useRef<HTMLTextAreaElement>(null);
  const grown = useRef(false);
  useLayoutEffect(() => {
    const e = ref.current;
    if (!e) return;
    // At rest the two rows of the browser's default decide the height. Longer text makes it grow.
    if (!grown.current && e.scrollHeight <= e.clientHeight) return;
    grown.current = true;
    e.style.height = '';
    if (e.scrollHeight > e.clientHeight) e.style.height = `${e.scrollHeight}px`;
  }, [text]);
  return (
    <FieldShell component="textarea" {...{ disabled, invalid, message, messageLook, reserveMessage, focused }} autoHeight>
      <textarea
        {...area}
        ref={ref}
        value={text}
        maxLength={maxLength}
        disabled={disabled}
        className="dtf-textarea"
        onChange={(e) => { setOwn(e.target.value); onChange?.(e); }}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); onBlur?.(e); }}
      />
      {counter && maxLength !== undefined && <div className="dtf-textarea__counter">{maxLength - text.length}</div>}
    </FieldShell>
  );
}
