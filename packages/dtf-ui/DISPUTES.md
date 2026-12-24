# Disputes

Checks that look wrong, with the evidence. `checks/` and `baseline/` are unchanged.

| ID | Check | Effect |
|---|---|---|
| D-1 | Modal, `animation-name` of the window at 1440 and 768 px | 28 failures |
| D-2 | `checks/fixtures/assets.json`, two addresses with a `#fragment` | None: worked around |

## D-1. The keyframes of `modal-enter` are missing from the recording

**Difference.** The same one in all 28 failures:

| | Value of `animation-name`, with the name replaced by its keyframes |
|---|---|
| Expected | `modal-enter (no @keyframes)` |
| Actual | `{ 0% { opacity: 0; transform: scale(0.9); } 100% { opacity: 1; transform: none; } }` |

**Where.** Element `:root > div:nth-child(1)`, at 1440 and 768 px, light and dark:

| Story | Check | Failures |
|---|---|---|
| `modal--default-open` | styles | 4 |
| `modal--steps-first-open` | styles | 4 |
| `modal--steps-second-open` | styles | 4 |
| `modal--default-close-hover` | styles, before the action | 8 |
| `modal--steps-second-back-hover` | styles, before the action | 8 |

**Evidence that the site has these keyframes.**

- `baseline/css/index-DQoYc7NG.css` defines them: `@keyframes modal-enter{0%{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}`. Ours are the same.
- The recorded styles of the window name `modal-enter` at 1440 and 768 px, and `modal-enter-slide` at 390 px.
- `record.json` of all five states holds only `underlay-in` and `modal-enter-slide`, the two used at 390 px.

**Cause.** `capture/components.mjs` line 219 runs `rec.keyframes = data.keyframes` for each width, so each width replaces the one before. The last width, 390 px, is the one that stays. `checks/lib/compare.mjs` line 35 then writes `(no @keyframes)` for a name it can't find.

**Why the component stays as it is.** To pass, the window would need an animation that is named but not defined. It would then open without the site's animation, which breaks VIS-4.

**Suggested fix.** Merge the keyframes of all widths: `rec.keyframes = { ...rec.keyframes, ...data.keyframes }`. The recorded files need the same addition. Both changes belong to whoever owns the checks and the baseline.

## D-2. Two recorded addresses can never match

`assets.json` lists `https://dtf.ru/assets/spritemap.7d041e8c.svg#sprite-badge_plus_static-view` and `…#sprite-new_static-view`. A browser sends no `#fragment` with a request, so a request for either picture counts as one from outside the build. The package draws both from its own `/pictures.svg`. The pixel check compares them, and nothing fails.
