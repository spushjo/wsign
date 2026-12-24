import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { Media, srcSet } from '../media/Media';
import type { MediaData } from '../media/Media';
import './author.css';

export interface AuthorData {
  /** In a post, over a comment, or over a comment shown away from its post. */
  kind?: 'post' | 'comment' | 'compact';
  /** Of the avatar, in px. */
  size?: number;
  name: string;
  /** Without it the author is not a link. */
  href?: string;
  avatar?: MediaData;
  /** The topic's picture in the corner of the avatar. */
  sticker?: MediaData;
  /** Pictures after the name, for screens of 1x and 2x. */
  badges?: string[][];
  topic?: { text: string; href: string };
  nick?: string;
  time?: { text?: string; title?: string; date?: string };
  timeHref?: string;
  inPost?: string;
  post?: { text: string; href: string };
  /** It was changed after it was published. */
  edited?: boolean;
  /** Icon of the app it was sent from. */
  app?: string;
  /** Shows the arrow that points at the comment this one answers. */
  replyTo?: boolean;
  /** Instead of all the other details. */
  details?: ReactNode;
  style?: CSSProperties;
}

export const Badges = ({ badges, className }: { badges: string[][]; className?: string }) => (
  <div className={cx('dtf-badges', className)}>
    {badges.map((b, i) => <div key={i} className="dtf-badges__item">{b.length > 0 && <img loading="eager" width={18} height={18} src={b[0]} srcSet={srcSet(b)} />}</div>)}
  </div>
);

export function Author({ kind = 'post', size = 40, name, href, avatar, sticker, badges, topic, nick, time, timeHref, inPost, post, edited, app, replyTo, details, style }: AuthorData) {
  const Link = href === undefined ? 'div' : 'a';
  return (
    <div className={cx('dtf-author', `dtf-author_${kind}`, sticker && 'dtf-author_with-sticker')} style={{ '--avatar': `${size}px`, ...style } as CSSProperties} data-component="author">
      <Link className="dtf-author__avatar" href={href}>{avatar && <Media {...avatar} />}</Link>
      {sticker && <a className="dtf-author__sticker" href={topic?.href}><Media {...sticker} /></a>}
      <div className="dtf-author__main">
        <Link className="dtf-author__name" href={href}>{name}</Link>
        {badges && <Badges badges={badges} />}
        {inPost && <span className="dtf-author__in-post">{inPost}</span>}
        {replyTo && <div className="dtf-author__reply-to"><Icon name="reply_to" size={14} /></div>}
      </div>
      <div className="dtf-author__details">
        {details}
        {topic && <a className="dtf-author__topic" href={topic.href}>{topic.text}</a>}
        {nick && <a className="dtf-author__detail" href={href}>{nick}</a>}
        {time && <a className={kind === 'comment' ? 'dtf-author__detail dtf-author__time' : 'dtf-author__time'} href={timeHref}><time title={time.title} dateTime={time.date}>{time.text}</time></a>}
        {post && <a className="dtf-author__post" href={post.href} title={post.text}>{post.text}</a>}
        {edited && (kind === 'comment' ? <Icon name="pen_solid" size={12} className="dtf-author__edited-icon" /> : <div className="dtf-author__edited"><Icon name="pen_solid" size={12} /></div>)}
        {app && <a className="dtf-author__app" href="/apps"><Icon name={app as IconName} size={12} /></a>}
      </div>
    </div>
  );
}

/** The small avatar next to the comment under a post. */
export const CommentAvatar = ({ media }: { media: MediaData }) => <div className="dtf-comment-avatar" data-component="author"><Media {...media} /></div>;

/** The large avatar over the cover of a topic. */
export const SubsiteAvatar = ({ media, size, stroke }: { media: MediaData; size: number; stroke: number }) => (
  <div className="dtf-subsite-avatar" data-component="author" style={{ '--size': `${size}px`, '--stroke': `${stroke}px` } as CSSProperties}><Media {...media} className="dtf-subsite-avatar__image" /></div>
);
