---
category: Actions and forms
related: RoundButton
---
The site's button. `size` and `type` are required: there is no default look.

- `type` is the look, not the HTML attribute. Use `htmlType="submit"` in a form.
- One `primary` per view for the main action («Войти», «Подписаться»). `secondary` is the white button next to it, `minimal` the grey one inside posts and cards, `transparent` for quiet actions, `positive` and `negative` for confirming and deleting, `fancy` for the paid subscription.
- `translucent`, `glass` and `overlay` are for buttons over pictures.
- Sizes on the site: `s` in posts and cards, `m` on a topic's page, `l` in the header, `xl` in modals.
- An icon without a label makes a button as wide as it is high. Give it a `title`. Add `circle` for a round one.
- `loading` replaces the label with a spinner and ignores clicks.

```jsx
function Example() {
  const { Button } = window.DTF;
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <Button size="l" type="secondary" icon="pen">Написать</Button>
      <Button size="l" type="primary">Войти</Button>
      <Button size="l" type="minimal" icon="dots" title="Ещё" />
    </div>
  );
}
```
