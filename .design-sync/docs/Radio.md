---
category: Actions and forms
---
One choice out of a few that are all visible. Give the whole group one `name`: the browser then keeps only one on.

- Set `defaultChecked` on one of them, or control them with `checked` and `onChange`.
- With more than about five choices use `Select`.

```jsx
function Example() {
  const { Radio } = window.DTF;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Radio name="feed" value="popular" defaultChecked>Популярное</Radio>
      <Radio name="feed" value="new">Свежее</Radio>
      <Radio name="feed" value="my">Моя лента</Radio>
    </div>
  );
}
```
