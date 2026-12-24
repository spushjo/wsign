---
category: Content
---
The head of a topic or a profile: cover, avatar, name, description, followers and the button to subscribe. `preview` is the small version that opens over a link.

- It draws its own surface. On a page it fills the feed's column (at most 640px). The preview is for a box of about 300px.
- `controls` lists what stands at the right, in order: the text «Подписаться» for someone who isn't subscribed, or `bell` / `bell_strike` for a subscriber, then names of icons. `dots` opens the menu to unsubscribe and to hide.
- The card remembers the subscription itself, unless you pass `subscribed`.

```jsx
function Example() {
  const { SubsiteCard } = window.DTF;
  const subsite = {
    name: 'Игры', nickname: '@games',
    cover: { ratio: 3.2, color: '#343853', cropped: true, pending: true },
    avatar: { ratio: 1, width: 90, height: 90, color: '#e8b04a', rounded: true, pending: true },
    description: ['Новости, обзоры и обсуждения игр на всех платформах.'],
    followers: [{ count: '128K', word: 'подписчиков' }, { count: '14', word: 'подписок' }],
    controls: ['Подписаться', 'dots'],
  };
  return <div style={{ maxWidth: 640 }}><SubsiteCard subsite={subsite} /></div>;
}
```
