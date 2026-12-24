import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { TabBar } from './TabBar';
import type { TabItem } from './TabBar';

const meta: Meta = { title: 'tab-bar' };
export default meta;

const first: TabItem[] = [{ href: '/', icon: 'home_thin' }, { href: '/discovery', icon: 'search_thin' }, { href: '/clips', icon: 'eyes', iconSize: 24 }, { href: '/notifications', icon: 'bell_thin' }, { href: '/m', icon: 'messenger_thin' }];
const signedOut: TabItem[] = [...first, { href: '/menu', icon: 'login_thin' }];

export const default_default: StoryObj = { render: () => <TabBar items={signedOut} /> };
export const active_item_default: StoryObj = { render: () => <TabBar items={signedOut} active="/" /> };
export const active_item_item_pressed: StoryObj = { render: () => <TabBar items={signedOut} active="/" /> };
export const signed_in_active_item_default: StoryObj = { render: () => <TabBar items={[...first, { href: '/menu', avatar: demo.media('tab-bar/avatar') }]} active="/" /> };
