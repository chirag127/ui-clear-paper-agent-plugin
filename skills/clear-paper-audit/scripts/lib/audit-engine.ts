// Clear Paper accessibility audit engine.
// Checks: axe WCAG 2.2 AAA, 48px targets, WCAG 1.4.12 text spacing,
// WCAG 2.2 SC 2.4.13 focus appearance, APCA Lc>=75 report, 5-width matrix
// (1440/1024/820/768/390), and a 320px reflow walk.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type AxeBuilderType from '@axe-core/playwright';
import type { Browser, Page } from 'playwright';
import { apcaContrast, apcaTargetLc, compositeOver, parseCssColor, toHex } from './apca.ts';
import { type ElementVisualState, evaluateFocusAppearance, type FocusSnapshot } from './focus.ts';
import {
  type AuditCheckName,
  findMatchingWaiver,
  type LoadedWaivers,
  loadWaiversFile,
  MAX_AUDIT_ROUNDS,
  type WaiverEntry,
} from './waivers.ts';

export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
export const MIN_TARGET = 48;
export const DEFAULT_APCA_MIN_LC = 75;
export const PLAYWRIGHT_VERSION = '1.65.2';
export const AXE_PLAYWRIGHT_VERSION = '4.14.1';

export interface ViewportSpec {
  name: string;
  width: number;
  height: number;
}

export interface WidthMatrixConfig {
  viewports: ViewportSpec[];
  reflowWidth: number;
  reflowHeight: number;
}

export interface WaivedFinding {
  waiverId: string;
  problem: string;
  reason: string;
  expires: string;
}

export interface CheckResult {
  check: AuditCheckName;
  pass: boolean;
  informational?: boolean;
  problems: string[];
  waived: WaivedFinding[];
}

export interface ApcaSample {
  label: string;
  textColor: string;
  bgColor: string;
  fontSizePx: number;
  fontWeight: number;
  lc: number;
  requiredLc: number;
}

export interface AuditOptions {
  waiversPath?: string;
  todayIso?: string;
  strictApca?: boolean;
  maxFocusControls?: number;
  round?: number;
  /** Folder whose node_modules holds playwright and @axe-core/playwright (the plugin data dir). */
  dataDir?: string;
  stateDir?: string;
  /** Backup folders to try for last-audit.json when stateDir cannot be written (e.g. sandboxed eval runs). */
  stateFallbackDirs?: string[];
  matrix?: WidthMatrixConfig;
}

export interface TargetReport {
  target: string;
  results: CheckResult[];
  apcaSamples: ApcaSample[];
}

export interface AuditRunReport {
  pass: boolean;
  round: number;
  maxRounds: number;
  stopCapReached: boolean;
  waiverErrors: string[];
  expiredWaivers: WaiverEntry[];
  report: TargetReport[];
  stateFile?: string;
  stateWarnings?: string[];
}

interface Deps {
  chromium: { launch(): Promise<Browser> };
  AxeBuilder: typeof AxeBuilderType;
}

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MATRIX_PATH = resolve(here, '..', 'width-matrix.json');

let cachedDeps: Deps | undefined;

/**
 * Load Playwright and axe at run time. Installed plugins get no node_modules,
 * so this looks next to the plugin, then in `dataDir` (the plugin data folder,
 * passed by --data-dir), then in CLAUDE_PLUGIN_DATA when the process has it,
 * then in EVAL_AUDIT_DATA_DIR (set for claude plugin eval runs), then in the current project.
 */
export async function loadDeps(dataDir?: string): Promise<Deps> {
  if (cachedDeps) return cachedDeps;
  const bases: string[] = [import.meta.url];
  for (const dir of [dataDir, process.env.CLAUDE_PLUGIN_DATA, process.env.EVAL_AUDIT_DATA_DIR]) {
    if (dir) bases.push(pathToFileURL(join(resolve(dir), 'x.js')).href);
  }
  bases.push(pathToFileURL(join(process.cwd(), 'x.js')).href);
  const errors: string[] = [];
  for (const base of bases) {
    const req = createRequire(base);
    let pwPath: string;
    let axePath: string;
    try {
      pwPath = req.resolve('playwright');
      axePath = req.resolve('@axe-core/playwright');
    } catch (err) {
      errors.push(`${base}: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`);
      continue;
    }
    const pw = await import(pathToFileURL(pwPath).href);
    const axe = await import(pathToFileURL(axePath).href);
    cachedDeps = {
      chromium: pw.chromium ?? pw.default?.chromium,
      AxeBuilder: axe.AxeBuilder ?? axe.default?.AxeBuilder ?? axe.default,
    };
    return cachedDeps;
  }
  throw new Error(
    [
      'clear-paper-audit needs playwright and @axe-core/playwright.',
      `Install once: npm install --prefix "<data-dir>" playwright@${PLAYWRIGHT_VERSION} @axe-core/playwright@${AXE_PLAYWRIGHT_VERSION}`,
      'Then: node "<data-dir>/node_modules/playwright/cli.js" install chromium',
      'Then pass --data-dir "<data-dir>" to audit.mjs. The skill uses the plugin data folder.',
      `Looked in: ${errors.join(' | ')}`,
    ].join('\n'),
  );
}

export function loadWidthMatrix(matrixPath = DEFAULT_MATRIX_PATH): WidthMatrixConfig {
  const raw = JSON.parse(readFileSync(matrixPath, 'utf8')) as Partial<WidthMatrixConfig>;
  if (!Array.isArray(raw.viewports) || raw.viewports.length === 0) {
    throw new Error(`width-matrix.json at ${matrixPath} must contain a non-empty viewports array`);
  }
  return {
    viewports: raw.viewports,
    reflowWidth: typeof raw.reflowWidth === 'number' ? raw.reflowWidth : 320,
    reflowHeight: typeof raw.reflowHeight === 'number' ? raw.reflowHeight : 640,
  };
}

/** Apply active waivers to a check's raw problem list. */
export function applyWaivers(
  check: AuditCheckName,
  rawProblems: string[],
  waivers: readonly WaiverEntry[],
  informational = false,
): CheckResult {
  const problems: string[] = [];
  const waived: WaivedFinding[] = [];
  for (const p of rawProblems) {
    const match = findMatchingWaiver(check, p, waivers);
    if (match) {
      waived.push({ waiverId: match.id, problem: p, reason: match.reason, expires: match.expires });
    } else {
      problems.push(p);
    }
  }
  return {
    check,
    pass: informational ? true : problems.length === 0,
    ...(informational ? { informational: true } : {}),
    problems,
    waived,
  };
}

/** axe WCAG 2.2 A/AA/AAA + best-practice check (includes 7:1 color-contrast-enhanced). */
export async function axeCheck(page: Page, waivers: readonly WaiverEntry[] = []): Promise<CheckResult> {
  const { AxeBuilder } = await loadDeps();
  const r = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const problems = r.violations.map(
    v => `${v.id}: ${v.nodes.length} node(s). ${v.help}. First: ${v.nodes[0]?.target.join(' ') ?? '?'}`,
  );
  return applyWaivers('axe', problems, waivers);
}

/** Every interactive control must be at least 48x48 CSS px (inline sentence links exempt). */
export async function targetCheck(
  page: Page,
  waivers: readonly WaiverEntry[] = [],
  min = MIN_TARGET,
): Promise<CheckResult> {
  const problems = await page.evaluate((minSize: number) => {
    const sel =
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="switch"], [role="menuitem"], [tabindex]:not([tabindex="-1"])';
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || el.getClientRects().length === 0) continue;
      if (el.tagName === 'A' && s.display === 'inline') continue;
      let r = el.getBoundingClientRect();
      if (r.width <= 1 && r.height <= 1) continue;
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
        const area = el.closest('.choice, label') ?? el.labels?.[0];
        if (area) {
          const a = area.getBoundingClientRect();
          if (a.width * a.height > r.width * r.height) r = a;
        }
      }
      if (r.width < minSize || r.height < minSize) {
        out.push(`${name(el)} is ${Math.round(r.width)}x${Math.round(r.height)} px`);
      }
    }
    return out;
  }, min);
  return applyWaivers('targets', problems, waivers);
}

/** WCAG 1.4.12 text-spacing overrides: verify no clipping or sideways scroll. */
export async function textSpacingCheck(page: Page, waivers: readonly WaiverEntry[] = []): Promise<CheckResult> {
  await page.addStyleTag({
    content:
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }',
  });
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth) {
      out.push(`page scrolls sideways by ${doc.scrollWidth - doc.clientWidth} px`);
    }
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      if (!(el.textContent ?? '').trim()) continue;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const clipsY = ['hidden', 'clip'].includes(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
      const clipsX = ['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
      if (clipsY || clipsX) {
        out.push(
          `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} clips its text "${(el.textContent ?? '').trim().slice(0, 40)}"`,
        );
      }
    }
    return out;
  });
  return applyWaivers('text-spacing', problems, waivers);
}

interface FocusItem {
  id: number;
  label: string;
  width: number;
  height: number;
  unfocused: ElementVisualState;
}

/** Read the active element's visual state. Returns null when it is not a tagged control. */
function readActiveFocus(page: Page): Promise<{ id: number; obscured: boolean; focused: ElementVisualState } | null> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!(el instanceof HTMLElement) || !el.dataset.cpAuditFocusId) return null;
    const isTransparent = (bg: string) =>
      !bg || bg === 'transparent' || /^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/i.test(bg);
    const resolveBg = (node: Element | null): string => {
      for (let cur: Element | null = node; cur; cur = cur.parentElement) {
        const bg = getComputedStyle(cur).backgroundColor;
        if (!isTransparent(bg)) return bg;
      }
      return 'rgb(255, 255, 255)';
    };
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      id: Number(el.dataset.cpAuditFocusId),
      obscured: r.width <= 1 || r.height <= 1 || s.visibility === 'hidden' || s.display === 'none',
      focused: {
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        outlineColor: s.outlineColor,
        outlineOffset: s.outlineOffset,
        boxShadow: s.boxShadow,
        borderTopWidth: s.borderTopWidth,
        borderTopColor: s.borderTopColor,
        backgroundColor: s.backgroundColor,
        parentBackgroundColor: resolveBg(el.parentElement),
      },
    };
  });
}

/** WCAG 2.2 SC 2.4.13 focus appearance check across focusable controls, walked with the Tab key. */
export async function focusAppearanceCheck(
  page: Page,
  waivers: readonly WaiverEntry[] = [],
  maxControls = 60,
): Promise<CheckResult> {
  const items: FocusItem[] = await page.evaluate((limit: number) => {
    const sel =
      'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
    const isTransparent = (bg: string) =>
      !bg || bg === 'transparent' || /^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/i.test(bg);
    const resolveBg = (el: Element | null): string => {
      for (let cur: Element | null = el; cur; cur = cur.parentElement) {
        const bg = getComputedStyle(cur).backgroundColor;
        if (!isTransparent(bg)) return bg;
      }
      return 'rgb(255, 255, 255)';
    };
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const out: Array<{
      id: number;
      label: string;
      width: number;
      height: number;
      unfocused: {
        outlineStyle: string;
        outlineWidth: string;
        outlineColor: string;
        outlineOffset: string;
        boxShadow: string;
        borderTopWidth: string;
        borderTopColor: string;
        backgroundColor: string;
        parentBackgroundColor: string;
      };
    }> = [];
    let counter = 0;
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      if (out.length >= limit) break;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || el.getClientRects().length === 0) continue;
      const r = el.getBoundingClientRect();
      const id = ++counter;
      el.dataset.cpAuditFocusId = String(id);
      const text = (el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 32);
      out.push({
        id,
        label: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${text}"`,
        width: r.width,
        height: r.height,
        unfocused: {
          outlineStyle: s.outlineStyle,
          outlineWidth: s.outlineWidth,
          outlineColor: s.outlineColor,
          outlineOffset: s.outlineOffset,
          boxShadow: s.boxShadow,
          borderTopWidth: s.borderTopWidth,
          borderTopColor: s.borderTopColor,
          backgroundColor: s.backgroundColor,
          parentBackgroundColor: resolveBg(el.parentElement),
        },
      });
    }
    return out;
  }, maxControls);

  const byId = new Map(items.map(i => [i.id, i]));
  const seen = new Set<number>();
  const problems: string[] = [];
  const judge = (item: FocusItem, obscured: boolean, focused: ElementVisualState) => {
    seen.add(item.id);
    const snap: FocusSnapshot = { ...item, focused, obscured };
    const verdict = evaluateFocusAppearance(snap);
    if (!verdict.pass && verdict.reason) problems.push(verdict.reason);
  };

  // Walk with the real Tab key so :focus-visible matches as it does for keyboard users.
  for (let step = 0; step < items.length * 2 + 4 && seen.size < items.length; step++) {
    await page.keyboard.press('Tab');
    const active = await readActiveFocus(page);
    if (!active) continue;
    const item = byId.get(active.id);
    if (item && !seen.has(item.id)) judge(item, active.obscured, active.focused);
  }

  // Controls the Tab walk never reached (for example past the item limit) get programmatic focus.
  for (const item of items) {
    if (seen.has(item.id)) continue;
    await page.locator(`[data-cp-audit-focus-id="${item.id}"]`).focus();
    const active = await readActiveFocus(page);
    if (active && active.id === item.id) judge(item, active.obscured, active.focused);
    else problems.push(`${item.label}: control cannot receive keyboard focus`);
  }

  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>('[data-cp-audit-focus-id]')) {
      delete el.dataset.cpAuditFocusId;
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });

  return applyWaivers('focus-2-4-13', problems, waivers);
}

/** APCA Lc>=75 contrast report across visible text nodes (informational unless strictApca is true). */
export async function apcaCheck(
  page: Page,
  waivers: readonly WaiverEntry[] = [],
  strictApca = false,
): Promise<{ result: CheckResult; samples: ApcaSample[] }> {
  const rawSamples = await page.evaluate(() => {
    const out: Array<{ label: string; color: string; bg: string; fontSizePx: number; fontWeight: number }> = [];
    const seenKeys = new Set<string>();
    const isTransparent = (bg: string) =>
      !bg || bg === 'transparent' || /^rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)$/i.test(bg);
    const resolveBg = (el: Element | null): string => {
      for (let cur: Element | null = el; cur; cur = cur.parentElement) {
        const bg = getComputedStyle(cur).backgroundColor;
        if (!isTransparent(bg)) return bg;
      }
      return 'rgb(255, 255, 255)';
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node && out.length < 150) {
      const text = (node.textContent ?? '').trim();
      const el = node.parentElement;
      if (text && el && !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(el.tagName)) {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1) {
          const bg = resolveBg(el);
          const fontSizePx = Number.parseFloat(s.fontSize) || 16;
          const fontWeight = Number.parseInt(s.fontWeight, 10) || 400;
          const key = `${el.tagName}|${s.color}|${bg}|${Math.round(fontSizePx)}|${fontWeight}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            const label = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${text.slice(0, 32)}"`;
            out.push({ label, color: s.color, bg, fontSizePx, fontWeight });
          }
        }
      }
      node = walker.nextNode();
    }
    return out;
  });

  const samples: ApcaSample[] = [];
  const problems: string[] = [];
  const WHITE = { r: 255, g: 255, b: 255, a: 1 };

  for (const s of rawSamples) {
    const parsedFg = parseCssColor(s.color);
    const parsedBg = parseCssColor(s.bg);
    if (!parsedFg || !parsedBg) {
      problems.push(`${s.label}: could not parse colour "${s.color}" on "${s.bg}"`);
      continue;
    }
    const bg = compositeOver(parsedBg, WHITE);
    const fg = compositeOver(parsedFg, bg);
    const lc = Number(apcaContrast(fg, bg).toFixed(1));
    const requiredLc = apcaTargetLc(s.fontSizePx, s.fontWeight);
    const sample: ApcaSample = {
      label: s.label,
      textColor: toHex(fg),
      bgColor: toHex(bg),
      fontSizePx: Number(s.fontSizePx.toFixed(1)),
      fontWeight: s.fontWeight,
      lc,
      requiredLc,
    };
    samples.push(sample);
    if (Math.abs(lc) < requiredLc) {
      problems.push(
        `${s.label} (${sample.textColor} on ${sample.bgColor}, ${sample.fontSizePx}px w${sample.fontWeight}) has APCA Lc ${lc} (target |Lc|>=${requiredLc})`,
      );
    }
  }

  return { result: applyWaivers('apca', problems, waivers, !strictApca), samples };
}

/** Inspect horizontal overflow and clipped non-scrolling elements at the current viewport width. */
function inspectOverflow(page: Page, viewportLabel: string): Promise<string[]> {
  return page.evaluate((vp: string) => {
    const doc = document.documentElement;
    const out: string[] = [];
    if (doc.scrollWidth > doc.clientWidth) {
      out.push(`${vp}: page scrolls sideways by ${doc.scrollWidth - doc.clientWidth} px`);
    }
    const describe = (el: Element) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}`;
    // Nearest ancestor that handles horizontal overflow. Only auto and scroll keep content
    // reachable. hidden and clip cut it off, so they never exempt their children.
    const container = (el: Element): { scrolls: boolean; clipper?: Element } => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'auto' || ox === 'scroll') return { scrolls: true };
        if (ox === 'hidden' || ox === 'clip') return { scrolls: false, clipper: p };
      }
      return { scrolls: false };
    };
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1) continue;
      const c = container(el);
      if (c.scrolls) continue;
      const clipRect = c.clipper?.getBoundingClientRect();
      // A 1px visually-hidden box (the sr-only pattern) hides its content on purpose.
      if (clipRect && (clipRect.width <= 1 || clipRect.height <= 1)) continue;
      const clipRight = clipRect?.right;
      if (clipRight !== undefined && r.right > clipRight + 1) {
        out.push(
          `${vp}: ${describe(el)} is clipped by overflow on ${describe(c.clipper as Element)} (ends at ${Math.round(r.right)} px, container ends at ${Math.round(clipRight)} px)`,
        );
      } else if (r.right > doc.clientWidth + 1) {
        out.push(`${vp}: ${describe(el)} ends at ${Math.round(r.right)} px`);
      } else {
        continue;
      }
      if (out.length > 6) break;
    }
    return out;
  }, viewportLabel);
}

/** Check every width in width-matrix.json (1440, 1024, 820, 768, 390) for horizontal overflow. */
export async function widthMatrixCheck(
  page: Page,
  load: () => Promise<unknown>,
  matrix: WidthMatrixConfig,
  waivers: readonly WaiverEntry[] = [],
): Promise<CheckResult> {
  const problems: string[] = [];
  for (const vp of matrix.viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await load();
    problems.push(...(await inspectOverflow(page, `${vp.name} (${vp.width}px)`)));
  }
  return applyWaivers('width-matrix', problems, waivers);
}

/** WCAG 1.4.10 320px walk: reload at 320 CSS px, scroll top to bottom, flag overflow and sticky or fixed bars. */
export async function reflowWalk320Check(
  page: Page,
  load: () => Promise<unknown>,
  matrix: WidthMatrixConfig,
  waivers: readonly WaiverEntry[] = [],
): Promise<CheckResult> {
  await page.setViewportSize({ width: matrix.reflowWidth, height: matrix.reflowHeight });
  await load();

  const problems = await inspectOverflow(page, `${matrix.reflowWidth}px`);
  const walkIssues = await page.evaluate(
    ({ stepHeight, width }: { stepHeight: number; width: number }) => {
      const out: string[] = [];
      const doc = document.documentElement;
      for (const el of document.querySelectorAll<HTMLElement>('body *')) {
        const s = getComputedStyle(el);
        if (s.position === 'fixed' || s.position === 'sticky') {
          const r = el.getBoundingClientRect();
          if (r.width > 1 && r.height > 1) {
            out.push(
              `${width}px walk: ${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} uses position: ${s.position} (banned in Clear Paper)`,
            );
          }
        }
      }
      const maxY = Math.max(0, doc.scrollHeight - stepHeight);
      const step = Math.max(200, Math.floor(stepHeight * 0.8));
      for (let y = 0; y <= maxY; y += step) {
        window.scrollTo(0, y);
        if (doc.scrollWidth > doc.clientWidth) {
          out.push(`${width}px walk at y=${y}: page scrolls sideways by ${doc.scrollWidth - doc.clientWidth} px`);
          break;
        }
      }
      window.scrollTo(0, 0);
      return out;
    },
    { stepHeight: matrix.reflowHeight, width: matrix.reflowWidth },
  );

  problems.push(...walkIssues);
  return applyWaivers('reflow-320', problems, waivers);
}

/** Run every Clear Paper check against one page. `load` must (re)load it; it is called several times. */
export async function auditPage(
  page: Page,
  load: () => Promise<unknown>,
  waivers: readonly WaiverEntry[] = [],
  opts: Pick<AuditOptions, 'strictApca' | 'maxFocusControls' | 'matrix'> = {},
): Promise<{ results: CheckResult[]; apcaSamples: ApcaSample[] }> {
  const matrix = opts.matrix ?? loadWidthMatrix();

  await page.setViewportSize({ width: 1280, height: 800 });
  await load();

  const axe = await axeCheck(page, waivers);
  const targets = await targetCheck(page, waivers);
  const focus = await focusAppearanceCheck(page, waivers, opts.maxFocusControls ?? 60);
  const apca = await apcaCheck(page, waivers, Boolean(opts.strictApca));
  const spacing = await textSpacingCheck(page, waivers);

  // Reloads clear the injected text-spacing style tag.
  const widthMatrix = await widthMatrixCheck(page, load, matrix, waivers);
  const reflow320 = await reflowWalk320Check(page, load, matrix, waivers);

  return {
    results: [axe, targets, spacing, focus, apca.result, widthMatrix, reflow320],
    apcaSamples: apca.samples,
  };
}

export function toUrl(target: string): string {
  if (/^(https?|file):/i.test(target)) return target;
  const file = resolve(target);
  if (!existsSync(file)) throw new Error(`No such file: ${file}`);
  return pathToFileURL(file).href;
}

/** Persist the latest audit summary under the plugin data folder (never CLAUDE_PLUGIN_ROOT). */
export function saveRoundState(stateDir: string, summary: AuditRunReport): string {
  mkdirSync(stateDir, { recursive: true });
  const file = resolve(stateDir, 'last-audit.json');
  writeFileSync(file, JSON.stringify({ recordedAt: new Date().toISOString(), ...summary }, null, 2), 'utf8');
  return file;
}

/**
 * Try each candidate folder in order to save last-audit.json. Never throws so a
 * read-only or sandboxed state folder cannot hide the audit report.
 */
export function persistRoundState(
  dirs: ReadonlyArray<string | undefined>,
  summary: AuditRunReport,
): { file?: string; warnings: string[] } {
  const seen = new Set<string>();
  const warnings: string[] = [];
  for (const raw of dirs) {
    if (!raw) continue;
    const dir = resolve(raw);
    if (seen.has(dir)) continue;
    seen.add(dir);
    try {
      return { file: saveRoundState(dir, summary), warnings };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`could not save last-audit.json in ${dir}: ${msg}`);
    }
  }
  return { warnings };
}

export async function runAudit(targets: string[], opts: AuditOptions = {}): Promise<AuditRunReport> {
  const round = opts.round ?? 1;
  const todayIso = opts.todayIso ?? new Date().toISOString().slice(0, 10);
  const loaded: LoadedWaivers = opts.waiversPath
    ? loadWaiversFile(opts.waiversPath, todayIso)
    : { active: [], expired: [], invalid: [] };

  const matrix = opts.matrix ?? loadWidthMatrix();
  const { chromium } = await loadDeps(opts.dataDir);
  const browser = await chromium.launch();
  const report: TargetReport[] = [];
  try {
    for (const target of targets) {
      const url = toUrl(target);
      const context = await browser.newContext({ colorScheme: 'light', reducedMotion: 'reduce' });
      const page = await context.newPage();
      const { results, apcaSamples } = await auditPage(
        page,
        () => page.goto(url, { waitUntil: 'load' }),
        loaded.active,
        { strictApca: opts.strictApca, maxFocusControls: opts.maxFocusControls, matrix },
      );
      report.push({ target, results, apcaSamples });
      await context.close();
    }
  } finally {
    await browser.close();
  }

  const checkFailed = report.some(r => r.results.some(c => !c.pass));
  const waiverFailed = loaded.invalid.length > 0 || loaded.expired.length > 0;
  const pass = !checkFailed && !waiverFailed;

  const summary: AuditRunReport = {
    pass,
    round,
    maxRounds: MAX_AUDIT_ROUNDS,
    stopCapReached: !pass && round >= MAX_AUDIT_ROUNDS,
    waiverErrors: loaded.invalid,
    expiredWaivers: loaded.expired,
    report,
  };

  const stateDirs = [opts.stateDir, ...(opts.stateFallbackDirs ?? [])];
  if (stateDirs.some(Boolean)) {
    const persisted = persistRoundState(stateDirs, summary);
    if (persisted.file) summary.stateFile = persisted.file;
    if (persisted.warnings.length > 0) summary.stateWarnings = persisted.warnings;
  }
  return summary;
}

export function formatReportText(summary: AuditRunReport): string {
  const lines: string[] = [];
  lines.push(`Clear Paper audit (round ${summary.round} of ${summary.maxRounds})`);
  for (const err of summary.waiverErrors) lines.push(`  FAIL waivers: ${err}`);
  for (const exp of summary.expiredWaivers) {
    lines.push(`  FAIL waivers: expired waiver "${exp.id}" (expired ${exp.expires}, owner ${exp.owner})`);
  }
  for (const { target, results } of summary.report) {
    lines.push(target);
    for (const c of results) {
      const tag = c.informational && c.problems.length > 0 ? 'INFO' : c.pass ? 'PASS' : 'FAIL';
      lines.push(`  ${tag} ${c.check}`);
      for (const p of c.problems) lines.push(`    - ${p}`);
      for (const w of c.waived) lines.push(`    - [WAIVED ${w.waiverId} until ${w.expires}] ${w.problem}`);
    }
  }
  if (summary.stateWarnings && summary.stateWarnings.length > 0) {
    for (const warn of summary.stateWarnings) lines.push(`  WARN state: ${warn}`);
    if (!summary.stateFile) lines.push('  WARN state: last-audit.json was not saved.');
  }
  if (summary.pass) {
    lines.push('Audit passed.');
  } else if (summary.stopCapReached) {
    lines.push(
      `Audit failed. Reached the ${summary.maxRounds}-round cap. Stop auto-fixing, never edit tokens to pass, and report the remaining failures or add a time-boxed waiver.`,
    );
  } else {
    lines.push('Audit failed.');
  }
  return lines.join('\n');
}
