// Draws the story named in the address, the way Storybook's iframe.html does.
const query = new URLSearchParams(location.search);
const globals = Object.fromEntries((query.get('globals') ?? '').split(';').map((pair) => pair.split(':')));
document.documentElement.dataset.theme = globals.theme;
document.documentElement.dataset.colorMode = globals.mode;

const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v === true) node.setAttribute(k, ''); else if (v !== false && v != null) node.setAttribute(k, v);
  node.append(...children);
  return node;
};
const icon = (name, size) => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', `/spritemap.svg#sprite-${name}`);
  svg.append(use);
  return svg;
};

const Button = ({ type, rounded = true, disabled = false }) =>
  el('button', { type: 'button', disabled, class: ['ds-button', type === 'secondary' && 'ds-button_secondary', !rounded && 'ds-button_square'].filter(Boolean).join(' ') }, 'Кнопка');

const NewsWidget = ({ items }) =>
  el('div', { class: 'ds-news' },
    ...items.map(({ title, count }) => el('div', { class: 'ds-news-row' },
      el('a', { class: 'ds-news-title', href: '#' }, title),
      el('a', { class: 'ds-news-count', href: '#' },
        el('button', { class: 'ds-count' }, el('div', { class: 'ds-count-icon' }, icon('comment', 16)), el('div', { class: 'ds-count-label' }, count))))),
    el('button', { class: 'ds-news-more' }, el('span', {}, 'Показать ещё'), icon('chevron_down', 20)));

const stories = { 'foundations--tokens': () => el('p', {}, 'Tokens') };
for (const state of ['default', 'hover', 'pressed', 'focus', 'disabled']) {
  for (const type of ['primary', 'secondary']) stories[`button--size-m-type-${type}-${state}`] = () => Button({ type, disabled: state === 'disabled' });
}
stories['button--size-m-type-primary-not-rounded-default'] = () => Button({ type: 'primary', rounded: false });
const news = await (await fetch('./news.json')).json();
for (const state of ['default', 'title-hover', 'show-more-hover']) stories[`news-widget--default-${state}`] = () => NewsWidget({ items: news[innerWidth] });

document.getElementById('storybook-root').append(stories[query.get('id')]());
