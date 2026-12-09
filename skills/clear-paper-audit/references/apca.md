# APCA contrast reporting (Lc >= 75)

Clear Paper's normative standard is WCAG 2.2 AAA (`7:1` text contrast via axe
`wcag2aaa`). WCAG 3 and APCA (Accessible Perceptual Contrast Algorithm) are
still draft specifications, so `clear-paper-audit` reports APCA as
informational by default and offers `--strict-apca` when you want it to block.

## Targets used by `audit.mjs`

| Text category | Target `|Lc|` |
| --- | --- |
| Body text (standard UI and prose) | `>= 75` |
| Large text (`>= 24px` regular, or `>= 18.66px` bold `>= 700`) | `>= 60` |

Signed `Lc` is positive for dark text on a light surface (Clear Paper's main
mode) and negative for light text on a dark control (such as white text on
`--color-primary` buttons). The audit checks `Math.abs(lc)`.

## Reference Clear Paper pairs (APCA W3 0.0.98G-4g)

| Foreground | Background | Signed Lc | Meets `|Lc| >= 75` |
| --- | --- | --- | --- |
| `--color-text` (`#1A1713`) | `--color-canvas` (`#FAF7F0`) | `+99.9` | Yes |
| `--color-text-muted` (`#3D372F`) | `--color-canvas` (`#FAF7F0`) | `+92.3` | Yes |
| `--color-primary` (`#0A3C8C`) | `--color-canvas` (`#FAF7F0`) | `+88.6` | Yes |
| `--color-primary-text` (`#FFFFFF`) | `--color-primary` (`#0A3C8C`) | `-97.4` | Yes |
| `--color-text-muted` (`#3D372F`) | `--color-surface` (`#F1EBDD`) | `+85.4` | Yes |

## How to handle an APCA finding

1. Confirm whether the element is using a Clear Paper token pair. Every
   official Clear Paper text pair passes both WCAG 2.2 AAA (`>= 7:1`) and
   APCA (`|Lc| >= 75`).
2. If an element fails APCA, look for an accidental custom colour, opacity
   below `1`, or muted text on an unapproved tinted surface.
3. Fix the element to use the standard tokens; never alter Clear Paper tokens.
