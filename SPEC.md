# DTF design system: specification

Version 1.1, 2026-12-23. Status: draft until B-1 is closed.

Changes from 1.0: the settings screen (SCR-5) is removed, the editor is captured through `/?modal=editor`, Search (CMP-23) is added, Slider (CMP-09) is removed because nothing on the site uses it, and Modal (CMP-11) now covers modals with steps. SCR-5 and CMP-09 are not reused.

This spec defines a React design system that matches https://dtf.ru, and how the client accepts or rejects it. The client owns the site. Work is accepted when every requirement below passes. Any failure means rejection, unless the client approver has signed a deviation (ACC-3).

## 1. Scope

| Topic | In the first release |
|---|---|
| Theme | `classic`, light and dark, plus `auto` |
| Components | The 22 in section 5 |
| Signed-out screens | Home feed, one post with comments, one subsite page |
| Signed-in screens | Home feed, post editor |
| Screen widths | 390, 768 and 1440 px |
| Browser | One pinned Chromium version |
| Language | Russian |
| Build | React 18, TypeScript, Storybook |
| Deliverables | Static Storybook; design system published with `/design-sync` |

### Out of scope

- Ads and third-party embeds. They are masked in comparisons.
- Live content: new posts, changing counters, real-time updates. Stories use content frozen in the snapshot.
- The other nine themes: `contrast`, `gta`, `games`, `dtf`, `cinema`, `kojima`, `music`, `new-year`, `tarantino`.
- **Layouts from 925 to 1365 px wide.** The site changes layout at 925, 1025, 1240 and 1366 px, but no proof screen falls between 925 and 1365. Acceptance says nothing about those widths.
- Safari and Firefox.
- The settings pages.
- The search results page (`/discovery`). Search covers only the search that opens in the header.
- API calls, routing (except the `?modal=` address of a modal, CMP-11), real login, and saving or publishing from the editor.
- Reusable editor components. The editor's toolbar, insert menu and blocks exist only as static parts of that screen.
- Accessibility fixes. The site is matched as it is, and gaps are reported (A11Y-1).
- An npm package and an HTML match report.
- Site changes made after the snapshot is signed.

## 2. People and open items

**Studio lead:** Dantelo. **Client approver:** to be named (B-1).

"Script" below means an automated check that exits non-zero on failure. Script names are defined in section 9.

| ID | Needed | From | Blocks |
|---|---|---|---|
| B-1 | Name of the client approver | Client | All sign-offs |
| B-2 | Dedicated dtf.ru account with agreed demo content and no personal data. **Closed 2026-12-23:** account `Jojoe` (`id3584999`), confirmed by the studio lead | Client | Signed-in captures |
| B-3 | Written approval for automated captures. The capture opens only addresses that the site's robots.txt allows | Client | Captures |
| B-4 | Choice of post and subsite. The post needs at least 20 comments, nested replies and an image. Proposed subsite: `/games` | Client approver | Captures |

## 3. Reference snapshot

The live site changes with every deploy, so all checks run against one frozen snapshot.

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| REF-1 | The snapshot stores the HTML, CSS, images, icon sprite, Roboto font files and screenshots for all five screens. | `reference/manifest.json` lists every file with its URL, capture time and SHA-256, and all hashes match. | Script |
| REF-2 | The snapshot replays offline. | All five screens render with network access blocked and no failed requests, except those on the mask list. | Script |
| REF-3 | Comparisons are repeatable. | Two replays of the same screen differ by 0 pixels, for all 30 screen captures. | Script |
| REF-4 | An inventory lists every component variant and state, with its reference. | Every row in `reference/inventory.json` names a snapshot element, or is marked `constructed` under REF-5. | Script |
| REF-5 | A variant that never appears on the captured pages is rendered from the snapshot's own markup patterns and CSS classes. That render is its reference. | Each `constructed` row has a source class list and a reference image. If the site's CSS doesn't define the variant, the row is marked `n/a` and signed by the client approver. | Script, then client approver |
| REF-6 | Masks cover only ads and third-party embeds. | Each entry in `reference/masks.json` has a selector and a reason, and the client approver has signed the list. | Client approver |
| REF-7 | The client accepts the snapshot before any component is built. | `reference/SIGNOFF.md` holds the manifest's SHA-256, the date and both names. The hash matches. | Script, both signatories |
| REF-8 | No credentials or personal data are stored. | No cookies, tokens or session files in git. The studio lead confirms captures show only demo account data. | Script, studio lead |

## 4. Tokens and foundations

Measured in the main stylesheet on 2026-12-23: 118 distinct `--theme-*` properties, all defined in the root block. Classic dark overrides 85 of them. If the signed snapshot differs, the snapshot wins.

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| TOK-1 | All `--theme-*` properties exist under their original names. | The set of names equals the snapshot's: none missing, none added. | Script |
| TOK-2 | Values match in light and dark. | Every property's resolved value on `<html>` equals the snapshot's in both modes. | Script |
| TOK-3 | Theme and mode are set as on the site: `data-theme="classic"` and `data-color-mode="light"`, `"dark"` or `"auto"` on `<html>`. | With `auto`, all values equal light or dark, following the emulated system preference. | Script |
| TOK-4 | Other custom properties used by components, such as `--layout-*`, match. | Each non-theme property referenced in the source has the snapshot's value at all three widths. | Script |
| TOK-5 | Token values are generated from the snapshot. | Regenerating the token file produces no diff. | Script |
| FND-1 | Text uses Roboto 400, 500 and 700, with italics, from the snapshot's font files. | All six faces load, and no story falls back to another font. | Script |
| FND-2 | Icons are the site's own. | Each icon's SVG content equals its symbol in the snapshot sprite. | Script |

## 5. Components

Each component must pass every requirement in section 6. Its required variants are its rows in the signed inventory. "Minimum coverage" is what the inventory must contain.

| ID | Component | Minimum coverage | Behavior (BEH-1) |
|---|---|---|---|
| CMP-01 | Button | Sizes s, m, l, xl × types primary, secondary, positive, negative, minimal, transparent, translucent, glass, fancy, subtle, outline, overlay (48) | Click; disabled blocks click |
| CMP-02 | IconButton | All sizes and types found | Click; disabled blocks click |
| CMP-03 | LinkButton | All types found | Renders a link |
| CMP-04 | Field | Empty, filled, focus, error, disabled | Accepts input |
| CMP-05 | Textarea | Empty, filled, focus, error, disabled | Accepts input; resizes as on the site |
| CMP-06 | Select | Closed, open, selected, disabled | Opens, selects, closes |
| CMP-07 | Checkbox | Off, on, disabled | Toggles |
| CMP-08 | Radio | Off, on, disabled | One choice per group |
| CMP-10 | Popover menu | Open, item hover, selected item | Opens; closes on outside click |
| CMP-11 | Modal | Open, with overlay, at all three widths; a modal with two steps (`/?modal=plus`, then `/?modal=plus/promocode`): both steps, and the change between them forward and back | Opens and closes. Each step has its own `?modal=` address. A link to the next step slides the content forward and shows a back button; the back button and the browser's Back slide it the other way; closing clears the address |
| CMP-12 | Alert | All types found | Appears and dismisses |
| CMP-13 | Skeleton | Bar, circle, content | Animates as on the site |
| CMP-14 | Avatar and Author | All sizes found; with and without subsite | Links |
| CMP-15 | ReactionItem | Unselected, selected, with count | Toggles; count updates |
| CMP-16 | Post card | Text only, image, video still, repost | Links; bookmark and reactions toggle |
| CMP-17 | News widget | Default | Links |
| CMP-18 | Comment | Top level, nested, with media, collapsed | Collapses and expands |
| CMP-19 | Subsite card | Subscribed, not subscribed | Subscription toggles |
| CMP-20 | Header | Signed out, signed in | Menu opens; scroll behavior as on the site |
| CMP-21 | Sidebar navigation | Signed out, signed in, active item | Links; sections expand |
| CMP-22 | Tab bar | Default, active item, at 390 px | Switches the active item |
| CMP-23 | Search | Header button; open: empty, loading, results, no results, recent items. At 1440 px only: the site has no header search below 925 px | Opens from the button and with Ctrl+K; the cross clears the query; arrow keys move the selection; closes on Esc and outside click |

If a required variant can't be found on the site, REF-5 applies.

## 6. Checks for every component

Run for every inventory row in light and dark. States include hover and pressed wherever the site styles them.

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| VIS-1 | Computed styles match. | For each element pair mapped in the inventory, and for its `::before` and `::after`, every computed property is equal. Size properties and those derived from size are covered by VIS-2. Asset URLs are compared by file hash. | Script |
| VIS-2 | Size and position match. | Width, height, and offset from the component's root each differ by at most 0.5 px. | Script |
| VIS-3 | Pixels match. | At most **0.5%** of pixels differ, by the method in section 8. | Script |
| VIS-4 | Transitions and animations match. | Durations, easings, delays and keyframes equal the snapshot's. | Script |
| BEH-1 | The component behaves as listed in section 5, using demo data. | One interaction test per listed behavior passes. | Script |
| BEH-2 | Keyboard and focus behavior copy the site. | The studio lead compares each interactive component with the live site when the snapshot is taken and records the result in the inventory. Tests confirm the recorded behavior. | Studio lead, script |
| STO-1 | Every inventory row has a story. | Inventory rows and story IDs match one to one, except `n/a` rows. | Script |
| ENG-1 | Components are typed and build cleanly. | Type check and Storybook build finish with 0 errors, and there are 0 console errors in any story. | Script |
| ENG-2 | The match comes from our own code. | No source file or story imports from `reference/`. Only token, icon, font and demo content generators and the checks may read it. | Script |

## 7. Screens

Each screen is a Storybook story built from the components above, with content from the snapshot.

| ID | Screen | Path | Signed in |
|---|---|---|---|
| SCR-1 | Home feed | `/` | No |
| SCR-2 | Post with comments | B-4 | No |
| SCR-3 | Subsite page | B-4 | No |
| SCR-4 | Home feed | `/` | Yes |
| SCR-6 | Post editor | `/?modal=editor`, just opened and empty | Yes |

Each screen is compared at 390 × 844, 768 × 1024 and 1440 × 900, in light and dark. That makes 30 comparisons. Each capture runs from the top of the page to three viewport heights, or to the end of the page if that comes first. The editor locks the page behind it, so its captures are one viewport high.

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| PIX-1 | Screens match. | At most **2%** of unmasked pixels differ in each of the 30 comparisons. No averaging. | Script |
| PIX-2 | Nothing is missing or moved. | Every component instance in the reference area exists in ours, in the same order, with position and size within 0.5 px. | Script |
| PIX-3 | Screens use the real components. | Every instance of the 22 components on a screen is rendered by the library component. Static parts are allowed only for page layout, article text, and editor parts outside the 22. | Studio lead |
| PIX-4 | Screens look right to the client. | The client approver reviews the 30 image pairs and signs. An objection must cite a failed requirement. | Client approver |

PIX-2 exists because a 2% pixel limit alone could hide a missing icon or button.

## 8. Comparison method

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| MET-1 | Both sides are captured alike. | Same pinned Chromium build, operating system and viewport, device scale 1, `ru-RU` locale, `Europe/Moscow` time zone, fixed clock, hidden text caret. Settings are read from one shared config. | Script |
| MET-2 | Still images are taken with motion frozen. | Animations and transitions are paused at the same point on both sides. Motion itself is checked by VIS-4. | Script |
| MET-3 | Pixels are counted one way. | `pixelmatch`, threshold 0.1, anti-aliased pixels ignored. Component images include 8 px around the component. Masked pixels are left out of both the count and the total. Different image sizes fail. | Script |
| MET-4 | The checks can fail. | Changing one color token, moving one element by 1 px, and removing one icon each make the check fail. | Script |

## 9. Commands to be built

| Command | Covers |
|---|---|
| `npm run capture` | Creates the snapshot |
| `npm run verify:ref` | REF, MET |
| `npm run verify:tokens` | TOK, FND |
| `npm run verify:components` | VIS, BEH, STO, ENG |
| `npm run verify:screens` | PIX-1, PIX-2 |
| `npm run verify` | All of the above, plus A11Y-1 and DEL-1. Writes `results.json` with one pass or fail per requirement ID |

## 10. Accessibility

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| A11Y-1 | Accessibility gaps are copied, not fixed, and reported to the client. | `docs/A11Y-GAPS.md` lists every violation an axe scan finds in the 22 components, plus the keyboard and focus gaps found under BEH-2. Each has a component ID. | Script for axe findings, studio lead for the rest |

One lead to check: on 2026-12-23 the site's main stylesheet had no `:focus-visible` rules, so keyboard focus may be hard to see.

## 11. Delivery and acceptance

| ID | Requirement | Pass condition | Checked by |
|---|---|---|---|
| DEL-1 | A static Storybook is delivered. | It builds from a clean checkout and opens with no network access. | Script |
| DEL-2 | The design system is published with `/design-sync`. | The studio lead runs the command from the repo root, and it finishes without errors. | Studio lead |
| DEL-3 | The published system is complete. | It lists all 22 components, and its previews match the Storybook stories. The client approver can open it. | Studio lead, client approver |
| ACC-1 | All scripted requirements pass on the delivered commit. | `npm run verify` exits 0, and `results.json` shows no failed or skipped ID. | Script |
| ACC-2 | The client accepts. | `ACCEPTANCE.md` records the commit hash, the snapshot hash, the date and both names. | Both signatories |
| ACC-3 | Deviations are explicit. | Each entry in `DEVIATIONS.md` names a requirement ID, the reason, the client approver and a date. `verify` accepts only failures listed there. | Client approver, script |

## 12. Order of work

1. Close B-1 to B-4.
2. Capture the snapshot and sign it (REF-7).
3. Tokens and foundations.
4. Components: actions and forms, overlays and feedback, content, navigation.
5. Screens.
6. Publish and accept.
