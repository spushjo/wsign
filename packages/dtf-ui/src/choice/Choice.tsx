import { useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { Icon } from '../Icon';
import { cx } from '../lib/cx';
import './choice.css';

export interface ChoiceProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  invalid?: boolean;
  children: ReactNode;
}

export function Checkbox({ invalid, disabled, checked, defaultChecked = false, onChange, children, ...input }: ChoiceProps) {
  const [own, setOwn] = useState(defaultChecked);
  const on = checked ?? own;
  return (
    <label className={cx('dtf-choice', 'dtf-checkbox', on && 'dtf-choice_on', disabled && 'dtf-choice_disabled', invalid && 'dtf-choice_invalid')} data-component="checkbox">
      <input {...input} type="checkbox" tabIndex={0} disabled={disabled} checked={on} className="dtf-choice__input" onChange={(e) => { setOwn(e.target.checked); onChange?.(e); }} />
      <div className="dtf-choice__control">{on && <Icon name="tick" size={16} className="dtf-checkbox__icon" />}</div>
      <div className="dtf-choice__caption">{children}</div>
    </label>
  );
}

/** Radios with one `name` are a group: the browser lets only one be on. The look follows the input itself. */
export function Radio({ invalid, disabled, children, ...input }: ChoiceProps) {
  return (
    <label className={cx('dtf-choice', 'dtf-radio', disabled && 'dtf-choice_disabled', invalid && 'dtf-choice_invalid')} data-component="radio">
      <input {...input} type="radio" tabIndex={0} disabled={disabled} className="dtf-choice__input" />
      <div className="dtf-choice__control" />
      <div className="dtf-choice__caption">{children}</div>
    </label>
  );
}
