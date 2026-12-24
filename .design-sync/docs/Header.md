---
category: Navigation
also: AccountButton, Bell, Page, HomeScreen, PostScreen, SubsiteScreen, EditorScreen, Editor
---
The bar at the top of every page: logo, search, «Написать», and either «Войти» or the reader's account. For a whole page use `Page`, which includes it (see `guidelines/page-layout.md`).

- Without `account` the reader is signed out. With it the bell and the account menu show.
- `search` gives what opens in the middle of the bar. It gets a function that closes it. The button and Ctrl+K open it, from 925px up.
- It fills the page's width and stays at the top while the page scrolls. Below 640px it is `position: fixed`, so without `Page` the content needs `padding-top: var(--layout-header-height)`.
- Below 925px only the logo and the back button show: the rest is in the `TabBar`.

```jsx
function Example() {
  const { Header, Search } = window.DTF;
  const find = (query) => Promise.resolve([{ options: [{ label: `Показать все результаты: ${query}`, href: '/discovery', icon: 'enter' }] }]);
  return <Header search={(close) => <Search find={find} onClose={close} />} />;
}
```
