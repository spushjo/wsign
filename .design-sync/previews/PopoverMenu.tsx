// Hand-written: the stories put the menu where the site opened it, up to 1072px down the page, where a card shows nothing.
// Same options as the stories (src/demo/components.json, popover-menu/*), at the top of the card instead.
import * as React from 'react';
import { PopoverMenu } from 'dtf-ui';

const InView = ({ height, children }: { height: number; children: React.ReactNode }) => (
  <div style={{ position: 'relative', width: 260, height }}>{children}</div>
);

export const WithIconsOpen = () => (
  <InView height={132}>
    <PopoverMenu
      width="max-content"
      options={[
        { label: 'Копировать ссылку', icon: 'link' },
        { label: 'Поделиться в Telegram', icon: 'plane' },
        { label: 'Написать пост-ответ', icon: 'repost', href: '/editor/repost/5486400' },
      ]}
    />
  </InView>
);

export const WithSelectedItemOpen = () => (
  <InView height={252}>
    <PopoverMenu
      width="max-content"
      options={[
        { label: '23 декабря', href: '/popular', selected: true },
        { label: '24 часа', href: '/popular/day' },
        { label: 'Неделя', href: '/popular/week' },
        { label: 'Месяц', href: '/popular/month' },
        { label: 'Год', href: '/popular/year' },
        { label: 'Все время', href: '/popular/all' },
      ]}
    />
  </InView>
);
