// Structure tests: manifest, skills, agents, hooks, evals, tokens, OKF and privacy scan.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadWidthMatrix } from '../skills/clear-paper-audit/scripts/lib/audit-engine.ts';
import { CLEAR_PAPER_COMMIT, runGenTokens } from '../src/gen-tokens.ts';
import { parseFrontmatter } from './lib/frontmatter.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_DESC = 200;

const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const dirs = (rel: string) =>
  fs
    .readdirSync(path.join(root, rel), { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);

function walk(rel: string): string[] {
  const out: string[] = [];
  for (const d of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
    const child = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) {
      if (['node_modules', '.git', 'results'].includes(d.name)) continue;
      out.push(...walk(child));
    } else out.push(child);
  }
  return out;
}

test('plugin.json has the required fields and same-marketplace dependencies', () => {
  const m = JSON.parse(read('.claude-plugin/plugin.json'));
  assert.equal(m.name, 'ak-ui-clear-paper');
  assert.match(m.version, /^\d+\.\d+\.\d+$/);
  assert.equal(m.license, 'MIT');
  assert.equal(m.author?.name, 'chirag127');
  assert.equal(m.repository, 'https://github.com/chirag127/ui-clear-paper-agent-plugin');
  assert.equal(m.homepage, 'https://github.com/chirag127/ui-clear-paper-agent-plugin');
  assert.ok(typeof m.description === 'string' && m.description.length > 0);
  assert.ok(Array.isArray(m.keywords) && m.keywords.length > 0);
  assert.equal(m.engines?.['claude-code'], '>=2.1.331');
  for (const dep of m.dependencies ?? []) {
    const name = typeof dep === 'string' ? dep : dep.name;
    const market = typeof dep === 'string' ? dep.split('@')[1] : dep.marketplace;
    assert.ok(!market || market === 'agent-plugins', `dependency ${name} must be in the same marketplace`);
  }
});

test('plugin.json version matches package.json and CHANGELOG', () => {
  const m = JSON.parse(read('.claude-plugin/plugin.json'));
  const p = JSON.parse(read('package.json'));
  assert.equal(p.version, m.version);
  assert.match(read('CHANGELOG.md'), new RegExp(`## ${m.version.replace(/\./g, '\\.')}`));
});

const skills = dirs('skills');

test('expected skills exist', () => {
  assert.deepEqual(skills.sort(), ['clear-paper', 'clear-paper-audit', 'clear-paper-extension']);
});

for (const skill of skills) {
  test(`skill ${skill}: frontmatter, description under ${MAX_DESC} chars, and references`, () => {
    const rel = `skills/${skill}/SKILL.md`;
    const p = parseFrontmatter(read(rel));
    assert.ok(p, `${rel} needs frontmatter`);
    assert.equal(p.data.name, skill, 'name matches the folder');
    const d = p.data.description ?? '';
    assert.ok(d.length > 0, 'description is set');
    assert.ok(d.length < MAX_DESC, `description is ${d.length} chars; keep it under ${MAX_DESC}`);
    for (const m of p.body.matchAll(/`(references\/[\w./-]+\.md)`/g)) {
      assert.ok(fs.existsSync(path.join(root, 'skills', skill, m[1])), `${rel} links missing ${m[1]}`);
    }
    const refDir = path.join(root, 'skills', skill, 'references');
    if (fs.existsSync(refDir)) {
      for (const f of fs.readdirSync(refDir)) {
        assert.ok(p.body.includes(`references/${f}`) || p.body.includes(f), `${rel} never mentions ${f}`);
      }
    }
  });
}

test('skills/clear-paper/references/tokens.md matches src/tokens.json', () => {
  assert.equal(runGenTokens(root, true), 0, 'tokens.md must match src/tokens.json');
});

test('the CDN stylesheet and every doc pin the same Clear Paper ref as the token snapshot', () => {
  const skill = read('skills/clear-paper/SKILL.md');
  const cdn = [...skill.matchAll(/cdn\.jsdelivr\.net\/gh\/chirag127\/clear-paper@([\w.]+)\//g)].map(m => m[1]);
  assert.ok(cdn.length > 0, 'SKILL.md pins a CDN URL');
  for (const ref of cdn) assert.equal(ref, CLEAR_PAPER_COMMIT, 'CDN ref matches the snapshot commit');
  for (const f of ['README.md', 'okf/index.md', 'skills/clear-paper/references/tokens.md']) {
    assert.ok(read(f).includes(CLEAR_PAPER_COMMIT.slice(0, 7)), `${f} names snapshot commit ${CLEAR_PAPER_COMMIT}`);
  }
});

test('width-matrix.json has the 5 required widths and 320px reflow width', () => {
  const matrix = loadWidthMatrix();
  assert.deepEqual(
    matrix.viewports.map(v => v.width),
    [1440, 1024, 820, 768, 390],
  );
  assert.equal(matrix.reflowWidth, 320);
});

const agents = fs.readdirSync(path.join(root, 'agents')).filter(f => f.endsWith('.md'));
const PLUGIN_AGENT_FIELDS = new Set([
  'name',
  'description',
  'model',
  'effort',
  'maxTurns',
  'autoCompactWindow',
  'tools',
  'disallowedTools',
  'skills',
  'memory',
  'background',
  'omitClaudeMd',
  'isolation',
  'color',
  'experimental',
]);
// Sub-agent `model` values from code.claude.com/docs/en/sub-agents. `default` is not one of them.
const MODEL_ALIASES = new Set(['inherit', 'opus', 'sonnet', 'haiku']);

test('expected agents exist', () => {
  assert.deepEqual(agents.sort(), ['ui-styler.md']);
});

for (const file of agents) {
  test(`agent ${file}: frontmatter, description under ${MAX_DESC} chars, and allowed fields`, () => {
    const raw = read(`agents/${file}`);
    const p = parseFrontmatter(raw);
    assert.ok(p, 'needs frontmatter');
    assert.equal(p.data.name, file.replace(/\.md$/, ''));
    assert.ok(!p.data.name.includes(':'), 'name has no colon');
    const d = p.data.description ?? '';
    assert.ok(d.length > 0, 'description is set');
    assert.ok(d.length < MAX_DESC, `description is ${d.length} chars; keep it under ${MAX_DESC}`);
    for (const key of Object.keys(p.data)) {
      assert.ok(PLUGIN_AGENT_FIELDS.has(key), `field ${key} is not supported in plugin agents`);
    }
    if (p.data.model) assert.ok(MODEL_ALIASES.has(p.data.model), `model ${p.data.model} must be an alias`);
    assert.ok(p.body.trim().length > 200, 'has a real system prompt');
  });
}

test('ui-styler preloads clear-paper and protects forks and tokens', () => {
  const raw = read('agents/ui-styler.md');
  assert.match(raw, /^skills:\s*\n\s*-\s*clear-paper\b/m);
  assert.match(raw, /third-party fork/);
  assert.match(raw, /upstream remote/);
  assert.match(raw, /Never edit Clear Paper token files/i);
});

test('hooks.json, when present, has a hooks wrapper and only async entries', () => {
  const rel = 'hooks/hooks.json';
  if (!fs.existsSync(path.join(root, rel))) return;
  const cfg = JSON.parse(read(rel));
  assert.ok(cfg.hooks && typeof cfg.hooks === 'object', 'top-level hooks wrapper');
  for (const [event, groups] of Object.entries(cfg.hooks as Record<string, Array<{ hooks: unknown[] }>>)) {
    for (const g of groups) {
      for (const h of g.hooks as Array<{ async?: boolean }>) {
        assert.equal(h.async, true, `${event} hook must be async: true`);
      }
    }
  }
});

test('no bin/ folder and no settings.json or CLAUDE.md at the root', () => {
  for (const f of ['bin', 'settings.json', 'CLAUDE.md']) {
    assert.ok(!fs.existsSync(path.join(root, f)), `${f} must not exist`);
  }
});

const cases = dirs('evals').filter(c => c !== 'results');

test('at least three eval cases exist', () => {
  assert.ok(cases.length >= 3);
});

for (const c of cases) {
  test(`eval ${c}: prompt and graders`, () => {
    const prompt = parseFrontmatter(read(`evals/${c}/prompt.md`));
    assert.ok(prompt, 'prompt.md has frontmatter');
    assert.ok(prompt.body.trim().length > 20, 'prompt body is a real request');
    const gdir = path.join(root, 'evals', c, 'graders');
    const graders = fs.readdirSync(gdir).filter(f => f.endsWith('.md'));
    assert.ok(graders.length > 0, 'at least one grader');
    const types = new Set(['regex', 'tool_used', 'tool_order', 'file_exists', 'llm', 'baseline']);
    for (const g of graders) {
      const gp = parseFrontmatter(fs.readFileSync(path.join(gdir, g), 'utf8'));
      assert.ok(gp, `${g} has frontmatter`);
      assert.ok(types.has(gp.data.type), `${g} type ${gp.data.type} is a known grader type`);
      if (gp.data.type === 'llm') assert.match(gp.body, /PASS/);
      if (gp.data.type === 'regex') assert.doesNotThrow(() => new RegExp(gp.data.pattern));
    }
  });
}

test('okf/index.md has OKF v0.3 frontmatter', () => {
  const p = parseFrontmatter(read('okf/index.md'));
  assert.ok(p);
  assert.equal(p.data.okf_version, '0.3');
  for (const k of ['type', 'title', 'description', 'tags']) assert.ok(p.data[k], `okf/index.md needs ${k}`);
});

test('required docs exist', () => {
  for (const f of ['README.md', 'LICENSE', 'CHANGELOG.md', 'AGENTS.md', '.gitignore']) {
    assert.ok(fs.existsSync(path.join(root, f)), `${f} exists`);
  }
  assert.match(read('LICENSE'), /MIT License/);
  assert.match(read('README.md'), /\/plugin marketplace add chirag127\/agent-plugins/);
  assert.match(read('README.md'), /\/plugin install ak-ui-clear-paper@agent-plugins/);
});

// Privacy scan. Only generic checks live in this public file. Owner-specific terms load at run time
// from an untracked, gitignored JSON file: an array of { "label", "pattern", "flags"? } objects.
const LOCAL_PATTERNS_FILE = process.env.PRIVACY_PATTERNS_FILE || path.join(root, '.privacy-patterns.local.json');
const GENERIC: Array<[string, RegExp]> = [
  ['loopback URL with port', /(?:127\.0\.0\.1|localhost):\d{2,5}/i],
  ['Windows user path', /\b[A-Z]:[\\/]+Users[\\/]/i],
  ['secret-like token', /\b(?:sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|xox[bp]-[A-Za-z0-9-]{10,})/],
];

function loadLocalPatterns(file: string): Array<[string, RegExp]> {
  if (!fs.existsSync(file)) return [];
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Array<{ label: string; pattern: string; flags?: string }>;
  assert.ok(Array.isArray(raw), `${file} must hold an array of { label, pattern, flags }`);
  return raw.map(p => [p.label, new RegExp(p.pattern, p.flags ?? '')]);
}

const PRIVATE = [...GENERIC, ...loadLocalPatterns(LOCAL_PATTERNS_FILE)];
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const ALLOWED_EMAIL = '76880977+chirag127@users.noreply.github.com';

test('the local privacy patterns file is gitignored', () => {
  assert.match(read('.gitignore'), /^\.privacy-patterns\.local\.json$/m);
});

test('no private details in any tracked text file', () => {
  const localName = path.relative(root, LOCAL_PATTERNS_FILE).replace(/\\/g, '/');
  const files = walk('').filter(
    f => /\.(md|ts|json|js|mjs|ya?ml|txt|html|sh)$|^LICENSE$|^\.gitignore$/.test(f) && f !== localName,
  );
  const lockIdx = files.indexOf('package-lock.json');
  if (lockIdx >= 0) files.splice(lockIdx, 1);
  assert.ok(files.length > 15);
  for (const f of files) {
    const text = read(f);
    for (const [label, re] of PRIVATE) assert.doesNotMatch(text, re, `${f}: ${label}`);
    for (const m of text.matchAll(EMAIL)) {
      const addr = m[0];
      if (/\.(?:ts|js|md|json)$/.test(addr)) continue;
      // Package or tag specifiers such as name@1.65.2 or name@v0.2.1 are versions, not emails.
      if (/@v?\d+(?:\.\d+)+$/.test(addr)) continue;
      assert.equal(addr, ALLOWED_EMAIL, `${f}: unexpected email ${addr}`);
    }
  }
});
