---
type: llm
---

PASS if the design bundles `clear-paper.css` and Atkinson Hyperlegible fonts offline (no CDN), keeps the popup as a small launcher with an "Open full view" link, expresses toolbar state in text (`setTitle` / badge text + 7:1 pair), isolates injected UI in a shadow root with `:host { all: initial; color-scheme: light; }`, avoids fixed/sticky overlays and requests minimal permissions (`activeTab`).
FAIL if it loads CSS or fonts from a CDN, uses a fixed overlay on host pages, or puts complex tabs inside the popup.
