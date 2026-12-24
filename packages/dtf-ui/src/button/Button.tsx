import type { ButtonHTMLAttributes } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import './button.css';

export const buttonSizes = ['s', 'm', 'l', 'xl'] as const;
export const buttonTypes = ['primary', 'secondary', 'positive', 'negative', 'minimal', 'transparent', 'translucent', 'glass', 'fancy', 'subtle', 'outline', 'overlay'] as const;
export type ButtonSize = (typeof buttonSizes)[number];
export type ButtonType = (typeof buttonTypes)[number];

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  size: ButtonSize;
  /** The look. For the HTML attribute use `htmlType`. */
  type: ButtonType;
  htmlType?: 'button' | 'submit' | 'reset';
  /** Shown before the label. Without a label the button is as wide as it is high. */
  icon?: IconName;
  /** Keeps the icon at the left edge while the label is centred in the full width. */
  iconPinned?: boolean;
  /** Fully rounded ends. On by default, as on the site. */
  rounded?: boolean;
  circle?: boolean;
  /** Hides the label behind a spinner and ignores the pointer. */
  loading?: boolean;
  /** Cuts a long label with an ellipsis instead of overflowing the parent. */
  truncated?: boolean;
}

const iconSize: Record<ButtonSize, number> = { s: 16, m: 20, l: 24, xl: 24 };

export function Button({ size, type, htmlType = 'button', icon, iconPinned, rounded = true, circle, loading, truncated, className, children, ...rest }: ButtonProps) {
  const labelled = children !== undefined && children !== null;
  const classes = [
    'dtf-button',
    `dtf-button_${size}`,
    `dtf-button_${type}`,
    icon && labelled && 'dtf-button_icon-left',
    icon && labelled && iconPinned && 'dtf-button_icon-pinned',
    icon && !labelled && 'dtf-button_icon-only',
    circle && 'dtf-button_circle',
    rounded && 'dtf-button_rounded',
    loading && 'dtf-button_loading',
    truncated && 'dtf-button_truncated',
    className,
  ];
  return (
    <button {...rest} type={htmlType} className={classes.filter(Boolean).join(' ')} data-component="button">
      {icon && <Icon name={icon} size={iconSize[size]} />}
      {truncated && labelled ? <span className="dtf-button__label">{children}</span> : children}
    </button>
  );
}
