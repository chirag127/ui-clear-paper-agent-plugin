---
okf_version: "0.3"
type: Index
title: ak-ui-clear-paper plugin knowledge
description: Durable notes for the ak-ui-clear-paper plugin, its Clear Paper theme lock, accessibility audit engine and MV3 extension patterns.
tags: [clear-paper, accessibility, wcag-aaa, plugin, claude-code]
license: MIT
---

# ak-ui-clear-paper plugin knowledge

- [Decisions](decisions.md): APCA implementation choice, 3-round audit cap,
  waiver guardrails, runtime Playwright dependency lookup and token syncing.
- Components: `agents/ui-styler.md`, `skills/clear-paper/`,
  `skills/clear-paper-audit/`, `skills/clear-paper-extension/`.
- Source tokens snapshot: `src/tokens.json` (from `chirag127/clear-paper`
  commit `211ef00`, v0.2.1 plus `--measure: 56ch`), rendered to `skills/clear-paper/references/tokens.md` via
  `npm run tokens`.
- Checks: see `AGENTS.md` for typecheck, lint, test and plugin validation.
