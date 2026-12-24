---
category: Navigation
related: Tabs, Navbar
---
The bar at the bottom of a phone, in place of the sidebar and the header's buttons. `Page` shows it by itself. From 925px up its height is 0, so it doesn't show there at all.

- Five or six items with `icon` or `avatar` and no labels. Use the thin icons: `home_thin`, `search_thin`, `bell_thin`, `messenger_thin`, `login_thin`.
- `active` is the `href` of the item that is open.
- With `onSelect` the links don't navigate, and you get the `href`.
- It isn't fixed by itself: put it at the bottom of the screen as below.

```jsx
function Example() {
  const { TabBar } = window.DTF;
  const [active, setActive] = React.useState('/');
  return (
    <div style={{ position: 'fixed', right: 0, bottom: 0, left: 0, zIndex: 'var(--layout-z-index-navbar)', padding: '8px 16px' }}>
      <TabBar active={active} onSelect={setActive} items={[{ href: '/', icon: 'home_thin' }, { href: '/discovery', icon: 'search_thin' }, { href: '/notifications', icon: 'bell_thin' }, { href: '/m', icon: 'messenger_thin' }, { href: '/menu', icon: 'login_thin' }]} />
    </div>
  );
}
```
