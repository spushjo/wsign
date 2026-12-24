# Observations

Oddities of the original, reproduced as they are. Contrast is the WCAG 2 ratio of the recorded colours; normal text needs 4.5 for AA.

## Weak contrast

| Text | Background | Light | Dark |
|---|---|---|---|
| `theme-color-text-tertiary` | `theme-color-background-content` | 3.95 | 5.64 |
| `theme-color-text-tertiary` | `theme-color-background` | 3.53 | 6.49 |
| `theme-color-on-fill` | `theme-color-accent` | 5.90 | 3.41 |
| `theme-color-on-fill` | `theme-color-positive` | 2.84 | 3.37 |
| `theme-color-on-negative` | `theme-color-negative` | 4.04 | 4.77 |
| `theme-color-text-primary` | `theme-color-field-background-error` | 18.47 | 1.42 |

These are pairs of tokens. The pairs that Button uses are listed in `docs/A11Y-GAPS.md`.

## Tokens

- `theme-color-field-background-error` is the same light pink (`#FFECED`) in both modes, hence the 1.42 above.
- The two layers are not strict on the site. Many theme tokens hold a colour of their own (`theme-color-accent` is `#0B5DD7`) instead of pointing to a raw value. Some point to another theme token.
- `theme-color-text-secondary` and `theme-color-text-tertiary` are the same colour in dark (`gray-69`) and different in light.
- `theme-color-button-glass-hover` and `-pressed` have the same value, so pressing changes nothing. In dark, the same goes for `theme-color-button-minimal-hover` and `-pressed`.
- The transparent button's hover and pressed tokens are translucent black in both modes, so they are hard to see in dark.
- The raw layer has a second, older set: `color-active`, `color-bg-hover`, `color-text-second` and others. They don't change in dark. `color-active` (`#4684D9`) is close to `theme-color-accent` but not equal.
- `layout-header-height` is 60px in the stylesheet from 640 px up, but the site's script sets it to 102px at 768 px. The script wins.

## Icons

- `*_static` and `category_*` icons, some brand icons (`vk`, `steam`) and some status icons (`circle_tick`) have fixed colours. They don't follow the text colour or the mode.
- `stop_filled` is white, so it can't be seen on a white background.

## Button

- `circle` changes nothing while `rounded` is on, which is the default: `rounded` sets the radius last.
- Overlay looks the same in all four sizes: 26px high with 13px text.
- Size s has 1px of extra padding at the bottom, so its label sits slightly above the middle. Overlay is the exception.
- Secondary keeps its colour on hover and when pressed. Only the shadow changes.
- Fancy loses its background colour on hover and when pressed. It can't be seen, because the gradient covers it.
- Transparent and translucent have a pressed colour only under a pointer that can hover. On a touch screen, translucent loses its background while pressed.
- On the site, translucent, glass and overlay take their white from the raw `color-white`. Ours use `theme-color-on-fill`, which is the same white in both modes, so that components use theme tokens only.
- These values have no token on the site and are written out in `button.css`: overlay's border and pressed colours, glass's inner highlight and 24px blur, and all sizes, paddings and radii.

## Other components

- Search field: `theme-color-search-field-border` is `none` in light. `none` isn't a colour, so the whole border declaration is dropped in that mode.
- Modal with steps: after the browser's Back, the back button still shows on the first step. After the modal's own back button it doesn't. An address opened directly on the second step shows no back button at all.
- Scroll area: the recording has the thumb at the top even where the content is scrolled. The site ties the thumb to the scrolling with an animation, and the recorder ended all animations before it measured. Ours is built so that ending the animation also returns the thumb to rest. In normal use it follows the scrolling.
- Menus and modals stay open when Esc is pressed. Only a click elsewhere closes them. The search does close on Esc.
- A menu moves as it closes, but a modal is gone at once.
- The site draws the eyes icon in the tab bar at 24px and the others at 28px.
- The tab bar marks nothing as active on a post or a topic page (SCR-2 and SCR-3).
- The title of the statistics modal says 47K at one width and 48K at another, and other counters differ too. The site was opened anew for each width. Our stories choose the content by the width of the window when they open.
