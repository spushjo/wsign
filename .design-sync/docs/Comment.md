---
category: Content
related: CommentTree
---
One comment. For a discussion use `CommentTree`: it takes the comments as a flat list in reading order and folds the answers itself.

- `level` is the depth: 0 answers the post, 1 answers the comment before it, and so on. The indent follows from it.
- `branch: { visible: true, short: true }` draws the line to the parent. Use `short` on the last answer of a branch.
- `replies` is the label of the button that opens and closes the answers. In `CommentTree`, «Свернуть» means that they start open, and any other text that they start closed.
- `removed` shows a text in place of a deleted comment.
- It has no surface of its own: put the tree on `--theme-color-background-content`.

```jsx
function Example() {
  const { CommentTree } = window.DTF;
  const author = (name, color, text) => ({ kind: 'comment', size: 36, name, href: '/u/1', avatar: { ratio: 1, width: 36, height: 36, color, rounded: true, pending: true }, time: { text } });
  const says = (text) => [{ tag: 'p', children: [text] }];
  return (
    <div className="dtf-island" style={{ maxWidth: 640, padding: '20px 0', background: 'var(--theme-color-background-content)' }}>
      <CommentTree comments={[
        { level: 0, author: author('Мирон', '#793e28', '1 час'), text: says('Третью из списка прошёл дважды.'), replies: 'Свернуть' },
        { level: 1, branch: { visible: true, short: true }, author: author('Кира Волкова', '#4a7a5b', '40 мин'), text: says('Там две концовки, не пропустите вторую.') },
        { level: 0, author: author('Лев', '#35618f', '20 мин'), text: says('Спасибо, добавил в закладки.') },
      ]} />
    </div>
  );
}
```
