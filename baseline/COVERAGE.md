# Baseline coverage

Built by `capture/coverage.mjs` from the files in `baseline/`. "Site" records come from elements dtf.ru rendered; "probe" records from elements built with its own classes and markup.

| Component | Minimum met | Variants | Records (site / probe) | States captured | Missing, and why |
|---|---|---|---|---|---|
| CMP-01 Button | 1/1 | 76 | 268 (0 / 268) | default, disabled, focus, hover, pressed | Nothing |
| CMP-02 IconButton | 1/1 | 9 | 43 (3 / 40) | default, disabled, focus, hover, pressed | Nothing |
| CMP-03 LinkButton | 1/1 | 13 | 63 (3 / 60) | default, disabled, focus, hover, pressed | **large**: The script accepts size "large" (24 px icon), but the site CSS has no link-button--large rule |
| CMP-04 Field | 5/5 | 10 | 39 (3 / 36) | disabled, disabled-filled, empty, error, filled, focus, hover, success | Nothing |
| CMP-05 Textarea | 5/5 | 1 | 7 (0 / 7) | disabled, empty, error, filled, focus, hover, with-counter | **height while typing**: Set by script; only the CSS minimum is measured |
| CMP-06 Select | 4/4 | 1 | 6 (0 / 6) | closed, disabled, hover, open, open-selected, selected | Nothing |
| CMP-07 Checkbox | 3/3 | 2 | 8 (0 / 8) | default, disabled, hover, invalid | **focus**: The input is visibility:hidden, so it cannot receive focus |
| CMP-08 Radio | 3/3 | 2 | 10 (0 / 10) | default, disabled, focus, hover, invalid | Nothing |
| CMP-09 Slider | 0/5 | 0 | 0 (0 / 0) | none | **all (minimum, middle, maximum, pressed, step marks)**: The site does not use it: none of the 126 scripts of the build of 2026-12-23 contains its markup, including the settings pages and the auth and other modals. The audio player volume bar only borrows its --theme-color-slider-step-background colour; the video player and clips have sliders of their own. Only its CSS rules remain (authored-rules.css). Building it would mean guessing the DOM |
| CMP-10 Popover menu | 3/3 | 2 | 5 (5 / 0) | item-hover, open, selected-item-hover | **with-selected-item at 768 and 390 px**: The site hides the sorting menu that shows it below 925 px |
| CMP-11 Modal | 1/1 | 1 | 2 (2 / 0) | close-hover, open | Nothing |
| CMP-12 Alert | 1/1 | 4 | 5 (2 / 3) | default, close-hover | Nothing |
| CMP-13 Skeleton | 3/3 | 3 | 3 (3 / 0) | default | Nothing |
| CMP-14 Avatar and Author | 3/3 | 7 | 11 (11 / 0) | default, name-hover | Nothing |
| CMP-15 ReactionItem | 2/2 | 5 | 11 (8 / 3) | default, hover, pressed | Nothing |
| CMP-16 Post card | 4/4 | 6 | 8 (7 / 1) | default, footer-button-hover, read-more-hover | Nothing |
| CMP-17 News widget | 1/1 | 1 | 3 (3 / 0) | default, show-more-hover, title-hover | Nothing |
| CMP-18 Comment | 4/4 | 7 | 9 (7 / 2) | default, branch-hover, expand-hover | Nothing |
| CMP-19 Subsite card | 2/2 | 4 | 5 (3 / 2) | default, subscribe-hover | Nothing |
| CMP-20 Header | 2/2 | 7 | 15 (15 / 0) | default, account-hover, bell-hover, item-hover, login-hover, open, search-hover, write-hover | **signed in, with unread notifications**: The demo account has none<br>**login, write and search hover at 768 and 390 px**: The site shows only the logo there |
| CMP-21 Sidebar navigation | 3/3 | 6 | 12 (12 / 0) | default, hover, pressed | **768 and 390 px**: The site hides the left column below 925 px |
| CMP-22 Tab bar | 2/2 | 3 | 4 (4 / 0) | default, item-pressed | Nothing |
| CMP-23 Search | 6/6 | 6 | 12 (12 / 0) | default, clear-hover, clear-recent-hover, hover, option-hover, pressed | **768 and 390 px**: The site has no quick search below 925 px; its tab bar links to /discovery instead<br>**full results page (/discovery)**: robots.txt disallows it<br>**AI search option**: The site did not offer it signed out |
| SCR-6 Post editor | 1/1 | 3 | 3 (3 / 0) | default, focus | Nothing |

Screens: 30 of 30 images (SCR-1, SCR-2, SCR-3, SCR-4, SCR-6). 
