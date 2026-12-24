import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import './swap-icon.css';

/** Two icons in one place. One fades and shrinks while the other appears. */
export function SwapIcon({ icons, second, size, className }: { icons: [IconName, IconName]; second: boolean; size: number; className?: string }) {
  return (
    <span className={cx('dtf-swap-icon', className)}>
      {icons.map((name, i) => (
        <span key={name} className={cx('dtf-swap-icon__layer', (i === 1) !== second && 'dtf-swap-icon__layer_out')} aria-hidden={(i === 1) !== second}>
          <Icon name={name} size={size} />
        </span>
      ))}
    </span>
  );
}
