# Accessibility gaps

Gaps of the site that the design system copies (A11Y-1). They are reported, not fixed.

Not done yet: BEH-2, the studio lead's comparison of keyboard and focus behaviour with the live site. The keyboard gaps below come from the recorded markup and from our components.

## Found by axe

axe-core 4.14.1 on every component story in light and dark. Contrast of text over pictures and gradients can't be measured this way.

<!-- axe: written by npm run test:a11y -->
| Component | axe rule | Impact | What it says | Where | Stories |
|---|---|---|---|---|---|
| CMP-01 Button | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 1.11 (light) | `.dtf-button`, `.dtf-button__label` | 128 |
| CMP-01 Button | button-name | critical | Buttons must have discernible text | `.dtf-button` | 14 |
| CMP-02 IconButton | button-name | critical | Buttons must have discernible text | `.dtf-icon-button` | 43 |
| CMP-03 LinkButton | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 2.17 (light) | `.dtf-link-button` | 3 |
| CMP-04 Field | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 2.53 (light) | `.dtf-field__message` | 8 |
| CMP-05 Textarea | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 3.61 (light) | `.dtf-field__message` | 1 |
| CMP-06 Select | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 1.81 (light) | `.dtf-select__placeholder` | 1 |
| CMP-07 Checkbox | none | | | | |
| CMP-08 Radio | none | | | | |
| CMP-10 Popover menu | none | | | | |
| CMP-11 Modal | button-name | critical | Buttons must have discernible text | `.dtf-round-button`, `.dtf-modal__back`, `.dtf-modal__close` | 5 |
| CMP-11 Modal | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 3.4 (dark) | `.dtf-plan__full`, `.dtf-plan__profit`, `.dtf-button` | 1 |
| CMP-11 Modal | image-alt | critical | Images must have alternative text | `img`, `.dtf-plus-feature__new` | 1 |
| CMP-12 Alert | button-name | critical | Buttons must have discernible text | `.dtf-round-button` | 4 |
| CMP-13 Skeleton | none | | | | |
| CMP-14 Avatar and Author | image-alt | critical | Images must have alternative text | `img[src$="aeec61d29083dfda.png"]`, `img[src="/demo/c2b79194209db997.png"]`, `img[width="18"]` | 6 |
| CMP-14 Avatar and Author | link-name | serious | Links must have discernible text | `.dtf-author__avatar`, `.dtf-author__sticker`, `.dtf-author__app` | 8 |
| CMP-15 ReactionItem | image-alt | critical | Images must have alternative text | `img` | 8 |
| CMP-16 Post card | button-name | critical | Buttons must have discernible text | `.dtf-footer-button`, `.dtf-post-footer__item.dtf-footer-button`, `.dtf-icon-button` | 8 |
| CMP-16 Post card | image-alt | critical | Images must have alternative text | `img[src$="aeec61d29083dfda.png"]`, `img[src="/demo/c2b79194209db997.png"]`, `img`, `img[width="18"]` | 8 |
| CMP-16 Post card | link-name | serious | Links must have discernible text | `.dtf-author__avatar`, `.dtf-author__sticker` | 8 |
| CMP-17 News widget | none | | | | |
| CMP-18 Comment | button-name | critical | Buttons must have discernible text | `.dtf-icon-button` | 8 |
| CMP-18 Comment | image-alt | critical | Images must have alternative text | `img[width="18"]`, `img[width="20"][height="20"]`, `img` | 7 |
| CMP-18 Comment | link-name | serious | Links must have discernible text | `.dtf-author__avatar`, `.dtf-author__app` | 7 |
| CMP-19 Subsite card | button-name | critical | Buttons must have discernible text | `.dtf-button_minimal`, `.dtf-button.dtf-button_m.dtf-button_minimal`, `.dtf-subsite__bell`, `.dtf-button_icon-only.dtf-button_minimal.dtf-button` and 1 more | 7 |
| CMP-19 Subsite card | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 2.83 (light) | `.dtf-button_primary`, `.dtf-subsite__rating` | 5 |
| CMP-19 Subsite card | image-alt | critical | Images must have alternative text | `img[src$="aeec61d29083dfda.png"]`, `img[src="/demo/c2b79194209db997.png"]`, `img[src="/demo/6e1130fb667c10cb.png"]`, `img[src="/demo/8461992b4742f96e.png"]` | 3 |
| CMP-19 Subsite card | link-in-text-block | serious | Links must be distinguishable without relying on color. Lowest ratio 2.11 (dark) | `.dtf-rich-link` | 2 |
| CMP-20 Header | button-name | critical | Buttons must have discernible text | `.dtf-search-button`, `.dtf-button_transparent`, `.dtf-bell__button`, `.dtf-icon-button` | 13 |
| CMP-20 Header | color-contrast | serious | Elements must meet minimum color contrast ratio thresholds. Lowest ratio 3.4 (dark) | `.dtf-button_primary` | 7 |
| CMP-20 Header | link-name | serious | Links must have discernible text | `.dtf-header__logo`, `.dtf-user-card__link` | 14 |
| CMP-20 Header | image-alt | critical | Images must have alternative text | `img` | 2 |
| CMP-21 Sidebar navigation | link-name | serious | Links must have discernible text | `.dtf-nav-apps__code-link`, `.dtf-nav-apps__store[rel="noopener noreferrer"][target="_blank"]` | 3 |
| CMP-22 Tab bar | link-name | serious | Links must have discernible text | `a[href="/"]`, `a[href$="discovery"]`, `a[href$="clips"]`, `a[href$="notifications"]` and 3 more | 4 |
| CMP-23 Search | button-name | critical | Buttons must have discernible text | `.dtf-search-button` | 3 |
| CMP-23 Search | image-alt | critical | Images must have alternative text | `img[src$="42fb206e46acaaba.png"]`, `img[src$="b3b80e234efe68a3.png"]`, `img[src="/demo/7b71b63073133da7.png"]` | 3 |
<!-- /axe -->

## Button in detail

| Component | Gap | Detail |
|---|---|---|
| CMP-01 Button | Label contrast below 4.5:1 | Lowest ratio at rest: positive 2.84 light and 3.37 dark; primary 3.41 dark; negative 4.04 light; fancy 3.95 in both modes, at the lighter end of its gradient; subtle 4.44 dark |
| CMP-01 Button | Label contrast on hover | primary 3.28 dark; positive 3.20 light and 3.81 dark |
| CMP-01 Button | Icon-only buttons have no name of their own | The recorded markup has no `aria-label`. Whoever uses the component has to pass one |
| CMP-01 Button | Loading isn't announced and doesn't stop the keyboard | The recorded markup has no `aria-busy` or `disabled`; only the pointer is blocked. In our component Enter still clicks |
| CMP-01 Button | Focus has no style of its own | Only the browser's default 1px outline |

## Keyboard and focus

| Component | Gap | Detail |
|---|---|---|
| CMP-06 Select | Can't be used with the keyboard | It takes focus, but Enter, Space and the arrow keys do nothing. The recorded markup has no `role` or `aria-expanded` |
| CMP-07 Checkbox | Can't take focus | The input is `visibility: hidden`, so Tab skips it (`baseline/gaps.json`) |
| CMP-10 Popover menu | No menu semantics | Items have `tabindex="-1"`, so Tab skips them. Opening a menu doesn't move focus into it. Esc doesn't close it, nor the menus of CMP-19 and CMP-20 |
| CMP-11 Modal | Doesn't hold focus | The recorded markup has no `role="dialog"`. Focus stays on the page behind, and Tab leaves the window. Esc doesn't close it |
| CMP-12 Alert | Isn't announced | The recorded markup has no `role="alert"` or live region |
| CMP-15 ReactionItem | Mouse only | Reactions are `div` elements with a click handler |
| CMP-18 Comment | The line that closes a branch is mouse only | The button under the comment does the same and works with the keyboard |
| CMP-20 Header | The account menu opens with the mouse only | It is a `div` with a click handler |
| CMP-22 Tab bar | Links have no name | They hold only an icon |
| CMP-23 Search | The cross is mouse only | It is an `svg` with a click handler. Esc closes the whole panel |
