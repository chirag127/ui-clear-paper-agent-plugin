// Generates skills/clear-paper/references/tokens.md from src/tokens.json.
// Usage: node src/gen-tokens.ts          write tokens.md
//        node src/gen-tokens.ts --check  exit 1 if tokens.md is stale
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export interface ClearPaperTokens {
  name: string;
  version: string;
  color: Record<string, string>;
  syntax: Record<string, string>;
  font: { body: string; mono: string };
  text: Record<string, string>;
  leading: Record<string, string>;
  tracking: { body: string };
  spacing: { word: string };
  measure: string;
  'page-width': string;
  space: Record<string, string>;
  radius: string;
  'radius-small': string;
  'border-width': string;
  'status-bar-width': string;
  'icon-size': string;
  target: string;
  'control-height': string;
  'check-size': string;
}

/**
 * Clear Paper commit that src/tokens.json was taken from. It is v0.2.1 plus commit 211ef00
 * (measure 56ch), so the v0.2.1 tag (measure 65ch) does not match. The CDN URL pins this commit.
 */
export const CLEAR_PAPER_COMMIT = '211ef00c171abb6e5d0c60430c9ebb42905479a6';

const SCALAR_KEYS = [
  'radius',
  'radius-small',
  'border-width',
  'status-bar-width',
  'icon-size',
  'target',
  'control-height',
  'check-size',
] as const;

export function renderTokensMd(t: ClearPaperTokens): string {
  const entries: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(t.color)) entries.push([`--color-${k}`, v]);
  for (const [k, v] of Object.entries(t.syntax)) entries.push([`--syntax-${k}`, v]);
  entries.push(['--font-body', t.font.body], ['--font-mono', t.font.mono]);
  for (const [k, v] of Object.entries(t.text)) entries.push([`--text-${k}`, v]);
  for (const [k, v] of Object.entries(t.leading)) entries.push([`--leading-${k}`, v]);
  entries.push(['--tracking-body', t.tracking.body], ['--spacing-word', t.spacing.word]);
  entries.push(['--measure', t.measure], ['--page-width', t['page-width']]);
  for (const [k, v] of Object.entries(t.space)) entries.push([`--space-${k}`, v]);
  for (const k of SCALAR_KEYS) entries.push([`--${k}`, t[k]]);

  const rows = entries.map(([name, value]) => `| \`${name}\` | \`${value}\` |`);
  return [
    '# Clear Paper tokens',
    '',
    `Generated from \`src/tokens.json\` (Clear Paper ${t.version} plus commit ${CLEAR_PAPER_COMMIT.slice(0, 7)}) by \`npm run tokens\`. Do not edit by hand. Use the variable, never the value.`,
    '',
    `The snapshot is commit \`${CLEAR_PAPER_COMMIT}\`, not the v${t.version} tag. The tag still has \`--measure: 65ch\`. Link the CSS pinned to the same commit.`,
    '',
    '| Variable | Value |',
    '| --- | --- |',
    ...rows,
    '',
  ].join('\n');
}

export function runGenTokens(rootDir: string, checkOnly: boolean): number {
  const srcPath = resolve(rootDir, 'src/tokens.json');
  const outPath = resolve(rootDir, 'skills/clear-paper/references/tokens.md');
  const tokens = JSON.parse(readFileSync(srcPath, 'utf8')) as ClearPaperTokens;
  const expected = renderTokensMd(tokens);
  if (checkOnly) {
    const actual = existsSync(outPath) ? readFileSync(outPath, 'utf8').replace(/\r\n/g, '\n') : '';
    if (actual !== expected) {
      console.error(`Stale generated file: ${outPath}. Run "npm run tokens".`);
      return 1;
    }
    console.log('tokens.md is up to date.');
    return 0;
  }
  writeFileSync(outPath, expected, 'utf8');
  console.log(`Wrote ${outPath} from Clear Paper ${tokens.version} plus commit ${CLEAR_PAPER_COMMIT.slice(0, 7)}.`);
  return 0;
}

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = runGenTokens(root, process.argv.includes('--check'));
}
