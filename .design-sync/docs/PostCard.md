---
category: Content
related: Article
also: PostHeader, PostTitle, PostFooter, Block, Rich, PostEmbed
---
A post in a feed: author, title, content, reactions and the row of numbers under it. It draws its own surface, so don't wrap it in a card.

- It fills its parent. In the feed's column that is at most 640px (`--layout-max-content-width`).
- In a list, wrap the posts in `<div className="dtf-posts">` and set `inFeed` to `first`, `middle` or `last`: they join into one surface with a thin line between them. A post alone needs no `inFeed`.
- `blocks` is the content in order: `text`, `header`, `list`, `media` or another `post`. The body of a text is made of `RichNode`s: strings and `{ tag: 'p', children: [...] }`.
- Pictures are `MediaData`: see `components/Author/README.md` for placeholders.
- Counts are texts, shown as given («1,2K»). Leave one out to hide its number.
- `readMore` adds «Показать полностью», which calls `onReadMore`.
- For a whole post on its own page use `Article` with the same data.

```jsx
function Example() {
  const { PostCard } = window.DTF;
  const round = (size, color) => ({ ratio: 1, width: size, height: size, color, rounded: true, pending: true });
  const post = {
    author: { name: 'Кира Волкова', href: '/u/1', avatar: round(40, '#4a7a5b'), topic: { text: 'Игры', href: '/games' }, time: { text: '2 часа' } },
    href: '/games/1',
    title: 'Десять небольших игр на выходные',
    blocks: [
      { type: 'text', body: [{ tag: 'p', children: ['Короткие истории, которые можно пройти ', { tag: 'b', children: ['за один вечер'] }, '.'] }] },
      { type: 'media', media: { ratio: 16 / 9, color: '#343853', pending: true } },
    ],
    readMore: true, comments: '48', bookmarks: '112', reposts: '6', repostWord: ' репостов', views: '9,4K',
  };
  return <div style={{ maxWidth: 640 }}><PostCard post={post} /></div>;
}
```
