# Garden Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put every screen of the Soon family site in a painted watercolour garden: still painted backdrop, calm wash, swaying code-drawn plants, pressed-paper surfaces, a painted landscape behind the tree, and a moonlit night garden in dark mode.

**Architecture:** A fixed, `aria-hidden` garden layer sits behind `<main>`: backdrop image → wash → SVG plant sprigs. A new `garden.js` builds the plants, the petals and fireflies, and the backdrop loader. CSS tokens and surfaces in `styles.css` turn cards, bars and sheets into translucent paper. The Tree tab gets its own painted landscape behind the pan/zoom canvas.

**Tech Stack:** Plain HTML/CSS/JS (classic scripts, no build). Images generated with Canva and stored as WebP. Checks run with Playwright plus `/usr/bin/google-chrome` in the cloud container (`NODE_PATH=$(npm root -g) node tests/ui/garden.check.js`) against a static server on the staged copy of the app.

**Spec:** `docs/superpowers/specs/2026-12-06-garden-theme-design.md`

## Global Constraints
- No build step, frameworks or libraries. Plain HTML/CSS/JS stays.
- All text stays WCAG AA (4.5:1 body, 3:1 for ≥18.66px bold or 24px).
- New images: ≤ 300 KB total, WebP, three day images at ≤ 90 KB each. Night garden is a CSS recolour, not separate files.
- `prefers-reduced-motion: reduce` stops all sway, petals and fireflies.
- Plants pause when `document.hidden`.
- At most 8 animated sprigs visible at once. Animate `transform`/`opacity` only.
- Sprigs never sit under text: corners and the bottom edge only, `pointer-events: none`, behind content.
- Sway: 6–10 s cycles, ±1–2°.
- Paper surfaces: about 88–92% opaque, with backdrop blur where supported. Sheets keep a solid surface.
- The backdrop does not pan or zoom with the tree.
- "Auto" theme follows the phone's dark mode (`prefers-color-scheme`), not the clock.
- Assets live in `garden/`. Add them and `garden.js` to `sw.js` and bump its cache version.
- The site must work with no files in `garden/`: wash plus plants only, no console errors.
- No change to tree layout, branch colours, photo framing, kinship logic or data.

## Review Focus
- **Painting missing or failing to load** (offline, 404, slow 3G): the wash and plants show, there's no broken-image flash and no console error. Pinned in Task 3.
- **Small phones (320×568) and landscape phones (844×390)**: sprigs stay in the corners and the bottom edge and don't cover the tab bar, the top bar or the first card's text. Pinned in Task 2.
- **Theme switched while the app is open** (menu → Dark/Light/Auto, or the OS flips): petals swap to fireflies and back without a reload, with no duplicate particles. Pinned in Task 5.
- **Sheet open over the garden**: sheet text contrast stays AA and the backdrop blur doesn't make the sheet see-through. Pinned in Task 6.
- **Long session in the background tab**: animations pause while hidden and resume on return, with no growing particle count. Pinned in Task 2.

---

### Task 1: Garden layers, wash, palette and pressed-paper surfaces

**Files:**
- Modify: `index.html` (add the garden layer as the first child of `<body>`, before `.topbar`)
- Modify: `styles.css` (tokens in the `:root` blocks; topbar, tabbar, `.focus-card`, `.tile`, `.people-list`, `.people-controls`, `.view-tree .chips`, `dialog.sheet`)
- Create: `tests/ui/garden.check.js` (Playwright runner, grows each task)

**Interfaces:**
- Produces: DOM `<div class="garden" aria-hidden="true"><div class="garden-backdrop"></div><div class="garden-wash"></div><div class="garden-plants" id="gardenPlants"></div></div>`; CSS vars `--paper-glass` (translucent paper), `--wash-centre`, `--wash-edge`, `--garden-night` (overlay used in Task 5).
- Produces: in the test runner, a `check(name, fn)` helper, a `contrast(page, selector)` helper that returns the ratio of computed text colour against the effective background, and a `pages` loop over viewports `[390×844, 320×568, 844×390, 1280×800]`.

- [ ] **Step 1: Write the failing checks** in `tests/ui/garden.check.js`:
  - `garden layer exists`: `.garden` is `position: fixed`, `inset: 0`, its z-index is below `.main`, and it has `aria-hidden="true"`.
  - `cards are pressed paper`: computed `background-color` alpha on `.focus-card` is between 0.88 and 0.92.
  - `text contrast AA`: `contrast('.focus-name') >= 4.5`, `contrast('.tile-sub') >= 4.5`, `contrast('.group-title') >= 4.5`, on every viewport.
- [ ] **Step 2: Run, and expect FAIL** on `garden layer exists`.
- [ ] **Step 3: Implement.** Add the markup. Add the `.garden*` styles: fixed and full-screen, the backdrop is an empty `background` for now, and the wash is a radial gradient from `--wash-centre` (calm, near-opaque paper in the middle column) to `--wash-edge` (transparent at the edges). Shift `--paper`/`--paper-2`/`--line` toward the painting's warm cream-green with a hint of rose. Make the surfaces translucent paper with `backdrop-filter: blur(10px) saturate(1.1)` guarded by `@supports`. `body` background becomes transparent so the garden shows.
- [ ] **Step 4: Stage the app to the container, serve on :8765, run, and expect PASS** for all three checks on all viewports.
- [ ] **Step 5: Commit** `feat(garden): garden layer, wash and pressed-paper surfaces`.

### Task 2: Code-drawn swaying plants

**Files:**
- Create: `garden.js` (loaded after `photos.js` and before `core.js` in `index.html`; the script is classic and self-starts on `DOMContentLoaded`)
- Modify: `index.html`, `styles.css`
- Test: `tests/ui/garden.check.js`

**Interfaces:**
- Produces: `GARDEN_SPRIGS` (array of `{ id, kind: 'willow'|'fern'|'foxglove'|'bluebell'|'rose', anchor: 'tl'|'tr'|'bl'|'br'|'bottom', svg: string }`); `renderPlants(host: HTMLElement): number` (returns how many sprigs it drew); `setGardenPaused(paused: boolean): void`; `initGarden(): void` (calls `renderPlants`, wires `visibilitychange`, and in later tasks the backdrop and particles).
- Produces: each sprig element `.sprig` with `data-kind` and its sway set by CSS vars `--sway-dur` (6–10 s) and `--sway-deg` (1–2°) and `--sway-delay`.

- [ ] **Step 1: Write the failing checks:**
  - `sprigs drawn`: `1 <= document.querySelectorAll('.sprig').length <= 8` on every viewport.
  - `sprigs stay out of text`: on every viewport, no `.sprig` bounding box intersects the bounding box of `.focus-name`, `.focus-actions`, the first `.tile`, `.topbar .brand` or `.tabbar`.
  - `sprigs inert`: `getComputedStyle(sprig).pointerEvents === 'none'`.
  - `reduced motion`: with `reducedMotion: 'reduce'`, every `.sprig` has `animation-name: none`.
  - `pauses when hidden`: after dispatching `visibilitychange` with `document.hidden` stubbed to true, `.garden` has class `is-paused` and `.sprig` has `animation-play-state: paused`. After un-hiding, the class is gone and the sprig count is unchanged.
- [ ] **Step 2: Run, and expect FAIL** (`sprigs drawn`).
- [ ] **Step 3: Implement `garden.js`.** Each sprig is an inline SVG drawn as layered translucent paths in 2–3 tints of the plant's colour, with a shared `<filter id="wc-edge">` (`feTurbulence` `baseFrequency≈0.04`, `feDisplacementMap` `scale≈4`) for a watercolour edge. Willows hang from `tl`/`tr`; ferns, foxgloves, bluebells and the rose sit at `bl`/`br`/`bottom`. On narrow screens (<400px) draw at most 6, scaled to fit within 28% of the width from each side and 22% of the height from the bottom, above the tab bar. Sway is a CSS keyframe `rotate(calc(var(--sway-deg) * -1)) → rotate(var(--sway-deg))` around the sprig's anchor point. `visibilitychange` toggles `.garden.is-paused`.
- [ ] **Step 4: Run, and expect PASS** on all viewports.
- [ ] **Step 5: Commit** `feat(garden): watercolour plants that sway`.

### Task 3: Painted backdrops (Canva) and the backdrop loader

**Files:**
- Create: `garden/backdrop-portrait.webp`, `garden/backdrop-landscape.webp`, `garden/tree-landscape.webp`
- Modify: `garden.js`, `styles.css`
- Test: `tests/ui/garden.check.js`

**Interfaces:**
- Consumes: `initGarden()` from Task 2.
- Produces: `GARDEN_IMAGES = { portrait: 'garden/backdrop-portrait.webp', landscape: 'garden/backdrop-landscape.webp', tree: 'garden/tree-landscape.webp' }`; `loadBackdrop(): Promise<boolean>` preloads the image matching `matchMedia('(orientation: portrait) and (max-width: 899px)')`, then on success sets `--garden-image: url(...)` on `.garden` and adds class `has-painting` (on failure it resolves `false`, adds nothing and logs nothing). It re-runs on orientation change.

- [ ] **Step 1: Generate the art.** Use Canva `generate-image` with `imageReferences: [{type:'MEDIA', id:'MAHc77N0ibA'}]`:
  - portrait `PORTRAIT_9_16`: misty watercolour garden, pale calm centre, foliage only at the edges, no text
  - landscape `LANDSCAPE_16_9`: same scene, wide
  - tree `LANDSCAPE_2_1`: low horizon of soft hills and misty trees, mostly open pale sky, no tree in the centre
- [ ] **Step 2: Get the full-size files into `garden/`.** Try a Canva export (create a design from each media, `export-design` as PNG, download). If the download is blocked, give Marcus the three "Open generated image" links and the exact filenames to save in `garden/`, then continue Steps 3–6 with the files missing (Step 3's no-file checks still apply).
- [ ] **Step 3: Write the failing checks:**
  - `no painting, no errors`: with `garden/*` routed to 404, no console errors, `.garden` lacks `has-painting`, and the wash is visible.
  - `painting appears`: with the files present, `.garden.has-painting` exists within 3 s and `--garden-image` contains `backdrop-portrait.webp` at 390×844 and `backdrop-landscape.webp` at 1280×800.
  - `size budget`: each `garden/*.webp` file is ≤ 92160 bytes and the sum is ≤ 307200 (a Node `fs.statSync` check, skipped if the files are absent).
- [ ] **Step 4: Run, and expect FAIL.**
- [ ] **Step 5: Implement.** Convert to WebP with Pillow on the device (`quality` lowered until each file is ≤ 90 KB, longest side 1400 for portrait/landscape and 2000 for tree). `.garden-backdrop { background: center / cover var(--garden-image, none); opacity: 0; transition: opacity .8s }` and `.has-painting .garden-backdrop { opacity: 1 }`. Call `loadBackdrop()` after `load` so it never delays first paint.
- [ ] **Step 6: Run, and expect PASS.** Take screenshots at 390×844 and 1280×800 of Family, People and a profile sheet, and look at them: text must sit on calm wash.
- [ ] **Step 7: Commit** `feat(garden): painted watercolour backdrops`.

### Task 4: Tree tab landscape, painted grass and petals

**Files:**
- Modify: `styles.css` (`.tree-stage`, `.t-ground`), `app.js` (`drawTreeSvg`: ground gradient defs), `garden.js`, `index.html` (`<div class="tree-scenery" aria-hidden="true"></div>` as the first child of `#treeStage`; `<div class="garden-particles" id="gardenParticles"></div>` inside `.garden`)
- Test: `tests/ui/garden.check.js`

**Interfaces:**
- Consumes: `GARDEN_IMAGES.tree` from Task 3; `TREE`/`drawTreeSvg(layout, scoped)` in `app.js`.
- Produces: `startParticles(kind: 'petals'|'fireflies'): void` and `stopParticles(): void` in `garden.js`, drawing at most 10 `.particle` elements in `#gardenParticles` with `data-kind`; `.tree-scenery` uses `--tree-image`.

- [ ] **Step 1: Write the failing checks:**
  - `tree scenery is still`: `.tree-scenery` is a sibling of `#treeCanvas`, not inside it. After zooming in twice with `#zoomInBtn`, its bounding box is unchanged.
  - `grass fades out`: `.t-ground` fill references a gradient (`url(#t-ground-fade)`), and that gradient has a stop with `stop-opacity="0"` at both ends.
  - `petals by day`: in the light theme, `1 <= .particle[data-kind=petals] count <= 10`, and the count is unchanged after 20 s.
  - `no petals when reduced motion`: `.particle` count is 0.
- [ ] **Step 2: Run, and expect FAIL.**
- [ ] **Step 3: Implement.** `.tree-stage` drops the sky gradient. `.tree-scenery` is absolutely positioned with `inset: 0`, `background: bottom center / cover var(--tree-image)`, over a fallback soft sky. In `drawTreeSvg`, add `<radialGradient id="t-ground-fade">` (grass green at the centre fading to transparent at the edges) to `defs` and use it for the ground path, plus a few short grass-blade strokes along its top edge. Petals are small rose/peach watercolour ovals drifting diagonally over 14–20 s and recycled (the count stays fixed).
- [ ] **Step 4: Run, and expect PASS.** Screenshot the Tree tab at 390×844 and 1280×800 and check that the tree, names and buds read clearly over the painting.
- [ ] **Step 5: Commit** `feat(garden): painted tree landscape, grass and petals`.

### Task 5: Night garden (dark mode)

**Files:**
- Modify: `styles.css` (dark token blocks, `.garden` night overlay and filters), `garden.js` (theme listener), `app.js` (`applyTheme` calls a `garden.js` hook)
- Test: `tests/ui/garden.check.js`

**Interfaces:**
- Consumes: `startParticles`/`stopParticles` from Task 4.
- Produces: `gardenThemeChanged(isDark: boolean): void`, called by `applyTheme()` and by a `prefers-color-scheme` listener when the theme is `auto`. It swaps petals for fireflies and back, never doubling.

- [ ] **Step 1: Write the failing checks:**
  - `night swaps particles`: set the theme to dark through the menu, and `.particle[data-kind=fireflies]` count is ≥ 1 with no petals. Set it to light, and the reverse. Switch three times, and the total `.particle` count is still ≤ 10.
  - `auto follows the phone`: with the theme `auto` and `colorScheme: 'dark'` emulated, fireflies appear. Emulating `light` brings petals back without a reload.
  - `night contrast AA`: the same `contrast()` checks as Task 1, in dark.
- [ ] **Step 2: Run, and expect FAIL.**
- [ ] **Step 3: Implement.** In dark mode, `.garden-backdrop` and `.tree-scenery` get `filter: brightness(.45) saturate(.7) hue-rotate(-12deg)` plus a `--garden-night` deep blue-green overlay on the wash. Plant tints darken through CSS vars. Fireflies are warm-yellow dots with a glow that fade in and out over 3–6 s and wander slowly.
- [ ] **Step 4: Run, and expect PASS.** Screenshot Family and Tree in dark at 390×844.
- [ ] **Step 5: Commit** `feat(garden): moonlit night garden with fireflies`.

### Task 6: Sheet sprig, offline cache, docs and full verification

**Files:**
- Modify: `app.js` (`sheetHead(title, extra)` adds a small decorative sprig `<span class="sheet-sprig" aria-hidden="true">` built from a `garden.js` helper), `garden.js` (`sprigSvg(kind): string`), `styles.css`, `sw.js` (add `garden.js` and the `garden/*.webp` files to `APP_FILES`, `VERSION = 'soon-family-v3'`), `README.md`
- Test: `tests/ui/garden.check.js`, `tests/core.test.js`

**Interfaces:**
- Consumes: the sprig drawing code from Task 2, exposed as `sprigSvg(kind)`.

- [ ] **Step 1: Write the failing checks:**
  - `sheet has a sprig`: opening a profile shows `.sheet-head .sheet-sprig`, which doesn't overlap `.sheet-title` or the close button.
  - `sheet stays readable`: the `dialog.sheet` background alpha is 1, and `contrast('.profile-name') >= 4.5` and `contrast('.facts dt') >= 4.5` in both themes.
  - `offline list`: `sw.js` text contains `garden.js` and `soon-family-v3`.
- [ ] **Step 2: Run, and expect FAIL.**
- [ ] **Step 3: Implement** the sheet sprig, the `sw.js` update, and a README section "Garden" (what the layers are, where the art lives, how to replace a painting, and that the site works without the paintings).
- [ ] **Step 4: Full run.** Run `node tests/core.test.js` (all pass), the whole `garden.check.js` on all four viewports in light and dark (all pass, no console errors), and look at screenshots of every view and sheet.
- [ ] **Step 5: Commit** `feat(garden): sheet sprigs, offline cache, docs`.
