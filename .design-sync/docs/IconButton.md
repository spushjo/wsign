---
category: Actions and forms
related: Icon
---
A small button that is only an icon: menus, sorting, tools of a form. For an icon in a full-size button use `Button` with `icon` and no children.

- Always give it a `title`: it has no text of its own.
- `look="default"` has no background, `filled` is a grey circle, `glass` goes over pictures, `active` and `negative` colour the icon.
- `size` fixes width and height. Without it the button is the icon plus 4px on each side.
- `attention` puts a dot in the corner for something new.

```jsx
function Example() {
  const { IconButton } = window.DTF;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <IconButton icon="sort" title="Сортировка" ripple />
      <IconButton icon="bell" title="Уведомления" attention />
      <IconButton icon="dots" iconSize={16} size={28} look="filled" title="Ещё" />
    </div>
  );
}
```
