---
name: clear-paper-extension
description: Clear Paper Manifest V3 patterns for own browser extensions. Use for a manifest.json, toolbar action, popup, options page, side panel or shadow-DOM widget (Chrome, Edge, Firefox).
---

# Clear Paper browser extensions

First rule: if the target is a third-party fork (for example a `fork/` folder
or a repo with an upstream remote), stop using this skill.

Apply the `clear-paper` skill for all visual tokens and UX rules. This skill
adds the Manifest V3 patterns for Chrome, Edge and Firefox extensions.

For code templates and detailed checklists, read `references/mv3-patterns.md`.

## Offline assets

- Bundle the built `clear-paper.css` inside the extension package. Never load
  CSS or fonts from a CDN; extensions must work offline and under MV3 CSP.
- Bundle Atkinson Hyperlegible and Atkinson Hyperlegible Mono (weights 400 and
  700, no italics) as local `.woff2` files.
- Set `<meta name="color-scheme" content="light">` on every extension HTML page.

## Surfaces

- **Toolbar action**: express state in text via `chrome.action.setTitle()` (for
  example `"Reader: on for example.com"`). If you use a badge, include text
  (`setBadgeText`) and a 7:1 colour pair (`setBadgeBackgroundColor` plus
  `setBadgeTextColor`). Never show state with colour alone.
- **Popup**: treat as a launcher, not a full app. Include one main action, at
  most three secondary actions and an `"Open full view"` link to the options
  page or side panel. Respect the 800x600 px browser popup limit and test at
  400% zoom so every control remains reachable by vertical scroll. No tabs,
  carousels or nested menus.
- **Options page**: put full settings and workflows here with
  `options_ui.open_in_tab: true`. Save either instantly with a visible
  `"Saved"` status (icon + text) or with one explicit Save button, never both.
- **Side panel**: narrow widths are common. Use CSS container queries so the
  layout adapts to the panel width rather than the browser window width.
- **Injected content-script UI**: isolate each widget in its own shadow root
  with `:host { all: initial; color-scheme: light; }` and attach bundled
  `clear-paper.css` via `adoptedStyleSheets` or a local `<link>`. Keep ARIA ID
  references inside the same shadow root. Insert widgets in document flow: no
  fixed or sticky overlays and no modals. Offer an obvious per-site off switch.

## Permissions and checks

- Request the smallest permission set; prefer `activeTab` over broad host
  permissions.
- Known shadow-DOM caveat: `rem` inside a shadow root inherits the host page's
  root `font-size`. Test injected widgets on a host page with
  `html { font-size: 62.5% }` and report the result.
- Before reporting: run `clear-paper-audit` on the popup, options page and side
  panel, verify keyboard Tab focus across every page, and test in Playwright
  that injected UI renders only when enabled.
