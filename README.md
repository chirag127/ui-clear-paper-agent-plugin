# ui-clear-paper-agent-plugin (ak-ui-clear-paper)

Clear Paper WCAG 2.2 AAA theme lock, accessibility audit and browser-extension
patterns for Claude Code and other coding agents.

Every own UI gets one flat light theme, 7:1 text contrast, Atkinson Hyperlegible
typography, 48px interactive targets, visible dual-ring focus and zero motion.
Third-party forks keep their own design system.

## Install (Claude Code)

```text
/plugin marketplace add chirag127/agent-plugins
/plugin install ak-ui-clear-paper@agent-plugins
```

Needs Claude Code 2.1.331 or newer.

### Optional settings (`userConfig`)

| Option | Purpose | Default |
| --- | --- | --- |
| `clear_paper_dir` | Local checkout of `chirag127/clear-paper` | Empty (uses jsDelivr CDN pinned to commit `211ef00` and bundled tokens) |
| `waivers_file` | Path to the JSON waivers file that `clear-paper-audit` passes as `--waivers`. A missing file means no waivers | `.clear-paper-waivers.json` |

### Audit script one-time setup

`clear-paper-audit` runs Playwright and `@axe-core/playwright`. Because
installed plugins do not ship `node_modules`, install them once into the plugin
data folder (or in your project).

The plugin data folder is `~/.claude/plugins/data/ak-ui-clear-paper-agent-plugins/`.
Claude Code builds the name from the plugin id `ak-ui-clear-paper@agent-plugins`
and replaces each character other than a letter, digit, `_` or `-` with `-`.
Below, `<data-dir>` stands for that folder.

```sh
npm install --prefix "<data-dir>" playwright@1.65.2 @axe-core/playwright@4.14.1
node "<data-dir>/node_modules/playwright/cli.js" install chromium
```

The skill passes the folder to the script as `--data-dir`. To run the script
by hand, pass `--data-dir "<data-dir>"` yourself.

## Components

### Agents

| Agent | What it does |
| --- | --- |
| `ui-styler` | Styles CSS, Tailwind and UI components using Clear Paper in own projects (preloads `clear-paper`), or the upstream design system in forks. Uses `model: inherit`. |

### Skills

| Skill | What it does |
| --- | --- |
| `clear-paper` | Theme lock for own UIs, documents, charts and slides. Includes generated `references/tokens.md`, `references/ux-rules.md` and `references/documents-charts-slides.md`. |
| `clear-paper-audit` | Runs `scripts/audit.mjs`: axe WCAG 2.2 AAA (7:1), 48px targets, WCAG 1.4.12 text spacing, WCAG 2.2 SC 2.4.13 focus appearance, APCA `Lc >= 75` report, 5-width matrix (`1440`, `1024`, `820`, `768`, `390`) and 320px walk. Supports time-boxed waivers and a 3-round fix cap. |
| `clear-paper-extension` | Manifest V3 patterns for Chrome, Edge and Firefox extensions: offline CSS and fonts, toolbar actions, popups, options pages, container-query side panels and shadow-DOM widgets. |

## Develop

Needs Node 23.6 or newer (native TypeScript type stripping).

```sh
npm install
npm run tokens
npm run build
npm run typecheck
npm run lint
npm test
claude plugin validate .
claude plugin eval . --scaffold --allow-tools "Bash(node *)"
```

The eval run needs both flags. `--scaffold` seeds the test page, and the
`Bash(node *)` grant lets the audit script run. Shell grants need Claude
Code's OS sandbox, so on Windows run evals under WSL2.

Eval runs get a temporary home. The shell sandbox hides your real home and
Claude Code config, and only `EVAL_*` variables reach the run. So the plugin
data folder from "Audit script one-time setup" is not readable there.
Install the packages and Chromium into a folder outside your home. Then
export two variables before `claude plugin eval`:

```sh
export EVAL_AUDIT_DATA_DIR=/opt/cp-audit
export EVAL_PLAYWRIGHT_BROWSERS_PATH=/opt/cp-audit/browsers
npm install --prefix "$EVAL_AUDIT_DATA_DIR" playwright@1.65.2 @axe-core/playwright@4.14.1
PLAYWRIGHT_BROWSERS_PATH="$EVAL_PLAYWRIGHT_BROWSERS_PATH" node "$EVAL_AUDIT_DATA_DIR/node_modules/playwright/cli.js" install chromium
```

The script looks for Playwright in `EVAL_AUDIT_DATA_DIR`. It passes
`EVAL_PLAYWRIGHT_BROWSERS_PATH` on as `PLAYWRIGHT_BROWSERS_PATH`. If
`--data-dir` cannot be written in the sandbox, the script tries
`EVAL_AUDIT_DATA_DIR`, prints a `WARN state:` note, and still outputs the full
report. UNTESTED: this setup is not yet confirmed in a sandboxed eval run under
WSL2 or Linux.

## Credits

- [Clear Paper](https://github.com/chirag127/clear-paper) design system and
  tokens (`tokens/tokens.json` at commit `211ef00`, which is v0.2.1 plus
  `--measure: 56ch`, MIT).
- [Claude Cookbook: Prompting for frontend aesthetics](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics)
  and [anthropics/skills frontend-design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md)
  for structured area rules, positive specs, token-first planning and isolated
  review passes (adapted strictly under Clear Paper).
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) (including SC 2.4.13 Focus
  Appearance, SC 1.4.10 Reflow, SC 1.4.12 Text Spacing and SC 2.5.5 Target Size)
  and the published [APCA W3 0.0.98G-4g](https://github.com/Myndex/apca-w3)
  contrast model (formula reimplemented; no code copied).
- Three-round finish-gate cap adapted from the
  [taste-skill](https://github.com/Leonxlnx/taste-skill) gate pattern
  (`scripts/gate.mjs`, MIT; gate structure only; its visual defaults are not
  used).

## License

MIT. Copyright (c) 2026 Chirag Singhal.
