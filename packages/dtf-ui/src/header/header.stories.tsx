import type { Meta, StoryObj } from '@storybook/react-vite';
import { demo } from '../demo/demo';
import { Search } from '../search/Search';
import { AccountButton, Bell, Header } from './Header';

const meta: Meta = { title: 'header' };
export default meta;

const search = (close: () => void) => <Search recent={demo.search('open_recent')} find={() => Promise.resolve(demo.search('open_results'))} onClose={close} />;

const signedOut: StoryObj = { render: () => <Header search={search} /> };
export const signed_out_default = signedOut;
export const signed_out_login_hover = signedOut;
export const signed_out_search_hover = signedOut;
export const signed_out_write_hover = signedOut;
// The header doesn't change while the page scrolls.
export const signed_out_scrolled_down_default = signedOut;
export const signed_out_scrolled_up_default = signedOut;
export const signed_out_with_back_button_default: StoryObj = { render: () => <Header search={search} onBack={() => history.back()} /> };

const signedIn: StoryObj = { render: () => <Header search={search} account={demo.account()} /> };
export const signed_in_default = signedIn;
export const signed_in_account_hover = signedIn;
export const signed_in_bell_hover = signedIn;
export const signed_in_search_hover = signedIn;
export const signed_in_write_hover = signedIn;

export const signed_in_account_menu_open: StoryObj = { render: () => <AccountButton account={demo.account()} openAtFirst component="header" /> };
export const signed_in_account_menu_item_hover = signed_in_account_menu_open;
export const signed_in_notifications_empty_open: StoryObj = { render: () => <Bell openAtFirst component="header" /> };
