---
category: Overlays and feedback
---
A short message about what has just happened: «Ссылка скопирована», «Не удалось сохранить».

- `action` puts a button in place of the cross, for example to undo.
- The cross removes the message and calls `onClose`. It doesn't go away by itself.
- It has no place of its own. Put it in a fixed box, with `--layout-z-alerts` to keep it over the header. Each one fills the box and has 24px under it.

```jsx
function Example() {
  const { Alert } = window.DTF;
  return (
    <div style={{ position: 'fixed', right: 20, bottom: 0, zIndex: 'var(--layout-z-alerts)' }}>
      <Alert type="success">Ссылка скопирована</Alert>
      <Alert type="success" action={{ label: 'Отменить' }}>Пост удалён</Alert>
      <Alert type="error">Не удалось сохранить</Alert>
    </div>
  );
}
```
