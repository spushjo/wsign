# Notes for the next sync

Source shape: storybook. Start with `config.json`; this file says why it is as it is. Requirements are in SPEC.md (DEL-2, DEL-3).

## Running it

- `/design-sync` is started by a person (CLAUDE.md). The artifact is in `artifact.json`.
- `packages/dtf-ui` has no build of its own (`main` is `src/index.ts`). `build-lib.mjs` is the `buildCmd` and writes `packages/dtf-ui/dist`. Nothing in the library's source is changed for the sync.
- Reference Storybook: `node packages/dtf-ui/scripts/storybook.mjs build -o "<absolute path>/.design-sync/sb-reference"`. Use that wrapper on Windows: called directly from a shell whose drive letter is lower case, Storybook finds no stories.
- The driver: `node .ds-sync/resync.mjs --config .design-sync/config.json --node-modules node_modules --out ./ds-bundle` (`--remote …` as the skill says).
- Own checks, on a finished `ds-bundle/`:
  - `node .design-sync/pixel-check.mjs`: every preview against its story, light and dark, limit 0.5% of the pixels that show something. Stricter than the grading by eye. `--components A,B` splits it, `--save` keeps the pictures that differ.
  - `node .design-sync/check-docs.mjs`: every example in the READMEs is type-checked and rendered, and every token, class, file and icon that they name is looked up. Needs `node .ds-sync/artifact-layout.mjs ./ds-bundle` first.
  - `node .design-sync/check-cards.mjs`: every card as the artifact's page frames it, light and dark: nothing empty, cut off or broken, and no card that grows with its frame. Needs the layout too.

## What build-lib.mjs changes, and why

- Addresses that only a site can serve from its root (`/spritemap.svg`, `/pictures.svg`, `url("/…")` in CSS) become part of the output. Without this all icons are blank in the artifact.
- The dark values also apply under `[data-mode="dark"]` and `[data-theme="dark"]`. The library knows only `data-color-mode`, the artifact's page sets the other two. Symptom without it: `[THEME_SKIPPED]`, and `tokens.json` has only a light theme.
- 54 faces of Roboto become 18 with the weights 400 to 700. They are 18 variable fonts, each named three times, and the artifact embeds a font once per face: 2.1 MB of CSS without this, 0.8 MB with it.
- Styles for the cards on the artifact's page, at the end of the CSS. They apply only inside `.ds-grid` or `.ds-single`, which designs don't have, and all but the height for cards with one story only where the page names a theme. They rely on the library's `data-component` names and on the class names in the selectors:
  - the page's colour: the converter's is always white, so the dark theme's text doesn't show. Components that are surfaces themselves (the list `surfaces`) get the site's page colour, the others the colour of a surface. Add a new component that is a surface to the list;
  - room for what reaches out of its story, which the card would cut off: the header's open menus, avatars that overlap a cover;
  - a height for cards with one story, else the modal's card is empty, on the page and in the capture for grading;
  - the sidebar isn't as tall as the window there, and comments are laid out before they are on screen (`content-visibility`). The page makes the frame as tall as its content, so the first would grow for ever and the second would be measured too low.
- `dist/docs/<Name>.md` is `.design-sync/docs/<Name>.md` plus the library's own types, read by `lib-types.mjs`. Write usage in `.design-sync/docs`, never types: they would go stale. `related` in the front matter adds exports to the README, `also` only to `components/index.d.ts`.
- Each rewrite fails the build if it doesn't find the text it expects. Then look at what changed in the source, and update the rewrite.

## Forks in overrides/

Both are thin: they import the converter's own module and wrap one function.

- `story-imports.mjs`: the demo content. Each preview gets only its own entries of `src/demo/components.json`, with the 1x pictures, and `/pictures.svg` where it uses it, as data URLs. The 2x pictures are on the site's image host, which an artifact may not load. A story that uses new content throws an error that says to add the entry to `ENTRIES`.
- `dts.mjs`: `components/index.d.ts` without it names types that it doesn't define (`PostData`, `CSSProperties`), and has `unknown` for icons, because 104 names are over the converter's limit.

## Config

- `overrides.*.skip`:
  - all stories that end in `-hover`, `-pressed` or `-focus`. They render the same as the default until a real pointer acts, so their cards would be duplicates;
  - `select--default-open`, `select--default-open-selected`, `header--signed-out-scrolled-down-default`, `header--signed-out-scrolled-up-default`, for the same reason.
- `titleMap`: `foundations` and `screens` are null. They are pages of the Storybook, not components. The screens are exports (`HomeScreen` and others) and are described in `guidelines/page-layout.md`.
- Viewports: SidebarNavigation is 1440 wide because it is hidden below 925px (`sb-error` in the capture otherwise), Header 1280 for the same reason, PostCard 714 so that the card itself is 640px wide, as in the feed. TabBar is 390, because its height is 0 from 925px up.
- `previews/PopoverMenu.tsx` is hand-written: the stories place the menu up to 1072px down the page, where a card shows nothing. The options are the same as in `src/demo/components.json`.

## Messages that are expected

- `! preview decorator bundle failed: No loader is configured for ".woff2"`: the decorators only set `lang`, `data-theme` and `data-color-mode` on `<html>`. Previews don't need them.
- `[THEME_SKIPPED]` for `data-modal-transition`, `data-layout` and `data-effects`: switches of the page, not themes.
- `[STORY_CAP] Button`: 30 of 126 stories are captured for grading. `pixel-check.mjs` compares all of them.
- `[RENDER_BLANK]` for TabBar: the validator opens the cards 1200px wide, where the tab bar is hidden. `check-cards.mjs` opens them as the artifact's page does.
- `tokens: … (2 missing, below threshold)`: `--rgxy`, gap G-3 in `packages/dtf-ui/GAPS.md`, and `--comment-content-gap`, which `author.css` uses and nothing sets.
- Requests to `leonardo.osnova.io` from the cards: topic avatars in SidebarNavigation that the baseline recorded as not loaded (`pending`), and the moving versions of reactions, which are used only while they play. With the host blocked every card looks the same.
- The long row in ReactionRow's card can differ between loads: 3 reactions and "Ещё 11", or 4 and "Ещё 10". `ReactionRow` measures its items once when it mounts, and if Roboto isn't there yet it uses the widths of the fallback font until the window is resized. That is the library, not the sync. If a comparison of this component fails on that spot only, run it again.

## Re-sync risks

- `previews/PopoverMenu.tsx` copies its options from the demo content. If the popover stories change, change it too.
- `docs/*.md`, `guidelines/page-layout.md` and `conventions.md` describe behaviour in words (breakpoints, what closes a menu, which icons to use). `check-docs.mjs` checks names, types and rendering, not the words.
- The previews carry content captured from dtf.ru, with names and avatars of its authors. A new capture before sign-off (REF-7) replaces it, and changes the previews.
- The first sync was made before the client signed the snapshot. If anything changes until sign-off, sync again.
- Pointer states (hover, pressed, focus) are not in the previews. They are checked by the repo's own `npm run verify`, not here.
