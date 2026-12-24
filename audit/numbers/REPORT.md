# Audit: does the build match dtf.ru?

Measured 2026-12-24, signed out and then signed in with the project's test account, ads blocked, Chromium 161.0.8219.4 on Windows, against the live site.

## Verdict

**Nearly, but not fully.** In the classic theme every token matches, and 444 of the 470 combinations measured match the live site. The other 26 differ, from six causes. Signed in, everything measured matches except the post editor: its title line and the cursor on its back button.

The checks miss all six. Their only failures, 28 on Modal, are false alarms: there the build matches the site and the baseline is wrong.

| | Compared | Equal | Different | Not measurable |
|---|---|---|---|---|
| Classic tokens: 118 names × light, dark, auto with a light system, auto with a dark system | 472 | 472 | 0 | 0 |
| Signed out: component defaults, classic light and dark | 326 | 316 | 10 | 10 |
| Signed out: random combinations | 40 | 36 | 4 | 0 |
| Signed-in parts, four classic modes | 104 | 92 | 12 | 0 |
| **Components and signed-in parts, total** | **470** | **444** | **26** | **10** |
| Tokens of the nine other themes (outside the scope of `SPEC.md`) | 4,248 | 2,748 | 1,500 | 0 |

26 of the 36 combinations that could not be measured signed out are now covered by the signed-in row.

By cause: 3 capture errors, 3 check holes, 0 site changes. The only build errors are the nine themes that `SPEC.md` leaves out.

## Differences

One row per cause and property. `differences.csv` (signed out) and `differences-signed-in.csv` have every single value, one line per combination.

| # | ID | Component | Variant | State | Theme | Element and property | Live | Build | Label |
|---|---|---|---|---|---|---|---|---|---|
| 1 | CMP-12 | Alert | success-with-button, error, warning | default | classic light, dark | root, `margin-bottom` | `24px` | `0px` | capture error |
| 2 | CMP-11 | Modal | steps-first | open | classic light, dark | vertical scrollbar at rest, `opacity` | `0` | `1` | capture error |
| 2 | CMP-11 | Modal | steps-first | open | classic light, dark | vertical scrollbar at rest, `visibility` | `hidden` | `visible` | capture error |
| 3 | CMP-21 | Sidebar navigation | signed-out-sections-expanded | default | classic light, dark, auto (dark system) | apps block, its text, and the terms line | present | missing | capture error |
| 4 | CMP-22 | Tab bar, 390 px | active-item | item-pressed | classic dark | bar, `animation` | `tabbar-bounce`, `0.3s`, `cubic-bezier(.48,-.27,.43,1.15)` | `none` | check hole |
| 4 | CMP-22 | Tab bar, 390 px | active-item | item-pressed | classic dark | pressed icon, `animation` | `tabbar-icon-bounce`, `0.3s`, `cubic-bezier(.72,-.22,.23,.78)` | `none` | check hole |
| 5 | CMP-15 | ReactionItem | with-count, with-count-selected | pressed | classic auto (dark system), auto (light system) | ripple diameter, on a 400 × 30 px reaction pressed in the middle | 800 px | 401 px | check hole |
| 6 | SCR-6 | Post editor, 1440 px | empty | just opened | classic, all four modes | title line, distance from the top of the window | 91 px | 86 px | check hole |
| 6 | SCR-6 | Post editor, 390, 768 and 1440 px | empty | just opened | classic light, auto (light system) | placeholder "Заголовок", `color` | `rgb(128, 128, 128)` | `rgb(89, 89, 89)` | check hole |
| 6 | SCR-6 | Post editor, 768 and 1440 px | empty | just opened | classic, all four modes | title line, width for text | 569 px | 600 px | check hole |
| 6 | SCR-6 | Post editor, 390 px | empty | just opened | classic, all four modes | title line, width for text | 327 px | 358 px | check hole |
| 6 | SCR-6 | Post editor, 390 and 768 px | empty | just opened | classic, all four modes | back button, `cursor` | `auto` | `pointer` | check hole |

### Evidence

1. **Alert.** On the site, alerts sit in a list whose rule is `.alerts-container__list>*{margin-bottom:24px}`. The baseline took the plain success alert from the site and has 24 px. It built the other three outside that list and has 0. The build copies both.
2. **Modal scrollbar.** The live scrollbar shows only while the pointer is over the modal. It was hidden at rest, visible with the pointer over it, and hidden again after the pointer left. The baseline recorded the visible state as the resting one.
3. **Expanded sidebar.** All four live sections start open. In this recording the last one, "DTF", is closed (`aria-expanded="false"`), so the links, apps block and terms line inside it are gone. The live menu grows from 27 to 85 items through "Показать все", and no story shows that.
4. **Tab bar press.** The live bounce starts when the pointer goes down and ends about 300 ms later. In the build nothing moves, in the story or on SCR-1. The build has an icon bounce, but starts it on click, and has no bounce for the bar. The recording has no animation here either, so the checks pass.
5. **Reaction ripple.** The site makes the ripple twice the element's longer side. A real 67 × 30 px reaction on the live feed gave 134 px. The build uses twice the distance to the farthest corner, which would give about 73 px there. The recording has no ripple, so the checks pass. The build's tab bar and other ripple elements share this code, but I measured only reactions.
6. **Editor title line.** The site gives this line 11 px above it on a wide screen, uses the tertiary text colour for the placeholder, and keeps 31 px free on the right. The build has 6 px, the secondary text colour and no free space, so a long title wraps later than on the site. In dark both colour tokens have the same value, so nothing shows there. The baseline recorded the site's values correctly. The build is wrong, and the checks don't look: see the comparison with `verify.json` below. The other 1,600 value differences in the editor change nothing visible in the empty editor, for example `word-break` inherited from the page. They are marked `effect: no` in `differences-signed-in.csv`.

### The nine other themes

The build defines only `classic`, as `SPEC.md` section 1 says, so `data-theme` has no effect on its tokens. All 1,500 values are in `token-differences.csv`, with ID TOK-2 and the label "build error (theme outside SPEC scope)". They don't affect the verdict.

| contrast | gta | games | dtf | cinema | kojima | music | new-year | tarantino |
|---|---|---|---|---|---|---|---|---|
| 16 | 202 | 210 | 46 | 210 | 170 | 212 | 216 | 218 |

Each number is out of 472.

## Has the site changed since the capture?

No sign of it. Signed out and signed in together, the live site loaded seven of its own CSS files. All seven names are in `baseline/manifest.json`, including `index-DQoYc7NG.css`, which it records as the site build, and their contents are identical to the copies in `baseline/css/`. Nothing is labelled "site changed".

## Comparison with reports/verify.json

- **Missed:** all six causes above. For 1 to 3 the baseline itself is wrong and the build copies it. For 4 and 5 the build is wrong, and neither the recording nor the checks look at what happens during a press. For 6 the build is wrong and the baseline is right, but all 150 screen checks pass: they allow 2% of the pixels to differ (PIX-1) and compare positions only for library components, not for the editor's own parts.
- **False alarms:** all 28 failures concern `animation-name` on the modal window. The baseline says `modal-enter` has no keyframes. On the live site the window runs `modal-enter`, from `opacity: 0; transform: scale(0.9)` to `opacity: 1; transform: none`. The build's keyframes are the same. This is a capture error, not a difference from the site, so it isn't in the counts.

## Not measurable

10 combinations: five default stories, in light and dark.

| Reason | Stories |
|---|---|
| Shown only at `?comment=` addresses, which robots.txt disallows | `comment--highlighted-default` |
| Not found on the pages visited | `comment--removed-default`, `select--default-open`, `field--on-site-store-empty` |
| Needs an earlier search by the same visitor | `search--open-recent-default` |

Signed in, these could not be checked:

- **Unread notifications:** the test account has none.
- **The dot on the "Свежее" tab:** it follows new posts and came and went during the audit, so the widths it changes are not compared.

Parts missing from the live examples: the badge of an author without a subsite, the app icon of a comment author, the preview layer of the 28 px avatar, and the rating of a subsite preview. The only matching text-only post was age-restricted, and the site clamps those, so six size and overflow properties of its body are not compared.

## Method and limits

- **Two ways to compare.** 265 combinations use the site's own markup and class names, written from its scripts and rendered on the live page with the story's text. Every element, `::before`, `::after`, `::placeholder` and box is compared. The other 101 use real elements on the live page, compared by named parts (1,406 parts). That can miss an extra or missing element that isn't a named part.
- **Left out for real elements,** because the content differs: sizes, offsets, image addresses, and 69 single values that follow the post itself: picture colours, automatic margins and the age-restriction clamp. Boxes allow 0.5 px.
- **Random set.** Seed `20261224`. Each draw picks a component, then a story, then light, dark, or auto with a light or dark system. Drawing went on until 40 were measurable, which took 46 draws. All are in `results.json`, marked `set: "random"`. Only `classic` was drawn, because the build has no other theme.
- **Not covered:** pixels, the five screens as a whole, 390 and 768 px except for the signed-in parts listed below and the signed-out tab bar at 390 px, and behaviour other than hover, press and focus. Typing in the editor was not tried.

### Signed-in part

- **What was measured:** all 16 signed-in component stories: 15 at 1440 px, and the tab bar at 390 and 768 px, the widths that show it. Also the header and post card at 390 and 768 px, the feed tabs of SCR-4 at 390 and 768 px, and the editor of SCR-6 at all three widths. Each in light, dark, and auto with a light and a dark system. That makes 104 combinations, with no sampling and so no seed.
- **The account was not changed.** The script let through only reads and the token refresh that keeps the session alive. Every other request was stopped; the only ones the site tried were visit and advertising counters. Each page load replaces the session's token, so the new one was saved to the git-ignored `capture/.auth/session.json`, where the project keeps it. No session data is in the audit files.
- **Bookmarked and subscribed:** the account has no bookmark on the measured post and doesn't follow `/games`. The script changed those flags in the site's answer inside the browser, and the site's own code then drew the state.
- **How it was compared:** real elements by named parts, 2,400 in all. The menus, notifications, promo-code step, tab bar, feed tabs and editor show the same content on both sides, so their sizes and positions are compared too. For the header, sidebar, post cards and topic page they are not.
- **Left out:** 136 single values that follow the post or the dot, or a transition that lasts 0 s on both sides.
- **Files:** `results-signed-in.json` (raw values of both sides, SHA-256 `2c172b43…`), `compared-signed-in.json`, `differences-signed-in.csv`, and the scripts `session.mjs` and `signed-*.mjs`.
- **Not independent of the baseline:** I had already seen the baseline and `verify.json` before this part. I also measured some pages again after comparing, to fix faults in my script: wrong pairs of elements, a feed card unlike the story's, and a picture that had not loaded. The earlier signed-in runs were not kept.

**Deviation from your order.** The first complete results were saved before I opened the baseline (`results-run1.json`, SHA-256 `3fbd4527…`). Comparing them exposed faults in my own script: on the build side it looked up most parts of composite components with the wrong selectors, and some live markup was incomplete. I fixed those and measured again after I had seen the baseline and `verify.json`. The stories and random draws stayed the same. `results.json` holds the final values (SHA-256 `8a0f8d3c…`).
