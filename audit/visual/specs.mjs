// What is photographed. twin: a variant no page shows, drawn on the live page from the site's own markup and CSS.
// real: an element the live page rendered. screen: the same region of a page and of the matching screen story.
const t = (id, mode, extra) => ({ kind: 'twin', id, mode, w: 1440, ...extra });
const r = (id, mode, view, live, extra) => ({ kind: 'real', id, mode, w: 1440, view, live, ...extra });
const s = (n, w, mode, view, live, build, extra) => ({ kind: 'screen', id: `screens--scr-${n}`, mode, w, view, live, build, ...extra });
const CARD = '.content.content--short', IMAGE = `${CARD}:has(.block-media .andropov-image):not(:has(video,.gallery))`, TEXT = `${CARD}:has(.block-text):not(:has(.block-media,video,.gallery))`;

export const REAL = [
  t('button--size-m-type-primary-default', 'light'), t('button--size-l-type-secondary-hover', 'dark'), t('button--size-s-type-primary-with-icon-default', 'dark'),
  t('icon-button--filled-hover', 'light'), t('icon-button--negative-default', 'dark'),
  t('link-button--default-fancy-default', 'light'), t('link-button--small-hover', 'dark'),
  t('field--default-error', 'light'), t('field--large-icon-left-empty', 'dark'),
  t('textarea--default-with-counter', 'light'), t('textarea--default-focus', 'dark'),
  t('select--default-selected', 'light'), t('select--default-closed', 'dark'),
  t('checkbox--on-default', 'light'), t('checkbox--off-invalid', 'dark'), t('radio--on-default', 'light'), t('radio--off-hover', 'dark'),
  t('alert--success-default', 'light'), t('alert--error-default', 'dark'), t('skeleton--content-default', 'light'), t('skeleton--content-default', 'dark'),
  r('author--post-40-with-subsite-default', 'light', 'feed', '.content-header .author--with-sticker', { pick: 0 }),
  r('reaction-item--row-default', 'light', 'feed', '.content .reactions-row', { pick: 1 }),
  r('reaction-item--with-count-hover', 'dark', 'feed', '.reactions-row__variable .reaction-item:not([data-hidden="true"])', { pick: 0, act: 'hover' }),
  r('post-card--image-default', 'light', 'feed', IMAGE, { pick: 0 }), r('post-card--text-only-default', 'dark', 'fresh', TEXT, { pick: 0 }),
  r('news-widget--default-default', 'light', 'top', '.news-widget'), r('news-widget--default-title-hover', 'dark', 'top', '.news-widget', { act: 'hover', on: ['.news-widget__title', '.dtf-news__title'] }),
  r('header--signed-out-default', 'light', 'top', '.bar--top'), r('sidebar-navigation--signed-out-default', 'dark', 'top', '.aside--left'),
  r('sidebar-navigation--item-active-default', 'light', 'top', '.aside--left .e2dEwfuq'), r('sidebar-navigation--section-header-hover', 'light', 'top', '.aside--left .MaoZbL6q', { act: 'hover' }),
  r('search--button-default', 'light', 'top', '.quick-search-button'),
  r('subsite-card--preview-not-subscribed-default', 'light', 'preview', '.subsite-card--preview'),
  r('popover-menu--with-selected-item-open', 'light', 'sort', '.popover'), r('popover-menu--with-icons-item-hover', 'dark', 'share', '.popover', { act: 'hover', on: ['.context-list-option', '.dtf-menu-item'] }),
  r('modal--default-open', 'light', 'stats', '.modal-overlay', { fixed: true, clip: ['.modal-window', '.dtf-modal__window'] }),
  r('modal--steps-first-open', 'dark', 'plus', '.modal-overlay', { fixed: true, clip: ['.modal-window', '.dtf-modal__window'], tall: 440 }), // below that a badge changes by itself
  r('search--open-empty-default', 'dark', 'searchEmpty', '.quick-search', { clip: ['.quick-search__container, .quick-search .popover__surface', '.dtf-search__container, .dtf-popover__surface'] }),
  r('search--open-no-results-default', 'light', 'searchNone', '.quick-search', { clip: ['.quick-search__container, .quick-search .popover__surface', '.dtf-search__container, .dtf-popover__surface'], tall: 260 }),
  r('author--comment-36-default', 'dark', 'post', '.comment-author', { pick: 0 }), r('comment--top-level-replies-collapsed-default', 'light', 'post', '.comment-tree-item--root:has(.comment-tree-item__expand)', { pick: 0 }),
  r('comment--nested-default', 'dark', 'replies', '.comment-tree-item:not(.comment-tree-item--root):has(.comment-text):not(:has(.comment-media))', { pick: 0 }),
  r('subsite-card--not-subscribed-default', 'light', 'subsite', '.subsite-card'), r('header--signed-out-with-back-button-default', 'dark', 'subsite', '.bar--top'),
  r('subsite-card--not-subscribed-default', 'dark', 'subsite390', '.subsite-card', { w: 390 }), r('tab-bar--default-default', 'light', 'subsite390', '.tabbar', { w: 390 }),
  r('tab-bar--active-item-default', 'dark', 'home390', '.tabbar', { w: 390 }), r('header--signed-out-default', 'dark', 'home390', '.bar--top', { w: 390 }), r('post-card--image-default', 'dark', 'home390', IMAGE, { w: 390, pick: 0 }),
  s(1, 1440, 'light', 'top', '.feed-sorting__desktop', '.dtf-feed-sorting__title'), s(1, 768, 'dark', 'home768', '.navbar', '.dtf-navbar'), s(1, 1440, 'dark', 'top', '.widget-popular-comments', '.dtf-popular', { tall: 420 }), s(1, 1440, 'light', 'top', '.aside--left', '.dtf-sidebar', { tall: 420 }),
  s(2, 1440, 'light', 'post', '.entry .content-header', '.dtf-post__header'), s(2, 1440, 'dark', 'post', '.entry .content__body', '.dtf-post__body', { tall: 560 }), s(2, 390, 'light', 'post390', '.entry .content__body', '.dtf-post__body', { tall: 600 }), s(2, 390, 'dark', 'post390', '.entry .content-header', '.dtf-post__header'),
  s(3, 1440, 'light', 'subsite', '.navbar', '.dtf-navbar'), s(3, 768, 'dark', 'subsite768', '.subsite-card', '.dtf-subsite'),
];

// Both images show the live site, photographed twice.
export const SAME = [
  t('button--size-xl-type-positive-default', 'light'), t('field--small-filled', 'light'), t('checkbox--on-disabled', 'dark'), t('alert--warning-default', 'light'),
  r('author', 'dark', 'feed', '.content-header .author--with-sticker', { pick: 2 }), r('card', 'dark', 'fresh', IMAGE, { pick: 1 }),
  r('menu', 'dark', 'sort', '.popover'), r('comment', 'dark', 'post', '.comment-tree-item--root:has(.comment-tree-item__expand)', { pick: 1 }),
  r('subsite', 'light', 'subsite768', '.subsite-card', { w: 768 }), r('news', 'light', 'home390', '.news-widget', { w: 390 }),
];
// Both images show the live site; one has a small change. `grey` moves a colour by that many levels per channel.
export const PLANTED = [
  t('button--size-l-type-primary-default', 'light', { change: { sel: '', add: { 'padding-left': 1, 'padding-right': 1 } } }),
  t('link-button--default-default', 'dark', { change: { sel: '', set: { 'font-weight': '+' } } }),
  t('field--default-filled', 'dark', { change: { sel: '.field__wrapper', set: { 'border-radius': '14px' }, also: '.field__wrapper-body' } }),
  t('checkbox--on-hover', 'light', { change: { sel: '.checkbox__control', set: { 'border-radius': '2px' } } }),
  t('radio--off-default', 'dark', { change: { sel: '.radio__caption', set: { 'font-weight': '+' } } }),
  t('alert--success-with-button-default', 'dark', { change: { sel: '', set: { 'border-radius': '16px' } } }),
  r('news', 'dark', 'top', '.news-widget', { change: { sel: '.news-widget__item:nth-of-type(2)', add: { 'padding-top': 1 } } }),
  r('comment', 'light', 'post', '.comment-tree-item--root:has(.comment-tree-item__expand)', { pick: 2, change: { sel: '.comment-text', grey: 28 } }),
  r('author', 'light', 'feed', '.content-header .author--with-sticker', { pick: 3, change: { sel: '.content-header__topic, .author__details > a.noshrink', grey: 24 } }),
  r('sort', 'light', 'home390', '.navbar', { w: 390, change: { sel: '.tabs__tab:not(.tabs__tab--active)', set: { 'font-weight': '+' } } }),
];
