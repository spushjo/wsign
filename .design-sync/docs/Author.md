---
category: Content
related: CommentAvatar, SubsiteAvatar
also: Badges, Media
---
Who wrote something, where and when: the avatar, the name, and a line of details under it.

- `kind` follows the place: `post` (40px avatar) over a post, `comment` (36px) over a comment, `compact` over a comment shown away from its post. Set `size` to match.
- `comment` leaves 12px above and 8px under itself. `post` and `compact` leave nothing: put 8px between a `compact` author and the text of the comment.
- Texts such as `time.text` are shown as given, so format them yourself: «2 часа», «вчера», «12:55».
- A picture is a `MediaData`. `webp` and `src` are pairs of addresses, for screens of 1x and 2x. For a placeholder, leave them out and pass `color` with `pending: true`. Without `pending` the browser shows its broken-image icon.

```jsx
function Example() {
  const { Author } = window.DTF;
  const avatar = (size, color) => ({ ratio: 1, width: size, height: size, color, rounded: true, pending: true });
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <Author name="Кира Волкова" href="/u/1" avatar={avatar(40, '#4a7a5b')} sticker={avatar(20, '#e8b04a')} topic={{ text: 'Игры', href: '/games' }} time={{ text: '2 часа' }} timeHref="/games/1" />
      <Author kind="comment" size={36} name="Мирон" href="/u/2" avatar={avatar(36, '#793e28')} time={{ text: '5 мин' }} edited />
    </div>
  );
}
```
