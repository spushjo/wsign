---
category: Content
related: Reaction, AddReaction
also: Counter, AnimatedImage
---
The reactions under a post or a comment, with their counts and the button that adds one.

- It shows what fits in one line and puts the rest behind «Ещё N». `expanded` shows all of them.
- A reader has one reaction: choosing another takes the first back. The row keeps that state itself and calls `onToggle`.
- `image.still` and `image.moving` are pairs of addresses, for screens of 1x and 2x.
- `light` and `dark` are the reaction's own background colours when it is chosen.

```jsx
function Example() {
  const { ReactionRow } = window.DTF;
  const face = (emoji) => ({ still: [`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><text y="16" font-size="16">${emoji}</text></svg>`)}`] });
  return (
    <div style={{ maxWidth: 420 }}>
      <ReactionRow reactions={[{ key: 'fire', image: face('🔥'), count: 24, active: true }, { key: 'laugh', image: face('😂'), count: 12 }, { key: 'heart', image: face('💙'), count: 5 }]} />
    </div>
  );
}
```
