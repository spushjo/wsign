// What to capture. `page` + `sel` picks an element the site rendered ("site").
// `html` builds one from the markup in the site's own render functions ("probe").
import { loadAssets } from './lib/browser.mjs';

const sprite = Object.keys(loadAssets()).find((u) => /spritemap\.[^/]+\.svg$/.test(u)).replace('https://dtf.ru', '');
const icon = (name, size, cls = '') => `<svg class="icon icon--${name}${cls && ` ${cls}`}" width="${size}" height="${size}"><use xlink:href="${sprite}#sprite-${name}"></use></svg>`;
const MEDIA = 'linear-gradient(135deg, #3b5b8c, #8c4a3b)';
const POINTER = { default: {}, hover: { act: 'hover' }, pressed: { act: 'press' } };
const defs = [];
const probe = (c, v, basis, states, extra = {}) => defs.push({ c, v, kind: 'probe', basis, states, ...extra });
const site = (c, v, page, sel, states = { default: {} }, extra = {}) => defs.push({ c, v, kind: 'site', page, sel, states, ...extra });
const ALL = [1440, 768, 390];

// CMP-01 Button
const ICON = { s: 16, m: 20, l: 24, xl: 24 };
export const SIZES = ['s', 'm', 'l', 'xl'];
export const TYPES = ['primary', 'secondary', 'positive', 'negative', 'minimal', 'transparent', 'translucent', 'glass', 'fancy', 'subtle', 'outline', 'overlay'];
const button = (size, type, { mods = [], ic, text = 'Кнопка', disabled, rounded = true } = {}) =>
  `<button class="${['button', `button--size-${size}`, `button--type-${type}`, ...mods, rounded && 'button--rounded'].filter(Boolean).join(' ')}"${disabled ? ' disabled' : ''} type="button">${ic ? icon(ic, ICON[size]) : ''}${text}</button>`;
const BTN = 'Button render function: props size, type, icon, disabled, rounded (default true), isCircle, isLoading, isIconPinned, isTruncated';
for (const size of SIZES) for (const type of TYPES) {
  const html = button(size, type);
  probe('button', `size-${size}_type-${type}`, BTN, { default: { html }, hover: { html, act: 'hover' }, pressed: { html, act: 'press' }, focus: { html, act: 'focus' }, disabled: { html: button(size, type, { disabled: true }) } },
    { bg: ['translucent', 'glass', 'overlay'].includes(type) ? MEDIA : undefined, siteClass: `button--size-${size}.button--type-${type}` });
}
for (const size of SIZES) {
  const m = (name, o) => probe('button', `size-${size}_type-primary_${name}`, BTN, { default: { html: button(size, 'primary', o) } });
  m('with-icon', { mods: ['button--with-icon'], ic: 'pen' });
  m('icon-only', { mods: ['button--icon-only'], ic: 'pen', text: '' });
  m('circle', { mods: ['button--icon-only', 'button--circle'], ic: 'pen', text: '' });
  probe('button', `size-${size}_type-primary_icon-pinned`, `${BTN}. Pinned icons are meant for stretched buttons, so an inline width of 200px was added; it is not the site's.`, { default: { html: button(size, 'primary', { mods: ['button--with-icon', 'button--icon-pinned'], ic: 'pen' }).replace('<button ', '<button style="width: 200px" ') } });
  m('loading', { mods: ['button--loading'] });
  m('not-rounded', { rounded: false });
  probe('button', `size-${size}_type-primary_truncated`, BTN, { default: { html: button(size, 'primary', { mods: ['button--truncated'], text: '<span class="button__label">Очень длинная подпись кнопки, которая не помещается</span>' }) } }, { width: 200 });
}

// Combinations the site uses that the loop above doesn't have: the arrows of a post's gallery and the write button at 390 px.
for (const [size, type, ic] of [['l', 'glass', 'arrow_right'], ['xl', 'secondary', 'pen']]) {
  const html = button(size, type, { mods: ['button--icon-only', 'button--circle'], ic, text: '' });
  probe('button', `size-${size}_type-${type}_circle`, BTN, { default: { html }, hover: { html, act: 'hover' }, pressed: { html, act: 'press' } }, { bg: type === 'glass' ? MEDIA : undefined });
}

// CMP-02 IconButton
const ib = (mods = [], { size = 24, fixed, disabled } = {}) => `<button class="${['icon-button', ...mods, fixed && 'icon-button--fixed'].filter(Boolean).join(' ')}"${fixed ? ` style="width: ${fixed}px; height: ${fixed}px;"` : ''}${disabled ? ' disabled' : ''} type="button">${icon('dots', size)}</button>`;
const IB = 'IconButton render function: props iconSize (default 24), buttonSize, isActive, isNeedAttention, filled, glass, isNegative, disabled';
for (const [v, mods, o] of [['default', []], ['icon-16', [], { size: 16 }], ['active', ['icon-button--active']], ['attention', ['icon-button--attention']], ['filled', ['icon-button--filled']], ['negative', ['icon-button--negative']], ['glass', ['icon-button--glass']], ['fixed-40', [], { fixed: 40 }]]) {
  const html = ib(mods, o);
  probe('icon-button', v, IB, { default: { html }, hover: { html, act: 'hover' }, pressed: { html, act: 'press' }, focus: { html, act: 'focus' }, disabled: { html: ib(mods, { ...o, disabled: true }) } }, { bg: v === 'glass' ? MEDIA : undefined });
}
site('icon-button', 'on-site_feed-sorting', 'home', '.navbar__right .icon-button', POINTER, { widths: [768, 390] });

// CMP-03 LinkButton
const lb = (size, { fancy, disabled, a } = {}) => { const t = a ? 'a' : 'button'; return `<${t} class="${['link-button', `link-button--${size}`, disabled && 'link-button--disabled', fancy && 'link-button--fancy'].filter(Boolean).join(' ')}"${a ? ' href="/games"' : ''}${disabled && !a ? ' disabled' : ''}>Показать ещё${icon('chevron_down', { tiny: 14, small: 16, default: 18 }[size])}</${t}>`; };
for (const size of ['default', 'small', 'tiny']) for (const fancy of [false, true]) for (const a of [false, true]) {
  const html = lb(size, { fancy, a });
  probe('link-button', `${size}${fancy ? '_fancy' : ''}${a ? '_link' : ''}`, 'LinkButton render function: props to, size, disabled, icon, isFancy', { default: { html }, hover: { html, act: 'hover' }, pressed: { html, act: 'press' }, focus: { html, act: 'focus' }, disabled: { html: lb(size, { fancy, a, disabled: true }) } });
}
site('link-button', 'on-site_read-more', 'home', '.content__read-more .link-button', POINTER, { widths: ALL });

// CMP-04 Field, CMP-05 Textarea, CMP-06 Select share the Field wrapper.
const field = (cls, inner, { message = '', kind = '', after = '', ic, right = '', style = '' } = {}) => `<div class="field ${cls}"${style ? ` style="${style}"` : ''}><label class="field__wrapper"><div class="field__wrapper-body">${ic ?? ''}${inner}${right}</div></label><div class="field__message${kind && ` field__message--${kind}`}">${message}</div>${after}</div>`;
const input = (value = '', attrs = '') => `<input value="${value}" type="text" placeholder="Название"${attrs} class="text-input">`;
const FLD = 'TextInput and Field render functions (field--focused is set by script on focus)';
for (const size of ['default', 'large', 'small', 'tiny']) {
  const c = `field--${size} field--rounded`;
  const g = size === 'tiny' || size === 'small' ? 16 : 22;
  const empty = field(c, input());
  const filled = field(c, input('Ведьмак 4'));
  probe('field', size, FLD, {
    empty: { html: empty }, filled: { html: filled }, hover: { html: empty, act: 'hover', target: '.field__wrapper' },
    focus: { html: empty.replace(c, `field--${size} field--focused field--rounded`), act: 'focus', target: 'input' },
    error: { html: field(`field--${size} field--invalid field--rounded`, input('Ведьмак 4'), { message: 'Поле заполнено неверно', kind: 'error' }) },
    success: { html: field(c, input('Ведьмак 4'), { message: 'Сохранено', kind: 'success' }) },
    disabled: { html: field(`field--${size} field--disabled field--rounded`, input('', ' disabled')) },
    'disabled-filled': { html: field(`field--${size} field--disabled field--rounded`, input('Ведьмак 4', ' disabled')) },
  }, { width: 320 });
  probe('field', `${size}_icon-left`, FLD, { empty: { html: field(`${c} field--icon-left`, input(), { ic: icon('search_enhanced', g, 'field__icon field__icon--left') }) } }, { width: 320 });
}
site('field', 'on-site_store', 'store', '.field:has(input[placeholder="Логин"])', { empty: {}, hover: { act: 'hover', target: '.field__wrapper' } });
site('field', 'on-site_quick-search', 'quick-search', '.quick-search .field', { focus: { act: 'focus', target: 'input' } });

const area = (value, { cls = '', attrs = '', message = '', kind = '', counter } = {}) => field(`field--default ${cls}field--rounded field--auto-height textarea`, `<textarea class="textarea__input" placeholder="Комментарий"${attrs}>${value}</textarea>${counter ? `<div class="textarea__counter">${counter}</div>` : ''}`, { message, kind, style: '--v146f36e8: 64px;' });
const TXT = 'textarea component render function, minHeight default 64. Height follows the content by script; here it is the minimum height.';
probe('textarea', 'default', TXT, {
  empty: { html: area('') }, filled: { html: area('Жду выхода игры.') }, hover: { html: area(''), act: 'hover', target: '.field__wrapper' },
  focus: { html: area('', { cls: 'field--focused ' }), act: 'focus', target: 'textarea' },
  error: { html: area('Жду выхода игры.', { cls: 'field--invalid ', message: 'Слишком короткий текст', kind: 'error' }) },
  disabled: { html: area('', { cls: 'field--disabled ', attrs: ' disabled' }) },
  'with-counter': { html: area('Жду выхода игры.', { attrs: ' maxlength="200"', counter: '184' }) },
}, { width: 400 });

const option = (label, { selected, cls = '' } = {}) => `<div class="context-list-option${selected ? ' context-list-option--selected' : ''} context-list-option--selectable${cls}" tabindex="-1" style="--press-duration: 140ms;"><div class="context-list-option__label"><span>${label}</span></div>${selected ? icon('tick', 20, 'context-list-option__tick') : ''}</div>`;
const list = (selected) => `<div class="popover"><div class="popover__surface modal-toggle-surface"><div class="scrollable"><div class="scrollable__viewport"><div class="context-list">${['Сначала новые', 'Сначала старые', 'Популярные'].map((l, i) => option(l, { selected: i === selected })).join('')}<div class="context-list__bottom-horizon"></div></div></div></div></div></div>`;
const chevron = (open) => `<span class="h6EBfzHf field__icon field__icon--right" data-state="${open ? 'b' : 'a'}" data-type="fade-scale"><span class="sPsHQ8tA" data-layer="a" aria-hidden="${open}">${icon('chevron_down', 22)}</span><span class="sPsHQ8tA" data-layer="b" aria-hidden="${!open}">${icon('chevron_up', 22)}</span></span>`;
const select = ({ value, open, cls = '' } = {}) => field(`field--default ${cls}${open ? 'field--focused ' : ''}field--rounded field--select`, `<div class="select">${value ? `<div class="select__selected">${value}</div>` : '<div class="select__placeholder">Сортировка</div>'}</div>`, { right: chevron(open), after: open ? list(value ? 0 : -1) : '' }).replace('<div class="field', '<div tabindex="0" class="field');
probe('select', 'default', 'Select render function; chevron and list markup as in the feed sorting menu on the site', {
  closed: { html: select() }, hover: { html: select(), act: 'hover', target: '.field__wrapper' }, open: { html: select({ open: true }), act: 'focus', byPointer: true, target: '.field', union: '.popover' },
  selected: { html: select({ value: 'Сначала новые' }) }, 'open-selected': { html: select({ value: 'Сначала новые', open: true }), act: 'focus', byPointer: true, target: '.field', union: '.popover' },
  disabled: { html: select({ cls: 'field--disabled ' }) },
}, { width: 320 });

// CMP-07 Checkbox, CMP-08 Radio
for (const kind of ['checkbox', 'radio']) {
  const mk = ({ on, disabled, invalid } = {}) => `<label class="${[kind, on && `${kind}--checked`, invalid && `${kind}--invalid`, disabled && `${kind}--disabled`].filter(Boolean).join(' ')}"><input value="1" type="${kind}" tabindex="0"${on ? ' checked' : ''}${disabled ? ' disabled' : ''} class="${kind}__input"><div class="${kind}__control">${kind === 'checkbox' && on ? icon('tick', 16, 'checkbox__icon') : ''}</div><div class="${kind}__caption">Показывать</div></label>`;
  for (const on of [false, true]) {
    probe(kind, on ? 'on' : 'off', `${kind} render function`, {
      default: { html: mk({ on }) }, hover: { html: mk({ on }), act: 'hover' },
      // The checkbox input is visibility:hidden, so it cannot take focus on the site either.
      ...(kind === 'radio' && { focus: { html: mk({ on }), act: 'focus', target: 'input' } }),
      invalid: { html: mk({ on, invalid: true }) }, disabled: { html: mk({ on, disabled: true }) },
    });
  }
}

// CMP-10 Popover menu
site('popover-menu', 'with-selected-item', 'popover-selected', '.popover', { open: {}, 'item-hover': { act: 'hover', target: '.context-list-option:not(.context-list-option--selected)' }, 'selected-item-hover': { act: 'hover', target: '.context-list-option--selected' } });
site('popover-menu', 'with-icons', 'popover-share', '.popover', { open: {}, 'item-hover': { act: 'hover', target: '.context-list-option' } }, { widths: ALL });

// CMP-11 Modal
site('modal', 'default', 'modal', '.modal-overlay', { open: {}, 'close-hover': { act: 'hover', target: '.modal-window__close' } }, { widths: ALL });
// The two steps of one modal. The change between them is in baseline/motion/modal-steps/ (record.mjs)
site('modal', 'steps_first', 'modal-step-1', '.modal-overlay', { open: {} }, { widths: ALL });
site('modal', 'steps_second', 'modal-step-2', '.modal-overlay', { open: {}, 'back-hover': { act: 'hover', target: '.modal-window__back' } }, { widths: ALL });

// CMP-12 Alert
const alert = (ic, text, btn) => `<div class="alert">${icon(ic, 24, 'alert__icon')}<p class="alert__text">${text}</p>${btn ? '<button class="link-button link-button--small alert__button">Отменить</button>' : `<button class="xyOaXyd- mKGpm5HX alert__close">${icon('cross', 16)}</button>`}</div>`;
site('alert', 'success', 'alert', '.alert', { default: {}, 'close-hover': { act: 'hover', target: '.alert__close' } }, { widths: ALL });
for (const [v, ic, text, btn] of [['error', 'circle_cross', 'Не удалось сохранить'], ['warning', 'circle_attention', 'Проверьте соединение'], ['success_with-button', 'circle_tick', 'Пост удалён', true]]) probe('alert', v, 'Alert render function: Success, Error and Warning differ only in the icon. It stands in the list the site puts alerts in, which gives it its margin', { default: { html: `<div class="alerts-container__list">${alert(ic, text, btn)}</div>` } }, { width: 320, root: '.alert', bare: true });

// CMP-13 Skeleton
site('skeleton', 'bar', 'home', '.skeleton-content .skeleton-bar', undefined, { widths: ALL });
site('skeleton', 'circle', 'home', '.skeleton-content .skeleton-circle', undefined, { widths: ALL });
site('skeleton', 'content', 'home', '.skeleton-content', undefined, { widths: ALL });

// CMP-14 Avatar and Author
const name = { default: {}, 'name-hover': { act: 'hover', target: '.author__name' } };
site('author', 'post_40_with-subsite', 'home', '.content-header .author--with-sticker', name, { widths: ALL });
site('author', 'post_40_without-subsite', 'reposts', '.content-header .author', name);
site('author', 'comment_36', 'post', '.comment-tree-item .comment-author', name, { widths: ALL });
site('author', 'compact-comment_36', 'home', '.comment-item--compact .author', name);
site('author', 'avatar_subsite-page_90', 'subsite', '.subsite-avatar', undefined, { widths: ALL });
site('author', 'avatar_subsite-preview', 'subsite-preview', '.subsite-card--preview .subsite-avatar');
site('author', 'avatar_content-comment_28', 'home', '.content-comment__avatar', undefined, { widths: ALL });

// CMP-15 ReactionItem
const active = (r) => r.classList.add('reaction-item--active');
site('reaction-item', 'with-count', 'home', '.reactions-row__variable .reaction-item:not([data-hidden="true"])', { ...POINTER }, { widths: ALL });
site('reaction-item', 'with-count_selected', 'home', '.reactions-row__variable .reaction-item:not([data-hidden="true"])', { ...POINTER }, { mutate: active, basis: 'Site element plus reaction-item--active, the class the render function adds for `active`' });
site('reaction-item', 'add', 'home', '.reaction-item--icon-only', { ...POINTER }, { widths: ALL });
site('reaction-item', 'add_expanded', 'reactions', '.reaction-item--icon-only.reaction-item--expanded, .reaction-item--expanded', { default: {} });
site('reaction-item', 'row', 'home', '.content .reactions-row', { default: {} }, { widths: ALL });
site('reaction-item', 'row_own-is-last', 'home', '.content .reactions-row', { default: {} }, { widths: ALL,
  mutate: (r) => { const all = [...r.querySelectorAll('.reactions-row__variable .reaction-item')]; const one = all.findLast((e) => [...e.querySelectorAll(':scope > span > span')].map((d) => d.firstElementChild.textContent).join('') === '1'); all.forEach((e, i) => { if (i && e !== one) e.remove(); }); one.dataset.hidden = 'false'; one.classList.add('reaction-item--active'); [...r.querySelectorAll('.reactions-row__constant .reaction-item:not(.reaction-item--icon-only)')].forEach((e) => e.remove()); },
  basis: 'Site element with two of its reactions. The second is the reader\'s own and the only one of its kind, so taking it back leaves 0' });

// CMP-16 Post card
const CARD = '.content.content--short';
const footer = { default: {}, 'footer-button-hover': { act: 'hover', target: '.content-footer .content-footer-button' }, 'read-more-hover': { act: 'hover', target: '.content__read-more .link-button' } };
site('post-card', 'text-only', 'home', `${CARD}:not(:has(.block-wrapper--media, .block-media, .block-osnova-embed, .gallery, video))`, undefined, { widths: ALL });
site('post-card', 'image', 'home', `${CARD}:has(.block-media .andropov-image):not(:has(video, .gallery))`, footer, { widths: ALL });
site('post-card', 'image_bookmarked', 'home', `${CARD}:has(.block-media .andropov-image):not(:has(video, .gallery))`, undefined, {
  mutate: (r) => {
    const b = r.querySelector('.content-footer-button:has(.icon--bookmark)');
    b.classList.add('content-footer-button--label-active');
    const s = b.querySelector('.icon--bookmark');
    s.setAttribute('class', 'icon icon--bookmark_active');
    const u = s.querySelector('use');
    u.setAttribute('xlink:href', u.getAttribute('xlink:href').replace('sprite-bookmark', 'sprite-bookmark_active'));
    s.after(s.cloneNode(true));
  }, basis: 'Site element in the state ContentFooterButton renders for isLabelActive with iconActive bookmark_active',
});
site('post-card', 'video-still', 'home', `${CARD}:has(video)`, undefined, { widths: ALL });
site('post-card', 'image_signed-in', 'home-signed-in', `${CARD}:has(.block-media .andropov-image):not(:has(video, .gallery))`, undefined, { widths: ALL });
site('post-card', 'repost', 'reposts', `${CARD}:has(.content-repost-label)`);

// CMP-17 News widget
site('news-widget', 'default', 'home', '.news-widget', { default: {}, 'title-hover': { act: 'hover', target: '.news-widget__title' }, 'show-more-hover': { act: 'hover', target: '.news-widget__show-more' } }, { widths: ALL });

// CMP-18 Comment
const ROOT = '.comment-tree-item--root:has(.comment-tree-item__expand)';
site('comment', 'top-level_replies-collapsed', 'post', ROOT, { default: {}, 'expand-hover': { act: 'hover', target: '.comment-tree-item__expand' } }, { widths: ALL });
site('comment', 'top-level_replies-expanded', 'comments-expanded', ROOT, undefined, { widths: ALL });
site('comment', 'nested', 'comments-expanded', '.comment-tree-item:not(.comment-tree-item--root):not(:has(.comment-media)):has(.comment-text)', { default: {}, 'branch-hover': { act: 'hover', target: '.comment-branch--interactable' } }, { widths: ALL });
site('comment', 'with-media', 'comments-expanded', '.comment-tree-item:has(.comment-media)', undefined, { widths: ALL });
site('comment', 'branch-expander', 'comments-expanded', '.comment-tree-item:has(> .comment-tree-item-shell__content > .comment-tree-item__expander)', undefined, { widths: ALL });
site('comment', 'highlighted', 'post', ROOT, undefined, { mutate: (r) => r.classList.add('comment-tree-item--highlighted'), basis: 'Site element plus the class the render function adds for isHighlighted' });
site('comment', 'removed', 'post', ROOT, undefined, {
  mutate: (r, [ban]) => { const c = r.querySelector('.comment-tree-item-shell__content'); const f = c.querySelector('.comment-footer'); c.replaceChildren(); c.insertAdjacentHTML('afterbegin', `<div class="comment-tree-hidden-content comment-tree-hidden-content--removed"><div class="comment-tree-hidden-content__avatar">${ban}</div><div><p>Комментарий удалён модератором</p></div></div>`); if (f) c.append(f); },
  args: [icon('ban', 22)], basis: 'Comment render function, isRemoved branch; the footer is kept from the site element',
});

// CMP-19 Subsite card
site('subsite-card', 'not-subscribed', 'subsite', '.subsite-card', { default: {}, 'subscribe-hover': { act: 'hover', target: '.subsite-header-controls .button--type-primary' } }, { widths: ALL });
site('subsite-card', 'preview_not-subscribed', 'subsite-preview', '.subsite-card--preview');
site('subsite-card', 'preview_with-link', 'subsite-preview-link', '.subsite-card--preview', { default: {}, 'link-hover': { act: 'hover', target: '.subsite-card__description a' } });
for (const [v, ic] of [['subscribed', 'bell_strike'], ['subscribed_notifications-on', 'bell']]) site('subsite-card', v, 'subsite', '.subsite-card', undefined, {
  widths: ALL, args: [`<button class="button button--size-m button--type-minimal button--icon-only button--rounded subscribe-bell" type="button">${icon(ic, 20)}</button>`],
  mutate: (r, [html]) => { r.querySelector('.subsite-header-controls .button--type-primary').outerHTML = html; }, basis: 'Site element with the button SubscribeButton renders when isSubscribed',
});

// CMP-20 Header
site('header', 'signed-out', 'home', '.bar--top', { default: {}, 'login-hover': { act: 'hover', widths: [1440], target: '.header .button--type-primary' }, 'write-hover': { act: 'hover', widths: [1440], target: '.header .button--type-secondary' }, 'search-hover': { act: 'hover', widths: [1440], target: '.quick-search-button' } }, { widths: ALL });
site('header', 'signed-out_with-back-button', 'post', '.bar--top', undefined, { widths: ALL });
site('header', 'signed-out_scrolled-down', 'scrolled-down', '.bar--top', undefined, { widths: [1440, 390] });
site('header', 'signed-out_scrolled-up', 'scrolled-up', '.bar--top', undefined, { widths: [1440, 390] });

site('header', 'signed-in', 'home-signed-in', '.bar--top', { default: {}, 'write-hover': { act: 'hover', widths: [1440], target: '.header .button--type-secondary' }, 'search-hover': { act: 'hover', widths: [1440], target: '.quick-search-button' }, 'bell-hover': { act: 'hover', widths: [1440], target: '.bell__button' }, 'account-hover': { act: 'hover', widths: [1440], target: '.account-button__inner' } }, { widths: ALL });
site('header', 'signed-in_account-menu', 'account-menu', '.account-button', { open: {}, 'item-hover': { act: 'hover', target: '.account-menu button, .account-menu a[href]' } }, { union: '.account-button__menu' });
site('header', 'signed-in_notifications-empty', 'notifications', '.bell', { open: {} }, { union: '.bell__popover' });

// CMP-23 Search. The site has it only from 925 px up.
site('search', 'button', 'home', '.quick-search-button', POINTER);
const SEARCH = { union: '.quick-search__container, .quick-search__dropdown' };
site('search', 'open_empty', 'search-empty', '.quick-search', undefined, SEARCH);
site('search', 'open_loading', 'search-loading', '.quick-search', undefined, SEARCH);
site('search', 'open_results', 'search-results', '.quick-search', { default: {}, 'option-hover': { act: 'hover', target: 'a.context-list-option' }, 'clear-hover': { act: 'hover', target: '.field__icon--right' } }, SEARCH);
site('search', 'open_no-results', 'search-no-results', '.quick-search', undefined, SEARCH);
site('search', 'open_recent', 'search-recent', '.quick-search', { default: {}, 'option-hover': { act: 'hover', target: 'a.context-list-option' }, 'clear-recent-hover': { act: 'hover', target: '.quick-search-dropdown__heading .link-button' } }, SEARCH);

// CMP-21 Sidebar navigation. Item classes are hashed, so items are found by role and position.
const NAV = '.aside--left a[href]:has(> .icon):has(> span)';
site('sidebar-navigation', 'signed-out', 'home', '.aside--left', undefined);
site('sidebar-navigation', 'signed-out_sections-expanded', 'sidebar-expanded', '.aside--left');
site('sidebar-navigation', 'signed-in', 'home-signed-in', '.aside--left', undefined);
site('sidebar-navigation', 'item_active', 'home', `${NAV}[href="/popular"]`, POINTER);
site('sidebar-navigation', 'item', 'home', `${NAV}:not([href="/popular"])`, POINTER);
site('sidebar-navigation', 'section-header', 'home', '.aside--left button[aria-expanded]', POINTER);

// CMP-22 Tab bar
site('tab-bar', 'active-item', 'home', '.tabbar', { default: {}, 'item-pressed': { act: 'press', target: '.tabbar__item:not(.tabbar__item--active)' } }, { widths: [390, 768] });
site('tab-bar', 'default', 'subsite', '.tabbar', undefined, { widths: [390, 768] });
site('tab-bar', 'signed-in_active-item', 'home-signed-in', '.tabbar', undefined, { widths: [390, 768] });

// SCR-6 Post editor: not a component, kept as data for the static parts of that screen
site('editor', 'default', 'editor', '.modal-fullpage', undefined, { widths: ALL });
site('editor', 'body-started', 'editor-body', '.modal-fullpage', { focus: { act: 'focus', target: '.ce-block ~ .ce-block [contenteditable="true"]' } }, { widths: ALL }); // its placeholder shows only with focus
site('editor', 'insert-menu', 'editor-insert-menu', '.modal-fullpage');

export default defs;

// Things that were looked for and are not captured. Written to baseline/gaps.json and shown by coverage.mjs.
export const GAPS = {
  modal: [{ variant: 'steps of the auth, donation, Pro and onboarding modals', reason: 'They use the same modal window and the same change between steps. robots.txt disallows ?modal=auth, and the others need a purchase, a registration or a new account' }],
  header: [{ variant: 'signed in, with unread notifications', reason: 'The demo account has none' }, { variant: 'login, write and search hover at 768 and 390 px', reason: 'The site shows only the logo there' }],
  'sidebar-navigation': [{ variant: '768 and 390 px', reason: 'The site hides the left column below 925 px' }],
  textarea: [{ variant: 'height while typing', reason: 'Set by script; only the CSS minimum is measured' }],
  'link-button': [{ variant: 'large', reason: 'The script accepts size "large" (24 px icon), but the site CSS has no link-button--large rule' }],
  'popover-menu': [{ variant: 'with-selected-item at 768 and 390 px', reason: 'The site hides the sorting menu that shows it below 925 px' }],
  checkbox: [{ variant: 'focus', reason: 'The input is visibility:hidden, so it cannot receive focus' }],
  search: [{ variant: '768 and 390 px', reason: 'The site has no quick search below 925 px; its tab bar links to /discovery instead' }, { variant: 'full results page (/discovery)', reason: 'robots.txt disallows it' }, { variant: 'AI search option', reason: 'The site did not offer it signed out' }],
};
