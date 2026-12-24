import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { SubsiteCard } from './SubsiteCard';

const meta: Meta = { title: 'subsite-card' };
export default meta;

export const not_subscribed_default: StoryObj = { render: () => <SubsiteCard subsite={demo.subsite('not-subscribed')} /> };
export const not_subscribed_subscribe_hover: StoryObj = { render: () => <SubsiteCard subsite={demo.subsite('not-subscribed')} /> };
export const subscribed_default: StoryObj = { render: () => <SubsiteCard subsite={demo.subsite('subscribed')} /> };
export const subscribed_notifications_on_default: StoryObj = { render: () => <SubsiteCard subsite={demo.subsite('subscribed_notifications-on')} /> };
export const preview_not_subscribed_default: StoryObj = { render: () => <SubsiteCard preview subsite={demo.subsite('preview_not-subscribed')} /> };
export const preview_with_link_default: StoryObj = { render: () => <SubsiteCard preview subsite={demo.subsite('preview_with-link')} /> };
export const preview_with_link_link_hover = preview_with_link_default;
