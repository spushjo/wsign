import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { Author, CommentAvatar, SubsiteAvatar } from './Author';

const meta: Meta = { title: 'author' };
export default meta;

export const post_40_with_subsite_default: StoryObj = { render: () => <Author {...demo.author('post_40_with-subsite')} style={{ marginRight: 12 }} /> };
export const post_40_with_subsite_name_hover: StoryObj = { render: () => <Author {...demo.author('post_40_with-subsite')} style={{ marginRight: 12 }} /> };
export const post_40_without_subsite_default: StoryObj = { render: () => <Author {...demo.author('post_40_without-subsite')} style={{ marginRight: 12 }} /> };
export const post_40_without_subsite_name_hover: StoryObj = { render: () => <Author {...demo.author('post_40_without-subsite')} style={{ marginRight: 12 }} /> };
export const comment_36_default: StoryObj = { render: () => <Author {...demo.author('comment_36')} /> };
export const comment_36_name_hover: StoryObj = { render: () => <Author {...demo.author('comment_36')} /> };
export const compact_comment_36_default: StoryObj = { render: () => <Author {...demo.author('compact-comment_36')} style={{ marginBottom: 8 }} /> };
export const compact_comment_36_name_hover: StoryObj = { render: () => <Author {...demo.author('compact-comment_36')} style={{ marginBottom: 8 }} /> };
export const avatar_content_comment_28_default: StoryObj = { render: () => <CommentAvatar media={demo.media('author/avatar_content-comment_28')} /> };
export const avatar_subsite_page_90_default: StoryObj = { render: () => <SubsiteAvatar media={demo.media('author/avatar_subsite-page_90')} size={90} stroke={3} /> };
export const avatar_subsite_preview_default: StoryObj = { render: () => <SubsiteAvatar media={demo.media('author/avatar_subsite-preview')} size={60} stroke={2} /> };
