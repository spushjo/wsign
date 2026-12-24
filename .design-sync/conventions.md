# Building with DTF

React components that reproduce dtf.ru: a Russian-language site with a feed of posts, comments, topics and profiles. Write the interface texts in Russian.

## Setup

No provider and no wrapper. Load the stylesheet and the bundle, then take components from `window.DTF`.

- **Colour mode:** set `data-color-mode="light"` or `data-color-mode="dark"` on `<html>`. Without it the page follows the reader's system. `data-theme="dark"` and `data-mode="dark"` on `<html>` work too. On any other element they do nothing.
- **Page:** the stylesheet sets the background, Roboto and 17px/26px text on `<body>`. Don't set them again.
- **Whole screens:** start from `Page`, or from a ready screen such as `HomeScreen`. See `guidelines/page-layout.md`.

## Styling

Components are styled by props (`size`, `type`, `look`, `kind`). There are no utility classes. Don't restyle a component through `className`. Style your own layout with tokens, as `var(--…)`:

| For | Tokens |
|---|---|
| Page, and surfaces on it | `--theme-color-background`, `--theme-color-background-content` |
| Text | `--theme-color-text-primary`, `--theme-color-text-secondary`, `--theme-color-text-tertiary` |
| Links, main actions | `--theme-color-accent`, `--theme-color-accent-strong` (hover), `--theme-color-accent-subtlest` (tint) |
| Status | `--theme-color-positive`, `--theme-color-negative`, `--theme-color-background-warning` |
| Lines, floating surfaces | `--theme-color-border`, `--theme-color-popover-background` with `--theme-shadow-floating` |
| Distances | `--layout-content-offset-x` (edge of a surface to its text), `--layout-island-gap-y` (between surfaces) |

Use `--theme-…` and `--layout-…` only. `--gray-…` and `--color-…` don't change in the dark mode.

Two classes are for your own markup: `dtf-island` gives a surface the site's round corners, and `dtf-posts` joins several `PostCard`s into a feed.

There are no tokens for text sizes. The site uses 20px/26px at weight 500 for titles, 17px/26px for reading, 15px/22px for controls and lists, and 13px/18px for details. Weights are 400, 500 and 700.

The layout changes at 640, 925 and 1240px.

## Where to look

- `components/<Name>/README.md`: when to use a component, an example that runs, and its types.
- `guidelines/icons.md`: all icon names. Any other name shows nothing.
- `tokens.css`: token values for light and dark. `components/bundle.css` has the rest of the styles, but its first part is embedded fonts, so search it instead of reading it whole.
- `components/index.d.ts`: every type, with exports that have no page of their own (`Page`, `Tabs`, `Navbar`, `Dropdown`, `Article`, `CommentTree`).

## Example

```jsx
function Example() {
  const { Button, Checkbox, Field } = window.DTF;
  return (
    <div className="dtf-island" style={{ display: 'grid', gap: 16, maxWidth: 400, padding: 20, background: 'var(--theme-color-background-content)' }}>
      <div style={{ fontSize: 20, lineHeight: '26px', fontWeight: 500 }}>Подписка на рассылку</div>
      <Field type="email" placeholder="Почта" />
      <Checkbox defaultChecked>Только главное за неделю</Checkbox>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button size="m" type="primary">Подписаться</Button>
        <Button size="m" type="minimal">Не сейчас</Button>
      </div>
    </div>
  );
}
```
