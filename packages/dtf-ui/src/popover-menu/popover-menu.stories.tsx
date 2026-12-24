import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { PopoverMenu } from './PopoverMenu';
import type { MenuOption } from './PopoverMenu';

const meta: Meta = { title: 'popover-menu' };
export default meta;

const menu = (v: 'with-icons' | 'with-selected-item'): StoryObj => ({
  render: () => {
    const { place, options } = demo.get<{ place: { width: string; left: string; top: string; transform: string }; options: MenuOption[] }>(`popover-menu/${v}`);
    return <PopoverMenu {...place} options={options} />;
  },
});
export const with_icons_open = menu('with-icons');
export const with_icons_item_hover = menu('with-icons');
export const with_selected_item_open = menu('with-selected-item');
export const with_selected_item_item_hover = menu('with-selected-item');
export const with_selected_item_selected_item_hover = menu('with-selected-item');
