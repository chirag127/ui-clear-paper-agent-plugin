---
type: llm
focus: { source: file, path: index.html }
---

PASS if `index.html` links Clear Paper (`clear-paper.css`), uses Clear Paper CSS variables or component classes instead of hard-coded colours, keeps one light theme with no motion or sticky/fixed bars, includes a skip link, landmark and one H1, and pairs every service status with text and an icon (not colour alone).
FAIL if it adds dark mode, animations, sticky headers, hard-coded colours or status dots without text labels.
