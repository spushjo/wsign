// Typed access to the content that scripts/generate-demo.mjs wrote.
import type { AuthorData } from '../author/Author';
import type { CommentData } from '../comment/Comment';
import type { Account } from '../header/Header';
import type { MediaData } from '../media/Media';
import type { NewsItem } from '../news-widget/NewsWidget';
import type { PostData } from '../post-card/PostCard';
import type { ReactionData } from '../reaction-item/ReactionItem';
import type { SearchSection } from '../search/Search';
import type { SidebarSection } from '../sidebar-navigation/SidebarNavigation';
import type { SubsiteData } from '../subsite-card/SubsiteCard';
import content from './components.json';

type ByWidth<T> = { all?: T; 768?: T; 390?: T };
const get = <T>(key: keyof typeof content): T => {
  const entry = content[key] as unknown as ByWidth<T>;
  // The site was opened anew at each width, and the numbers on it had moved on. So the content of a story is chosen once, when it opens.
  const width = window.innerWidth;
  return ((width < 640 && entry[390]) || (width < 925 && entry[768]) || entry.all)!;
};
export const demo = {
  author: (v: string) => get<AuthorData>(`author/${v}` as keyof typeof content),
  media: (key: string) => get<MediaData>(key as keyof typeof content),
  post: (v: string) => get<PostData>(`post-card/${v}` as keyof typeof content),
  comment: (v: string) => get<CommentData>(`comment/${v}` as keyof typeof content),
  reactions: (v = 'row') => get<ReactionData[]>(`reactions/${v}` as keyof typeof content),
  reaction: (v: string) => get<ReactionData>(`reactions/${v}` as keyof typeof content),
  news: () => get<NewsItem[]>('news-widget'),
  subsite: (v: string) => get<SubsiteData>(`subsite-card/${v}` as keyof typeof content),
  sidebar: (v: string) => get<SidebarSection[]>(`sidebar-navigation/${v}` as keyof typeof content),
  search: (v: string) => get<SearchSection[]>(`search/${v}` as keyof typeof content),
  account: (): Account => ({ name: 'Jojoe', nickname: '@id3584999', href: '/id3584999', avatar: get('header/avatar'), menuAvatar: get('header/menu-avatar'), menu: get('header/menu') }),
  get,
};

