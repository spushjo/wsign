import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { PostEmbed } from '../article/Article';
import { Author, CommentAvatar } from '../author/Author';
import type { AuthorData } from '../author/Author';
import { Button } from '../button/Button';
import { Drawing } from '../drawing/Drawing';
import { Icon } from '../Icon';
import { IconButton } from '../icon-button/IconButton';
import { cx } from '../lib/cx';
import { useWide } from '../lib/useMediaQuery';
import { LinkButton } from '../link-button/LinkButton';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import { ReactionRow } from '../reaction-item/ReactionItem';
import type { ReactionData } from '../reaction-item/ReactionItem';
import { Rich } from '../rich/Rich';
import type { RichNode } from '../rich/Rich';
import { FooterButton } from './FooterButton';
import './post-card.css';

export type PostBlock =
  | { type: 'text'; body: RichNode[] }
  | { type: 'header'; small?: boolean; body: RichNode[] }
  | { type: 'list'; ordered?: boolean; items: RichNode[][] }
  | { type: 'media'; media: MediaData; inVideo?: boolean; title?: RichNode[] }
  | { type: 'post'; post: PostData };

export interface PostData {
  author: AuthorData;
  href?: string;
  title?: string;
  /** Last word of the title, kept on one line with the mark of the editors. */
  editorial?: string;
  lowIndent?: boolean;
  repost?: { label: string; title: string; href: string };
  blocks: PostBlock[];
  /** There is more text than the card shows. */
  readMore?: boolean;
  reactions?: ReactionData[];
  /** Shows no button to subscribe. */
  subscribed?: boolean;
  /** Of all reactions. */
  likes?: string;
  comments?: string;
  /** New comments since the last visit, as "+95". */
  unread?: string;
  bookmarks?: string;
  bookmarked?: boolean;
  reposts?: string;
  repostWord?: string;
  views?: string;
  /** Drawing used instead of the gift icon: the site swaps it in when its animation has loaded. */
  gift?: 'gift' | 'gift_shaking';
  /** Offers a short version of the text. */
  summary?: boolean;
  /** The reader is signed in: a menu shows next to the subscribe button. */
  menu?: boolean;
  /** The best comment. */
  comment?: { avatar: MediaData; text: string };
}

/** One block of a post, with the space around it. */
export function Block({ block }: { block: PostBlock }) {
  const inside = (): ReactNode => {
    if (block.type === 'text') return <div className="dtf-block-text"><Rich nodes={block.body} /></div>;
    if (block.type === 'header') { const H = block.small ? 'h3' : 'h2'; return <H className="dtf-block-header"><Rich nodes={block.body} /></H>; }
    if (block.type === 'list') { const List = block.ordered ? 'ol' : 'ul'; return <List className="dtf-block-list" style={{ '--marker': `${String(block.items.length).length}ch` } as CSSProperties}>{block.items.map((x, i) => <li key={i}><Rich nodes={x} /></li>)}</List>; }
    if (block.type === 'post') return <div className="dtf-block-media"><PostEmbed post={block.post} /></div>;
    const media = <Media {...block.media} />;
    return (
      <div className="dtf-block-media">
        {block.inVideo ? <div className="dtf-block-media__video">{media}</div> : media}
        {block.title && <div className="dtf-block-media__title"><Rich nodes={block.title} /></div>}
      </div>
    );
  };
  return <figure className={cx('dtf-block', (block.type === 'media' || block.type === 'post') && 'dtf-block_media', block.type === 'header' && 'dtf-block_header')}><div>{inside()}</div></figure>;
}

export function PostFooter({ post, floating }: { post: PostData; floating?: boolean }) {
  const [marked, setMarked] = useState(Boolean(post.bookmarked));
  const link = `${post.href}#comments`;
  return (
    <div className={cx('dtf-post-footer', floating && 'dtf-post-footer_floating')}>
      <a className="dtf-post-footer__item" href={link}><FooterButton icon="comment" label={post.unread ? <>{post.comments}<span className="dtf-post-footer__unread"> {post.unread}</span></> : post.comments} /></a>
      <FooterButton className="dtf-post-footer__item" title="Добавить в закладки" icon={marked ? 'bookmark_active' : 'bookmark'} active={marked} label={post.bookmarks} onClick={() => setMarked(!marked)} />
      <div className="dtf-post-footer__item dtf-post-footer__share"><FooterButton icon="reply" /></div>
      <FooterButton
        className="dtf-post-footer__item"
        art={<div className="dtf-gift">{!post.gift && <Icon name="gift" size={20} />}<div>{post.gift && <Drawing name={post.gift} />}</div></div>}
      />
      <div className="dtf-post-footer__stats">
        {post.reposts && <a className="dtf-post-footer__reposts" href={`${post.href}/reposts`}><FooterButton icon="repost" label={<>{post.reposts}<span>{post.repostWord}</span></>} /></a>}
        {post.views && <FooterButton icon="eye" label={post.views} />}
      </div>
    </div>
  );
}

export function PostHeader({ post, words, onSubscribe }: { post: PostData; /** Keeps the words of the button on a narrow screen. */ words?: boolean; onSubscribe?: () => void }) {
  const wide = useWide();
  return (
    <div className="dtf-post__header">
      <Author {...post.author} />
      <div className="dtf-post__actions">
        {post.summary && (wide ? <Button size="s" type="minimal" icon="summary">Кратко</Button> : <Button size="s" type="minimal" icon="summary" />)}
        {!post.subscribed && (wide || words ? <Button size="s" type="minimal" onClick={onSubscribe}>Подписаться</Button> : <Button size="s" type="minimal" icon="plus" title="Подписаться" onClick={onSubscribe} />)}
        {post.menu && <div className="dtf-post__menu"><IconButton look="filled" icon="dots" iconSize={16} size={28} /></div>}
      </div>
    </div>
  );
}

export const PostTitle = ({ post, heading, children }: { post: PostData; /** The main title of a page. */ heading?: boolean; children?: ReactNode }) => {
  const text = <>{post.title}{post.editorial && <>{' '}<span className="dtf-post-title__end" title="Материал редакции">{post.editorial}{' '}<span className="dtf-post-title__mark"><Icon name="tick_redaction" size={22} /></span></span></>}</>;
  const classes = cx('dtf-post-title', post.lowIndent && 'dtf-post-title_low-indent');
  return heading ? <h1 className={classes}><span>{text}</span></h1> : <div className={classes}>{children ?? <a href={post.href}>{text}</a>}</div>;
};

export interface PostCardProps {
  post: PostData;
  /** Its place in a feed: neighbours flatten its corners, and a line parts it from the one above. `only` stands alone under tabs. */
  inFeed?: 'first' | 'middle' | 'last' | 'only';
  onSubscribe?: () => void;
  onReadMore?: () => void;
}

/** A post in a feed. */
export function PostCard({ post, inFeed, onSubscribe, onReadMore }: PostCardProps) {
  return (
    <div className={cx('dtf-post', 'dtf-island', inFeed && `dtf-post_${inFeed}`)} data-component="post-card">
      <div />
      <PostHeader post={post} onSubscribe={onSubscribe} />
      {post.repost && (
        <div className="dtf-post__repost">
          <span><Icon name="repost" size={16} />{` ${post.repost.label}`}</span>
          <a href={post.repost.href}>{post.repost.title}</a>
        </div>
      )}
      <div className="dtf-post__body">
        {post.title && <PostTitle post={post} />}
        <article className="dtf-post__blocks">{post.blocks.map((b, i) => <Block key={i} block={b} />)}</article>
        {post.readMore && <div className="dtf-post__read-more"><LinkButton icon="chevron_down" iconSize={20} onClick={onReadMore}>Показать полностью</LinkButton></div>}
      </div>
      {post.reactions && <div className="dtf-post__reactions"><ReactionRow reactions={post.reactions} /></div>}
      <div />
      <PostFooter post={post} />
      {post.comment && (
        <a className="dtf-post-comment" href={`${post.href}#comments`}>
          <CommentAvatar media={post.comment.avatar} />
          <div className="dtf-post-comment__text">{post.comment.text}</div>
        </a>
      )}
    </div>
  );
}
