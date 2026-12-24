import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { AddReaction, Reaction, ReactionRow } from './ReactionItem';

const meta: Meta = { title: 'reaction-item' };
export default meta;

export const add_default: StoryObj = { render: () => <AddReaction /> };
export const add_hover: StoryObj = { render: () => <AddReaction /> };
export const add_pressed: StoryObj = { render: () => <AddReaction /> };
export const add_expanded_default: StoryObj = { render: () => <AddReaction expanded /> };
export const row_default: StoryObj = { render: () => <ReactionRow reactions={demo.reactions()} /> };
export const row_own_is_last_default: StoryObj = { render: () => <ReactionRow more={false} reactions={demo.reactions('row_own-is-last')} /> };
export const with_count_default: StoryObj = { render: () => <Reaction {...demo.reaction('with-count')} /> };
export const with_count_hover: StoryObj = { render: () => <Reaction {...demo.reaction('with-count')} /> };
export const with_count_pressed: StoryObj = { render: () => <Reaction {...demo.reaction('with-count')} /> };
export const with_count_selected_default: StoryObj = { render: () => <Reaction {...demo.reaction('with-count_selected')} /> };
export const with_count_selected_hover: StoryObj = { render: () => <Reaction {...demo.reaction('with-count_selected')} /> };
export const with_count_selected_pressed: StoryObj = { render: () => <Reaction {...demo.reaction('with-count_selected')} /> };
