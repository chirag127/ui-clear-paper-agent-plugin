---
name: clear-paper
description: Clear Paper WCAG 2.2 AAA theme lock for own UIs, sites, extensions, charts, slides and documents. Flat light palette, Atkinson Hyperlegible, 7:1 contrast, 48px targets, no motion.
---

# Clear Paper theme lock

First rule: if the target is a third-party fork (for example a `fork/` folder
or a repo with an upstream remote), stop using this skill. Forks keep their own
design system.

Clear Paper is the brief for every own UI. It overrides generic frontend
aesthetics prompts, cookbook looks and design trends on colour, typography,
motion, theme and backgrounds. Its warm canvas (`--color-canvas`) is an
intentional low-glare choice, not a default to swap out.

Clear Paper is the floor, not the ceiling. Good UX is still required.

## Load references as needed

- Tokens (variable names and values): read `references/tokens.md`.
- UX, layout, states, tables and copy rules: read `references/ux-rules.md`.
- Print documents, charts and slides: read `references/documents-charts-slides.md`.

## Setup

- Stylesheet: link `clear-paper.css` from your local Clear Paper checkout
  (if `${user_config.clear_paper_dir}` is set, use
  `${user_config.clear_paper_dir}/web/clear-paper.css`) or link the CDN copy
  pinned to the same commit as `references/tokens.md`:
  `https://cdn.jsdelivr.net/gh/chirag127/clear-paper@211ef00c171abb6e5d0c60430c9ebb42905479a6/web/clear-paper.css`.
  Do not use the `v0.2.1` tag. It still ships `--measure: 65ch`.
  Copying the built file into a standalone site or extension is fine. Never
  copy single hex values out of it.
- Fonts: load Atkinson Hyperlegible and Atkinson Hyperlegible Mono (weights 400
  and 700, no italics) plus Noto Sans Devanagari and Noto Sans Oriya fallbacks.
  Browser extensions bundle the font files locally.
- Icons: use a hidden inline SVG sprite (`check`, `warn`, `error`, `info`,
  `save`) in a uniform 24px stroke style.
- Tailwind v4: `@import "tailwindcss";` then import Clear Paper's
  `web/tailwind-theme.css`. Never use `transition`, `sticky`, `fixed`, `italic`
  or `uppercase` utilities.
- Stylelint: extend `stylelint/clear-paper.json` from Clear Paper so colour
  literals, `px` font sizes, motion and banned positioning fail lint.

## Before coding

Write a short plan first:

1. The tokens and Clear Paper components you will use.
2. The one main action on each screen.
3. Every state: empty, loading, error, success and destructive undo.
4. A quick wireframe at desktop width and at 320 CSS px.

## Non-negotiable rules

- **Theme**: one light theme only (`color-scheme: light`). No dark mode or
  theme toggle.
- **Colour**: CSS variables from `references/tokens.md` only. Text contrast
  7:1 or better (WCAG 2.2 AAA); UI controls and borders 3:1 or better. Never
  use `--color-primary` for status. Pair status colour with an icon and text.
- **Typography**: `var(--font-body)` and `var(--font-mono)` only. Font sizes
  from `--text-*`, line heights from `--leading-*`, prose width `var(--measure)`.
  Weights 400 and 700 only. No italics, all caps, justified or centered prose.
- **Motion**: none. No animations, transitions, autoplay, parallax or smooth
  scroll.
- **Backgrounds**: flat `--color-canvas`, `--color-surface` or `--color-field`.
  No gradients, grain, blur, glassmorphism or text over images.
- **Layout**: skip link, landmarks, one H1, left-aligned prose, visible labels
  above fields. Targets at least `var(--target)` (48px); controls at least
  `var(--control-height)` (56px). Never set a fixed height on text containers.
  No sticky or fixed bars, modals, carousels or hover-only menus. No inline
  `style` attributes. Reflow cleanly at 320 CSS px (400% zoom).
- **Focus**: always visible. Keep the dual-ring focus (`--color-focus-inner`
  plus `--color-focus-outer`) and real borders for forced-colors mode.

## Isolated review passes

Before reporting UI work, run separate passes instead of one glance:

1. Type and hierarchy pass (tokens, heading order, measure, wrapping).
2. Contrast and focus pass (7:1 text, SC 2.4.13 focus, `prefers-contrast: more`).
3. Layout and state pass (320px reflow, empty/loading/error/undo states).
4. Lint with Stylelint and run the `clear-paper-audit` skill.
5. Take visual screenshots at desktop and 320px width and verify every button
   and link works.
