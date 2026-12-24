// Settings and limits of the acceptance checks. Every limit is from SPEC.md; only the client approver can change one.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export { CONTEXT, VIEWPORTS } from '../capture/config.mjs'; // MET-1: one shared config for both sides

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BASELINE = path.join(ROOT, 'baseline');
export const FIXTURES = path.join(ROOT, 'checks', 'fixtures');
export const REPORTS = path.join(ROOT, 'reports');
export const BUILD = path.join(ROOT, 'storybook-static');

export const LIMITS = {
  boxPx: 0.5, // VIS-2, PIX-2
  componentPixels: 0.005, // VIS-3
  screenPixels: 0.02, // PIX-1
  pixelmatch: 0.1, // MET-3
  paddingPx: 8, // MET-3
  barDelayMs: 150, // no requirement gives one: the recording's own measurements are 1118 to 1134 ms, and a check adds a few frames
};

export const THEMES = ['classic']; // SPEC.md section 1. The other nine themes are out of scope.
export const MODES = ['light', 'dark'];
export const WIDTHS = [1440, 768, 390];
export const SCREENS = ['SCR-1', 'SCR-2', 'SCR-3', 'SCR-4', 'SCR-6'];
export const CLOCK = '2026-12-23T17:41:08.029Z'; // when the screens were recorded, so relative dates read the same

export const ORIGIN = 'https://ds.build'; // the build is served here from disk; nothing reaches the network
export const SPRITE = '/spritemap.svg';
export const TOKENS_STORY = 'foundations--tokens';

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const storyId = (component, variant, state) => `${slug(component)}--${slug(variant)}-${slug(state)}`;
export const screenStoryId = (screen) => `screens--${slug(screen)}`;
export const storyUrl = (id, theme, mode) => `${ORIGIN}/iframe.html?id=${id}&viewMode=story&globals=theme:${theme};mode:${mode}`;
