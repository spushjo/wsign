import type { ButtonHTMLAttributes } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { ripple as startRipple } from '../lib/ripple';
import './icon-button.css';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  iconSize?: number;
  /** Width and height in px. Without it the button is the icon plus 4px on each side. */
  size?: number;
  look?: 'default' | 'filled' | 'glass' | 'active' | 'negative';
  /** A dot in the corner. */
  attention?: boolean;
  /** A circle spreads from the centre while it is pressed. */
  ripple?: boolean;
}

export function IconButton({ icon, iconSize = 24, size, look = 'default', attention, ripple, type = 'button', className, style, onPointerDown, ...rest }: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      onPointerDown={(e) => { if (ripple) startRipple('center')(e); onPointerDown?.(e); }}
      className={cx('dtf-icon-button', look !== 'default' && `dtf-icon-button_${look}`, size && 'dtf-icon-button_fixed', attention && 'dtf-icon-button_attention', ripple && 'dtf-ripple', className)}
      style={size ? { width: size, height: size, ...style } : style}
      data-component="icon-button"
    >
      <Icon name={icon} size={iconSize} />
    </button>
  );
}
