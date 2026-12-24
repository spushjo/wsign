import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import './link-button.css';

interface Common {
  size?: 'tiny' | 'small' | 'default';
  /** Gradient text. */
  fancy?: boolean;
  disabled?: boolean;
  /** Shown after the label. */
  icon?: IconName;
  iconSize?: number;
  children?: ReactNode;
}
export type LinkButtonProps = Common &
  (({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common | 'href'>) | ({ href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof Common>));

const iconSizes = { tiny: 14, small: 16, default: 18 };

/** A link, or a button that looks like one when there is no `href`. */
export function LinkButton({ size = 'default', fancy, disabled, icon, iconSize = iconSizes[size], className, children, ...rest }: LinkButtonProps) {
  const classes = cx('dtf-link-button', `dtf-link-button_${size}`, fancy && 'dtf-link-button_fancy', disabled && 'dtf-link-button_disabled', className);
  const content = (
    <>
      {children}
      {icon && <Icon name={icon} size={iconSize} />}
    </>
  );
  if (rest.href !== undefined) return <a {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)} className={classes} data-component="link-button">{content}</a>;
  return <button {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)} disabled={disabled} className={classes} data-component="link-button">{content}</button>;
}
