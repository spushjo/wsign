---
category: Navigation
also: NavItem, NavSection, NavList, SectionHeader
---
The left column: the feeds, the topics and what is under them. It is hidden below 925px, where the `TabBar` takes over.

- `sections` are groups of links. A section with a `title` can be folded, and `folded` names those that start folded.
- An item has an `icon`, or an `avatar` for a topic. `active` marks the page that is open, `dot` something new, `external` a link to another site.
- The links to the site's apps and the note about recommendations are added to the end of the last section by the component.
- It is 220px wide on the site (`--layout-left-aside-width`) and sticks under the header while the page scrolls.

```jsx
function Example() {
  const { SidebarNavigation } = window.DTF;
  const topic = (label, color) => ({ label, href: `/${color.slice(1)}`, avatar: { ratio: 1, width: 28, height: 28, color, rounded: true, pending: true } });
  return (
    <div style={{ width: 'var(--layout-left-aside-width)' }}>
      <SidebarNavigation sections={[
        { items: [{ label: 'Популярное', href: '/popular', icon: 'feed', active: true }, { label: 'Свежее', href: '/new', icon: 'clock' }] },
        { title: 'Темы', items: [topic('Игры', '#4a7a5b'), topic('Кино', '#793e28')] },
      ]} />
    </div>
  );
}
```
