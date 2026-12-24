import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { PostCard } from './PostCard';

const meta: Meta = { title: 'post-card' };
export default meta;

export const image_default: StoryObj = { render: () => <PostCard post={demo.post('image')} inFeed="middle" /> };
export const image_read_more_hover: StoryObj = { render: () => <PostCard post={demo.post('image')} inFeed="middle" /> };
export const image_footer_button_hover: StoryObj = { render: () => <PostCard post={demo.post('image')} inFeed="middle" /> };
export const image_bookmarked_default: StoryObj = { render: () => <PostCard post={demo.post('image_bookmarked')} inFeed="middle" /> };
export const image_signed_in_default: StoryObj = { render: () => <PostCard post={demo.post('image_signed-in')} inFeed="middle" /> };
export const repost_default: StoryObj = { render: () => <PostCard post={demo.post('repost')} inFeed="only" /> };
export const text_only_default: StoryObj = { render: () => <PostCard post={demo.post('text-only')} inFeed="middle" /> };
export const video_still_default: StoryObj = { render: () => <PostCard post={demo.post('video-still')} inFeed="first" /> };
