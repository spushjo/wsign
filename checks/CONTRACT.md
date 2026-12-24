# Contract for the build

You are building the design system described in `SPEC.md`. `npm run verify` compares your Storybook with the recording of the site in `baseline/`. This file says where each story must be, what it must show, and how your elements are matched to the site's. If you follow it and match the recording, the checks pass.

Don't start until the client has signed the snapshot (`reference/SIGNOFF.md`, REF-7). `SPEC.md` calls the recording `reference/`; the checks read it from `baseline/`.

## Ground rules

- Don't change anything in `checks/`, `baseline/` or `capture/`. `git diff checks-v2 -- checks baseline capture` must stay empty.
- If a check fails, change the component. If you think a check is wrong, stop and report it with the failure from `reports/verify.json`. Only the client approver can allow a difference (ACC-3).
- Match the recording, not today's dtf.ru, and copy its flaws too.
- Write your own components and CSS. No component, story or stylesheet may import from `baseline/` or `checks/`, insert recorded HTML, or load the site's stylesheets (ENG-2). Only generators for tokens, icons, fonts and demo content may read those folders.
- Don't use the site's hashed class names. Your own names can be anything else; names are never compared.
- Don't detect the checks or behave differently under them.

## Build

`npm run build-storybook` must write a static Storybook to `storybook-static/`. The checks read that folder from disk and never rebuild it, so build before you verify.

Four settings are needed. Without them, correct components fail:

| Setting | Why |
|---|---|
| `lang="ru"` on `<html>` | Storybook writes `en`. The language is a computed style of every element. |
| CSS minification off (`build.cssMinify: false` in `viteFinal`) | The minifier rewrites token values and rounds transparency. |
| `parameters.layout: 'fullscreen'` | Screens start at the top left corner. |
| `theme` and `mode` declared as globals, in `globalTypes` and `initialGlobals` | Storybook ignores undeclared globals in the URL. |

A `preview.jsx` that does this:

```jsx
document.documentElement.lang = 'ru';
export default {
  parameters: { layout: 'fullscreen' },
  globalTypes: { theme: {}, mode: {} },
  initialGlobals: { theme: 'classic', mode: 'light' },
  decorators: [(Story, { globals }) => {
    document.documentElement.dataset.theme = globals.theme;
    document.documentElement.dataset.colorMode = globals.mode;
    return <Story />;
  }],
};
```

And in `main.js`:

```js
viteFinal: (config) => ({ ...config, build: { ...config.build, cssMinify: false } }),
```

These settings were tried with Storybook 11.1.0 and `@storybook/react-vite`. Nothing in the checks depends on that version.

## Addresses

Every story is opened at:

```
/iframe.html?id=<story>&viewMode=story&globals=theme:<theme>;mode:<mode>
```

- `<theme>` is `classic`, the only theme in the scope of `SPEC.md`.
- `<mode>` is `light`, `dark` or `auto`.
- `<html>` must then have `data-theme="<theme>"` and `data-color-mode="<mode>"` (TOK-3). With `light` and `dark`, the attribute decides, whatever the system prefers. With `auto`, the system preference decides.

`checks/stories.json` lists all 567 stories: 561 component stories, 5 screens and 1 token page. Each must be in Storybook's `index.json`, with no others (STO-1). Docs pages don't count as stories.

| Story ID | From |
|---|---|
| `<component>--<variant>-<state>` | `baseline/components/<component>/<variant>/<state>/`, in lower case, with every run of other characters turned into one `-` |
| `screens--scr-1`, `-2`, `-3`, `-4`, `-6` | `baseline/screens/` |
| `foundations--tokens` | Any visible content. Token values and fonts are read here. |

For example, `button/size-m_type-primary_not-rounded/default` is `button--size-m-type-primary-not-rounded-default`. To get it, use `title: 'button'` and `export const size_m_type_primary_not_rounded_default`. Taking the ID after `--` and writing `_` for `-` gives a working export name for all 567.

`baseline/components/editor/` has no stories. It is part of screen SCR-6.

## What a component story shows

Each entry in `checks/stories.json` has:

| Field | Meaning |
|---|---|
| `record` | The recording the story is compared with |
| `renders` | What the page must show when it opens |
| `then`, `on` | What the checks do next, and to which element: `hover`, `press`, `focus` (by keyboard) or `click` |
| `widths` | Where it is measured: 1440 × 900, 768 × 1024, 390 × 844 |

**Interaction states are real.** A hover, pressed or focus story opens at rest. The checks first compare it with the resting recording, then use a real pointer or keyboard, and compare again. Don't force the state with a prop, class or play function. Your component needs real `:hover`, `:active` and focus styles, and Select must open on a click. States such as `disabled`, `error` or `filled` have no `then`; render those directly.

`on` is a selector for the recorded `outer.html`. Look the element up there; the checks use the element at the same place in yours.

**The page.** `#storybook-root` must contain exactly one element: the component's root. Don't add wrappers, padding or a background around it.

**Placement is done for you.** Before measuring, the checks move `#storybook-root` to where the component stood on the site. They give it the same width, inherited text styles and a picture of what was behind it. So:

- Don't recreate the surroundings.
- Don't style `#storybook-root` or `body` for the sake of one story.
- Set what the site sets on the component itself, margins included. If the recorded root has a margin or a radius because of its neighbours, your root needs it in that story.
- A few inherited properties come from your global styles, not from the checks. Examples are `-webkit-text-size-adjust: 100%` on `<html>`, and `color-scheme` by mode.

**Widths.** A story is usually loaded once per mode, then resized to the other widths. It must respond to a resize without reloading, through CSS or by listening for it. Where the recorded markup differs by width (`outer.390.html`, `outer.768.html`), yours must too.

**Clean run.** Any console error, missing file, or request outside the build fails the story. The image URLs below are the only exception.

## How elements are matched

By place only. An element's address is its tag and position under each parent, starting at the component's root:

```
:root > div:nth-child(1) > a:nth-child(2) > button:nth-child(1)
```

Your component must have the same tree as the recorded `outer.html`: same tags, same order, same nesting, nothing extra. The same addresses are used in the recorded style files and in `reports/verify.json`. No annotations are needed.

| Check | What must be equal | Limit |
|---|---|---|
| `story` | The page opens, theme and mode are set, the action works, no errors | |
| `structure` | Tree; each element's own text; `placeholder`, `value`, `type`, `checked`, `disabled`; SVG drawing attributes; the icon each `<use>` points to | Exact |
| `styles` | Every computed property of every element, `::before`, `::after` and `::placeholder`, including transitions and `@keyframes` (VIS-1, VIS-4) | Exact |
| `boxes` | Position from the root, width and height of every element (VIS-2) | 0.5 px |
| `images` | The file behind each `<img>` and video poster, by SHA-256. An address with a `#part` is compared by the picture it draws, so your own file can hold it | Exact, 0.5% for a `#part` |
| `pixels` | The component with 8 px around it, where the recording has a picture (VIS-3) | 0.5% |
| `before the action` | Structure, styles and boxes at rest, for stories with `then` | As above |
| `motion` | What a press starts: the ripple, its size and movement, and the bounce of the tab bar. No ripple where the site has none | Exact, 1 px for the ripple |
| `behaviour` | What an action does, and how it moves. See [Behaviour](#behaviour) | Exact, 150 ms for scroll bars |

Not compared: class names, `data-*` and `aria-*` attributes, links' addresses, and your own `--*` properties inside components. Width and height are left to `boxes`. Positions and grid tracks that the browser works out from sizes are allowed 0.5 px. Animation names and `id`s can differ, as long as they lead to the same keyframes and elements.

**Where to read the expected values**, in each record's folder:

- `record.json`: captures, and which style file and picture belongs to each. `sameAs` means the values equal those of that wider width.
- `outer*.html`: tree, text and image addresses.
- `styles.<width>.<mode>.json`: `elements` has each address and box; `style` is an index into `styles`. A property that isn't listed has its value from `baseline/components/computed-defaults.json`.

## Behaviour

Some stories are also used the way a visitor would. `baseline/motion/actions.json` has what the site did: what opens and goes, and each movement with its property, duration, delay, easing and frames. Movements are compared however you make them, in CSS or in script. Their names don't matter.

| Story | What the checks do | What must happen |
|---|---|---|
| `header--signed-out-with-back-button-default` | Press the back button | The ripple |
| `header--signed-in-default` | Open notifications and the account menu, press Esc, click elsewhere | Each opens with the recorded content, stays after Esc, and closes with its movement |
| `sidebar-navigation--signed-out-default` | Fold and unfold the first section; move the pointer over the menu | Both movements; the scroll bar hides about 1.1 s after the last move |
| `popover-menu--with-icons-open` | Choose the first option | It shrinks and comes back |
| `modal--default-open` | Press Esc, then click outside the window | Esc leaves it open. The click closes it, with no movement |
| `modal--steps-first-open` | Choose the yearly plan; move the pointer over the window | The button has the yearly price; the scroll bar hides about 1.1 s after the last move |
| `subsite-card--not-subscribed-default` | Subscribe, open the menu of the last button, choose «Отписаться» | The buttons change each time as recorded |
| `reaction-item--row-default` | Click one reaction, then another | One reaction per reader: the first loses it |
| `reaction-item--row-own-is-last-default` | Take back the only reaction of its kind | It disappears |
| `screens--scr-1`, `-2`, `-3`, `-4` | Open the period or sorting menu, press Esc, click elsewhere | The recorded options and tick; stays after Esc; both movements |
| `screens--scr-6` | Open the story | The editor's window and backdrop open with their movements |

## Text, images, icons, fonts

- **Text:** exactly the text in `outer.html`, in Russian. Runs of white space count as one space.
- **Images:** use the same URLs as `outer.html`, or your own copies with identical bytes. `checks/fixtures/assets.json` maps each URL to its file in `checks/fixtures/assets/`. Use copies for delivery: the Storybook must open without a network (DEL-1). URLs mapped to `null` were missing on the site too.
- **Icons:** serve one sprite at `/spritemap.svg` with `<symbol id="sprite-NAME">` for each of the 207 icons in `baseline/icons/index.json`, and no others. Elements and attributes must equal the recorded file (FND-2). Draw them with `<svg><use href="/spritemap.svg#sprite-NAME"></use></svg>`.
- **Fonts:** Roboto 400, 500 and 700, normal and italic: all 54 faces, with the files from `baseline/fonts/` and the ranges in `baseline/css/google-fonts-roboto.css` (FND-1). No other font file may load.

## Tokens

Generate them from `baseline/tokens.json` (TOK-5). They are read from `<html>`, in light, dark and auto, at 1440, 768 and 390 px.

- Every `--theme-*` property must exist with the `resolved` value, and there may be no extra `--theme-*` names (TOK-1, TOK-2).
- Any other property in the file must have its recorded value if you define it or use it in `var()` (TOK-4).
- `responsive.properties` has the values that change at 768 and 390. `inlineOnHtml` has two heights the site's script sets on `<html>` at each width. They change at `inlineChangesAt`, so they are also read 1 px below it.
- A colour may be written another way if it is exactly the same colour. Shadows and gradients must be written as recorded.
- Two tokens have an empty value: `--theme-gradient-marketplace-banner-blue` and `-orange`. They need `--rgxy`, which only the store page defines. Leave them out, or leave `--rgxy` undefined.

`npm run verify -- --theme contrast` and the other eight recorded themes check token values only. They are outside the scope of `SPEC.md` and never part of a full run.

## Screens

Each screen is one story for all three widths and both modes. `checks/fixtures/screens/<SCR>-<width>.html` holds its recorded markup: use it for the content and layout. The `.json` beside it lists the component instances and icons, with their boxes.

- **Marking:** the root of every library component must have `data-component="<component>"`, everywhere, with the folder name from `baseline/components/`. This is how instances are found (PIX-2), including a component inside another one, such as a button in the header.
- **Instances and icons:** every one in the reference area must be there, in the same document order, within 0.5 px, with none extra.
- **Pixels:** at most 2% of unmasked pixels may differ, in each of the 30 comparisons (PIX-1). The area is the top three viewport heights, or the whole page if it is shorter. SCR-6 locks the page behind the editor, so it is one viewport high: `<html>` must have `overflow-y: hidden`.
- **Own parts of the editor:** on SCR-6, the title line, its placeholder and the icons outside library components are compared by place, size, colour, font and cursor. `checks/fixtures/screens/SCR-6-<width>.parts.json` has the values.
- **Pictures:** images and CSS pictures must come from the recording. A `<canvas>` fails.
- **Real components:** use the library component for every instance. Only page layout, article text and the editor's own parts may be static (PIX-3). The studio lead checks this by eye.

Any file with the bytes of a reference picture or a site stylesheet fails the story that loads it.

## Running the checks

```
npm run verify                           everything; exit code 0 only if all of it passes
npm run verify -- --only button          one component, or tokens, icons, screens
npm run verify -- --theme classic        one theme
npm run verify:selftest                  shows that the checks still catch planted faults
```

- Exit code 1 means something failed, 2 means the command was mistyped.
- A partial run never counts as acceptance.
- `reports/verify.json` lists every failure with its story, width, mode, element, `expected` and `actual`. For failed pixels, `reports/images/` has the expected, actual and difference pictures.
- The browser must be the Chromium of the recording. If it isn't installed, run `npx playwright install chromium`.
- A story, variant, state, theme or mode that is missing counts as failed. Nothing is skipped.

The order that saves most work is tokens, icons, then components one by one with `--only`, then screens.

## Two reference pictures that were replaced

`comment/with-media/default` has blank pictures in the baseline for light mode at 1440 and 768, and one wrong style value from the same moment. The checks use a render of the same recording instead, in `checks/fixtures/references/`. `index.json` there gives the details. Build the component from its `outer.html` and styles as usual.

## What these checks don't cover

Passing them is not the whole of `SPEC.md`. You still owe these requirements:

- Behaviour that isn't in the table above (BEH-1), including how a modal moves between steps, and the comparison of keyboard and focus with the live site (BEH-2).
- What buttons load from the site's server, such as «30 ответов» and «Показать ещё».
- Type check and Storybook build without errors (ENG-1), and no imports from the recording (ENG-2, checked here only by file content and class names).
- `docs/A11Y-GAPS.md` (A11Y-1). Accessibility attributes aren't compared, so copy them from `outer.html` yourself.
- Studio lead and client reviews (PIX-3, PIX-4), and delivery (DEL-1 to DEL-3).
