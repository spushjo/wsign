# Gaps in the baseline

Values the design system needs that `baseline/` doesn't have. Nothing here was estimated from a screenshot.

| ID | Missing | Where it matters | What the package does |
|---|---|---|---|
| G-3 | `--rgxy`, which `theme-gradient-marketplace-banner-blue` and `-orange` use. Only the store page defines it. | Both tokens resolve to nothing, as in the baseline. | Keeps both as the site writes them and leaves `--rgxy` undefined. |
| G-4 | Button with an icon, pinned icon, icon only, circle, loading, truncated or not rounded in most types but primary, or in most states but default. Recorded in checks-v2: the l glass circle and the xl secondary circle, at rest, on hover and pressed. `circle` without `rounded` was not recorded. | The other combinations. | They work, and follow the same rules in the site's stylesheet. No check compares them. |
| G-5 | Where the menus of the sorting icons and of the topic's last button open, and what choosing an option does. The recording has their options and movements, but a place only for the period of the feed (8px under the button, left edges in line) and the share menu. | SCR-1 to SCR-4, Subsite card | They open 8px under the button too, with right edges in line, so they stay on the screen. Periods are links, as recorded. Other options move the tick; the posts and comments stay as they are. «Скрыть» calls `onHide`. |
| G-11 | The answers behind «30 ответов» and similar buttons on SCR-2, and what «Показать полностью», «Показать ещё» and the arrows of the posts load. | SCR-1 to SCR-4, Post card, News widget | The buttons call a function and add nothing. `CommentTree` opens and closes answers that it has. |
| G-12 | The comparison of keyboard and focus behaviour with the live site (BEH-2), which the studio lead records in the inventory. | All interactive components | Keyboard behaviour follows the recorded markup. `docs/A11Y-GAPS.md` lists what is missing from it. |
| G-13 | States the recorder couldn't reach, listed in `baseline/gaps.json`: the header with unread notifications, focus on Checkbox, the other modals with steps, and the search results page. | Those states | Not built. |
| G-14 | What the button with three dots in the notifications opens. | Header (CMP-20) | The button is there and opens nothing. |

## Closed by the baseline of checks-v2

| ID | Was missing | Recorded now |
|---|---|---|
| G-1 | 36 of the 54 Roboto files | All 54. The package declares all of them. |
| G-2 | The width at which the site's script changes two heights | 925 px (`inlineChangesAt` in `tokens.json`), as assumed |
| G-6 | How a modal closes other than by its cross | A click outside closes it. Esc doesn't: the package had this wrong. |
| G-7 | How a reader unsubscribes | «Отписаться» in the menu of the last button |
| G-8 | Several reactions per reader, and a count of 0 | One reaction per reader. One that falls to 0 disappears. The package had both wrong. |
| G-9 | The button for a yearly Plus subscription | «Купить за 1299 ₽ в год», as assumed |
| G-10 | How long scroll bars stay | 1118 to 1122 ms after the last move. The package had 1300. |
