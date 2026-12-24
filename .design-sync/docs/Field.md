---
category: Actions and forms
---
A one-line text input. Takes every attribute of `<input>` except `size`, which is the look here.

- The frame fills its parent, so set the width on a wrapper.
- `message` is the line under the field. With an error, set `invalid` and `messageLook="error"`. `reserveMessage` keeps the line's room so that the form doesn't jump.
- It has no label of its own: put the text above it.
- `onClear` adds the cross. Pass it only while there is something to clear.

```jsx
function Example() {
  const { Field } = window.DTF;
  const [query, setQuery] = React.useState('Хогвартс');
  return (
    <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
      <Field icon="search" placeholder="Поиск" value={query} onChange={(e) => setQuery(e.target.value)} onClear={query ? () => setQuery('') : undefined} />
      <Field type="email" placeholder="Почта" defaultValue="reader@" invalid message="Проверьте адрес" messageLook="error" />
    </div>
  );
}
```
