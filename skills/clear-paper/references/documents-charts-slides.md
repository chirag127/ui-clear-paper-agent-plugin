# Clear Paper for documents, charts and slides

Use the exact Clear Paper palette and typography outside web pages too:
Typst or HTML-to-PDF documents, data charts, SVG diagrams and slide decks.

## Fixed palette (all 7:1+ on canvas and surface)

| Role | Token | Hex |
| --- | --- | --- |
| Page background | `--color-canvas` | `#FAF7F0` |
| Panel / callout fill | `--color-surface` | `#F1EBDD` |
| Input / table highlight | `--color-field` | `#FFFDF8` |
| Primary ink | `--color-text` | `#1A1713` |
| Secondary / axis label | `--color-text-muted` | `#3D372F` |
| Rules and borders | `--color-border` | `#5C5346` |
| Primary series / link | `--color-primary` | `#0A3C8C` |
| Positive / pass | `--color-success` | `#095225` |
| Caution / warn | `--color-warning` | `#6F3800` |
| Negative / fail | `--color-error` | `#8A1919` |
| Highlight band | `--color-term-selection` | `#F5E08C` |

Keep one light theme everywhere. Never add a dark slide theme or dark-mode SVG
swap.

## Documents (Typst, HTML print, Markdown exports)

- Font: Atkinson Hyperlegible for body and headings, Atkinson Hyperlegible Mono
  for code. Add Noto Sans Devanagari and Noto Sans Oriya when rendering Hindi
  or Odia.
- Body size: at least 12pt in print (1.25rem on screen), line height 1.6 to 1.7.
- Measure: keep body lines near 60 to 65 characters (never above 80).
- Alignment: left-aligned body text; never justified paragraphs.
- Emphasis: bold (`700`) only. Never italics, all caps or light weights.
- Headings: plain hierarchy with size and weight; one H1 per document.
- Callouts: `--color-surface` fill with a thick left border (`--status-bar-width`),
  an explicit label ("Note", "Warning", "Error") and an icon.

## Charts and diagrams

- Plot background: flat `--color-canvas`. Gridlines: thin `--color-border` or
  dashed lines that never obscure data marks.
- Direct labels: label series and key values directly on the chart instead of
  relying on hover tooltips or distant colour legends.
- Redundant encoding: pair every series colour with a distinct pattern, dash
  style or point shape (circle, square, triangle, diamond) so colour is never
  the sole cue.
- Series order (all >= 7:1 on `#FAF7F0` and `#F1EBDD`):
  1. `#0A3C8C` (primary blue)
  2. `#095225` (success green)
  3. `#6F3800` (warning brown)
  4. `#5A2A82` (visited purple)
  5. `#8A1919` (error red)
  6. `#004D61` (syntax teal)
- Text inside charts: at least 14px equivalent, weight 400 or 700, `#1A1713` or
  `#3D372F`. Never put text on top of a filled bar unless the pair hits 7:1
  (for example `#FFFFFF` on `#0A3C8C`).
- Static output: no animated transitions on hover, load or filter.

## Slides

- One main idea per slide with a short, plain H2 title (left-aligned).
- Body text at least 24px equivalent on a 1280x720 canvas; footnotes at least
  18px. Keep at most 4 to 5 short bullets per slide.
- Generous margins and flat `--color-canvas` background. Use `--color-surface`
  for one comparison box or code block.
- No slide transitions, build animations, background photos behind text or
  decorative gradients.
- Provide alt text for every chart or diagram exported with the deck.
