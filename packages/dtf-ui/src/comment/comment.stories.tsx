import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { Comment } from './Comment';

const meta: Meta = { title: 'comment' };
export default meta;

export const branch_expander_default: StoryObj = { render: () => <Comment comment={demo.comment('branch-expander')} /> };
export const highlighted_default: StoryObj = { render: () => <Comment comment={demo.comment('highlighted')} /> };
export const nested_default: StoryObj = { render: () => <Comment comment={demo.comment('nested')} /> };
export const nested_branch_hover: StoryObj = { render: () => <Comment comment={demo.comment('nested')} /> };
export const removed_default: StoryObj = { render: () => <Comment comment={demo.comment('removed')} /> };
export const top_level_replies_collapsed_default: StoryObj = { render: () => <Comment comment={demo.comment('top-level_replies-collapsed')} /> };
export const top_level_replies_collapsed_expand_hover: StoryObj = { render: () => <Comment comment={demo.comment('top-level_replies-collapsed')} /> };
export const top_level_replies_expanded_default: StoryObj = { render: () => <Comment comment={demo.comment('top-level_replies-expanded')} /> };
export const with_media_default: StoryObj = { render: () => <Comment comment={demo.comment('with-media')} style={{ marginTop: 12 }} /> };
