---
category: Actions and forms
---
Turns one thing on or off. The label is `children`, and clicking it works too.

- `checked` with `onChange` controls it. With `defaultChecked` it keeps its state itself.
- `onChange` gets the event of the `<input>`: read `e.target.checked`.

```jsx
function Example() {
  const { Checkbox } = window.DTF;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Checkbox defaultChecked>Присылать ответы на почту</Checkbox>
      <Checkbox>Скрывать прочитанное</Checkbox>
      <Checkbox disabled>Закрытый профиль</Checkbox>
    </div>
  );
}
```
