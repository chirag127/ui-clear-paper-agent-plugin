---
okf_version: "0.3"
type: Decision
title: ak-ui-clear-paper design decisions
description: Key engineering decisions for the Clear Paper plugin, audit engine, APCA calculation and dependency loading.
tags: [clear-paper, decisions, audit, apca, wcag-aaa]
license: MIT
generated: { by: claude-code, at: 2026-12-09 }
---

# ak-ui-clear-paper design decisions

## 1. Pure TypeScript APCA W3 0.0.98G-4g implementation

`apca-w3` ships under a Limited W3 License rather than MIT. To keep this plugin
cleanly MIT-licensed with zero extra runtime packages, `scripts/lib/apca.ts`
implements the published APCA W3 0.0.98G-4g formula directly and verifies its
output against known reference pairs (`#000000/#FFFFFF`, `#FFFFFF/#000000`,
`#888888/#FFFFFF`, and Clear Paper's own pairs) in `tests/audit.test.ts`.

## 2. WCAG 2.2 AAA is normative; APCA is informational by default

WCAG 2.2 AAA (`7:1` via axe `wcag2aaa`) is the normative standard. WCAG 3 and
APCA remain drafts, so `audit.mjs` reports `apca` as `INFO` by default and
provides `--strict-apca` when a project wants `|Lc| >= 75` (`>= 60` large text)
to block.

## 3. Three-round audit cap and strict waiver guardrails

The audit loop caps automatic fix rounds at `MAX_AUDIT_ROUNDS = 3` so an agent
cannot spin indefinitely on an external constraint. Waivers must carry `id`,
`check`, `match`, `reason`, `owner` and an ISO `expires` date. Expired waivers
fail the run, and waivers matching token files or token variables are rejected
outright so nothing can weaken Clear Paper tokens.

## 4. Runtime dependency lookup in `CLAUDE_PLUGIN_DATA`

Claude Code does not auto-install `node_modules` for installed plugins.
`audit-engine.ts` resolves `playwright` and `@axe-core/playwright` from the
plugin directory first (dev checkouts), then the `--data-dir` folder, then
`CLAUDE_PLUGIN_DATA` when the process has it, then the current project
directory. When absent, it prints the exact pinned install commands and exits 1.

Commands Claude runs through the Bash tool do not receive `CLAUDE_PLUGIN_DATA`
(plugins reference, "Where each variable resolves"). So the skill body writes
`--data-dir "${CLAUDE_PLUGIN_DATA}"`, which Claude Code substitutes inline. The
same folder holds `last-audit.json`.

Eval runs (2026-12-09) get a temporary home, and the shell sandbox hides the
real home. Only `EVAL_*` variables reach them (plugin-evals docs, "How runs
are isolated"). So the lookup also tries `EVAL_AUDIT_DATA_DIR`, and `audit.mjs`
copies `EVAL_PLAYWRIGHT_BROWSERS_PATH` to `PLAYWRIGHT_BROWSERS_PATH`. Because
the skill always passes `--data-dir "${CLAUDE_PLUGIN_DATA}"`, which may be
unwritable inside the sandbox, `persistRoundState` falls back to
`EVAL_AUDIT_DATA_DIR` and never throws; it emits a `WARN state:` line and still
prints the full report. Not yet confirmed in a sandboxed run: no WSL2 distro
was installed on the build host.

## 5. Bundled generated `tokens.md`

Instead of running a shell command to `cat` a machine-specific path on every
skill load, `src/tokens.json` snapshots `chirag127/clear-paper` and
`npm run tokens` generates `skills/clear-paper/references/tokens.md`. Users
with a local checkout can also set `userConfig.clear_paper_dir`.

The snapshot is commit `211ef00` (2026-12-09), which is v0.2.1 plus
`--measure: 56ch`. The v0.2.1 tag still ships `65ch`. No release tag holds
`211ef00` yet, so the snapshot, `tokens.md` and the jsDelivr CSS URL all pin
the full commit SHA (`CLEAR_PAPER_COMMIT` in `src/gen-tokens.ts`). A test
keeps them in step. Move all three to a tag once Clear Paper cuts v0.2.2.

## 6. SC 2.4.13 same-pixel model

`focus.ts` (2026-12-09) paints the band of pixels around the control edge in
both states. The border sits inside the edge. The outline (with its offset)
and solid rings sit outside. It compares each pixel with itself before focus,
as SC 2.4.13 asks. It passes only when changed pixels of at least 3:1 add up
to 2px. Shadows count only with 0 offset, at spread less half the blur. The
model uses the top border as a stand-in for the whole perimeter.
