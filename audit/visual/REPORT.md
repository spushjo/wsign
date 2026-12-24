# Visual comparison: does the build look and move like dtf.ru?

Photographed 2026-12-24 in two sets, `classic` theme (the only one in scope), light and dark, device scale 2, ads blocked, Chromium 161.0.8219.4. Both sides of a pair always come from the same browser.

- **Set 1:** signed out, at rest or hovered. Pairs in `pairs/`.
- **Set 2:** signed-in parts, pressed states and motion. Pairs in `pairs-2/`. Signed in with the project's test account (SPEC.md B-2).

## Control scores

| | Set 1 | Set 2 | Limit |
|---|---|---|---|
| Planted changes found | **10 of 10** | **10 of 10** | at least 8 |
| Identical pairs recognised | **10 of 10** | **10 of 10** | at least 8 |

**The scores pass, but neither review was fully blind.**

- **Set 1:** both reviewers had received the full brief, control pairs included. I set the first review aside and repeated it with new photographs and a new reviewer, who had it too.
- **Set 2:** the reviewer reported knowing nothing about the control pairs, the sides or the expected number of differences. It had received the project's `CLAUDE.md`, and guessed that the pairs compare a site with a rebuild.
- **All reviewers compared pixels by script** and looked closely only at pairs that differed. The scores show that differences get found, not what a person would notice.

For a truly blind result, give a pairs folder and the reviewer instructions to a person, or to a new session opened in an empty folder.

## Result

**At rest and while pressed, the build looks like the site, apart from the editor's title line, a link colour and a scrollbar. In motion it does not: six movements are missing or wrong** (4 to 8 and 10 below).

| Real pairs | Compared | Look the same | Differ |
|---|---|---|---|
| Set 1: signed out | 60 | 58 | 2 |
| Set 2: signed-in parts, at rest or hovered | 22 | 20 | 2 |
| Set 2: pressed, after the ripple has ended | 16 | 16 | 0 |
| Set 2: pressed, 150 ms into the ripple | 5 | 0 | 5 |
| Set 2: other motion, stopped at one moment | 17 | 10 | 7 |
| **Total** | **120** | **104** | **16** |

"Look the same" means the reviewer said so. Of the 46 such pairs in set 2, 35 are pixel-identical. The other 11 differ in faint edge pixels.

`reports/verify.json` reports none of the differences below. Its only failures are the 28 false alarms on Modal.

## Differences

| # | Set, pairs | ID | What differs | Live | Build | Verdict |
|---|---|---|---|---|---|---|
| 1 | 1: 040 | CMP-19 | Colour of a link in a blog description, light | `rgb(11, 93, 215)` | `rgb(0, 0, 0)` | **Confirmed, build error** |
| 2 | 1: 077; 2: 077 | CMP-11 | Plus modal: scrollbar while the pointer is elsewhere | hidden | visible | **Confirmed, capture error.** No. 2 in the numbers audit |
| 3 | 1: 077; 2: 077 | CMP-11 | Plus modal: diamond | moves | still | **Confirmed.** Question for the client approver |
| 4 | 2: 015, 033, 034, 047, 049, 059, 060 | CMP-15, 20, 21, 22, SCR-1 | Size of the ripple when pressed | twice the element's longer side | twice the distance to its farthest corner | **Confirmed, build error.** Known for reactions, new for the rest |
| 5 | 2: 033, 047 | CMP-22 | Tab bar when pressed | bar and icon bounce, `0.3s` | neither moves | **Confirmed, build error.** No. 4 in the numbers audit |
| 6 | 2: 004 | CMP-10, CMP-20 | Menus closing | fade and shrink to `scale(0.96)`, `0.15s` | gone at once | **Confirmed, new** |
| 7 | 2: 058, 065 | CMP-21 | Sidebar section folding and unfolding | list slides 6 px and fades, `0.18s` | list appears or goes at once | **Confirmed, new** |
| 8 | 2: 025 | SCR-6 | Editor window opening | grows from `scale(0.9)`, `0.15s` | stays in place; only the backdrop fades | **Confirmed, build error, new** |
| 9 | 2: 029, 037 | SCR-6 | Editor title line, light | `rgb(128, 128, 128)`; 5 px lower at 1440 px | `rgb(89, 89, 89)` | **Confirmed, build error.** No. 6 in the numbers audit |
| 10 | no pair | CMP-10 | Menu option when chosen | shrinks to `scale(0.98)` and back, `0.14s` | nothing moves | **Measured only, new** |

1. **Link colour.** The site has the rule `.subsite-card__description a{color:var(--theme-color-accent)}`; the build has none. In dark it is `rgb(65, 138, 244)` live and `rgb(201, 204, 207)` in the build. The rule covers every subsite card.
2. **Scrollbar.** On the site it appears only while the pointer is over the modal. The baseline recorded that state as the resting one.
3. **Diamond.** The site animates it with a script (Lottie). VIS-4 names transitions and keyframes, not script animations.
4. **Ripple.** Duration, easing, colour and keyframes match. Only the size is wrong, in the one file all of them share (`lib/ripple.ts`):

   | Pressed in the middle | Live diameter | Build diameter |
   |---|---|---|
   | Sidebar item | 404 px | 208 px |
   | Tab bar item | 120 px | 82 px |
   | Header back button | 84 px | 59 px |
   | Sort button, 768 px | 64 px | 45 px |
   | Add a reaction | 60 px | 42 px |

5. **Tab bar.** The live bounce starts when the pointer goes down. The build has only an icon bounce, and starts it on click.
6. **Menus closing.** Measured on notifications, the account menu, and the day and sort menus. Opening matches exactly: 40 ms in, both sides have opacity 0.718 and scale 0.989.
7. **Sidebar sections.** Live `max-height`, `opacity` and `transform` run on `cubic-bezier(0.22, 1, 0.36, 1)`. The arrow's own `0.25s` change matches.
8. **Editor opening.** The build's window asks for `dtf-modal-enter` (`dtf-modal-slide` at 390 px), but on this screen those keyframes don't exist, so nothing runs. They are in `modal.css`, which the editor doesn't load. A page that also loads Modal would hide the fault.
9. **Editor title line.** In dark the colours are equal, and the 390 px dark pair looks the same.
10. **Menu option.** Seen while choosing "copy link" in the share menu.

### Motion that matches

Modal opening on a wide screen and on a phone, modal steps forward and back (every layer and keyframe equal), menus opening, search opening, the skeleton, the loading button, the shining note in the sidebar and the bookmark splash. Closing a modal, the search or the editor has no animation on either side.

### Seen on the way, not visual

- **Esc.** On the site the notifications, account and share menus stay open after Esc. In the build, notifications and the account menu close. I pressed Esc with the pointer on the page and nothing focused inside the menu.
- **Day and sort menus on SCR-1.** In the build the arrow or ripple reacts, but no menu opens, because the screen gives the button no options.
- **Alert.** On the site it slides in by 30 px and fades in over `0.5s`. That motion belongs to the site's list of alerts, which the build doesn't have. CMP-12 says "appears and dismisses", so whether it is in scope is a question for the client approver.

### Reported and refuted

| Pair | Report | What I measured |
|---|---|---|
| Set 2: 037 | Corners of the editor window slightly different | Radius `28.656px`, `superellipse(1.3)`, shadow and size are equal |
| Set 2: 053, 054 | Outline of the open menus 1 or 2 levels different | Shadow, radius and background are equal. It is rounding |
| Set 1, first review: 071, 066, 031, 063 | Subtitle 4 px off, white corners, stray pixels at an edge | Faults in my setup, gone in the second round |

## How the pairs were made

- **60 real and 20 control pairs per set.** Set 1: 50 single components and 10 screen regions, all 22 components in light and dark. Set 2: 22 signed-in, 21 pressed and 17 motion pairs, 31 light and 29 dark.
- **Live side.** Elements the site itself rendered, or, for variants that no page shows, the site's own markup and CSS drawn on the live page.
- **Same text, same place.** Live text and pictures were put into the build's story, which was set on the backdrop, position and width of the live element. A wrong outer width or background would therefore not show in the single components.
- **Pressed.** A real mouse button was held down on both sides, and let go outside the element so that nothing was clicked.
- **Motion.** Both sides were stopped at the same millisecond. For the modal, search, sort menu, bookmark and editor I restarted the element's own animation. For the rest I performed the action itself. `motion.mjs` separately recorded what really runs after each action.
- **Control pairs.** 10 with the live site photographed twice, and 10 with a small change. In set 2 those are padding (2), font weight (2), a different grey (2), a different corner (2), and motion stopped 15 or 60 ms later (2).
- **Set 2 was photographed several times.** The first tries had faults of mine, such as a mouse button left held down in the build. Every affected pair was made again before the review.

### The test account

- **Nothing was changed on it.** Every request that writes was stopped, except the token refresh that keeps the session alive.
- **States it isn't in:** bookmarked and subscribed were drawn by changing the site's answer inside the browser.
- **One slip.** My first probe pressed "maximise" in the editor, and the site remembered that in the saved session file. I removed the setting, and the site has since written its default (`false`). No other setting was touched.
- **`pairs-2/` shows the account's name, number and avatar.** By REF-8 the studio lead confirms that captures show only demo data, so ask them before committing that folder.

## Not covered

- **Other pressed variants.** 16 of the 78 pressed stories were photographed after the ripple. The other 62 were not compared with the live site here, and the numbers audit measured only 6 pressed stories. The project's own checks compare pressed stories with the baseline, not with the live site.
- **Every movement in both modes and at every width.** Most were photographed once.
- **The bell shaking after subscribing,** which needs a real subscription, and how an alert leaves.
- **Unread notifications.** The account has none.
- **Hidden on both sides:** the gift icon in post cards, and the avatar while the account menu moves, because it loads again each time.
- **Hidden on the live side only:** the cookie notice, the header advertisement, the green dot of a user who is online, the dots for new posts, and the pop-up that hovering a reaction opens.
- **The lower part of the Plus modal,** where a badge changes by itself.

## Files

| File | What it is |
|---|---|
| `pairs/`, `verdicts.csv` | Set 1 and its second reviewer's verdicts, saved by me unchanged because that reviewer could not write files |
| `pairs-2/`, `verdicts-2.csv` | Set 2 and its reviewer's verdicts |
| `measured.json`, `measured-2.json`, `measured-motion.json` | The values behind the tables above |
| `specs.mjs`, `specs-2.mjs`, `prepare.mjs`, `lib.mjs`, `signed.mjs` | What was photographed, and the scripts that did it. `prepare.mjs` was extended for set 2; set 1 was not made again with it |
| `motion.mjs`, `measure-motion.mjs` | Records and compares every animation that an action starts |
| `diff.mjs`, `score.mjs`, `measure.mjs`, `measure-2.mjs` | Pixel counts, scoring, computed values |

The answer keys are outside the project, in `C:\Users\user\AppData\Local\wsign-visual\`. SHA-256: set 1 `7bd9e7dc…`, set 2 `79a920a5…`.

Nothing in the build, the baseline or the checks was changed.
