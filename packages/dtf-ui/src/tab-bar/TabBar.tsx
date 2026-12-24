import { useState } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { ripple } from '../lib/ripple';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import './tab-bar.css';

export interface TabItem {
  href: string;
  icon?: IconName;
  /** 28px, but the site draws one of them smaller. */
  iconSize?: number;
  avatar?: MediaData;
}

/** The bar at the bottom of a phone. The bar and the icon that is pressed bounce as soon as it is touched. */
export function TabBar({ items, active, onSelect }: { items: TabItem[]; active?: string; onSelect?: (href: string) => void }) {
  const [bouncing, setBouncing] = useState<string>();
  return (
    <div className={cx('dtf-tab-bar', bouncing && 'dtf-tab-bar_bouncing')} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setBouncing(undefined); }} data-component="tab-bar">
      {items.map((t) => (
        <a
          key={t.href}
          href={t.href}
          className={cx('dtf-tab-bar__item', 'dtf-ripple', t.href === active && 'dtf-tab-bar__item_active', t.href === bouncing && 'dtf-tab-bar__item_bouncing')}
          onPointerDown={(e) => { ripple('center')(e); setBouncing(t.href); }}
          onClick={(e) => { if (onSelect) { e.preventDefault(); onSelect(t.href); } }}
        >
          {t.avatar ? <Media {...t.avatar} className="dtf-tab-bar__icon dtf-tab-bar__avatar" /> : <Icon name={t.icon!} size={t.iconSize ?? 28} className="dtf-tab-bar__icon" />}
        </a>
      ))}
    </div>
  );
}
