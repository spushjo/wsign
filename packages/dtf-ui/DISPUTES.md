# Disputes

Checks that look wrong, with the evidence. The studio had D-3 and D-4 fixed in `checks/` on 24 December 2026, one line each. That is after the tag checks-v2. `baseline/` is unchanged.

| ID | Check | Effect | State |
|---|---|---|---|
| D-3 | `behaviour`, "option with the tick", in menus whose button has an arrow | 10 failures | Fixed in `checks/` |
| D-4 | `checks/verify.mjs`, the list of first failures | The run stops before it writes `reports/verify.json` | Fixed in `checks/` |
| D-5 | "`#storybook-root` stayed empty", now and then | A story fails in one run and passes in the next | Open, cause not known |
| D-1 | Keyframes of `modal-enter` missing from the recording | 28 failures under checks-v1 | Settled in checks-v2 |
| D-2 | Two addresses with a `#fragment` in `checks/fixtures/assets.json` | None | Settled in checks-v2 |

## D-3. The arrow of the button is taken for the tick

**Difference.** The same in all 10 failures:

| Screen | Widths | Expected | Actual |
|---|---|---|---|
| SCR-1, SCR-4 | 1440, light and dark | `23 декабря` | `undefined` |
| SCR-2 | 1440, 768 and 390, light and dark | `Популярные` | `undefined` |

**What is on the screen.** The tick is on the right option. This is what `window.__inView()` finds new after the click, in the order of the page:

- SCR-1: `icon chevron_up`, `23 декабря`, `icon tick`, `24 часа`, `Неделя`, `Месяц`, `Год`, `Все время`
- SCR-2: `icon chevron_up`, `Лучшие`, `Популярные`, `icon tick`, `Последние`

**Cause.** `menuAction` in `checks/lib/actions.mjs` looks for the first new entry that starts with `icon ` and takes the text before it. These two buttons change their arrow from `chevron_down` to `chevron_up` as the menu opens. The arrow comes first, there is no text before it, and the result is `undefined`.

**Evidence that the site does the same.**

- `baseline/motion/actions.json`, "feed period, menu" and "comment sorting, menu": the button's second icon goes from opacity 0 to 1 while the menu opens. `checks/fixtures/screens/SCR-1-1440.html` shows that it is `chevron_up`. The same check requires this movement of the build.
- The site's menu comes after its button in the page. Its layer (`.popover-overlay`) and the posts (`.content-list`) have the same z-index, 1. The menu covers the posts in `popover-menu/with-selected-item/open/1440.light@2x.png`, and of two equal layers the later one is on top.
- The menus of the sorting icons have no arrow. The same check passes for them, with the same list and the same tick.

**Why the self-test misses it.** The menus of `checks/selftest/behaviour.js` play the arrow's movement but don't leave the new arrow showing.

**Why the component stays as it is.** To pass, the menu would have to come before its button in the page, or the arrow would have to stay as it was.

**Fix.** `checks/lib/actions.mjs` looks for `icon tick` in place of any icon. The self-test still catches all 54 planted faults, among them "a menu with the tick on nothing".

## D-4. A failure without a value stops the run

`short()` in `checks/verify.mjs` (line 69) reads the length of `JSON.stringify(v)`. For `undefined` that is `undefined` too, so it throws a `TypeError`. D-3 gives such a value. The run then ends with exit code 1 after the table and a heading, `reports/verify.json` is not written, and the file from the run before stays.

**Fix.** `const s = typeof v === 'string' ? v : String(JSON.stringify(v));`

## D-5. A story now and then stays blank

`openStory` in `checks/lib/page.mjs` gives a story 4 seconds to draw after the page has loaded. Now and then one doesn't, and all its checks fail.

- **Seen:** in 2 of 5 full runs with checks-v2, and in 1 of 7 runs of the screens alone. Each time it was other stories: SCR-1, SCR-2 and a fancy button; six screen checks; the recent searches.
- **Not repeatable:** the same stories pass in the other runs. A probe that only opened stories, 726 times in 8 processes, had none.
- **Hint:** the two full runs with blank stories took 293 and 311 s. The three without took 227 to 245 s. That fits a computer that was busy with something else, but doesn't prove it.

If verify fails only with this message, run it again with nothing else running.
