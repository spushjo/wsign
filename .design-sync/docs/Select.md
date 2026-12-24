---
category: Actions and forms
---
Chooses one of several values in a form. For a menu of actions or a sort order use `Dropdown` (see PopoverMenu).

- `value` with `onChange` controls it. With `defaultValue` it keeps the choice itself. `onChange` gets the value, not an event.
- `size`, `invalid`, `message` and `disabled` work as in `Field`, and it fills its parent too.
- The list opens over what is below it, so don't put it in a parent with `overflow: hidden`.

```jsx
function Example() {
  const { Select } = window.DTF;
  const [sort, setSort] = React.useState('new');
  const options = [{ value: 'new', label: 'Свежее' }, { value: 'popular', label: 'Популярное' }, { value: 'month', label: 'Топ за месяц' }];
  return (
    <div style={{ maxWidth: 280 }}>
      <Select options={options} value={sort} onChange={setSort} placeholder="Порядок" />
    </div>
  );
}
```
