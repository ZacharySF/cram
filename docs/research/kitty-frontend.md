## Summary

kitty's Svelte UI is "rika!" on the outside and "kitty" in the code. It has two themes that matter for design:

- **Black** (theme id `kitty`) is the default (`catalog.ts:602`). It is pure black and greys, flat surfaces, no accent colour. Its primary buttons are inverted (near-white on black). Its font is TeX Gyre Heros, a Helvetica clone.
- **Kitty** (theme id `aero`) is the glass theme. It has a dark teal ground, a yellow signal colour (`#ffd60a`), frosted surfaces, a 3px panel radius, and motif art.

The labels are the reverse of the ids. Anyone reading the code should use the label, not the id.

All visual values are CSS custom properties. The theme layer sets colour and surface tokens. Global `styles.css` sets type scale, radii and density. Components mostly use those tokens, with some hard-coded rem and px values (notably Flashcards).

Not fully read: SchemaMaps (mind map) CSS and "Quiz me" markup, AppearanceSettings, Study tabs, BrainControls, ThemeTiles/Carousel, and Bracket's Button/TextInput. Those sections below are marked as partial.

## Files

Theme system
- `web/src/lib/themes/catalog.ts:236–262` — Black (`kitty`) role values, surface, focus, selection, motion, backdrop.
- `web/src/lib/themes/catalog.ts:333–360` — Kitty (`aero`) role values.
- `web/src/lib/themes/catalog.ts:602` — `DEFAULT_THEME = "kitty"`.
- `web/src/lib/themes/index.ts` (~88–120) — `applyTokens`: writes `--solid-*`, `--br-*`, `--c1..6`, `--shadow-tint`, `--border-fine`, `--border-active`, `--r-panel`, `data-theme*` on `<html>`. Lazy-loads motif modules.
- `web/src/lib/themes/contract.ts` — enum contract (MIN_SURFACE_ALPHA=24); themes may not set font-family.
- `web/src/lib/themes/engine.css` (250 lines) — motion, backdrop, surface, focus, selection presets.
- `web/src/lib/themes/kitty/kitty.css` (102 lines) — Black's CSS module (font, type scale, caps rule, frosted bar, view panels).
- `web/src/lib/themes/kitty/index.ts` — `const kitty: ThemeModule = {}`; Black has no motif art.
- `web/src/lib/themes/kitty/fonts/` — `texgyreheros-regular.otf`, `texgyreheros-bold.otf`, `SOURCE.txt` (GUST e-foundry, GUST Font License).
- `node_modules/@nunera/bracket/src/lib/theme.ts` — `applyTheme`: sets 16 `--br-<role>` vars, `--br-structure-wash` (structure at +24 alpha), `--br-on-*`, colorScheme.

Global styles and shell
- `web/src/styles.css:1–70` — `:root` tokens (fonts, type scale, control height, radii, panel padding, gap, overlay shadow).
- `web/src/styles.css:~1300–1313` — comfortable density overrides.
- `web/src/styles.css:~1324–1336` — `--hairline`, `--glass`, `--font-title` (Fraunces).
- `web/src/styles.css:437–447` — `.system-bar`.
- `web/src/styles.css:584–598` — `main` and `main.atlas-main`.
- `web/src/styles.css:606–610` — `.panel`.
- `web/src/styles.css:651–675` — `.content-grid`, `.with-detail`, `.panel-heading`.
- `web/src/styles.css:818–835` — `.empty-state`.
- `web/src/styles.css:~705–735` — `.button`, `.button.primary`.
- `web/src/styles.css:1111–1116` — `.br-btn`.
- `web/src/styles.css:1130s` — `.br-control` fields.
- `web/src/styles.css:1150–1200` — dialog, menu, popover surfaces.
- `web/src/styles.css:1232–1237` — `kitty-overlay-in` entry animation.
- `web/src/styles.css:1265–1284` — `.workspace-groups` nav pills.
- `web/src/styles.css:1400–1460` — solid, ghost, link button variants.
- `web/src/styles.css:1423–1431` — `.pill`.
- `web/src/styles.css:1533–1575` — `.surface`, `.surface-section`, rules.
- `web/src/App.svelte:599–703` — workbench shell markup; `<Rika>` mounted at line 703.

Components
- `web/src/lib/Flashcards.svelte` — `<style>` 1541–1922; `.review-card` 1883.
- `web/src/lib/flashcards/ReviewStack.svelte` — stacked-deck flip and swipe card.
- `web/src/lib/flashcards/GradeKeys.svelte` — keycap grading strip.
- `web/src/lib/flashcards/CardDetail.svelte` — `.face.flipped` (not read).
- `web/src/lib/flashcards/QuickCard.svelte` — imported in App.svelte:40 (not read).
- `web/src/lib/SchemaMaps.svelte` — mind map; `<style>` l.2553; "Quiz me" item ~l.2371; outline tree ~l.2197 (CSS not read).
- `web/src/lib/brain/BrainStage.svelte` — Brain stage; `<style>` 551 onward; Three.js/WebGL.
- `web/src/lib/brain/BrainControls.svelte` — `<style>` l.156 (not read in detail).
- `web/src/lib/brain/brainScene.ts` — THREE scene and OrbitControls.
- `web/src/lib/brain/brainLayout.ts` — deterministic procedural layouts.
- `web/src/lib/GraphNavigator.svelte` — 2D atlas; `<style>` l.412–557.
- `web/src/lib/rika/Rika.svelte` — floating Rika host.
- `web/src/lib/rika/RikaDock.svelte:43–70` — fixed right side panel.
- `web/src/lib/rika/RikaPanel.svelte:46–70` — panel.
- `web/src/lib/rika/RikaInput.svelte:147–203` — composer.
- `web/src/lib/rika/RikaPage.svelte:118–211` — page variant (not read).
- `web/src/lib/rika/rika.css:1–62` — chips and dots.
- `web/src/lib/rika/rika.ts` — prompt suggestions ("Quiz me on this deck", "Quiz me on this subject").
- `web/src/lib/AppearanceSettings.svelte` — theme picker (`<style>` l.99; not read).
- `web/src/lib/Study.svelte` — tabs incl. "Mind map" (`<style>` l.615; not read).

Fonts
- `web/package.json` — `@fontsource-variable/{inter,fraunces,fredoka,jetbrains-mono}` ^5.3.0.
- `web/src/main.ts:9–12` — font imports.
- Woff2 files live in `web/node_modules/@fontsource-variable/<family>/files/`, e.g. `inter-latin-wght-normal.woff2`, `fraunces-latin-full-normal.woff2`, `jetbrains-mono-latin-wght-normal.woff2`, `fredoka-latin-wght-normal.woff2`.
- Bracket ships `IoskeleyNF-{400,500,700}.woff2` and `DepartureMono-400.woff2` under `node_modules/@nunera/bracket/src/lib/assets/`. These are referenced only in stale `web/dist/` CSS, not in source. Do not report them as current.

Ignore: `web/dist/` is build output and contains stale Kitty tokens (`dist/assets/index-BIOJxtKl.css`).

## Architecture

Token pipeline:

1. `catalog.ts` holds the per-theme role palette, surface, focus, selection, motion and backdrop choices.
2. `themes/index.ts` `applyTokens` writes CSS vars on `<html>`.
3. Bracket's `applyTheme` writes `--br-*` role vars and `colorScheme`.
4. `engine.css` supplies presets (motion, surface, focus, selection, backdrop) keyed off `data-*` attributes.
5. `styles.css` sets global type, radii, control heights and density. It is the base for every component.
6. `kitty/kitty.css` (Black only) overrides font, type scale, caps rule and some chrome.
7. Components consume `var(--…)` and some hard-coded rem/px.

Theme modules are lazy-loaded through a `MODULES` map: `kitty → ./kitty`, `aero → ./aero`.

Fonts are global. A theme may only change `--font-ui` and `--br-font-ui`, not families directly.

Shell: `.workbench` → `header.system-bar` (wordmark, breadcrumb, group nav, Brain button, study focus, tab switcher, search, settings) → `main#main-content` with one `div[data-kitty-panel="view"]` per tab → floating Rika dock.

## Report

### 1. Theme tokens

**Black (`kitty`, default)** — `catalog.ts:236–262`

| Role | Hex | CSS var |
|---|---|---|
| void | `#000000` | `--solid-void`, `--br-void` |
| panel | `#161617` | `--solid-panel`, `--br-panel` |
| inset | `#0b0b0c` | `--solid-inset`, `--br-inset` (also `--chrome`) |
| raised | `#1d1d1f` | `--solid-raised`, `--br-raised` |
| line | `#2c2c2e` | `--br-line` |
| lineHot | `#f5f5f7` | `--br-lineHot` |
| ink | `#f5f5f7` | `--br-ink`, `--ink` |
| mute | `#a1a1a6` | `--br-mute`, `--muted` |
| dim | `#86868b` | `--br-dim`, `--subtle` |
| structure | `#d2d2d7` | `--br-structure`, `--violet` |
| signal | `#f5f5f7` | `--br-signal` (no accent; primary button inverts) |
| go / reference / caution | `#d2d2d7` | `--br-go`, `--br-reference`, `--br-caution` |
| alternate | `#a1a1a6` | `--br-alternate` |
| danger | `#ff6961` | `--br-danger`, `--error` |

Graph colours c1–c6: `#f5f5f7 #d2d2d7 #a1a1a6 #86868b #6e6e73 #48484a`.

Shadow tint `#000000`.

Surface: `{ style: "flat", alpha: OPAQUE (100), radius: 12 }`. Focus `ring`. Selection `pill`. Motion `calm`. Backdrop `plain`.

**Kitty (`aero`)** — `catalog.ts:333–360`

| Role | Hex |
|---|---|
| void | `#050a0b` |
| panel | `#0c1618` |
| inset | `#081012` |
| raised | `#14272b` |
| line | `#4a6d70` |
| ink / lineHot | `#f3f7ee` |
| mute | `#c3d5d2` |
| dim | `#a6bdba` |
| structure | `#d3e2df` |
| signal | `#ffd60a` |
| go | `#7be0a4` |
| reference | `#9fc6ff` |
| caution | `#ff9a4d` |
| alternate | `#ff9ecf` |
| danger | `#ff7a7a` |

Graph: `#ffd60a #ff7a3d #7be0a4 #8fc1ff #f3f7ee #ff9ecf`. Shadow `#020a07`.

Surface: `{ style: "glass", alpha: { panel: 80, inset: 70, raised: 88 }, radius: 3 }`. Focus `ring`. Selection `lit`. Motion `calm`. Backdrop `plain`.

Derived vars (from `applyTokens`):
- `--br-<role>` = colour mixed with the surface alpha for panel, inset, raised.
- `--hairline` = `color-mix(br-line 62%, transparent)` (`styles.css` ~1324).
- `--border-fine` = line at 70%.
- `--r-panel` = surface radius.

Note: Black's surface radius is 12px, while the `styles.css` default `--r-panel` is 14px (`styles.css:58`). Black uses 12px at runtime.

### 2. Radii, spacing, density

Global `styles.css:1–70` and comfortable overrides `~1300–1313`:

| Token | Default | Comfortable |
|---|---|---|
| `--r-control` | 999px (pill) | 999px |
| `--r-field` | 8px | |
| `--r-menu` | 12px | |
| `--r-item` | 7px | |
| `--r-chip` | 6px | |
| `--r-panel` | 14px (Black runtime 12px) | |
| `--control-h` | 28px | 32px |
| `--control-h-lg` | 32px | |
| `--br-panel-p` | 14px | 16px |
| `--br-gap` | 9px | 11px |
| `--overlay-shadow` | `0 18px 60px …, 0 3px 12px …` (`styles.css:67–68`) | |

Other sizes:
- `.system-bar`: min-height 52px, padding 0 12px, gap 16px, grid `1fr auto 1fr`, radius 10px, border 1px `--border`, bg `--chrome`.
- `main`: padding `24px max(26px, calc((100% - 1508px)/2)) 0`.
- `main.atlas-main`: edge-to-edge, flex column, gap 8px.
- `.content-grid`: gap 18px. `.with-detail`: `minmax(330px,1.3fr) minmax(340px,1fr)`.
- `.panel-heading`: padding 22px, bottom border, h2 21px/600.
- `.empty-state`: padding 40px 26px; h3 21px.

Kitty (Black) `kitty.css` density bumps (`~44–52`): body 18px, title 36px, heading 21px, etc. Read the file for exact values.

### 3. Typography

| Role | Family | Size (default) | Source |
|---|---|---|---|
| UI | Inter Variable (`--font-ui`) | body 13px/1.42 | `styles.css:31`, `@fontsource-variable/inter` |
| Black UI override | TeX Gyre Heros (400, 700) | | `kitty/kitty.css:20`, `./fonts/texgyreheros-regular.otf`, `./fonts/texgyreheros-bold.otf` |
| Code | JetBrains Mono Variable | | `styles.css:35` |
| Wordmark | Fredoka Variable (600 17px) | | `styles.css:600` |
| Titles | Fraunces Variable (`--font-title`) | title 26px | `styles.css:~1329`; `[data-title-font="plain"]` → Inter |

Type scale (default → Black):

| Token | Default | Black |
|---|---|---|
| `--br-text-xs` | 11px | 12px |
| `--br-text-sm` | 12px | 14px |
| `--fs-title` | 26px | 32px |
| `--fs-heading` | 16px | 19px |
| `--fs-subheading` | 13.5px | 16px |
| `--fs-label` | 12px | 13.5px |
| `--fs-control` | 12.5px | 14px |
| `--fs-chrome` | 10.5px | 12px |

Black has no tracked, all-caps labels (`kitty.css:~55–60`). It overrides with `!important` on body descendants. Some Flashcards CSS still sets `text-transform: uppercase` (see §6).

h1 weight 400 in Black (`kitty.css:~85`).

### 4. Motion

Tokens in `engine.css`:
- Default `--motion-ms` 160ms, `--motion-ease` ease.
- **calm** (both themes): 320ms `cubic-bezier(0.22,1,0.36,1)`.
- fluid: 240ms spring.
- snappy: 120ms.
- reduced-motion: 0.

Other timings:
- Panel entry: `main > .panel` `kitty-overlay-in 180ms ease-out` (`styles.css:~1232`).
- Nav pill transitions, `rika-dot` pulse 1.6s infinite (`rika.css:20–29`, off under reduced motion).
- Flashcard flip 0.45s `cubic-bezier(0.2,0.65,0.25,1)`; card leave 0.32s; fly-out 300ms (`ReviewStack.svelte`).
- GradeKeys key press 0.08s.

### 5. Surfaces, borders, focus, selection

- **Black surface** (`flat`): fill `--solid-panel`, 1px hairline border, radius 12px, opaque.
- **Kitty surface** (`glass`): blur(22px) saturate(150%), inset highlight, drop shadow, translucent fills (panel 80%, inset 70%, raised 88%), radius 3px.
- **Paper grain and frame** surface presets exist in `engine.css` (not used by Black or Kitty).
- Dialogs, menus, popovers: bg `--surface`, border `color-mix(violet 28%, border)` (violet = structure), radius 12px, `--overlay-shadow`.
- Focus ring: 2px outline, 3px offset, colour `--accent`.
- Selection (Black `pill`): 26% signal tint over panel with a 3px edge. Kitty `lit`.
- Backdrop: `plain` for both.
- Black header bar: `color-mix(#000 72%)` with `backdrop-filter: saturate(180%) blur(20px)`, bottom border `#2c2c2e` (`kitty.css:~62–66`).
- Black view panels are transparent (`data-kitty-panel="view"`, `kitty.css:~70–85`).

### 6. Components

**Buttons** (`styles.css` ~705–735, 1400–1460, 1111–1116):
- Base: height 28px (`--control-h`), padding 0 12px, radius 999px, bg `--surface-raised`, 1px `--border`, font `--fs-control` 500.
- Hover: bg `--wash`, border `--gold-border`.
- Primary: bg `--accent`, text `--on-accent`. In Black, `--accent` is ink (near-white), so the primary is a white pill on black.
- Solid variant (`:is(.pill,.button,.br-btn[data-variant=solid])`): bg `--ink`, text `--solid-void`. Ghost and link are transparent.
- `.br-btn`: 13px/500, letter-spacing 0.
- `.pill`: border 1px `--hairline`, padding 0 12px, bg `color-mix(solid-panel 40%)`.
- Nav group pills: radius 999px, padding 6px 14px, 15px/400, active bg `--wash`.

**Inputs** (`styles.css` ~1130s):
- `.br-control`: height `calc(var(--control-h) - 2px)`.
- Rika composer field (below) is the model for a rounded field.
- Bracket `TextInput.svelte` not read.

**Cards and panels:**
- `.panel`: bg `--surface`, border `--border`, radius `--r-panel`.
- `.surface`: border `--surface-border`. `.surface-section`: padding `--br-panel-p`.
- Rules: `hr.rule` and section rule `--hairline`.
- Empty state: padding 40px 26px, h3 21px.

**Flashcards review** (`Flashcards.svelte`, `flashcards/ReviewStack.svelte`, `flashcards/GradeKeys.svelte`):
- `section.flashcards` (`Flashcards.svelte:1093`). Review toolbar `.review-options` (l.1408). `.review-card` (l.1883): max-width 640px, margin 1.5rem auto, gap 0.9rem.
- **Stack** (ReviewStack.svelte): up to 3 cards under the top card, each `translateY(depth*13px) scale(1 − depth*0.055)`, brightness down 14% per depth. Min-height 260px.
- **Card**: radius 16px, 1px `--hairline`, bg `--solid-raised` with a radial violet wash at 9% from top, shadow `0 10px 30px` shadow-tint 45%.
- Face padding `1.4rem 1.6rem`, centred, gap 10px. Front text `1.3rem`, line-height 1.4. Mobile (≤600px): padding 1rem, text 1.1rem.
- **Flip**: `rotateY(180deg)` on `.inner`, 0.45s. Backface hidden.
- **Swipe**: drag past 110px horizontally or 90px vertically to grade. A tap (<6px) flips. Rotation is 0.06° per px of drag.
- **Stamp**: grade label pill, radius 999px, 1.5px border in grade colour, 11px 600, letter-spacing 0.14em, rotated −6°.
- Grade colours: Again `--error`, Hard `--warning`, Good `--success`, Easy `--c4`.
- **Keys strip** (GradeKeys.svelte): container radius 12px, 1px hairline, bg `--solid-inset` 70%, padding 10px, gap 7px. Each key is a 34px-tall keycap, radius 8px, 1px `--border` with 3px bottom border in the grade colour, gradient `--solid-raised → --solid-panel`. Pressed state shifts 2px down.
- Interval labels 9.5px under keys.
- Focus: 2px accent outline with 2px offset.
- Caution: `.hint` (10px, 0.08em caps), `.stamp`, and `.key span` use `text-transform: uppercase`. This conflicts with Black's no-caps rule. Flag it if porting.
- Reduced motion: transitions removed, back face hidden with `visibility`.

**Mind map / "Quiz me"** (`SchemaMaps.svelte`):
- "Quiz me" is a pill-menu item (~l.2371) that toggles `recall`.
- Outline is `role="tree"` (~l.2197).
- Styles at l.2553 (not read in detail).

**Rika chat**:
- Dock: `.rika-dock` (`RikaDock.svelte:43`) is fixed at top `workbench-top + 22px`, right `42px`, bottom 10px, z-index 30. On mobile (<600px) it spans left/right 10px with bg `--surface-raised` and radius `--r-panel`.
- Panel: `.rika-panel` (`RikaPanel.svelte:46`).
- Composer (`RikaInput.svelte:147–203`):
  - Container: flex, gap 8px, container query `rika-compose`.
  - Field: height 44px, padding `0 6px 0 14px`, 1px hairline, radius 14px, bg `solid-inset` 45%, border transition 120ms.
  - Model and thinking chips: select triggers 30px tall, padding 0 10px, radius 10px, transparent border, bg ink 6%, muted text 12px. "Thinking" and "Model" labels are pseudo-elements.
- Chips (`rika.css:1–43`): inline-flex, padding 1px 8px, 1px border at 45% tone, radius 999px, 500 11px/1.5. Tone by tier: fast → `--c2`, standard → `--c3`, deep → `--c1`, direct → own colour.
- Dot: 7px circle in tone, pulses when working.

**Brain / graph view**:
- Brain (`brain/BrainStage.svelte`): WebGL via Three.js (`brainScene.ts`, `three/examples/jsm/controls/OrbitControls`). Falls back when `webglAvailable` is false.
- Root `.brain` is absolute, inset 0, transparent background, `font: 12px/1.35 var(--br-font-ui)`.
- Inks: `--brain-ink`, `--brain-mute`, `--brain-quiet`, `--brain-edge`, `--brain-track`, etc. are derived from `--ink`, `--muted`, `--subtle`, `--br-panel`, `--br-line`, `--hairline`.
- Black data-background override (`data-background="black"`): #f2f2f2 ink, #000 ground, `#333` edge, `#3a3a3a` track, `#8a8a8a` edge hot.
- `BrainControls.svelte`: 11px/1.3 `--br-font-ui`, radius 3px, labels 9.5px 500 (CSS not read in detail).
- 2D atlas (`GraphNavigator.svelte:412–463`): flex stage with `min-height: 120px`. Stage radius 14px, bg `--canvas`, 1px hairline overlay. Brain stage with transparent background removes atlas glass. Labels 11px, text 12px `--br-font-ui`, box-shadow none.
- Brain legend buttons: `BrainStage.svelte:519`. Shows up to 9 entries (`LEGEND_LIMIT`).

### 7. Tile and accent colours

Black theme has no motif art; `ThemeLayer` renders nothing. Kitty (`aero`) has motif art (`themes/aero/Art.svelte`, `scenes/corridor.jpg`, `platform.jpg`). Art is not part of Black's look.

Tile colours defined in `kitty.css:35–40` (Black): `--tile-1..6` = `#ff7eb6 #6cc8ff #5ee6a8 #b18cff #ffc15e #ff8a65`. These are used for home tiles and are not part of the monochrome palette. Confirm in `HomeCards.svelte` before porting.

## Worth porting

| Pattern | Source | Why |
|---|---|---|
| Role-based token catalog with surface/focus/selection presets | `themes/catalog.ts`, `engine.css`, `contract.ts` | Lets one component set run in both monochrome and glass themes without per-component overrides. |
| `applyTokens` writing `--solid-*`, `--br-*`, `--hairline`, `data-*` attrs | `themes/index.ts` | Single place to change every theme; components read vars only. |
| Stacked-deck flip and swipe review | `flashcards/ReviewStack.svelte` | Pointer-capture drag, threshold grading, keyboard parity, reduced-motion fallback. |
| Keycap grading strip with held-key feedback | `flashcards/GradeKeys.svelte` | Teaches shortcuts in place; interval preview per key. |
| Rika composer field with inline model and thinking chips | `rika/RikaInput.svelte:147–203` | Compact, quiet controls at the field end. |
| Tier chips with tone from `--c1..c3` | `rika/rika.css` | Semantic status with one class per tier. |
| Frosted system bar and transparent view panels (Black) | `kitty/kitty.css:62–85` | Shows the backdrop through chrome without extra surfaces. |
| Fixed right dock with mobile fallback | `rika/RikaDock.svelte:43–70` | Non-blocking side panel that becomes full-width on phones. |
| Brain stage with theme-derived inks | `brain/BrainStage.svelte:551–640` | All colours derive from theme vars; Black override is explicit. |

Do not port without rework:
- Flashcards `text-transform: uppercase` (conflicts with Black).
- Flashcards hard-coded rem values (not tokens).
- `dist/` build CSS.

## Gaps

Not read: SchemaMaps CSS (l.2553+) and recall UI, BrainControls CSS, AppearanceSettings theme picker (l.99–198), Study tabs (l.615+), ThemeTiles and ThemeCarousel, RikaPage (l.118–211), Bracket `Button.svelte` and `TextInput.svelte`. Those values should be read before the designer uses them.