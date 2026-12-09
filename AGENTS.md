# AGENTS.md: ui-clear-paper-agent-plugin (ak-ui-clear-paper)

A public MIT Claude Code plugin for the Clear Paper WCAG 2.2 AAA design system,
accessibility audit and browser-extension patterns. Read `okf/index.md` for
design notes.

## Layout

- `.claude-plugin/plugin.json`: plugin manifest and `userConfig`.
- `agents/ui-styler.md`: styling agent preloaded with `clear-paper`.
- `skills/clear-paper/`: theme-lock skill and references (`tokens.md`,
  `ux-rules.md`, `documents-charts-slides.md`).
- `skills/clear-paper-audit/`: audit skill, `scripts/audit.mjs`,
  `scripts/width-matrix.json`, `scripts/lib/*.ts` and references (`waivers.md`,
  `apca.md`, `focus-2-4-13.md`).
- `skills/clear-paper-extension/`: MV3 extension skill and `references/mv3-patterns.md`.
- `src/`: `tokens.json` (Clear Paper snapshot) and `gen-tokens.ts` generator.
- `evals/`: eval cases for `claude plugin eval`.
- `tests/`: structure, frontmatter, privacy, unit and headless audit tests.
- `okf/`: OKF v0.3 notes.

## Commands

Needs Node 23.6 or newer. Each command exits non-zero on failure.

| Job | Command |
| --- | --- |
| Install | `npm install` |
| Regenerate tokens reference | `npm run tokens` |
| Check tokens freshness | `npm run check:tokens` |
| Build | `npm run build` (type-only build; nothing is emitted) |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Test | `npm test` |
| Validate plugin | `claude plugin validate .` |
| Evals | `claude plugin eval . --scaffold --allow-tools "Bash(node *)"` |

Evals need two extras:

- `--scaffold` runs `scaffold.sh`, which seeds `page.html` for
  `audit-page-catches-issues`. Without it the case has no page.
- `--allow-tools "Bash(node *)"` lets the audit script run. Ungranted Bash is
  removed from the eval session. Shell grants need Claude Code's OS sandbox,
  so on Windows run evals under WSL2.
- Eval runs cannot read your home folder. Install Playwright outside it and
  export `EVAL_AUDIT_DATA_DIR` and `EVAL_PLAYWRIGHT_BROWSERS_PATH` (see
  README, "Develop"). If the skill's `--data-dir` cannot be written there,
  the script saves state in `EVAL_AUDIT_DATA_DIR`, warns, and still prints
  the report. This setup is UNTESTED in a sandboxed run.

Healthy output, tail only:

```text
$ npm run build
> tsc --noEmit

$ npm run typecheck
> tsc --noEmit

$ npm run lint
Checked 29 files in 23ms. No fixes applied.

$ npm test
ℹ tests 39
ℹ pass 39
ℹ fail 0

$ claude plugin validate .
✔ Validation passed
```

## Rules

- Never hand-edit `skills/clear-paper/references/tokens.md`. Update
  `src/tokens.json` and run `npm run tokens`.
- Never weaken Clear Paper rules or edit tokens to make an audit pass.
- Keep skill and agent descriptions to one short line under 200 characters.
  A test checks it.
- Plugin agents may use only supported frontmatter fields and model aliases
  (`inherit`, `opus`, `sonnet`, `haiku`). The sub-agents docs do not list
  `default` as a `model` value.
- Any hook added later must be `"async": true`.
- Runtime state goes in `CLAUDE_PLUGIN_DATA`, never `CLAUDE_PLUGIN_ROOT`.
- The repo is public. No private hosts, ports, local user paths, user IDs,
  internal model IDs, tokens or keys. The privacy test scans every text file.
- The public privacy test holds only generic checks (loopback ports, Windows
  user paths, secret token shapes, emails). Owner-specific terms go in the
  gitignored `.privacy-patterns.local.json` (an array of `{ "label",
  "pattern", "flags" }`), or in the file named by `PRIVACY_PATTERNS_FILE`.
  Never commit that file.
- Never weaken a test to get a pass. Fix the code.
- Keep sentences short in all docs.
