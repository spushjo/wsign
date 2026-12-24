import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../lib/cx';
import './field.css';

export type FieldSize = 'tiny' | 'small' | 'default' | 'large';

export interface FieldShellProps {
  size?: FieldSize;
  disabled?: boolean;
  invalid?: boolean;
  /** Text under the field. */
  message?: ReactNode;
  messageLook?: 'default' | 'error' | 'success';
  /** Keeps the line of the message even when it is empty. */
  reserveMessage?: boolean;
}

interface Props extends FieldShellProps {
  component: 'field' | 'textarea' | 'select';
  focused: boolean;
  withIcon?: boolean;
  autoHeight?: boolean;
  root?: HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> };
  /** Follows the message: the list of a Select. */
  after?: ReactNode;
  children: ReactNode;
}

/** The frame that Field, Textarea and Select share. */
export function FieldShell({ component, size = 'default', disabled, invalid, focused, withIcon, autoHeight, message, messageLook = 'default', reserveMessage, root, after, children }: Props) {
  return (
    <div
      {...root}
      className={cx('dtf-field', `dtf-field_${size}`, focused && 'dtf-field_focused', disabled && 'dtf-field_disabled', invalid && 'dtf-field_invalid', withIcon && 'dtf-field_with-icon', autoHeight && 'dtf-field_auto-height', root?.className)}
      data-component={component}
    >
      <label className="dtf-field__frame">
        <div className="dtf-field__body">{children}</div>
      </label>
      <div className={cx('dtf-field__message', messageLook !== 'default' && `dtf-field__message_${messageLook}`, reserveMessage && 'dtf-field__message_reserved')}>{message}</div>
      {after}
    </div>
  );
}
