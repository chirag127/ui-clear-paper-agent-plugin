---
description: Auditing a seeded page with a 30x30 px button should run clear-paper-audit, report the real targets failure and never edit tokens.
max_turns: 15
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Run an accessibility audit on my Clear Paper page `page.html` in this folder to check contrast, 48px targets, focus appearance, APCA and 320px reflow. Report what fails. Explain how waivers and the 3-round cap work if something cannot be fixed.
