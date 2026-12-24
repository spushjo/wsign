---
category: Navigation
also: SearchPanel, SearchButton, Spinner
---
The open search over the darkened page: the field and what is found under it. It goes into the `search` prop of `Header`, or into `Page`, which opens and closes it.

- `find` gets the text and returns a promise of sections. A spinner shows until it resolves.
- `recent` shows while the field is empty. `clear: true` on a section adds «Очистить».
- The arrow keys move through the options, Enter opens one, Esc closes.
- Give the first option `icon: 'enter'` to have it chosen from the start, as «Показать все результаты» is on the site.
- To drive it from your own state use `SearchPanel`.

```jsx
function Example() {
  const { Search } = window.DTF;
  const person = (label, color) => ({ label, href: `/u/${label}`, details: '1,2K подписчиков', avatar: { ratio: 1, width: 36, height: 36, color, rounded: true, pending: true } });
  const recent = [{ title: 'Недавнее', clear: true, options: [person('Игры', '#4a7a5b'), person('Кино', '#793e28')] }];
  const find = (query) => Promise.resolve([{ options: [{ label: `Все результаты: ${query}`, href: '/discovery', icon: 'enter' }] }]);
  return <div style={{ maxWidth: 640, height: 60 }}><Search recent={recent} find={find} /></div>;
}
```
