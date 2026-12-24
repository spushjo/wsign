import { useState } from 'react';
import { AdSkeleton } from '../ad-slot/AdSkeleton';
import { Article } from '../article/Article';
import { CommentTree } from '../comment/Comment';
import type { CommentData } from '../comment/Comment';
import { Dropdown } from '../dropdown/Dropdown';
import { IconButton } from '../icon-button/IconButton';
import { ripple } from '../lib/ripple';
import { useMediaQuery, useWide } from '../lib/useMediaQuery';
import { LinkButton } from '../link-button/LinkButton';
import { Navbar } from '../navbar/Navbar';
import { NewsWidget } from '../news-widget/NewsWidget';
import type { NewsItem } from '../news-widget/NewsWidget';
import { PostCard } from '../post-card/PostCard';
import type { PostData } from '../post-card/PostCard';
import { SkeletonContent } from '../skeleton/Skeleton';
import { SubsiteCard } from '../subsite-card/SubsiteCard';
import type { SubsiteData } from '../subsite-card/SubsiteCard';
import { Tabs } from '../tabs/Tabs';
import type { Tab } from '../tabs/Tabs';
import { Editor } from './Editor';
import { Page } from './Page';
import type { PageProps } from './Page';

type Common = Omit<PageProps, 'children'>;

const Sort = () => <Dropdown label={(toggle) => <IconButton icon="sort" className="dtf-ripple" onPointerDown={ripple('center')} onClick={toggle} />} />;

/** Posts one under another. An advertisement loads after the first. */
function Posts({ posts }: { posts: PostData[] }) {
  return (
    <div className="dtf-posts">
      {posts.flatMap((p, i) => [
        <PostCard key={p.href ?? i} post={p} inFeed={i === 0 ? 'first' : i === posts.length - 1 ? 'last' : 'middle'} />,
        ...(i === 0 ? [<div key="ad" className="dtf-posts__ad"><SkeletonContent /></div>] : []),
      ])}
    </div>
  );
}

export interface FeedProps extends Common { posts: PostData[]; news: NewsItem[]; tabs: Tab[]; day: string }

function Feed({ posts, news, tabs, day }: Pick<FeedProps, 'posts' | 'news' | 'tabs' | 'day'>) {
  const full = useMediaQuery('(min-width: 925px)');
  const wide = useWide();
  const [tab, setTab] = useState(tabs[0].label);
  return (
    <div>
      {!wide && <div className="dtf-feed__banner"><AdSkeleton /></div>}
      <div className="dtf-feed-sorting">
        {full ? <div className="dtf-feed-sorting__title"><Dropdown label={day} /></div> : <Navbar right={<Sort />}><Tabs tabs={tabs} active={tab} onSelect={(t) => setTab(t.label)} /></Navbar>}
      </div>
      <div className="dtf-feed__news"><NewsWidget items={news} underTabs={!full} /></div>
      <Posts posts={posts} />
    </div>
  );
}

/** SCR-1, and SCR-4 with an account. */
export const HomeScreen = ({ posts, news, tabs, day, ...page }: FeedProps) => <Page {...page}><Feed {...{ posts, news, tabs, day }} /></Page>;

const CommentForm = () => (
  <div className="dtf-comment-form">
    <div className="dtf-comment-form__text" contentEditable suppressContentEditableWarning data-placeholder="Комментарий…" />
    <div className="dtf-comment-form__actions">{(['image', 'gif', 'mention_clear', 'rouble'] as const).map((i) => <IconButton key={i} icon={i} iconSize={20} />)}</div>
  </div>
);

export interface PostScreenProps extends Common { post: PostData; comments: CommentData[]; moreComments: string; recommendations: PostData[] }

/** SCR-2 */
export function PostScreen({ post, comments, moreComments, recommendations, ...page }: PostScreenProps) {
  const wide = useWide();
  return (
    <Page {...page} write={false}>
      {!wide && <div className="dtf-feed__banner"><AdSkeleton /></div>}
      <Article post={post} />
      <div className="dtf-comments dtf-island" id="comments">
        <div className="dtf-comments__form"><CommentForm /></div>
        <div className="dtf-comments__head"><Dropdown label="Популярные" /></div>
        <CommentTree comments={comments} />
        <div className="dtf-comments__more"><LinkButton>{moreComments}</LinkButton><LinkButton fancy href="/plus/Show%20All">Раскрывать всегда</LinkButton></div>
      </div>
      <div className="dtf-recommendations">
        <Navbar><Tabs tabs={[{ label: 'Рекомендации' }]} active="Рекомендации" /></Navbar>
        <Posts posts={recommendations} />
      </div>
    </Page>
  );
}

export interface SubsiteScreenProps extends Common { subsite: SubsiteData; posts: PostData[] }

/** SCR-3 */
export const SubsiteScreen = ({ subsite, posts, ...page }: SubsiteScreenProps) => (
  <Page {...page}>
    <div className="dtf-column">
      <SubsiteCard subsite={subsite} />
      <div>
        <Navbar right={<Sort />}><Tabs tabs={[{ label: 'Посты', href: '#' }]} active="Посты" /></Navbar>
        <Posts posts={posts} />
      </div>
    </div>
  </Page>
);

/** SCR-6 */
export function EditorScreen(props: FeedProps) {
  const [open, setOpen] = useState(true);
  const { account } = props;
  return (
    <>
      <HomeScreen {...props} />
      {open && account && <Editor author={{ name: account.name, href: account.href, avatar: account.avatar }} onClose={() => setOpen(false)} />}
    </>
  );
}
