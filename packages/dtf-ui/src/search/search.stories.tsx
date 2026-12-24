import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { Search, SearchButton } from './Search';
import type { SearchSection } from './Search';

const meta: Meta = { title: 'search' };
export default meta;

const button: StoryObj = { render: () => <SearchButton /> };
export const button_default = button;
export const button_hover = button;
export const button_pressed = button;

const nothing = 'ъъъъъъъъъъъъ';
const find = (query: string) => Promise.resolve(demo.search(query === nothing ? 'open_no-results' : 'open_results'));
const open = (query = '', recent?: () => SearchSection[], finder: typeof find = find): StoryObj => ({ render: () => <Search query={query} recent={recent?.()} find={finder} /> });

export const open_empty_default = open();
/** Never finishes, so that the spinner stays. */
export const open_loading_default = open('игр', undefined, () => new Promise(() => {}));
export const open_no_results_default = open(nothing);
export const open_recent_default = open('', () => demo.search('open_recent'));
export const open_recent_clear_recent_hover = open_recent_default;
export const open_recent_option_hover = open_recent_default;
export const open_results_default = open('игр');
export const open_results_clear_hover = open_results_default;
export const open_results_option_hover = open_results_default;
