---
category: Overlays and feedback
related: Dropdown, FloatingMenu, useMenu
also: Popover, Menu, MenuItem
---
A menu at a point of the page that you choose. For the usual case, a menu that opens from a button, use `Dropdown`: it does the opening, the place and the closing.

- `Dropdown` takes a text as `label`, or a function that gets `toggle` and returns a button of another kind.
- `align="right"` lines the menu up with the right edge of the button.
- An option with `href` is a link. `selected` shows the tick.
- A click outside closes the menu. Esc doesn't, as on the site.
- `PopoverMenu` itself is `position: absolute`: `left`, `top` and `width` are CSS lengths counted from the nearest positioned parent.

```jsx
function Example() {
  const { Dropdown, IconButton } = window.DTF;
  const [order, setOrder] = React.useState('Популярное');
  const options = ['Свежее', 'Популярное', 'Топ за месяц'].map((label) => ({ label, selected: label === order }));
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: 640 }}>
      <Dropdown label={order} options={options} onSelect={(o) => setOrder(o.label)} />
      <Dropdown align="right" options={[{ label: 'Копировать ссылку', icon: 'link' }, { label: 'Скрыть', icon: 'ban' }]} label={(toggle) => <IconButton icon="dots" title="Ещё" onClick={toggle} />} />
    </div>
  );
}
```
