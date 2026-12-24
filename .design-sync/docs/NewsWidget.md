---
category: Content
also: PopularComments
---
A short list of the latest news over a feed, with «Показать ещё» under it.

- Three to five items. `comments` is a text.
- It draws its own surface and fills its parent, like a post.
- `underTabs` flattens its top corners, for when it sits right under a `Navbar` with tabs (below 925px on the site).
- For the best comments in the right column use `PopularComments`.

```jsx
function Example() {
  const { NewsWidget } = window.DTF;
  return (
    <div style={{ maxWidth: 640 }}>
      <NewsWidget items={[
        { title: 'Студия показала первый трейлер новой игры', href: '/games/1', comments: '63' },
        { title: 'Фестиваль независимых игр пройдёт в марте', href: '/games/2', comments: '12' },
        { title: 'Сериал продлили на второй сезон', href: '/cinema/3', comments: '151' },
      ]} />
    </div>
  );
}
```
