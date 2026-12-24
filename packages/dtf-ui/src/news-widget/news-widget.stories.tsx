import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { NewsWidget } from './NewsWidget';

const meta: Meta = { title: 'news-widget' };
export default meta;

export const default_default: StoryObj = { render: () => <NewsWidget underTabs items={demo.news()} /> };
export const default_title_hover: StoryObj = { render: () => <NewsWidget underTabs items={demo.news()} /> };
export const default_show_more_hover: StoryObj = { render: () => <NewsWidget underTabs items={demo.news()} /> };
