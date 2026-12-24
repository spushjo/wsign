import type { ReactNode } from 'react';
import { AdSkeleton } from '../ad-slot/AdSkeleton';
import { Button } from '../button/Button';
import { Header } from '../header/Header';
import type { Account } from '../header/Header';
import { Icon } from '../Icon';
import { useMediaQuery } from '../lib/useMediaQuery';
import type { MediaData } from '../media/Media';
import { PopularComments } from '../popular-comments/PopularComments';
import type { PopularComment } from '../popular-comments/PopularComments';
import { RoundButton } from '../round-button/RoundButton';
import { Search } from '../search/Search';
import type { SearchSection } from '../search/Search';
import { SidebarNavigation } from '../sidebar-navigation/SidebarNavigation';
import type { SidebarSection } from '../sidebar-navigation/SidebarNavigation';
import { TabBar } from '../tab-bar/TabBar';
import type { TabItem } from '../tab-bar/TabBar';
import './page.css';

export interface PageProps {
  account?: Account;
  sidebar: SidebarSection[];
  popular?: PopularComment[];
  /** Address of the active item of the tab bar. */
  tab?: string;
  tabAvatar?: MediaData;
  onBack?: () => void;
  /** Shows the strip on the left edge that scrolls back up. */
  scrolled?: boolean;
  /** The button to write that floats on narrow screens. */
  write?: boolean;
  recent?: SearchSection[];
  find: (query: string) => Promise<SearchSection[]>;
  children: ReactNode;
}

const firstTabs: TabItem[] = [{ href: '/', icon: 'home_thin' }, { href: '/discovery', icon: 'search_thin' }, { href: '/clips', icon: 'eyes', iconSize: 24 }, { href: '/notifications', icon: 'bell_thin' }, { href: '/m', icon: 'messenger_thin' }];

/** What all screens share: the header, the columns, the bar at the bottom and the buttons that float. */
export function Page({ account, sidebar, popular, tab, tabAvatar, onBack, scrolled, write = true, recent, find, children }: PageProps) {
  const full = useMediaQuery('(min-width: 925px)');
  const wide = useMediaQuery('(min-width: 640px)');
  const tabs: TabItem[] = [...firstTabs, tabAvatar ? { href: '/menu', avatar: tabAvatar } : { href: '/menu', icon: 'login_thin' }];
  return (
    <div className="dtf-page">
      {wide && <div className="dtf-page__top-ad"><div><div><RoundButton small icon="cross" className="dtf-page__top-ad-close" /></div></div></div>}
      <Header account={account} onBack={onBack} search={(close) => <Search recent={recent} find={find} onClose={close} />} />
      <div className="dtf-page__middle">
        <div className="dtf-page__columns">
          <SidebarNavigation sections={sidebar} />
          <div className="dtf-page__view">
            {children}
            {!full && write && <a className="dtf-write-button" href="/editor"><Button size="xl" type="secondary" icon="pen" circle /></a>}
          </div>
          <div className="dtf-page__aside">
            <div className="dtf-page__aside-section">
              <div className="dtf-page__ad"><AdSkeleton aside /></div>
              {popular && <PopularComments comments={popular} />}
            </div>
          </div>
        </div>
      </div>
      <div className="dtf-bar dtf-bar_bottom"><TabBar items={tabs} active={tab} /></div>
      {scrolled && <div className="dtf-scroll-to-top" onClick={() => window.scrollTo({ top: 0 })}><Icon name="chevron_up_big" size={20} /></div>}
    </div>
  );
}
