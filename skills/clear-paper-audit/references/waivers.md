# Audit waivers

A waiver lets an audit pass when a documented, temporary external constraint
prevents fixing a finding immediately (for example a third-party embedded
widget).

## Rules

- **Never waive token edits**: waivers cannot excuse modifying Clear Paper
  tokens (`tokens.json`, `tokens.css`, `clear-paper.css`, `--color-*`,
  `--text-*`, `--leading-*`). The audit script rejects any such waiver.
- **Time-boxed**: every waiver must have an ISO expiry date (`YYYY-MM-DD`).
  An expired waiver fails the audit with exit code 1.
- **Scoped**: match one specific `check` and a narrow substring of the finding,
  never a wildcard.
- **Owned**: include `owner` and `reason` so the team knows who removes it.
- **3-round cap**: do not add waivers before trying to fix the page in up to
  3 audit rounds.

## File format

Save waivers at the path configured in the `waivers_file` option (default
`.clear-paper-waivers.json`, relative to the current folder). The skill
command passes it as `--waivers "${user_config.waivers_file}"`. A missing file
means no waivers.

```json
{
  "waivers": [
    {
      "id": "third-party-map-zoom",
      "check": "targets",
      "match": "button#map-zoom-in is 32x32 px",
      "reason": "Rendered inside upstream map library; wrapper upgrade tracked in issue #42",
      "owner": "ui-team",
      "expires": "2027-03-01"
    }
  ]
}
```

Valid `check` values:
`axe`, `targets`, `text-spacing`, `focus-2-4-13`, `apca`, `width-matrix`,
`reflow-320`.

Waived findings still appear in the audit report marked `[WAIVED <id> until <date>]`.
