---
category: Overlays and feedback
related: ModalSteps
also: PostStats
---
A window over the darkened page. It is there while it is rendered: keep an `open` state and render it only when that is true.

- The cross and a click outside call `onClose`. Esc doesn't, as on the site.
- On a phone it slides up from the bottom. `landing` fills the phone's screen, with the content under the header.
- `onBack` adds the arrow to the step before. `ModalSteps` handles several steps by itself and keeps the step in the address (`?modal=…`).
- It covers the screen (`position: fixed`), so render it once, next to the page and not inside a card.
- The window is 520px wide (`--layout-modal-view-width`), and as wide as the screen below 640px. It pads its content itself.

```jsx
function Example() {
  const { Button, Field, Modal } = window.DTF;
  const [open, setOpen] = React.useState(true);
  return (
    <>
      <Button size="m" type="minimal" onClick={() => setOpen(true)}>Пожаловаться</Button>
      {open && (
        <Modal title="Жалоба" onClose={() => setOpen(false)}>
          <div style={{ display: 'grid', gap: 16 }}>
            <Field placeholder="Что случилось" />
            <Button size="xl" type="primary" onClick={() => setOpen(false)}>Отправить</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
```
