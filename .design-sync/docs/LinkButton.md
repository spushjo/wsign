---
category: Actions and forms
---
Text in the accent colour that works as a link or as a button: «Показать полностью», «Очистить», «Раскрывать всегда».

- With `href` it is an `<a>`, without it a `<button>`.
- `icon` follows the label.
- `fancy` is gradient text, used for what belongs to the paid subscription.

```jsx
function Example() {
  const { LinkButton } = window.DTF;
  return (
    <div style={{ display: 'flex', gap: 20 }}>
      <LinkButton icon="chevron_down" iconSize={20}>Показать полностью</LinkButton>
      <LinkButton size="small" href="/rules">Правила</LinkButton>
      <LinkButton fancy href="/plus">Раскрывать всегда</LinkButton>
    </div>
  );
}
```
