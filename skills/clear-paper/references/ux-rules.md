# Clear Paper UX and component rules

Clear Paper sets the visual floor. This file adds the layout, interaction,
state and copy rules that turn compliant markup into clear, fast software.

## Components to reuse first

Read `clear-paper.css` before writing custom CSS. Reuse these built-in classes:

- **Page**: `.skip-link`, `.site-header`, `.site-nav`, `.site-footer`,
  `.container`, `.section`, `.stack`, `.stack-lg`, `.cluster`.
- **Text**: `.display`, `.text-small`, `.text-muted`, `.visually-hidden`.
- **Actions**: `.btn`, `.btn--secondary`, `.btn--danger`.
- **Forms**: `.field`, `.label`, `.hint`, `.input`, `.select`, `.textarea`,
  `.choice`, `.field--error`, `.error-text`, `.error-summary`.
- **Feedback**: `.alert` with `.alert--success`, `.alert--warning`,
  `.alert--error`, `.alert--info`, `.alert__icon`, `.alert__body`,
  `.alert__label`. Inline status: `.status` (neutral) and `.status--success`,
  `.status--warning`, `.status--error`.
- **Content**: `.card`, `.card-grid`, `.table`, `<details>`, `.icon`.

## Hierarchy and flow

- Keep one solid primary `.btn` visible on load. Never hide it inside a closed
  `<details>`. Use `.btn--secondary` for secondary actions.
- Landing pages open with a plain H1, one lead paragraph and the main action.
  Skip decorative hero bands.
- Group related items with space (`--space-*`) and headings. Use `.card` and
  `.card-grid` only for items people compare (plans, items, records), not to
  wrap every section.
- Shorten flows with sensible defaults and fewer steps. Offer Undo instead of
  confirmation dialogs.
- Use `<details>` or an inline expandable panel instead of a modal dialog.
- Do not repeat the same action label as section heading, intro sentence and
  button text.
- Follow the heading outline strictly. A sub-panel inside an H2 section uses H3.

## States built into markup

Build every state into the page and toggle visibility with the HTML `hidden`
attribute, never inline `style` attributes:

- **Empty**: explain what goes here, why it is empty and give one clear next
  action.
- **Validation error**: show `.error-summary` at the top with links to each
  invalid field, plus `.error-text` beside the field.
- **Loading**: keep the button focusable. Set `aria-disabled="true"` and
  `aria-busy="true"`, change its label to the active verb ("Saving role"), and
  announce progress in a `role="status"` live region.
- **Failure**: render an `.alert.alert--error` near the action that states what
  failed and how to retry.
- **Destructive action**: after delete, remove, suspend or cancel, show a
  success alert that names the affected item and provides an Undo button.
- **State sync**: after any action or undo, update every counter, row and
  summary on the page. Replace an alert whole, including its buttons.

## Tables and controls

- Prose stays at `var(--measure)`. A data table may span the container width.
- At most two labelled buttons per row, or one `<details>` disclosure per row.
- Per-row controls name the row item ("Edit role for Alice Kim").
- Reserve `.btn--danger` for final destructive actions, never repeated as a
  solid red button on every row.
- Links outside running text (cards, nav, action lists) need `display: block`
  or `flex` and `min-block-size: var(--target)`.

## Copy, links and safety

- Keep labels short and specific. Buttons name the action ("Save changes").
- Show units beside every number ("9 USD per person per month"). Keep ranges
  and limits consistent everywhere on the page.
- Use identical markup, icon and field order for repeated metadata (author,
  date, reading time).
- Wrap text; never truncate with `text-overflow: ellipsis`.
- Give every link a real destination that matches its text. No dead `#` stubs
  or duplicate links to one anchor.
- Write dynamic messages with `textContent`, never `innerHTML` with user input.

## Accessibility details

- **Forced colors**: use real borders (`--border-width`), not `box-shadow` alone,
  for card edges, inputs and focus boundaries.
- **More contrast**: under `@media (prefers-contrast: more)`, map muted text to
  `--color-text` and thicken borders.
- **Methods adopted from frontend-aesthetics**: state exact tokens up front,
  write positive specs per design area (type, colour, motion, backgrounds,
  layout) and name generic defaults to avoid.

## Generic defaults to avoid

- Inter or Roboto font swaps.
- Purple or mesh gradients, grain textures, glassmorphism and `backdrop-filter`.
- Hero banners, identical rounded cards for every block, eyebrow labels above
  headings, one accented word in a headline, decorative `01 / 02 / 03` badges
  (real ordered steps use `<ol>`), arrows appended to links, dark mode and
  kinetic or scroll-driven animation.
