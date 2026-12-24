---
category: Actions and forms
---
A text input of several lines that grows with its text.

- `counter` shows how many characters are left, and needs `maxLength`.
- `invalid`, `message`, `messageLook` and `disabled` work as in `Field`.
- It fills its parent. Set the width on a wrapper.

```jsx
function Example() {
  const { Textarea } = window.DTF;
  return (
    <div style={{ maxWidth: 420 }}>
      <Textarea placeholder="Расскажите о себе" defaultValue="Пишу об играх и кино." maxLength={200} counter />
    </div>
  );
}
```
