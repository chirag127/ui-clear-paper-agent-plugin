---
name: clear-paper-audit
description: Accessibility audit for Clear Paper pages. Runs axe WCAG 2.2 AAA, 48px targets, text spacing, SC 2.4.13 focus, APCA report, 5-width matrix and 320px walk, with waivers and a 3-round cap.
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/audit.mjs" --data-dir "${CLAUDE_PLUGIN_DATA}" *)
---

# Clear Paper audit

Run the bundled audit script on every own UI page before reporting work done.
Use this exact command shape. Put the targets and other flags after
`--waivers`:

```sh
node "${CLAUDE_SKILL_DIR}/scripts/audit.mjs" --data-dir "${CLAUDE_PLUGIN_DATA}" --waivers "${user_config.waivers_file}" <url-or-file> [more] [--json] [--round <1-3>] [--strict-apca]
```

- `--data-dir` names the plugin data folder. Commands run through the Bash
  tool do not get `CLAUDE_PLUGIN_DATA` in their environment, so always pass it.
  The script loads Playwright from there and saves its state there.
- `--waivers` uses the `waivers_file` option (default
  `.clear-paper-waivers.json`). A missing file means no waivers. An empty
  value also means no waivers.

## One-time setup

The audit needs Playwright and axe. Plugins ship without `node_modules`, so
install them once into the plugin data folder:

```sh
npm install --prefix "${CLAUDE_PLUGIN_DATA}" playwright@1.65.2 @axe-core/playwright@4.14.1
node "${CLAUDE_PLUGIN_DATA}/node_modules/playwright/cli.js" install chromium
```

The script also finds these packages in the current project, if it has them.
If they are missing, it prints the install commands and exits 1.

## Run

- Targets: `http://`, `https://`, `file:` URLs or local HTML file paths.
- Serve dynamic or module sites locally first, then pass the `http://` URL.
- Exit codes: `0` pass, `1` check or waiver failure, `2` bad usage (including
  `--round` above 3).
- The latest run is saved to `${CLAUDE_PLUGIN_DATA}/last-audit.json` (the
  `--data-dir` folder), never under `${CLAUDE_PLUGIN_ROOT}`. If that folder
  cannot be written (for example in a sandboxed eval run), the script tries
  `EVAL_AUDIT_DATA_DIR`, warns, and still prints the full report.

## What it checks

1. `axe`: WCAG 2.0/2.1/2.2 A, AA, AAA and best practice (enables
   `color-contrast-enhanced` 7:1).
2. `targets`: every interactive control at least 48x48 CSS px (inline sentence
   links exempt per WCAG 2.5.5).
3. `text-spacing`: WCAG 1.4.12 overrides with no clipped text or horizontal
   overflow.
4. `focus-2-4-13`: WCAG 2.2 SC 2.4.13 focus appearance across Tab-reachable
   controls (indicator present, >= 2 CSS px perimeter thickness, >= 3:1
   contrast, not obscured). Details: `references/focus-2-4-13.md`.
5. `apca`: APCA W3 Lc >= 75 body text (Lc >= 60 large text) informational
   report (`--strict-apca` makes it blocking). Details: `references/apca.md`.
6. `width-matrix`: horizontal overflow check across all 5 widths in
   `scripts/width-matrix.json` (`1440`, `1024`, `820`, `768`, `390`).
7. `reflow-320`: 320 CSS px viewport walk from top to bottom checking sideways
   overflow and banning `position: sticky` or `position: fixed`.

## Fix loop rules (3-round cap)

1. Run round 1 (`--round 1`). Fix every real failure in the page's HTML or CSS.
2. Never edit Clear Paper token files (`tokens.json`, `tokens.css` or
   `clear-paper.css`) to make an audit pass. Never hide or remove elements to
   dodge a check.
3. Re-run (`--round 2`, then `--round 3`). Stop after 3 rounds. If failures
   remain at round 3, report them plainly or record a time-boxed waiver per
   `references/waivers.md`.
4. Paste the real command output in your final report.

## Visual and extension follow-up

- Automated checks do not replace visual review. Tab through the page and
  inspect screenshots at desktop and 320px widths.
- For browser extensions, audit static popup or options HTML files directly,
  or load the unpacked extension in Playwright and audit the
  `chrome-extension://` URL.
