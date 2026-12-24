import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { NavItem, SectionHeader, SidebarNavigation } from './SidebarNavigation';

const meta: Meta = { title: 'sidebar-navigation' };
export default meta;

const item: StoryObj = { render: () => <NavItem href="/new" icon="clock" label="Свежее" ripple component="sidebar-navigation" /> };
export const item_default = item;
export const item_hover = item;
export const item_pressed = item;

const active: StoryObj = { render: () => <NavItem href="/popular" icon="feed" label="Популярное" active ripple component="sidebar-navigation" /> };
export const item_active_default = active;
export const item_active_hover = active;
export const item_active_pressed = active;

const header: StoryObj = { render: () => <SectionHeader title="Сервисы" open component="sidebar-navigation" /> };
export const section_header_default = header;
export const section_header_hover = header;
export const section_header_pressed = header;

export const signed_out_default: StoryObj = { render: () => <SidebarNavigation sections={demo.sidebar('signed-out')} /> };
export const signed_in_default: StoryObj = { render: () => <SidebarNavigation sections={demo.sidebar('signed-in')} /> };
export const signed_out_sections_expanded_default: StoryObj = { render: () => <SidebarNavigation sections={demo.sidebar('signed-out_sections-expanded')} folded={['DTF']} barsShown /> };
