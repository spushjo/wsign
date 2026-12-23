// How the recorded pages are read. Only checks/fixtures/build.mjs and the self-test use the site's class names.

/** Text and pointer properties a component takes from the page around it. */
export const INHERITED = ['color', 'cursor', 'direction', 'font-family', 'font-feature-settings', 'font-kerning', 'font-size', 'font-style', 'font-variant', 'font-weight', 'hyphens', 'letter-spacing', 'line-height', 'list-style-type', 'overflow-wrap', 'pointer-events', 'tab-size', 'text-align', 'text-indent', 'text-rendering', 'text-transform', 'user-select', 'white-space-collapse', 'text-wrap-mode', 'text-wrap-style', 'word-break', 'word-spacing', '-webkit-font-smoothing'];

/** Which elements of a recorded screen are instances of a component (PIX-2). The first match wins. */
export const COMPONENT_SELECTORS = {
  'post-card': '.content.content--short',
  'news-widget': '.news-widget',
  'subsite-card': '.subsite-card',
  header: '.bar--top',
  'sidebar-navigation': '.aside--left',
  'tab-bar': '.tabbar',
  search: '.quick-search-button',
  comment: '.comment-tree-item',
  modal: '.modal-overlay',
  'popover-menu': '.popover',
  alert: '.alert',
  textarea: '.field.textarea',
  select: '.field--select',
  field: '.field',
  checkbox: 'label.checkbox',
  radio: 'label.radio',
  author: '.author, .comment-author, .subsite-avatar, .content-comment__avatar',
  'reaction-item': '.reaction-item',
  skeleton: '.skeleton-content, :not(.skeleton-content) > .skeleton-bar, :not(.skeleton-content) > .skeleton-circle',
  button: '.button',
  'icon-button': '.icon-button',
  'link-button': '.link-button',
};
