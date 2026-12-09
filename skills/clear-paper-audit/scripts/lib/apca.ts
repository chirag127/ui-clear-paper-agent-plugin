// APCA (Accessible Perceptual Contrast Algorithm) W3 0.0.98G-4g calculation
// plus sRGB/WCAG 2.x relative luminance helpers for Clear Paper audits.
// Pure math implementation; no external runtime dependencies.

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

// APCA 0.0.98G-4g constants
const MAIN_TRC = 2.4;
const S_RCO = 0.2126729;
const S_GCO = 0.7151522;
const S_BCO = 0.072175;
const NORM_BG = 0.56;
const NORM_TXT = 0.57;
const REV_TXT = 0.62;
const REV_BG = 0.65;
const BLK_THRS = 0.022;
// biome-ignore lint/suspicious/noApproximativeNumericConstant: APCA spec constant is exactly 1.414, not sqrt(2).
const BLK_CLMP = 1.414;
const SCALE_BOW = 1.14;
const SCALE_WOB = 1.14;
const LO_BOW_OFFSET = 0.027;
const LO_WOB_OFFSET = 0.027;
const DELTA_Y_MIN = 0.0005;
const LO_CLIP = 0.1;

/** Parse a CSS hex (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) or `rgb(...)` / `rgba(...)` string. */
export function parseCssColor(raw: string): Rgba | null {
  const s = raw.trim().toLowerCase();
  if (!s || s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s);
  if (hex) {
    const h = hex[1];
    if (h.length === 3 || h.length === 4) {
      const r = Number.parseInt(h[0] + h[0], 16);
      const g = Number.parseInt(h[1] + h[1], 16);
      const b = Number.parseInt(h[2] + h[2], 16);
      const a = h.length === 4 ? Number.parseInt(h[3] + h[3], 16) / 255 : 1;
      return { r, g, b, a };
    }
    const r = Number.parseInt(h.slice(0, 2), 16);
    const g = Number.parseInt(h.slice(2, 4), 16);
    const b = Number.parseInt(h.slice(4, 6), 16);
    const a = h.length === 8 ? Number.parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(s);
  if (rgb) {
    const r = Math.min(255, Math.max(0, Number(rgb[1])));
    const g = Math.min(255, Math.max(0, Number(rgb[2])));
    const b = Math.min(255, Math.max(0, Number(rgb[3])));
    let a = 1;
    if (rgb[4] !== undefined) {
      a = rgb[4].endsWith('%') ? Number(rgb[4].slice(0, -1)) / 100 : Number(rgb[4]);
    }
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b) || !Number.isFinite(a)) return null;
    return { r, g, b, a: Math.min(1, Math.max(0, a)) };
  }

  return null;
}

/** Alpha-composite `fg` over an opaque `bg`. */
export function compositeOver(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  if (a >= 1) return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
  if (a <= 0) return { r: bg.r, g: bg.g, b: bg.b, a: 1 };
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

/** Format an opaque RGB value as `#RRGGBB`. */
export function toHex(c: Rgba): string {
  const byte = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${byte(c.r)}${byte(c.g)}${byte(c.b)}`;
}

/** APCA sRGB to luminance Y (0.0 to 1.0). */
export function srgbToApcaY(c: Rgba): number {
  return (c.r / 255) ** MAIN_TRC * S_RCO + (c.g / 255) ** MAIN_TRC * S_GCO + (c.b / 255) ** MAIN_TRC * S_BCO;
}

/**
 * Signed APCA contrast Lc (-108 to +106).
 * Positive Lc: dark text on light background.
 * Negative Lc: light text on dark background.
 */
export function apcaContrast(text: Rgba, background: Rgba): number {
  const bg = background.a < 1 ? compositeOver(background, { r: 255, g: 255, b: 255, a: 1 }) : background;
  const fg = text.a < 1 ? compositeOver(text, bg) : text;

  let txtY = srgbToApcaY(fg);
  let bgY = srgbToApcaY(bg);

  if (txtY < BLK_THRS) txtY += (BLK_THRS - txtY) ** BLK_CLMP;
  if (bgY < BLK_THRS) bgY += (BLK_THRS - bgY) ** BLK_CLMP;

  if (Math.abs(bgY - txtY) < DELTA_Y_MIN) return 0;

  let sapc = 0;
  let output = 0;

  if (bgY > txtY) {
    sapc = (bgY ** NORM_BG - txtY ** NORM_TXT) * SCALE_BOW;
    output = sapc < LO_CLIP ? 0 : sapc - LO_BOW_OFFSET;
  } else {
    sapc = (bgY ** REV_BG - txtY ** REV_TXT) * SCALE_WOB;
    output = sapc > -LO_CLIP ? 0 : sapc + LO_WOB_OFFSET;
  }

  return output * 100;
}

/** WCAG 2.x relative luminance (0.0 to 1.0). */
export function wcagLuminance(c: Rgba): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** WCAG 2.x contrast ratio (1.0 to 21.0). */
export function wcagContrastRatio(a: Rgba, b: Rgba): number {
  const l1 = wcagLuminance(a);
  const l2 = wcagLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Required |Lc| target for a font size (px) and numeric font weight. */
export function apcaTargetLc(fontSizePx: number, fontWeight: number): number {
  const isLarge = fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700);
  return isLarge ? 60 : 75;
}
