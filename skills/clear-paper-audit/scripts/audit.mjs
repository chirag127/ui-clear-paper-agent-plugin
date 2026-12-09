#!/usr/bin/env node
// Clear Paper accessibility audit CLI.
// Usage:
//   node audit.mjs <url-or-file> [more targets] [--data-dir <dir>] [--json] [--waivers <path>] [--round <1-3>] [--strict-apca]
// Exit codes: 0 pass, 1 audit failed or runtime error, 2 bad usage.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { formatReportText, runAudit } from './lib/audit-engine.ts';
import { MAX_AUDIT_ROUNDS } from './lib/waivers.ts';

const USAGE = `Usage: node audit.mjs <url | file> [more targets] [--data-dir <dir>] [--json] [--waivers <file>] [--round <1-${MAX_AUDIT_ROUNDS}>] [--strict-apca]`;

function parseArgs(argv) {
  const targets = [];
  let json = false;
  let strictApca = false;
  let waiversPath;
  let dataDir;
  let round = 1;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') {
      json = true;
    } else if (arg === '--strict-apca') {
      strictApca = true;
    } else if (arg === '--waivers') {
      const raw = argv[++i];
      if (raw === undefined) return { error: '--waivers requires a file path' };
      // An empty value (an unset waivers_file option) means no waivers file.
      waiversPath = raw.trim() || undefined;
    } else if (arg === '--data-dir') {
      const raw = argv[++i];
      if (raw === undefined || !raw.trim()) return { error: '--data-dir requires a directory path' };
      dataDir = raw.trim();
    } else if (arg === '--round') {
      const raw = argv[++i];
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > MAX_AUDIT_ROUNDS) {
        return { error: `--round must be an integer from 1 to ${MAX_AUDIT_ROUNDS}` };
      }
      round = n;
    } else if (arg === '--help' || arg === '-h') {
      return { help: true };
    } else if (arg.startsWith('--')) {
      return { error: `Unknown flag: ${arg}` };
    } else {
      targets.push(arg);
    }
  }

  return { targets, json, strictApca, waiversPath, dataDir, round };
}

async function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.help || parsed.error || parsed.targets.length === 0) {
    if (parsed.error) console.error(parsed.error);
    console.error(USAGE);
    return parsed.help ? 0 : 2;
  }

  // Bash-tool commands do not receive CLAUDE_PLUGIN_DATA, so the skill passes it as --data-dir.
  // Eval runs get a temporary home and pass only EVAL_* variables, so they name the folders that way.
  const dataDir = parsed.dataDir || process.env.CLAUDE_PLUGIN_DATA || process.env.EVAL_AUDIT_DATA_DIR || undefined;
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH && process.env.EVAL_PLAYWRIGHT_BROWSERS_PATH) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.EVAL_PLAYWRIGHT_BROWSERS_PATH;
  }
  const stateFallbackDirs = [process.env.CLAUDE_PLUGIN_DATA, process.env.EVAL_AUDIT_DATA_DIR].filter(Boolean);
  let summary;
  try {
    summary = await runAudit(parsed.targets, {
      waiversPath: parsed.waiversPath,
      strictApca: parsed.strictApca,
      round: parsed.round,
      dataDir,
      stateDir: dataDir,
      stateFallbackDirs,
    });
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 1;
  }

  if (parsed.json) {
    if (summary.stateWarnings?.length) {
      for (const warn of summary.stateWarnings) console.error(`WARN state: ${warn}`);
      if (!summary.stateFile) console.error('WARN state: last-audit.json was not saved.');
    }
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(formatReportText(summary));
  }
  return summary.pass ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
