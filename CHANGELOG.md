# Changelog

## 0.2.1

- SC 2.4.13 now compares the same pixels in the focused and unfocused states.
  A border or outline that only shifts colour slightly fails.
- Each indicator part is scored on its own. A thin dark outline cannot borrow
  thickness from a faint wide halo.
- Only shadows with 0 offset count as rings, credited at spread less half the
  blur. A ring that keeps its size but changes colour by 3:1 counts in full.
- New fixtures: `border-shift.html`, `thin-faint-halo.html` and
  `drop-shadow-focus.html`.
- Eval runs can name the Playwright folders with `EVAL_AUDIT_DATA_DIR` and
  `EVAL_PLAYWRIGHT_BROWSERS_PATH`. If `--data-dir` cannot be written, state
  saving falls back to `EVAL_AUDIT_DATA_DIR`, warns, and still prints the full
  audit report.

## 0.2.0

- Keep the plugin name `ak-ui-clear-paper` and the skill names
  `clear-paper`, `clear-paper-audit` and `clear-paper-extension`.
- No renames or merges in this plugin. It has no references to removed or
  renamed plugins in the agent-plugins marketplace.
- Shorten the three skill descriptions to one line under 200 characters.
  The structure test now checks the 200-character limit for skills and agents.

## 0.1.0

- Add the `clear-paper` theme-lock skill with generated `references/tokens.md`,
  `references/ux-rules.md` and `references/documents-charts-slides.md`.
- Add the `clear-paper-audit` skill, its `scripts/audit.mjs` CLI and the
  `scripts/lib/audit-engine.ts` engine covering axe WCAG 2.2 AAA, 48px targets, WCAG 1.4.12 text spacing,
  WCAG 2.2 SC 2.4.13 focus appearance, APCA Lc>=75 reporting, a 5-width matrix
  (1440, 1024, 820, 768, 390), a 320px reflow walk, waivers and a 3-round cap.
  The CLI takes `--data-dir` for the plugin data folder and rejects `--round`
  above 3. The skill passes the `waivers_file` option as `--waivers`.
- Pin bundled tokens and the CDN stylesheet to Clear Paper commit `211ef00`
  (v0.2.1 plus `--measure: 56ch`).
- Add the `clear-paper-extension` skill with Manifest V3 patterns for offline
  assets, popups, options pages, side panels and shadow-DOM widgets.
- Add the `ui-styler` agent preloaded with `clear-paper`.
- The SC 2.4.13 check lets a background change replace the 2px rule only at
  3:1 or more. The width and reflow checks report content cut off by an
  `overflow: hidden` or `clip` ancestor.
- Add `npm run build` and document the eval flags `--scaffold` and
  `--allow-tools "Bash(node *)"`.
- Add eval cases, OKF v0.3 notes and automated unit, structure, privacy and
  headless browser fixture tests.
