# Baseline capture

Records the design of https://dtf.ru into `baseline/`, so components can be rebuilt without opening the site.
This is working data. It is not the signed `reference/` snapshot (SPEC.md section 3), and `npm run capture` at the
repo root is still to be built.

    cd capture
    npm install && npx playwright install chromium
    npm run capture              # live run
    npm run capture -- --offline # rebuild baseline/ from the last recording

Only `record.mjs` opens the site: one page at a time, two seconds apart, with ads and analytics blocked. It
refuses paths that robots.txt disallows and stops if the site blocks it. Every other script works from its recording
in `.cache/` (not in git). A new live run replaces `baseline/` with today's site.

Pages are recorded signed out, except the signed-in home feed, the post editor and the Plus modal. Those need the demo account's session as a Playwright
storage state in `auth.json` at the repo root; without it those jobs are skipped. The site may replace the token on
use, so the newest session is kept in `capture/.auth/`. Both are ignored by git and must stay so (SPEC.md REF-8). While
signed in, the script blocks every request that could change the account. The editor is opened through `/?modal=editor`
(robots.txt disallows `/editor`), and nothing is typed in it.

Record everything in one run. The site can deploy at any time, and `manifest.mjs` fails if the pages come from more than
one build.

## What is in `baseline/`

| Path | Content |
|---|---|
| `tokens.json` | `inlineChangesAt` is the width at which the site's script changes the two heights in `inlineOnHtml`. `themes.<theme>.<mode>.<name>` = `{ authored, resolved }`. `responsive` lists the properties that change with width. `authoredRules` holds every root rule with its media conditions |
| `components/<component>/<variant>/<state>/` | See below |
| `components/computed-defaults.json` | Shared style table, needed to read any `styles.*.json` |
| `icons/` | One SVG per sprite symbol, path data unchanged |
| `screens/` | PNG at scale 1, plus a `.masks.json` with the regions to mask |
| `motion/modal-steps/` | The change between two steps of a modal, see below |
| `motion/actions.json` | What the site does after a press, a click, Esc or a pointer that stops, see below |
| `css/`, `fonts/` | The site's stylesheets as served, and the Roboto files, one for each of the 54 faces. Use them for hover rules, breakpoints and keyframes |
| `probe-checks.json` | Site elements compared with a copy of themselves in the probe container |
| `gaps.json`, `COVERAGE.md` | What is missing, and why |
| `manifest.json` | Date, browser, URLs, stylesheets, SHA-256 of every file. Check it with `node capture/manifest.mjs --check` |

## Reading a component record

- `record.json`: start here. `source` is `site` (dtf.ru rendered it) or `probe` (built from the site's own classes and
  markup; `basis` says from what). `captures` has one entry per width and mode. `sameAs: 1440` means the HTML, boxes and
  styles were identical at 1440 px, so no files were written.
- `outer.html`: the element. `outer.<width>.html` exists only where the markup differs.
- `styles.<width>.<mode>.json`: `elements` lists every element with its box relative to the root (`null` if it is not
  rendered), and indexes into `styles`. Full computed style = `{ ...computed-defaults.properties, ...styles[index] }`. `before` and `after` are present
  only when the pseudo-element is generated. `context` lists custom properties inherited from the page.
- `<width>.<mode>@1x.png` and `@2x.png`: the element plus 8 px around it.
- `corners`: radii where `corner-shape` is supported and where it is not.

## Modal steps (CMP-11)

Modals have their own routing. The `?modal=` value picks the modal, and a slash leads to a further step:
`/?modal=plus`, then `/?modal=plus/promocode`. Opening a step adds it to a stack and shows the back button.

`motion/modal-steps/` holds that example:

- `<width>.json`: `routing` lists the address, the back button and the direction after each action. `forward` and `back`
  list every animated layer with its duration, easing and keyframes, and the window box before and after.
- `<width>.<mode>.<direction>.<time>.png`: the change stopped at that time.

The change is a browser view transition with three layers: window, header and content. All take 200 ms with `ease`. The
content moves 150 px and fades, the header fades, and the window changes from one size and place to the other. With
`prefers-reduced-motion` the site sets the duration and distance to 0 (see `css/`).

A flaw of the site to copy: after the browser's Back, the first step still shows a back button. After the modal's own
back button it doesn't.

## Actions

`motion/actions.json` holds `actions.<what was done>.<width>`. Depending on the action it has:

- `moves`, `fold`, `unfold`, `opens`, `outside`: each movement, with the element (`on`, from the root), `property`, `ms`, `delay`, `times`, `direction` and `frames` as `[offset, value, easing]`. `opens` and `outside` also say what appears and what is left after a click elsewhere.
- `ripples.light` and `.dark`: size and movement of the ripple. It is twice the element's longer side. Its strength differs by mode.
- `esc`: whether Esc closes it. `hiddenAfterMs`: how long scroll bars stay after the pointer's last move, measured several times.
- What the element says or counts before and after, for subscribing, reactions and the plans.

They were made on the live site, with animations slowed to a fifth so that none is missed; the times are the real ones. Subscribing and reacting were done with answers made up inside the browser. Nothing was sent from the account.

`node components.mjs <component>[/<variant>]` rebuilds only that part of `baseline/components/`, from the recording. Run `node manifest.mjs` after it.

## Things to know

- Scroll bars that hide by themselves are recorded hidden, as they are without a pointer.
- The expanded sidebar has all sections open and the full list behind «Показать все».

- Infinite animations are held at time 0 and transitions are finished, so styles show the settled state. Durations and
  easings are still in the computed styles, and keyframes are in `record.json`.
- `focus` states are keyboard focus, so they include the browser's own focus ring where the site leaves it on. An open
  select was opened with the pointer and has no ring.
- Styles and boxes are measured at scale 1 (SPEC.md MET-1).
- Videos are stills of the first frame, stored as the poster. Image URLs in the HTML point to the site's CDN.
- Computed `grid-template-columns` and `-rows` include automatic tracks (a menu option with a tick reads
  `180px 20px 20px`, but its CSS is `minmax(0, 1fr) 20px`). Take grid tracks from `css/`.
- The loading state of Search (CMP-23) was held open by
  delaying the API answer. Clearing the field and picking a result are not recorded as states.
- Two offline runs give the same HTML, boxes and styles. About 5% of the PNGs differ slightly in blended colours and
  scaled images, so compare components by the measurements first.
- `components/editor/` is not a component. It holds the static parts of SCR-6.
- Relative times and counters are as they were at capture time.
- Classes such as `_1jPJHnAB` in the captured HTML are build hashes. Never use them in component code.
