# Page layout

`Page` is the frame of every screen: the header with its search, the sidebar, the middle column, the right column, and the tab bar on narrow screens. Start from it, and put your own content in `children`. Its props are `PageProps` in `components/index.d.ts`.

| Width | What shows |
|---|---|
| below 640px | One column to the edges of the screen, tab bar at the bottom. Surfaces have square corners. |
| 640 to 924px | One column of at most 640px, tab bar at the bottom. Surfaces have round corners from here on. |
| 925 to 1239px | The sidebar (220px) and the middle column (at most 640px). |
| from 1240px | The right column (320px) too, 1280px in all. |

## Ready screens

These fill `Page` as the site does. Each takes the props of `Page` and its own data.

- `HomeScreen`: a feed with the period, the news and the posts.
- `PostScreen`: a whole post, its comments, and posts to read next.
- `SubsiteScreen`: the head of a topic or a profile and its posts.
- `EditorScreen`: the feed with the post editor open over it. Needs an `account`.

## Surfaces and gaps

- The page is `--theme-color-background` (grey), and content sits on `--theme-color-background-content` (white, or dark in the dark theme).
- Give your own surface `className="dtf-island"` for the site's round corners, and set its background yourself. `PostCard`, `NewsWidget`, `SubsiteCard` and `Navbar` have theirs already.
- Between surfaces: `--layout-island-gap-y`. Between a surface's edge and its text: `--layout-content-offset-x` (16px on a phone, 20px from 640px).
- Several posts go into `<div className="dtf-posts">`, with `inFeed` on each `PostCard`.

## Example

```jsx
function Example() {
  const { Navbar, Page, PostCard, Tabs } = window.DTF;
  const [tab, setTab] = React.useState('Популярное');
  const post = (title, place) => (
    <PostCard inFeed={place} post={{
      author: { name: 'Кира Волкова', href: '/u/1', avatar: { ratio: 1, width: 40, height: 40, color: '#4a7a5b', rounded: true, pending: true }, topic: { text: 'Игры', href: '/games' }, time: { text: '2 часа' } },
      href: '/games/1', title, comments: '48', bookmarks: '112', views: '9,4K',
      blocks: [{ type: 'text', body: [{ tag: 'p', children: ['Короткий текст поста.'] }] }],
    }} />
  );
  return (
    <Page
      tab="/"
      sidebar={[{ items: [{ label: 'Популярное', href: '/popular', icon: 'feed', active: true }, { label: 'Свежее', href: '/new', icon: 'clock' }] }]}
      find={() => Promise.resolve([])}
    >
      <Navbar><Tabs tabs={[{ label: 'Популярное' }, { label: 'Свежее' }]} active={tab} onSelect={(t) => setTab(t.label)} /></Navbar>
      <div style={{ display: 'grid', gap: 'var(--layout-island-gap-y)', marginTop: 'var(--layout-island-gap-y)' }}>
        <div className="dtf-posts">{post('Десять небольших игр на выходные', 'first')}{post('Что посмотреть в январе', 'last')}</div>
        <div className="dtf-island" style={{ padding: '20px var(--layout-content-offset-x)', background: 'var(--theme-color-background-content)' }}>Своя поверхность со своим содержимым</div>
      </div>
    </Page>
  );
}
```
