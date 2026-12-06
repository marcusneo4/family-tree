# Garden theme for the Soon family site: design

## Intent
The site works well but feels bland: flat pale backgrounds behind every screen. Marcus wants the whole site to feel like standing in a garden, natural, with a tree and plants, so opening it feels warm and alive. Most use is on phones.

Chosen style: **painted storybook garden**. Soft watercolour, like a picture-book illustration: warm, family-friendly, matches the drawn tree, keeps text easy to read. The mood sample Marcus picked is Canva media `MAHc77N0ibA`: a watercolour lawn framed by a willow, foxgloves, ferns, bluebells and peach roses, with a misty open centre.

## Goals
- Every screen (Family, People, Tree, and the sheets: profile, edit, menu, quiz, birthdays) sits in the garden, not on flat paper.
- Painterly depth from generated watercolour art; life from code-drawn foreground plants that sway gently.
- Names, kinship terms and buttons stay at least as readable as today (WCAG AA contrast on all text).
- Still fast on a phone: the garden must not delay the first view.

## Non-goals
- No new features, data or layout changes to how the family is shown. This is a visual layer.
- No change to the tree's layout, branch colours, photo framing or kinship logic.
- No build step, frameworks or libraries. Plain HTML/CSS/JS stays.

## Anti-goals (a failure even if it "works")
- Busy scenery behind text, so names get hard to read.
- A heavy page: a blank or janky first load on mobile data.
- Motion that distracts or loops nervously. Plants sway slowly and subtly; nothing bounces.
- A generic stock look ("AI wallpaper"); the garden should feel made for this family.

## Constraints
- Existing app: `index.html`, `styles.css`, `app.js`, `core.js`, `photos.js`, `sw.js`. Three views in `<main>`, sticky top bar, bottom tab bar (top bar on ≥900px), native `<dialog>` sheets. Light, dark and auto themes via CSS variables on `:root[data-theme]`.
- The Tree tab has its own pan/zoom stage (`.tree-stage`, sky gradient) with an SVG tree that includes a ground mound (`.t-ground`).
- Generated art comes from Canva. Only small previews reach the builder automatically; full-size files are saved into the project either by a Canva export or by Marcus downloading them from Canva links (a one-time step, about 4–6 files).
- Offline support: `sw.js` caches app files; new assets must be added there (and its cache version bumped).
- `prefers-reduced-motion` must stop all swaying.

## Approaches considered
- **A. All generated art** (painted backdrops plus painted cut-outs). Most authentic, but 400–700 KB of images, static, and fully dependent on downloads.
- **B. All code-drawn watercolour** (SVG with paper texture and watercolour edge filters). No files and animates, but looks more illustrated than painted.
- **C. Mix (chosen by Marcus).** Generated watercolour paintings for the far layer (sky, misty lawn, distant trees) give the painted depth; foreground plants are drawn in code (SVG), frame the content, sway gently, and cost nothing to load.

## The design (approach C)

### Layers, back to front
1. **Painted backdrop.** A fixed, full-screen watercolour of a misty garden: soft sky, distant trees, a lawn, a calm pale centre. Two crops: portrait for phones and landscape for wide screens (chosen with `<picture>`/media query or `image-set`). WebP, ≤ 90 KB each (see Performance). It stays still while content scrolls, so the garden feels like a place you stand in.
2. **Watercolour wash.** A translucent paper-tint gradient over the backdrop, strongest behind the centre column, so text always sits on calm ground. Tuned per theme.
3. **Foreground plants (code SVG).** Painted-looking plant sprigs in the screen corners and along the bottom edge: willow fronds hanging from the top corners, ferns, foxgloves, bluebells and a rose bush along the bottom. They frame the content and never sit under text. Drawn with SVG paths plus a soft-edge filter (turbulence + displacement for a watercolour edge, slight translucency and layered tints). Each sprig sways on a slow, offset rotation (6–10 s cycles, ±1–2°). They sit behind content (`z-index` below cards), with `pointer-events: none`.
4. **Content.** Cards and sheets become "pressed-paper" surfaces: slightly translucent warm paper (about 88–92% opaque) with a soft backdrop blur where supported, a faint paper grain and a soft shadow, so the garden shows through just a little. Top bar and tab bar get the same treatment.

### Per screen
- **Family and People:** backdrop plus plant frame as above. Section titles sit on the wash, not on bare scenery.
- **Tree tab:** the tree is drawn on top of a dedicated wide **painted landscape** (distant hills, misty trees, sky) replacing today's flat sky gradient. The SVG ground mound is restyled as painted grass and keeps moving with the tree when you pan or zoom; its edges fade to transparent so it never shows a hard seam against the still painting. *(Builder's call.)* Gen labels and controls keep their paper pills. The backdrop does not pan or zoom with the tree; it stays put as scenery. A subtle optional drift of a few falling petals or leaves crosses the stage.
- **Sheets:** sheets keep a solid paper surface for focus, with a small painted sprig tucked in the top corner of the sheet header.

### Dark mode: a night garden
Dark mode (and Auto when the phone is in dark mode, as today, not a clock) swaps to a moonlit version: a night-tinted painted backdrop, deep blue-green wash, plants in darker tints, and a few slow fireflies (tiny glowing dots fading in and out) instead of falling petals. Text and card colours use the existing dark tokens.

### Palette and type
Keep the existing tokens and branch colours. Shift the paper and background tokens toward the painting's tones (warm cream-green paper, muted sage, a hint of rose from the painting's roses). Type stays as is: the serif names already suit the storybook feel.

### Motion
- Plant sway, falling petals (day) or fireflies (night): slow and ambient. Plants pause when the tab is hidden, and all of it stops under `prefers-reduced-motion`.
- No new entrance animations beyond the existing tree grow-in.

### Performance
- Backdrop images load lazily after first paint. The wash gradient alone gives a painted colour immediately, so there's no blank flash.
- Hard budget: ≤ 300 KB total for all new images, all WebP. That means three day images at ≤ 90 KB each, and the **night garden is a CSS recolour** of the day images (filters plus a deep blue-green overlay), not separate files. *(Builder's call.)*
- Cap animated sprigs at about 8 visible at once. Use transform-only animations.

### Assets to produce
1. Garden backdrop, portrait (phone).
2. Garden backdrop, landscape (desktop).
3. Tree-tab landscape (wide, low horizon, open sky for the canopy).

The builder (Claude) generates these with Canva in the chosen watercolour style, using `MAHc77N0ibA` as the style reference, and gets the full-size files into `garden/` by a Canva export. If the export can't reach the project, Marcus downloads the three images from the Canva links into `garden/` and the builder compresses them to WebP.

**Until full-size files arrive** the build is not blocked: the site ships with the wash gradient and code plants alone (already a garden feel), and the backdrop layer switches on automatically once the files exist.

## Left to the builder
- Exact SVG plant drawings, filter settings, sway timings, the opacity of the paper surfaces, and image crops, within the limits above.
- How the backdrop switches between portrait and landscape.
- How assets are named and where they live (suggest `garden/`).
