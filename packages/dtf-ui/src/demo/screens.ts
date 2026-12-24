import type { CommentData } from '../comment/Comment';
import type { NewsItem } from '../news-widget/NewsWidget';
import type { PopularComment } from '../popular-comments/PopularComments';
import type { PostData } from '../post-card/PostCard';
import type { SidebarSection } from '../sidebar-navigation/SidebarNavigation';
import type { SubsiteData } from '../subsite-card/SubsiteCard';

export interface ScreenContent { posts: PostData[]; sidebar: SidebarSection[]; popular?: PopularComment[]; news?: NewsItem[]; entry?: PostData; comments?: CommentData[]; moreComments?: string; subsite?: SubsiteData }

/** The content that was recorded at the width of the window. */
export const screen = (content: unknown) => (content as Record<string, ScreenContent>)[window.innerWidth < 640 ? '390' : window.innerWidth < 925 ? '768' : '1440'];
