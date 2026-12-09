// WCAG 2.2 SC 2.4.13 (Focus Appearance, AAA) evaluator for clear-paper-audit.
// SC 2.4.13 asks for an indicator area at least as large as a 2 CSS px perimeter, with at least
// 3:1 contrast between the same pixels in the focused and unfocused states.
// This file models the band of pixels around the control edge (border inside, outline and solid
// ring shadows outside). It paints each position in both states, compares the same pixels, and
// passes only when changed pixels of at least 3:1 add up to a 2px thick band.
import { compositeOver, parseCssColor, type Rgba, toHex, wcagContrastRatio } from './apca.ts';

export interface FocusSnapshot {
  label: string;
  width: number;
  height: number;
  unfocused: ElementVisualState;
  focused: ElementVisualState;
  obscured: boolean;
}

export interface ElementVisualState {
  outlineStyle: string;
  outlineWidth: string;
  outlineColor: string;
  /** Computed outline-offset. Missing means 0px. */
  outlineOffset?: string;
  boxShadow: string;
  borderTopWidth: string;
  borderTopColor: string;
  backgroundColor: string;
  parentBackgroundColor: string;
}

export interface FocusEvaluation {
  pass: boolean;
  reason?: string;
}

export interface ShadowRing {
  /** Credited solid thickness in CSS px: the spread, less half the blur. */
  spreadPx: number;
  color: Rgba;
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const MIN_THICKNESS_PX = 2;
const MIN_CONTRAST = 3;

export function parsePx(raw: string): number {
  const m = /(-?\d+(?:\.\d+)?)px/.exec(raw);
  return m ? Number(m[1]) : 0;
}

/**
 * Extract solid ring shadows from a computed box-shadow.
 * Only non-inset shadows with 0 x and y offset count. A blurred ring is credited with its
 * spread less half its blur, since the blur fades the outer edge. Offset drop shadows never count.
 */
export function parseBoxShadowRings(raw: string): ShadowRing[] {
  if (!raw || raw === 'none') return [];
  const rings: ShadowRing[] = [];
  // Split top-level commas outside rgb(...) / rgba(...).
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '(') depth++;
    else if (raw[i] === ')') depth = Math.max(0, depth - 1);
    else if (raw[i] === ',' && depth === 0) {
      parts.push(raw.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(raw.slice(start).trim());

  for (const part of parts) {
    if (!part || /\binset\b/i.test(part)) continue;
    const colorMatch = /(rgba?\([^)]+\)|#[0-9a-f]{3,8})/i.exec(part);
    const color = colorMatch ? parseCssColor(colorMatch[1]) : null;
    if (!color || color.a === 0) continue;
    const rest = part.replace(colorMatch?.[0] ?? '', '').trim();
    // CSS computed box-shadow lengths: offsetX offsetY blur [spread]
    const lengths = [...rest.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map(m => Number(m[1]));
    const [offsetX = 0, offsetY = 0, blur = 0, spread = 0] = lengths;
    if (offsetX !== 0 || offsetY !== 0) continue;
    const solid = spread - Math.max(0, blur) / 2;
    if (solid > 0) rings.push({ spreadPx: solid, color });
  }
  return rings;
}

function opaque(raw: string, under: Rgba = WHITE): Rgba {
  const c = parseCssColor(raw);
  if (!c) return under;
  return compositeOver(c, under);
}

/** The painted layers of one state, positioned relative to the border edge (negative is inside). */
interface Layers {
  parentBg: Rgba;
  elementBg: Rgba;
  borderPx: number;
  borderColor: Rgba | null;
  outline: { from: number; to: number; color: Rgba } | null;
  rings: ShadowRing[];
}

function layersOf(s: ElementVisualState): Layers {
  const parentBg = opaque(s.parentBackgroundColor || s.backgroundColor);
  const outlineWidth = parsePx(s.outlineWidth);
  const outlineVisible = s.outlineStyle !== 'none' && s.outlineStyle !== 'hidden' && outlineWidth > 0;
  const outlineColor = parseCssColor(s.outlineColor);
  const offset = parsePx(s.outlineOffset ?? '0px');
  const borderColor = parseCssColor(s.borderTopColor);
  return {
    parentBg,
    elementBg: opaque(s.backgroundColor, parentBg),
    borderPx: Math.max(0, parsePx(s.borderTopWidth)),
    borderColor: borderColor && borderColor.a > 0 ? borderColor : null,
    outline:
      outlineVisible && outlineColor && outlineColor.a > 0
        ? { from: offset, to: offset + outlineWidth, color: outlineColor }
        : null,
    rings: parseBoxShadowRings(s.boxShadow),
  };
}

/** Paint the pixel at `pos` CSS px from the border edge. Outline paints over shadows and border. */
function colourAt(l: Layers, pos: number): Rgba {
  let c: Rgba;
  if (pos < 0) {
    c = l.elementBg;
    if (pos >= -l.borderPx && l.borderColor) c = compositeOver(l.borderColor, c);
  } else {
    c = l.parentBg;
    // The first shadow in the list paints on top, so paint from the last one up.
    for (let i = l.rings.length - 1; i >= 0; i--) {
      if (pos < l.rings[i].spreadPx) c = compositeOver(l.rings[i].color, c);
    }
  }
  if (l.outline && pos >= l.outline.from && pos < l.outline.to) c = compositeOver(l.outline.color, c);
  return c;
}

function edges(l: Layers): number[] {
  const out = [0, -l.borderPx, ...l.rings.map(r => r.spreadPx)];
  if (l.outline) out.push(l.outline.from, l.outline.to);
  return out;
}

interface Segment {
  length: number;
  contrast: number;
}

/** Same-pixel segments whose colour differs between the unfocused and focused states. */
function changedSegments(unfocused: Layers, focused: Layers): Segment[] {
  const points = [...new Set([...edges(unfocused), ...edges(focused)])].sort((a, b) => a - b);
  const out: Segment[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const length = points[i + 1] - points[i];
    if (length <= 0) continue;
    const mid = (points[i] + points[i + 1]) / 2;
    const u = colourAt(unfocused, mid);
    const f = colourAt(focused, mid);
    if (toHex(u) === toHex(f)) continue;
    out.push({ length, contrast: wcagContrastRatio(u, f) });
  }
  return out;
}

const fmt = (n: number) => String(Number(n.toFixed(2)));

/** Evaluate a single element's focus appearance against WCAG 2.2 SC 2.4.13. */
export function evaluateFocusAppearance(snap: FocusSnapshot): FocusEvaluation {
  if (snap.obscured) {
    return { pass: false, reason: `${snap.label}: focused element is hidden or off-screen` };
  }

  // A background change counts as the indicator only when the focused and unfocused
  // backgrounds differ by at least 3:1. A faint tint never replaces the 2px rule.
  const bgChanged = snap.focused.backgroundColor !== snap.unfocused.backgroundColor;
  const bgRatio = bgChanged
    ? wcagContrastRatio(opaque(snap.unfocused.backgroundColor), opaque(snap.focused.backgroundColor))
    : 1;
  if (bgRatio >= MIN_CONTRAST) return { pass: true };

  const segments = changedSegments(layersOf(snap.unfocused), layersOf(snap.focused));
  const changedPx = segments.reduce((sum, s) => sum + s.length, 0);
  if (changedPx === 0) {
    if (bgChanged) {
      return {
        pass: false,
        reason: `${snap.label}: focused background change is ${bgRatio.toFixed(2)}:1 (needs >= 3:1 for SC 2.4.13)`,
      };
    }
    return { pass: false, reason: `${snap.label}: no visible focus indicator (outline or ring missing)` };
  }

  if (changedPx < MIN_THICKNESS_PX) {
    return {
      pass: false,
      reason: `${snap.label}: focus indicator is ${fmt(changedPx)}px thick (needs >= 2px for SC 2.4.13)`,
    };
  }

  // The best contrast that holds across a 2px thick band of changed pixels. A thin strong
  // part cannot borrow thickness from a wide faint part.
  let covered = 0;
  let bandContrast = 0;
  for (const s of [...segments].sort((a, b) => b.contrast - a.contrast)) {
    covered += s.length;
    if (covered >= MIN_THICKNESS_PX) {
      bandContrast = s.contrast;
      break;
    }
  }
  if (bandContrast < MIN_CONTRAST) {
    return {
      pass: false,
      reason: `${snap.label}: focus indicator contrast is ${bandContrast.toFixed(2)}:1 between the same pixels unfocused and focused over a 2px band (needs >= 3:1 for SC 2.4.13)`,
    };
  }
  return { pass: true };
}
