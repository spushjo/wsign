import type { Meta, StoryObj } from '@storybook/react-vite';
import { SkeletonBar, SkeletonCircle, SkeletonContent } from './Skeleton';

const meta: Meta = { title: 'skeleton' };
export default meta;

/** Recorded above another bar, so it keeps its margin. */
export const bar_default: StoryObj = { render: () => <SkeletonBar width={99} style={{ marginBottom: 12 }} /> };
export const circle_default: StoryObj = { render: () => <SkeletonCircle size={40} /> };
/** Recorded in the middle of a feed, where its corners are square. */
export const content_default: StoryObj = { render: () => <SkeletonContent style={{ borderRadius: 0 }} /> };
