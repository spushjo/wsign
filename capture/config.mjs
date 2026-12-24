// Shared settings for the baseline capture (SPEC.md MET-1). Change them here, nowhere else.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const BASELINE = path.resolve(here, '../baseline');
export const CACHE = path.join(here, '.cache');

export const ORIGIN = 'https://dtf.ru';
export const PAUSE_MS = 2000;
export const VIEWPORTS = { 1440: { width: 1440, height: 900 }, 768: { width: 768, height: 1024 }, 390: { width: 390, height: 844 } };
export const WIDTHS = [1440, 768, 390];
// The site's script changes the two heights it sets on <html> here: 102px and 50px at 924 px, 60px and 0px at 925 (read live, 2026-12-24).
export const HEIGHTS_CHANGE_AT = 925;
export const MODES = ['light', 'dark'];
export const THEMES = ['classic', 'contrast', 'gta', 'games', 'dtf', 'cinema', 'kojima', 'music', 'new-year', 'tarantino'];
export const CONTEXT = { locale: 'ru-RU', timezoneId: 'Europe/Moscow', colorScheme: 'light', reducedMotion: 'no-preference' };

// B-4 is open: post and subsite are provisional until the client approver confirms them.
export const PAGES = {
  home: '/',
  post: '/cinema/5492054-film-obssesiya-populyarnyy-na-imdb',
  subsite: '/games',
  store: '/store',
  modal: '/?modal=plus', // a modal with a second step, /?modal=plus/promocode
  editor: '/?modal=editor', // robots.txt disallows /editor, not this address
};
export const SCREENS = { home: 'SCR-1', post: 'SCR-2', subsite: 'SCR-3', 'home-signed-in': 'SCR-4', editor: 'SCR-6' };
export const PROVISIONAL = ['post', 'subsite'];

// Demo account session (B-2): a Playwright storage state. Never committed (REF-8).
export const AUTH_FILE = path.resolve(here, '../auth.json');
// The site replaces the refresh token as it is used, so the current session is kept here between runs. Also ignored by git.
export const SESSION_FILE = path.join(here, '.auth/session.json');

// Paths robots.txt disallows. The recorder refuses to navigate to them.
export const DISALLOWED = /^\/(my|notifications|editor|repost|bookmarks|drafts|auth|settings|plus|appearance|discovery|admin|m|cabinet|collectibles)(\/|$)|[?&](redesign|modal=auth|ref=|writing=|comment=)/;

// Ads and analytics: never requested, so their fonts and styles never reach the page.
export const BLOCKED = /(^https?:\/\/([a-z0-9-]+\.)*(yandex\.(ru|net|com)|yastatic\.net|adfox\.ru|googletagmanager\.com|google-analytics\.com|doubleclick\.net|accounts\.google\.com|booster\.osnova\.io)\/)|\/stats\/(hit|views)|\/distribution(\?|\/)|hawk/;

// SPEC.md REF-6: masks may cover ads and third-party embeds only.
export const MASKS = [
  { selector: '[class*="banner-close"]', island: true, reason: 'Ad slot (its close button is on the site; ad content is blocked)' },
  { selector: 'iframe', reason: 'Third-party embed' },
  { selector: '.andropov-external-video', reason: 'Third-party video embed' },
  { selector: '.andropov-embed', reason: 'Third-party social embed' },
];
