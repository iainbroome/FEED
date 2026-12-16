# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This is **Feed**, a Ghost CMS theme (Handlebars templates + CSS/JS built with Rollup) by Priority Vision. This copy lives at `content/themes/Feed 1.0` inside a local Ghost install (`ghost-local-2`) — it is a theme, not a standalone app, and is only meaningful when served by Ghost.

## Commands

```bash
npm run dev          # rollup watch build (development) with livereload
npm run build         # production build (rollup --environment BUILD:production)
npm run build:prod    # build + translate + zip into feed.zip
npm test              # gscan . — validates the theme against Ghost's theme API
npm run test:ci        # gscan --fatal --verbose . — CI-strict gscan (also runs before `build:prod`... no, runs via pretest before `build`)
npm run translate      # gtl c — regenerates locale files from template strings
```

There is no JS/CSS unit test suite — `gscan` (Ghost's theme validator) is the correctness check. Run `npm run build` (which triggers `pretest` → gscan) or `npm test` directly after template/asset changes.

Editing directly under `assets/built/` is pointless — that directory is generated output from `assets/css/` and `assets/js/` via Rollup and gets overwritten on every build.

## Architecture

### Style is data-driven, not hardcoded

The theme ships **three independent, user-selectable style axes**, each controlled by a `custom` setting in `package.json` (`config.custom`) and rendered by a corresponding partial in `partials/settings/`:

| Axis | Setting | Partial | CSS source | Compiled to |
|---|---|---|---|---|
| Section style | `@custom.sections_style` (Card / Cloud / Divided) | `settings/sections-style.hbs` | `assets/css/sections-style/*.css` | `assets/built/sections-style/*.css` |
| Layout style | `@custom.layout_style` (Full / Compact / Navbar / Navbar Clean / Focused / Minimal) | `settings/layout-style.hbs` | `assets/css/layout-style/*.css` | `assets/built/layout-style/*.css` |
| Post card style | `@custom.post_card_style` (Classic / Classic Extended / Classic Full / Classic Minimal(+variants) / List / Grid) | `settings/post-card-style.hbs` | `assets/css/post-card-style/*.css` | `assets/built/post-card-style/*.css` |

Each `settings/*.hbs` partial is a Handlebars `#*inline "get-slug"` block that maps a human-readable setting value to a CSS slug and a set of boolean/flag context variables (e.g. `show_sidebar_navigation`, `show_sidebar_widgets`, `extended`, `full`, `minimal`, `hide_avatar`) which it passes into `@partial-block`. Callers wrap markup in `{{#> "settings/layout-style"}} ... {{/"settings/layout-style"}}` to get those variables in scope, rather than branching on the raw setting string directly. `default.hbs` uses these partials both to pick the right compiled stylesheet `<link>` and to drive the actual page structure (sidebar vs navbar, widgets on/off).

When adding a new option to one of these axes: add the option to `package.json` → `config.custom.<setting>.options`, add a `match` branch in the relevant `partials/settings/*.hbs`, and add a corresponding CSS file under `assets/css/<axis>/`. Rollup auto-discovers new files via `glob` in `rollup.config.mjs` — no need to edit the build config.

### Template inheritance

Ghost's Handlebars templates use `{{!< default}}` at the top of a page template (e.g. `home.hbs`, `post.hbs`, `page.hbs`, `tag.hbs`) to inject their body into `default.hbs`. `default.hbs` is the single shell: `<head>` (asset preloading, style/color-scheme `<link>`s), the sidebar/navbar container (chosen by layout style), `{{{body}}}`, and the sidebar widgets column. Page templates use `{{#contentFor "sidebar-widgets"}}...{{/contentFor}}` to override the default widget set (subscribe/featured/tags/recommendations) defined inline in `default.hbs`.

### CSS import structure

`assets/css/index.css` is the entry point and is a flat list of `@import`s (no nesting) grouped as: mixins/breakpoints → base → components → ghost (content-card renderers for Ghost's editor cards: callout, bookmark, embed, gallery, etc.) → layout → widgets → sections → pages. PostCSS plugins in `rollup.config.mjs` (`postcss-mixins`, `postcss-nested`, `postcss-import`, `@lehoczky/postcss-fluid` for fluid type/spacing between 380px–1500px, `postcss-preset-env`) run at build time; custom properties are left untouched (`'custom-properties': false`) since Ghost/browsers need them live for the color-scheme toggle.

`assets/css/feedpress.css` is unrelated to the main theme build — it's a standalone stylesheet for FeedPress's RSS feed template and is not `@import`ed by `index.css` or built by Rollup.

### JS

Vanilla JS, no framework. `assets/js/index.js` is the entry bundled by Rollup into `assets/built/index.js`; other files (`popover.js`, `navigation-dropdown.js`, `sidebar-sticky.js`, `init-pvs.js`) are feature modules. `ivent` (event delegation) and `pvs` (Priority Vision's own shared theme runtime, pulled from a private GitHub dependency) are vendored via the `copy` step in `rollup.config.mjs` into `assets/vendors/` and loaded as separate `<script>` tags in `default.hbs`, not bundled into `index.js`.

### Partials organization

- `partials/icons*/` — inline SVG icon partials, one file per icon, grouped by `icons/` (UI), `icons-menu/` (nav icon-per-link), `icons-social/` (social platform logos)
- `partials/components/` — small reusable UI fragments (avatar, logo, popovers, toggles)
- `partials/post/` — post-page-specific fragments (header, footer, content, comments, share)
- `partials/widgets/` — sidebar widget fragments (author, tags, subscribe, toc, recommendations)
- `partials/sections/` — homepage/index section blocks (hero, posts list)
- `partials/navigation/` — nav menu rendering (custom nav builder, expandable submenus)
- `partials/settings/` — the style-axis dispatch partials described above

### `_custom-admin-css.css`

This file is a manually-maintained mirror of the Custom CSS field set in Ghost Admin on the live site — it is not part of the theme build and Ghost does not read it directly. Keep it in sync by hand when the live site's Custom CSS changes; it exists purely as a local reference/diff target.

## Ghost/theme-specific conventions

- Multi-select "match" blocks (`{{#match x "A"}}...{{else match x "B"}}...{{/match}}`) come from the `pvs` package's Handlebars helpers, not Ghost core.
- `{{t "..."}}` wraps user-facing strings for translation; `npm run translate` (via `ghost-theme-locales`) regenerates `locales/` from these — always wrap new UI strings in `{{t}}` (or `(t ...)` as a subexpression).
- Image `<img>`/`srcset` widths are enumerated explicitly in `package.json` → `config.image_sizes` (20 up to 2000px) — Ghost only generates the sizes listed there, so a new layout needing a different width must add it here.
