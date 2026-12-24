// Writes the demo content of the stories: texts, numbers and pictures the client signed (contract: only generators read baseline/ and checks/).
// It takes data out of the recorded pages, not markup: the result is props for our own components.
//   src/demo/components.json   content of the component stories, by story and width
//   src/demo/scr-N.json        content of the screens, by width
//   src/drawings.json          shapes of the four drawings that are not in the icon sprite
//   public/demo/               copies of the pictures, named by hash
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.join(here, '..');
const repo = path.join(pkg, '../..');
const recorded = path.join(repo, 'baseline/components');
const fixtures = path.join(repo, 'checks/fixtures');
const read = (f) => fs.readFileSync(f, 'utf8');
const assets = JSON.parse(read(path.join(fixtures, 'assets.json'))).urls;

// ---- runs in the page -------------------------------------------------------------------------
function inPage() {
  const q = (e, s) => e?.querySelector(s) ?? null;
  const qa = (e, s) => [...(e?.querySelectorAll(s) ?? [])];
  const has = (e, c) => Boolean(e?.classList.contains(c));
  const text = (e) => (e ? [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').trim() : undefined);
  const px = (v) => (v?.endsWith('px') ? parseFloat(v) : undefined);
  const set = (s) => s?.split(', ').map((x) => x.trim().split(' ')[0]);
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false));
  const iconOf = (e) => e?.querySelector('use')?.getAttribute('xlink:href')?.split('#sprite-')[1];
  const icon = (e) => (e?.matches('svg') ? iconOf(e) : e && iconOf(q(e, ':scope > svg')));

  /** Text with its links and accents, as a list of strings and nodes. */
  const rich = (e) => [...e.childNodes].flatMap((n) => {
    if (n.nodeType === 3) return n.data ? [n.data] : [];
    if (n.nodeType !== 1) return [];
    const tag = n.tagName.toLowerCase();
    return [clean({ tag, href: n.getAttribute('href') ?? undefined, children: n.childNodes.length ? rich(n) : undefined })];
  });
  const media = (e) => {
    if (!e) return undefined;
    const s = e.style; const video = q(e, 'video');
    const radius = s.getPropertyValue('--border-radius');
    return clean({
      ratio: parseFloat(s.aspectRatio), width: px(s.width), height: px(s.height), fluid: s.maxWidth === '100%',
      color: s.getPropertyValue('--background-color').trim() || undefined, radius: px(radius.trim()),
      preview: q(e, '.andropov-media__thumbnail')?.style.backgroundImage.slice(5, -2),
      cropped: has(e, 'andropov-media--cropped'), zoom: has(e, 'andropov-image--zoom'), rounded: has(e, 'andropov-media--rounded'), bordered: has(e, 'andropov-media--bordered'),
      webp: set(q(e, 'source')?.getAttribute('srcset')), src: set(q(e, 'img')?.getAttribute('srcset')),
      poster: video?.getAttribute('poster') ?? undefined, player: Boolean(q(e, '.andropov-video-player')),
    });
  };
  const badges = (e) => { const s = q(e, '.user-showcase'); return s ? qa(s, '.user-showcase__item').map((i) => set(q(i, 'img')?.getAttribute('srcset')) ?? []) : undefined; };
  const time = (e) => e && clean({ text: text(e), title: e.getAttribute('title'), date: e.getAttribute('datetime') });
  const author = (e) => {
    if (!e) return undefined;
    const kind = has(e, 'comment-author') ? 'comment' : has(e, 'comment-header') ? 'compact' : 'post';
    const details = q(e, '.author__details'); const topic = q(details, '.content-header__topic'); const nick = q(details, '.comment-author__detail:not(.comment-author__detail--noshrink)');
    const t = q(details, 'time'); const post = q(details, '.comment-header__post-title');
    const name = q(e, '.author__name');
    return clean({
      kind, size: parseFloat(e.style.getPropertyValue('--v38998dbb')), href: name?.getAttribute('href'), name: text(name),
      avatar: media(q(e, '.author__avatar .andropov-media')), sticker: media(q(e, '.author__avatar-sticker .andropov-media')), badges: badges(e),
      inPost: text(q(e, '.comment-header__in-post')) || undefined, replyTo: Boolean(q(e, '.comment-author__icon--interactable')),
      topic: topic && { text: text(topic), href: topic.getAttribute('href') }, nick: nick && text(nick), time: time(t), timeHref: t?.closest('a')?.getAttribute('href'),
      post: post && { text: text(post), href: post.getAttribute('href') },
      edited: Boolean(q(details, '.icon--pen_solid')), app: iconOf(q(details, '.app-source-icon')),
    });
  };
  const animated = (e) => { const s = qa(e, 'source'); const still = s.at(-1); const moving = s.length > 1 ? s[0] : undefined; return clean({ still: set(still?.getAttribute('srcset')), moving: moving && set(moving.getAttribute('srcset')), playing: /no-preference/.test(moving?.media ?? ''), pending: q(e, 'img')?.dataset.loaded === 'false' }); };
  const reactions = (e) => e && qa(e, '.reactions-row__variable > .reaction-item').map((i) => clean({
    key: i.dataset.reactionKey, image: animated(q(i, '.animated-image')), active: has(i, 'reaction-item--active'),
    count: Number(qa(i, '._1c6ot4vq').map((d) => d.textContent).join('')), light: i.style.getPropertyValue('--custom-color-light') || undefined, dark: i.style.getPropertyValue('--custom-color-dark') || undefined,
  }));
  const label = (e) => text(q(e, '.content-footer-button__label')) || undefined;
  const post = (e) => {
    const footer = q(e, '.content-footer'); const main = q(e, ':scope > .content__body'); const title = q(main, ':scope > .content-title'); const link = q(title, 'a') ?? q(title, ':scope > span'); const editorial = q(title, '.content-title__editorial');
    const item = (name) => qa(footer, '.content-footer-button').find((b) => qa(b, 'svg').some((s) => iconOf(s) === name));
    const comment = q(e, '.content-comment'); const repost = q(e, '.content-repost-label'); const marked = item('bookmark_active');
    const actions = q(e, '.content-header__actions');
    return clean({
      author: author(q(e, '.content-header .author')), href: link?.getAttribute('href') ?? q(e, ':scope > .content__link')?.getAttribute('href') ?? q(e, '.content-header time')?.closest('a').getAttribute('href'),
      summary: Boolean(q(actions, '.content__summary-button')), menu: Boolean(q(actions, '.icon-button')), subscribed: Boolean(actions) && !qa(actions, '.button--type-minimal').some((b) => !has(b, 'content__summary-button')),
      repost: repost && { label: text(q(repost, 'span')), title: text(q(repost, 'a')), href: q(repost, 'a').getAttribute('href') },
      title: link ? text(link) : title ? text(title) : undefined,
      editorial: editorial && text(editorial), lowIndent: has(title, 'content-title--low-indent'),
      blocks: qa(main, ':scope > .content__blocks > figure').map((f) => {
        const t = q(f, '.block-text'); const m = q(f, '.block-media');
        const inner = q(f, '.block-osnova-embed .content');
        if (inner) return { type: 'post', post: post(inner) };
        if (t) return { type: 'text', body: rich(t) };
        if (m) return clean({ type: 'media', inVideo: Boolean(q(m, '.media-item__video')), media: media(q(m, '.andropov-media')), title: q(m, '.block-media__title') && rich(q(m, '.block-media__title')) });
        const other = q(f, '.block-wrapper__content').firstElementChild;
        if (has(other, 'block-header')) return clean({ type: 'header', small: other.tagName === 'H3', body: rich(other) });
        if (has(other, 'block-list')) return clean({ type: 'list', ordered: other.tagName === 'OL', items: qa(other, ':scope > li').map(rich) });
        throw new Error(`no component for ${other?.className}`);
      }),
      readMore: Boolean(q(e, '.content__read-more')), reactions: reactions(q(e, '.content__reactions .reactions-row')),
      likes: item('reaction_like') && label(item('reaction_like')), comments: label(item('comment')), unread: text(q(item('comment'), '.comments-counter__unread')) || undefined, bookmarks: label(marked ?? item('bookmark')), bookmarked: Boolean(marked), views: label(item('eye')),
      reposts: item('repost') && label(item('repost')), repostWord: text(q(footer, '.content-repost-replies__word')), gift: q(footer, '.gift-icon-animated__animation svg') ? (/^matrix\(1,0,0,1,0,0\)$/.test(q(footer, '.gift-icon-animated__animation svg > g > g > g:nth-of-type(2)').getAttribute('transform')) ? 'gift' : 'gift_shaking') : undefined,
      comment: comment && { avatar: media(q(comment, '.andropov-media')), text: text(q(comment, '.content-comment__text')) },
    });
  };
  const comment = (e) => {
    const body = q(e, '.comment-tree-item-shell__content'); const branch = q(e, '.comment-branch'); const hidden = q(body, '.comment-tree-hidden-content');
    return clean({
      level: Number(e.style.getPropertyValue('--comment-tree-item-display-level')), highlighted: has(e, 'comment-tree-item--highlighted'),
      branch: branch && clean({ visible: has(branch, 'comment-branch--visible'), short: has(branch, 'comment-branch--short') }),
      expander: text(q(body, '.comment-tree-item__expander button')) || undefined, removed: hidden ? text(q(hidden, 'p')) : undefined,
      author: author(q(body, '.author')), text: q(body, '.comment-text') && rich(q(body, '.comment-text')), media: q(body, '.comment-media') && qa(body, '.comment-media > .andropov-media').map(media),
      reactions: reactions(q(body, '.reactions-row')), replies: text(q(body, '.comment-tree-item__expand')) || undefined,
    });
  };
  const news = (e) => e && qa(e, '.news-widget__item').map((i) => ({ title: text(q(i, '.news-widget__title')), href: q(i, '.news-widget__title').getAttribute('href'), comments: label(i) }));
  /** `waiting`: marks the pictures the site hadn't loaded yet. */
  const sidebar = (e, waiting) => e && qa(e, '.hb8GwPwf').map((s) => clean({
    title: text(q(s, '.MaoZbL6q > span')) || undefined,
    items: qa(s, '._1jPJHnAB').map((i) => {
      const l = q(i, '.cMWXWUTs'); const out = q(l, '.AgauHX5u'); const note = q(l, '.HxI9YlyL'); const m = q(i, '.andropov-media');
      return clean({
        label: text(out ?? l), external: Boolean(out), note: note ? text(note) : undefined, noteShines: has(note, 'boC1UoOg'), href: i.getAttribute('href') ?? undefined, active: has(i, 'e2dEwfuq'),
        icon: q(i, ':scope > svg') ? icon(i) : undefined, drawing: q(i, '.E9yr2c6a') ? 'clips' : undefined, avatar: m && clean({ ...media(m), pending: waiting && m.dataset.loaded === 'false' }), grey: has(m, '_74lcFaTV'), dot: Boolean(q(i, '.dot')),
        ripple: i.hasAttribute('data-ripple'), picture: q(i, ':scope > img')?.getAttribute('src').replace(/^.*#/, '/pictures.svg#'), action: text(q(i, '.button')) || undefined, actionIsButton: q(i, '.button')?.tagName === 'BUTTON',
      });
    }),
  }));
  const subsite = (e) => e && clean({
    cover: media(q(e, '.subsite-cover .andropov-media')), coverY: q(e, '.subsite-cover')?.style.getPropertyValue('--coverY').trim(), avatar: media(q(e, '.subsite-avatar .andropov-media')),
    name: text(q(e, 'h1')), nickname: text(q(e, '.subsite-card__nickname')), badges: badges(e), rating: text(q(e, '.subsite-rating')) || undefined,
    since: q(e, '.subsite-card__date') && { text: text(q(e, '.subsite-card__date')), title: q(e, '.subsite-card__date').getAttribute('title') },
    description: q(e, '.subsite-card__description') && rich(q(e, '.subsite-card__description')),
    followers: qa(e, '.subsite-followers__item').map((f) => ({ count: text(q(f, 'span')), word: text(f) })),
    achievements: q(e, '.subsite-achievements') && qa(e, '.subsite-achievements__preview').map((a) => ({ title: a.title, media: media(q(a, '.andropov-media')) })), moreAchievements: text(q(e, '.subsite-achievements .button')) || undefined,
    controls: qa(e, '.subsite-header-controls .button').map((b) => text(b) || iconOf(q(b, 'svg'))),
  });
  const option = (o) => { const art = q(o, '.context-list-option__art'); return clean({ label: text(q(o, '.context-list-option__label span')), labelImage: q(o, '.context-list-option__label-image')?.getAttribute('src'), details: text(q(o, '.context-list-option__details')) || undefined, href: o.getAttribute('href') ?? undefined, icon: art ? icon(art) : undefined, avatar: media(q(art, '.andropov-media')), selected: has(o, 'context-list-option--selected') }); };
  const search = (e) => qa(e, '.quick-search-dropdown__section').map((s) => clean({ title: text(q(s, '.quick-search-dropdown__title')) || undefined, clear: Boolean(q(s, '.link-button')), options: qa(s, '.context-list-option').map(option) }));
  const popularComments = (e) => e && qa(e, '.comment-item').map((c) => clean({ author: author(q(c, '.author')), text: rich(q(c, '.comment-text')), media: q(c, '.comment-media .andropov-media') ? media(q(c, '.comment-media .andropov-media')) : undefined, reactions: qa(c, '.comment-reactions-preview .animated-image').map(animated), count: text(q(c, '.comment-reactions-preview__count')) }));
  const shape = (n) => [n.tagName, Object.fromEntries([...n.attributes].filter((a) => !/^(class|xmlns.*)$/.test(a.name)).map((a) => [a.name, a.value])), [...n.children].map(shape)];
  Object.assign(window, { X: { q, qa, text, rich, media, author, animated, reactions, post, comment, news, sidebar, subsite, option, search, popularComments, shape, badges, iconOf, clean } });
}

// ---- node -------------------------------------------------------------------------------------
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();
await page.route('**/*', (r) => r.abort());
await page.evaluate(inPage);
const take = (html, fn, arg) => page.evaluate(([h, f, a]) => { const d = new DOMParser().parseFromString(h, 'text/html'); return new Function('d', 'X', 'a', `return (${f})(d, X, a)`)(d, window.X, a); }, [html, fn.toString(), arg]);

const wanted = new Map();
const local = (url) => {
  const full = url.startsWith('/') ? `https://dtf.ru${url}` : url;
  const a = assets[full];
  if (!a) return url;
  const name = `${a.sha.slice(0, 16)}.${{ 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }[a.type]}`;
  wanted.set(name, a.sha);
  return `/demo/${name}`;
};
const localize = (v) => (typeof v === 'string' ? (/^https:\/\/(leonardo\d*\.osnova\.io|dtf\.ru\/__still)\//.test(v) ? local(v) : v) : Array.isArray(v) ? v.map(localize) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, localize(x)])) : v);

/** One entry per recorded width. A width without its own file uses "all". */
async function perWidth(story, fn) {
  const dir = path.join(recorded, story); const out = {};
  for (const f of fs.readdirSync(dir).filter((x) => /^outer.*\.html$/.test(x))) out[f.match(/\d+/)?.[0] ?? 'all'] = localize(await take(read(path.join(dir, f)), fn));
  return out;
}
const components = {};
const first = (name, sel) => new Function('d', 'X', `return X.${name}(${sel ? `X.q(d, '${sel}')` : 'd.body.firstElementChild'})`);
const add = async (key, story, fn) => { components[key] = await perWidth(story, fn); };
for (const v of ['comment_36', 'compact-comment_36', 'post_40_with-subsite', 'post_40_without-subsite']) await add(`author/${v}`, `author/${v}/default`, first('author'));
for (const v of ['avatar_content-comment_28', 'avatar_subsite-page_90', 'avatar_subsite-preview']) await add(`author/${v}`, `author/${v}/default`, first('media', '.andropov-media'));
for (const v of ['image', 'image_bookmarked', 'image_signed-in', 'repost', 'text-only', 'video-still']) await add(`post-card/${v}`, `post-card/${v}/default`, first('post'));
for (const v of ['branch-expander', 'highlighted', 'nested', 'removed', 'top-level_replies-collapsed', 'top-level_replies-expanded', 'with-media']) await add(`comment/${v}`, `comment/${v}/${v === 'nested' ? 'default' : 'default'}`, first('comment'));
await add('reactions/row', 'reaction-item/row/default', first('reactions'));
await add('reactions/row_own-is-last', 'reaction-item/row_own-is-last/default', first('reactions'));
for (const v of ['with-count', 'with-count_selected']) await add(`reactions/${v}`, `reaction-item/${v}/default`, new Function('d', 'X', "const w = d.createElement('div'); w.innerHTML = '<div class=reactions-row__variable></div>'; w.firstChild.append(d.body.firstElementChild); return X.reactions(w)[0]"));
await add('news-widget', 'news-widget/default/default', first('news'));
for (const v of ['not-subscribed', 'preview_not-subscribed', 'preview_with-link', 'subscribed', 'subscribed_notifications-on']) await add(`subsite-card/${v}`, `subsite-card/${v}/default`, first('subsite'));
for (const v of ['signed-in', 'signed-out', 'signed-out_sections-expanded']) await add(`sidebar-navigation/${v}`, `sidebar-navigation/${v}/default`, (d, X) => X.sidebar(d.body.firstElementChild, true));
for (const v of ['open_results', 'open_recent', 'open_no-results']) await add(`search/${v}`, `search/${v}/default`, first('search'));
await add('tab-bar/avatar', 'tab-bar/signed-in_active-item/default', first('media', '.andropov-media'));
await add('header/avatar', 'header/signed-in/default', first('media', '.account-button .andropov-media'));
await add('header/menu-avatar', 'header/signed-in_account-menu/open', first('media', '.user-card__avatar'));
await add('header/menu', 'header/signed-in_account-menu/open', first('sidebar'));
for (const v of ['with-icons', 'with-selected-item']) await add(`popover-menu/${v}`, `popover-menu/${v}/open`, (d, X) => ({ place: Object.fromEntries(['width', 'left', 'top', 'transform'].map((k) => [k, d.body.firstElementChild.style.getPropertyValue(`--popover-${k}`).trim()])), options: X.qa(d, '.context-list-option').map(X.option) }));
await add('modal/stats', 'modal/default/open', (d, X) => X.qa(d, '.post-stats__item').map((i) => ({ value: X.text(X.q(i, '.post-stats__value')), label: X.text(X.q(i, '.post-stats__label')) })));
await add('modal/stats-title', 'modal/default/open', (d, X) => X.text(X.q(d, '.modal-window__title')));
components['modal/picture'] = { all: 'plus', 768: 'plus_768', 390: 'plus_390' };
await add('modal/features', 'modal/steps_first/open', (d, X) => X.qa(d, '.promotable-feature').map((f) => X.clean({ title: X.text(X.q(f, '.promotable-feature__title')), icon: X.iconOf(X.q(f, '.promotable-feature__icon')), badge: X.q(f, '.promotable-feature__rotated-media-unit') && X.animated(X.q(f, '.animated-image')), media: X.media(X.q(f, '.andropov-video')), isNew: Boolean(X.q(f, '.icon--new_static')) })));

const drawings = {};
const draw = async (key, file, sel) => { drawings[key] = await take(read(path.join(recorded, file)), new Function('d', 'X', `return X.shape(X.q(d, '${sel}'))`)); };
await draw('logo', 'header/signed-out/default/outer.html', '.header__logo svg');
await draw('clips', 'sidebar-navigation/signed-out/default/outer.html', '.E9yr2c6a svg');
await draw('gift', 'post-card/video-still/default/outer.390.html', '.gift-icon-animated__animation svg');
await draw('gift_shaking', 'post-card/repost/default/outer.html', '.gift-icon-animated__animation svg');
await draw('plus', 'modal/steps_first/open/outer.html', '.plus-icon svg');
// The picture moves on the site. At these widths another frame was recorded.
await draw('plus_768', 'modal/steps_first/open/outer.768.html', '.plus-icon svg');
await draw('plus_390', 'modal/steps_first/open/outer.390.html', '.plus-icon svg');

const files = { 'src/demo/components.json': components, 'src/drawings.json': drawings };
for (const n of [1, 2, 3, 4, 6]) {
  const screen = {};
  for (const w of [1440, 768, 390]) {
    screen[w] = localize(await take(read(path.join(fixtures, `screens/SCR-${n}-${w}.html`)), (d, X) => X.clean({
      posts: X.qa(d, '.content-list > .content').slice(0, 4).map(X.post), entry: X.q(d, '.entry > .content') && X.post(X.q(d, '.entry > .content')), news: X.news(X.q(d, '.news-widget')),
      comments: X.q(d, '.comments-tree') && X.qa(d, '.comments-tree > .comment-tree-item').slice(0, 8).map(X.comment), moreComments: X.q(d, '.comments-limit__expand') && X.text(X.q(d, '.comments-limit__expand')),
      sidebar: X.sidebar(X.q(d, '.aside--left')), subsite: X.subsite(X.q(d, '.view .subsite-card')), popular: X.popularComments(X.q(d, '.widget-popular-comments')),
      avatar: X.media(X.q(d, '.account-button .andropov-media') ?? X.q(d, '.tabbar .andropov-media')),
    })));
  }
  files[`src/demo/scr-${n}.json`] = screen;
}
await browser.close();

fs.mkdirSync(path.join(pkg, 'src/demo'), { recursive: true });
fs.mkdirSync(path.join(pkg, 'public/demo'), { recursive: true });
for (const [f, data] of Object.entries(files)) fs.writeFileSync(path.join(pkg, f), `${JSON.stringify(data, null, 1)}\n`);
for (const f of fs.readdirSync(path.join(pkg, 'public/demo'))) if (!wanted.has(f)) fs.rmSync(path.join(pkg, 'public/demo', f));
for (const [name, sha] of wanted) fs.copyFileSync(path.join(fixtures, 'assets', sha), path.join(pkg, 'public/demo', name));
// The two coloured pictures of the site's sprite that it shows with <img>: a sprite with a view for each.
let y = 0;
const views = ['badge_plus_static', 'new_static'].map((name) => {
  const [, open, body] = read(path.join(repo, 'baseline/icons', `${name}.svg`)).match(/<(?:svg|symbol)([^>]*)>([\s\S]*)<\/(?:svg|symbol)>/);
  const [, , w, h] = open.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const at = y; y += h;
  return `<view id="sprite-${name}-view" viewBox="0 ${at} ${w} ${h}"/><svg y="${at}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${body}</svg>`;
});
fs.writeFileSync(path.join(pkg, 'public/pictures.svg'), `<svg xmlns="http://www.w3.org/2000/svg">${views.join('')}</svg>\n`);
// Pictures that the styles use.
for (const [url, name] of [['https://dtf.ru/assets/qr-apps.svg', 'qr-apps.svg'], ['https://leonardo3.osnova.io/7cb777ef-c2a0-5f12-9681-6479b9781054/', 'no-notifications.png']]) fs.copyFileSync(path.join(fixtures, 'assets', assets[url].sha), path.join(pkg, 'public', name));
console.log(`${Object.keys(components).length} component entries, 5 screens, ${wanted.size} pictures`);
