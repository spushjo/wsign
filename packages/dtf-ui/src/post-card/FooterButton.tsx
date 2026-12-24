import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import './footer-button.css';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: IconName;
  /** Instead of an icon. */
  art?: ReactNode;
  label?: ReactNode;
  small?: boolean;
  /** Accent colour, with the icon splashing once. */
  active?: boolean;
}

/** An icon with a number: comments, bookmarks, views. */
export function FooterButton({ icon, art, label, small, active, className, ...rest }: Props) {
  const size = small ? 16 : 20;
  return (
    <button {...rest} className={cx('dtf-footer-button', small && 'dtf-footer-button_small', active && 'dtf-footer-button_active', className)}>
      <div className="dtf-footer-button__icon">
        {icon ? <Icon name={icon} size={size} /> : art}
        {icon && active && <Icon name={icon} size={size} />}
      </div>
      {label !== undefined && <div className="dtf-footer-button__label">{label}</div>}
    </button>
  );
}
