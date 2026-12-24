# Gaps in the baseline

Values the design system needs that `baseline/` doesn't have. Nothing here was estimated from a screenshot.

| ID | Missing | Where it matters | What the package does |
|---|---|---|---|
| G-1 | Roboto files for `cyrillic-ext`, `greek`, `greek-ext`, `math` and `vietnamese` (all styles), and for `latin-ext` and `symbols` in italic. `baseline/fonts/index.json` lists them with `"file": null`. | Text with those characters, such as `₴` (U+20B4), falls back to another font. On the site it is Roboto. | Declares only the 18 faces that have a file. |
| G-2 | The width at which the site's script changes `layout-header-height` and `layout-tabbar-height` on `<html>`. `tokens.json` (`inlineOnHtml`) has 390, 768 and 1440 px only: 102px and 50px at the first two, 60px and 0px at the last. | Widths from 769 to 1439 px. | Changes both at 925 px. For `layout-tabbar-height` that is the site's own rule. For `layout-header-height` it is an assumption. |
| G-3 | `--rgxy`, which `theme-gradient-marketplace-banner-blue` and `-orange` use. Only the store page defines it. | Both tokens resolve to nothing, as in the baseline. | Keeps both as the site writes them and leaves `--rgxy` undefined. |
| G-4 | Button with an icon, pinned icon, icon only, circle, loading, truncated or not rounded in any type but primary, or in any state but default. `circle` without `rounded` was not recorded either. | Those combinations. | They work, and follow the same rules in the site's stylesheet. No check compares them. |
| G-5 | What an item of the menus on the screens is: the date over the feed («23 декабря»), the sorting icon and «Популярные» over the comments. Their closed state was recorded, not their lists. | SCR-1 to SCR-4 and SCR-6 | The buttons are there, but they open nothing. `Dropdown` shows a list as soon as it is given options. |
| G-6 | How a modal closes on the site other than by its cross. `baseline/motion/modal-steps` records only the cross. | Modal (CMP-11) | Esc and a click on the dark area close it too. That is an assumption. |
| G-7 | How a reader unsubscribes from a topic. The recording has both states, but not the way back. | Subsite card (CMP-19) | «Подписаться» turns into the bell. Going back works only from code, with `subscribed={false}`. |
| G-8 | Whether a reader can leave several reactions on one post, and what happens to a reaction whose count falls to 0. | ReactionItem (CMP-15) | Each reaction toggles on its own. One that falls to 0 stays and shows 0. |
| G-9 | What the button for a yearly Plus subscription says. The recording shows only the monthly one. | Modal, first step | The button says «Купить за 1299 ₽ в год». The price is recorded, but the wording is assumed. |
| G-10 | How long the bars of a scroll area stay after the pointer stops. | Sidebar navigation, Modal | They fade after 1.3 s, which is an assumption. |
| G-11 | The answers behind «30 ответов» and similar buttons on SCR-2, and what «Показать полностью», «Показать ещё» and the arrows of the posts load. | SCR-1 to SCR-4, Post card, News widget | The buttons call a function and add nothing. `CommentTree` opens and closes answers that it has. |
| G-12 | The comparison of keyboard and focus behaviour with the live site (BEH-2), which the studio lead records in the inventory. | All interactive components | Keyboard behaviour follows the recorded markup. `docs/A11Y-GAPS.md` lists what is missing from it. |
| G-13 | States the recorder couldn't reach, listed in `baseline/gaps.json`: the header with unread notifications, focus on Checkbox, the other modals with steps, and the search results page. | Those states | Not built. |
