import type { ButtonHTMLAttributes } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import './round-button.css';

/** The grey circle with a cross or an arrow, in alerts and modals. */
export function RoundButton({ icon, small, className, ...rest }: { icon: IconName; small?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={cx('dtf-round-button', small && 'dtf-round-button_small', className)}>
      <Icon name={icon} size={small ? 16 : 22} />
    </button>
  );
}
