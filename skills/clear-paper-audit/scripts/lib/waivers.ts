// Waivers loader and matcher for clear-paper-audit.
// Waivers never hide expired entries or allow editing Clear Paper tokens.
import { existsSync, readFileSync } from 'node:fs';

export type AuditCheckName =
  | 'axe'
  | 'targets'
  | 'text-spacing'
  | 'focus-2-4-13'
  | 'apca'
  | 'width-matrix'
  | 'reflow-320';

export const AUDIT_CHECK_NAMES: ReadonlySet<string> = new Set<AuditCheckName>([
  'axe',
  'targets',
  'text-spacing',
  'focus-2-4-13',
  'apca',
  'width-matrix',
  'reflow-320',
]);

export const MAX_AUDIT_ROUNDS = 3;

export interface WaiverEntry {
  id: string;
  check: AuditCheckName;
  match: string;
  reason: string;
  owner: string;
  expires: string;
}

export interface LoadedWaivers {
  active: WaiverEntry[];
  expired: WaiverEntry[];
  invalid: string[];
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN_FILE_RE = /(?:tokens\.json|tokens\.css|clear-paper\.css|--color-|--text-|--leading-)/i;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Validate and partition waivers into active, expired and invalid lists. */
export function parseWaivers(raw: unknown, todayIso: string): LoadedWaivers {
  const active: WaiverEntry[] = [];
  const expired: WaiverEntry[] = [];
  const invalid: string[] = [];

  if (!isRecord(raw) || !Array.isArray(raw.waivers)) {
    return { active, expired, invalid: ['waivers file must be an object with a "waivers" array'] };
  }

  for (let i = 0; i < raw.waivers.length; i++) {
    const item = raw.waivers[i];
    if (!isRecord(item)) {
      invalid.push(`waivers[${i}] must be an object`);
      continue;
    }
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const check = typeof item.check === 'string' ? item.check.trim() : '';
    const match = typeof item.match === 'string' ? item.match.trim() : '';
    const reason = typeof item.reason === 'string' ? item.reason.trim() : '';
    const owner = typeof item.owner === 'string' ? item.owner.trim() : '';
    const expires = typeof item.expires === 'string' ? item.expires.trim() : '';

    if (!id || !match || !reason || !owner || !ISO_DATE.test(expires)) {
      invalid.push(`waivers[${i}] (${id || 'unnamed'}) needs id, check, match, reason, owner and YYYY-MM-DD expires`);
      continue;
    }
    if (!AUDIT_CHECK_NAMES.has(check)) {
      invalid.push(`waivers[${i}] (${id}) has unknown check "${check}"`);
      continue;
    }
    if (TOKEN_FILE_RE.test(match) || /edit(?:ing)?\s+tokens/i.test(reason)) {
      invalid.push(`waivers[${i}] (${id}) cannot waive or modify Clear Paper tokens`);
      continue;
    }

    const entry: WaiverEntry = { id, check: check as AuditCheckName, match, reason, owner, expires };
    if (expires < todayIso) {
      expired.push(entry);
    } else {
      active.push(entry);
    }
  }

  return { active, expired, invalid };
}

/** Load waivers from disk. Returns empty lists when the file is absent and optional. */
export function loadWaiversFile(filePath: string, todayIso = new Date().toISOString().slice(0, 10)): LoadedWaivers {
  if (!existsSync(filePath)) {
    return { active: [], expired: [], invalid: [] };
  }
  const text = readFileSync(filePath, 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return {
      active: [],
      expired: [],
      invalid: [`invalid JSON in ${filePath}: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
  return parseWaivers(parsed, todayIso);
}

/** Match a problem string against active waivers for one check. */
export function findMatchingWaiver(
  check: AuditCheckName,
  problem: string,
  waivers: readonly WaiverEntry[],
): WaiverEntry | undefined {
  for (const w of waivers) {
    if (w.check !== check) continue;
    if (problem.includes(w.match)) return w;
  }
  return undefined;
}
