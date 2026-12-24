import { Icon } from '../Icon';
import { cx } from '../lib/cx';
import { FooterButton } from '../post-card/FooterButton';
import './news-widget.css';

export interface NewsItem {
  title: string;
  href: string;
  comments?: string;
}

/** The latest news over a feed. */
export function NewsWidget({ items, underTabs, onMore }: { items: NewsItem[]; /** Joins the tabs above it, which are there below 925px. */ underTabs?: boolean; onMore?: () => void }) {
  return (
    <div className={cx('dtf-news', 'dtf-island', underTabs && 'dtf-news_under-tabs')} data-component="news-widget">
      {items.map((n) => (
        <div key={n.href} className="dtf-news__item">
          <a className="dtf-news__title" href={n.href}>{n.title}</a>
          <a className="dtf-news__comments" href={`${n.href}#comments`}><FooterButton small icon="comment" label={n.comments} /></a>
        </div>
      ))}
      <button className="dtf-news__more" onClick={onMore}><span>Показать ещё</span><Icon name="chevron_down" size={20} /></button>
    </div>
  );
}
