# WCAG 2.2 SC 2.4.13 Focus Appearance

WCAG 2.2 Success Criterion 2.4.13 (Focus Appearance, Level AAA) requires every
keyboard-focusable control to display a clear, high-contrast focus indicator
with sufficient area.

## What `audit.mjs` checks

`focusAppearanceCheck` walks focusable controls with the real `Tab` key so
`:focus-visible` triggers just as it does for a keyboard user. For each
control, it compares the unfocused and focused computed styles and requires:

1. **Visible**: the focused control is not hidden (`display: none`,
   `visibility: hidden`, or `<= 1px` box).
2. **State change**: focus visibly changes the outline, a solid `box-shadow`
   ring, border or background.
3. **Same-pixel contrast >= 3:1**: SC 2.4.13 asks for 3:1 contrast between
   the same pixels in the focused and unfocused states. The check paints the
   band of pixels around the control edge in both states. The border sits
   inside the edge. The outline (with its `outline-offset`) and solid rings sit
   outside it. Each pixel is compared with itself before focus. A border or
   outline that was already visible is compared with its own unfocused colour,
   not with the page. So a `3px` border that shifts from `#000` to `#111`
   (1.11:1) fails. Pixels that were page background before focus are compared
   with that background.
4. **Thickness >= 2 CSS px**: the changed pixels that reach 3:1 must add up
   to at least `2px` around the perimeter. Each part is scored on its own. A
   thin strong part cannot borrow thickness from a wide faint part. So a `1px`
   dark outline plus a faint `6px` halo fails. A ring that keeps its size but
   changes colour by 3:1 or more counts at full size.
5. **Solid rings only**: a `box-shadow` counts only with `0` x and y offset.
   Its credited thickness is its spread less half its blur. An offset or
   blurred drop shadow is not a ring.
6. **Background change**: a background change replaces the rules above only
   when the focused and unfocused backgrounds differ by at least `3:1`. A faint
   tint does not count, so a `1px` outline plus a tint fails.

The model follows the top edge (`border-top`) as a stand-in for the whole
perimeter.

## Clear Paper focus pattern

Clear Paper provides a dual-ring `:focus-visible` indicator in
`clear-paper.css`:

```css
:focus-visible {
  outline: 3px solid var(--color-focus-inner);
  outline-offset: 3px;
  box-shadow: 0 0 0 6px var(--color-focus-outer);
}
```

- Inner ring: `3px` `--color-focus-inner` (`#1A1713`), high contrast on light
  canvas and surface.
- Outer halo: `6px` `--color-focus-outer` (`#FFD21F`), visible even next to
  dark buttons.
- Forced colors: `@media (forced-colors: active)` keeps `outline: 3px solid Highlight`
  because `box-shadow` is suppressed in forced-colors mode.

## Common failures and fixes

- **`outline: none` or `outline: 0`**: remove the reset so Clear Paper's
  `:focus-visible` ring applies.
- **1px outline**: increase to `3px` using Clear Paper's standard focus rule.
- **Low-contrast ring**: use `--color-focus-inner` and `--color-focus-outer`
  instead of a faint accent colour.
- **Clipped ring**: remove `overflow: hidden` from a tight wrapper around
  buttons or links so the `outline-offset` and outer halo are not cut off.
