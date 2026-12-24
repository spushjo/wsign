import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { screen } from '../demo/screens';
import type { ScreenContent } from '../demo/screens';
import scr1 from '../demo/scr-1.json';
import scr2 from '../demo/scr-2.json';
import scr3 from '../demo/scr-3.json';
import scr4 from '../demo/scr-4.json';
import scr6 from '../demo/scr-6.json';
import { EditorScreen, HomeScreen, PostScreen, SubsiteScreen } from './Screens';

const meta: Meta = { title: 'screens' };
export default meta;

const common = (s: ScreenContent, signedIn = false) => ({
  sidebar: s.sidebar, popular: s.popular, find: () => Promise.resolve(demo.search('open_results')), recent: demo.search('open_recent'),
  account: signedIn ? { ...demo.account(), avatar: demo.get('header/avatar') } as ReturnType<typeof demo.account> : undefined, tabAvatar: signedIn ? demo.media('tab-bar/avatar') : undefined,
});
const back = () => history.back();
const tabs = [{ label: 'Популярное', href: '/popular' }, { label: 'Свежее', href: '/new' }];
const myTabs = (dot: boolean) => [tabs[0], { ...tabs[1], dot }, { label: 'Моя лента', href: '/my' }];

export const scr_1: StoryObj = { render: () => { const s = screen(scr1); return <HomeScreen {...common(s)} tab="/" day="23 декабря" tabs={tabs} posts={s.posts} news={s.news!} />; } };
export const scr_2: StoryObj = { render: () => { const s = screen(scr2); return <PostScreen {...common(s)} onBack={back} post={s.entry!} comments={s.comments!} moreComments={s.moreComments!} recommendations={s.posts} />; } };
export const scr_3: StoryObj = { render: () => { const s = screen(scr3); return <SubsiteScreen {...common(s)} onBack={back} scrolled subsite={s.subsite!} posts={s.posts} />; } };
export const scr_4: StoryObj = { render: () => { const s = screen(scr4); return <HomeScreen {...common(s, true)} tab="/" day="23 декабря" tabs={myTabs(true)} posts={s.posts} news={s.news!} />; } };
export const scr_6: StoryObj = { render: () => { const s = screen(scr6); return <EditorScreen {...common(s, true)} tab="/" day="23 декабря" tabs={myTabs(false)} posts={s.posts} news={s.news!} />; } };
