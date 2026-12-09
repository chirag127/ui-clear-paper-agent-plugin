// Unit and headless-browser tests for Clear Paper APCA, SC 2.4.13 focus, waivers and audit CLI.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  apcaContrast,
  apcaTargetLc,
  compositeOver,
  parseCssColor,
  toHex,
  wcagContrastRatio,
} from '../skills/clear-paper-audit/scripts/lib/apca.ts';
import {
  type AuditRunReport,
  formatReportText,
  persistRoundState,
  runAudit,
} from '../skills/clear-paper-audit/scripts/lib/audit-engine.ts';
import {
  type ElementVisualState,
  evaluateFocusAppearance,
  parseBoxShadowRings,
} from '../skills/clear-paper-audit/scripts/lib/focus.ts';
import { findMatchingWaiver, parseWaivers } from '../skills/clear-paper-audit/scripts/lib/waivers.ts';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = (name: string) => path.join(root, 'tests', 'fixtures', name);
const auditCli = path.join(root, 'skills', 'clear-paper-audit', 'scripts', 'audit.mjs');

function mustColor(raw: string) {
  const c = parseCssColor(raw);
  assert.ok(c, `expected valid color for ${raw}`);
  return c;
}

test('APCA W3 0.0.98G-4g matches reference vectors within 0.05 Lc', () => {
  const vectors: Array<[string, string, number]> = [
    ['#000000', '#FFFFFF', 106.041],
    ['#FFFFFF', '#000000', -107.885],
    ['#888888', '#FFFFFF', 63.056],
    ['#1A1713', '#FAF7F0', 99.942],
    ['#3D372F', '#FAF7F0', 92.33],
    ['#0A3C8C', '#FAF7F0', 88.563],
    ['#FFFFFF', '#0A3C8C', -97.369],
    ['#3D372F', '#F1EBDD', 85.364],
  ];
  for (const [fg, bg, expected] of vectors) {
    const actual = apcaContrast(mustColor(fg), mustColor(bg));
    assert.ok(Math.abs(actual - expected) < 0.05, `${fg} on ${bg}: got ${actual.toFixed(3)}, expected ${expected}`);
  }
});

test('color parsing, compositing, WCAG contrast and APCA thresholds', () => {
  assert.equal(toHex(mustColor('rgb(10, 60, 140)')), '#0A3C8C');
  const blended = compositeOver(mustColor('rgba(0, 0, 0, 0.5)'), mustColor('#FFFFFF'));
  assert.equal(toHex(blended), '#808080');
  assert.ok(wcagContrastRatio(mustColor('#3D372F'), mustColor('#F1EBDD')) >= 7);
  assert.equal(apcaTargetLc(16, 400), 75);
  assert.equal(apcaTargetLc(24, 400), 60);
  assert.equal(apcaTargetLc(19, 700), 60);
});

const baseState: ElementVisualState = {
  outlineStyle: 'none',
  outlineWidth: '0px',
  outlineColor: 'rgb(26, 23, 19)',
  boxShadow: 'none',
  borderTopWidth: '2px',
  borderTopColor: 'rgb(10, 60, 140)',
  backgroundColor: 'rgb(10, 60, 140)',
  parentBackgroundColor: 'rgb(250, 247, 240)',
};

test('SC 2.4.13 focus evaluator accepts Clear Paper dual-ring and rejects missing/thin/low-contrast rings', () => {
  assert.deepEqual(
    parseBoxShadowRings('rgb(255, 210, 31) 0px 0px 0px 6px').map(r => r.spreadPx),
    [6],
  );

  const good = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: baseState,
    focused: {
      ...baseState,
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineColor: 'rgb(26, 23, 19)',
      boxShadow: 'rgb(255, 210, 31) 0px 0px 0px 6px',
    },
    obscured: false,
  });
  assert.equal(good.pass, true);

  const none = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: baseState,
    focused: baseState,
    obscured: false,
  });
  assert.equal(none.pass, false);
  assert.match(none.reason ?? '', /no visible focus indicator/);

  const thin = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: baseState,
    focused: { ...baseState, outlineStyle: 'solid', outlineWidth: '1px', outlineColor: 'rgb(26, 23, 19)' },
    obscured: false,
  });
  assert.equal(thin.pass, false);
  assert.match(thin.reason ?? '', /1px thick/);

  const faint = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: baseState,
    focused: { ...baseState, outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'rgb(240, 235, 224)' },
    obscured: false,
  });
  assert.equal(faint.pass, false);
  assert.match(faint.reason ?? '', /contrast/);
});

const canvasState: ElementVisualState = {
  ...baseState,
  borderTopColor: 'rgb(26, 23, 19)',
  backgroundColor: 'rgb(250, 247, 240)',
};

test('SC 2.4.13: a faint background tint never replaces the 2px thickness rule', () => {
  const thinTint = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: canvasState,
    focused: {
      ...canvasState,
      outlineStyle: 'solid',
      outlineWidth: '1px',
      outlineColor: 'rgb(26, 23, 19)',
      backgroundColor: 'rgb(245, 242, 235)',
    },
    obscured: false,
  });
  assert.equal(thinTint.pass, false);
  assert.match(thinTint.reason ?? '', /1px thick/);

  const tintOnly = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: canvasState,
    focused: { ...canvasState, backgroundColor: 'rgb(245, 242, 235)' },
    obscured: false,
  });
  assert.equal(tintOnly.pass, false);
  assert.match(tintOnly.reason ?? '', /background change is 1\.\d\d:1/);

  // A background change of at least 3:1 is a valid indicator on its own.
  const strongBg = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: canvasState,
    focused: { ...canvasState, outlineStyle: 'solid', outlineWidth: '1px', backgroundColor: 'rgb(10, 60, 140)' },
    obscured: false,
  });
  assert.equal(strongBg.pass, true);
});

test('SC 2.4.13: same-pixel state contrast, per-part scoring, solid shadow rings and colour-change rings', () => {
  // Blurred or offset shadows are drop shadows, not solid perimeter focus rings.
  assert.deepEqual(parseBoxShadowRings('rgb(0, 0, 0) 10px 10px 50px 4px'), []);
  assert.deepEqual(parseBoxShadowRings('rgb(0, 0, 0) 0px 4px 0px 4px'), []);
  assert.deepEqual(parseBoxShadowRings('rgb(0, 0, 0) 0px 0px 8px 4px'), []);

  // A 3px border that shifts from #000000 to #111111 (1.11:1 on the same pixels) fails.
  const borderShift = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: { ...canvasState, borderTopWidth: '3px', borderTopColor: 'rgb(0, 0, 0)' },
    focused: { ...canvasState, borderTopWidth: '3px', borderTopColor: 'rgb(17, 17, 17)' },
    obscured: false,
  });
  assert.equal(borderShift.pass, false);
  assert.match(borderShift.reason ?? '', /contrast is 1\.\d\d:1/);

  // An outline already visible unfocused whose colour barely shifts on focus also fails.
  const outlineShift = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: { ...canvasState, outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'rgb(0, 0, 0)' },
    focused: { ...canvasState, outlineStyle: 'solid', outlineWidth: '3px', outlineColor: 'rgb(17, 17, 17)' },
    obscured: false,
  });
  assert.equal(outlineShift.pass, false);
  assert.match(outlineShift.reason ?? '', /contrast is 1\.\d\d:1/);

  // A 1px dark outline plus a faint 6px #FAFAFA halo on white fails: neither part meets both rules.
  const whiteState: ElementVisualState = {
    ...canvasState,
    backgroundColor: 'rgb(255, 255, 255)',
    parentBackgroundColor: 'rgb(255, 255, 255)',
  };
  const thinFaintHalo = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: whiteState,
    focused: {
      ...whiteState,
      outlineStyle: 'solid',
      outlineWidth: '1px',
      outlineColor: 'rgb(26, 23, 19)',
      boxShadow: 'rgb(250, 250, 250) 0px 0px 0px 6px',
    },
    obscured: false,
  });
  assert.equal(thinFaintHalo.pass, false);

  // A 3px black ring that turns into a 3px white ring (21:1 on the same pixels) passes.
  const sameSizeRingFlip = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: { ...canvasState, boxShadow: 'rgb(0, 0, 0) 0px 0px 0px 3px' },
    focused: { ...canvasState, boxShadow: 'rgb(255, 255, 255) 0px 0px 0px 3px' },
    obscured: false,
  });
  assert.equal(sameSizeRingFlip.pass, true);

  // A 3px black ring that turns into a 3px #111111 ring (1.11:1) fails.
  const sameSizeRingFaint = evaluateFocusAppearance({
    label: 'button "Save"',
    width: 120,
    height: 56,
    unfocused: { ...canvasState, boxShadow: 'rgb(0, 0, 0) 0px 0px 0px 3px' },
    focused: { ...canvasState, boxShadow: 'rgb(17, 17, 17) 0px 0px 0px 3px' },
    obscured: false,
  });
  assert.equal(sameSizeRingFaint.pass, false);
});

test('waivers parser enforces expiry, valid check names and forbids token edits', () => {
  const parsed = parseWaivers(
    {
      waivers: [
        {
          id: 'active-1',
          check: 'targets',
          match: 'button "X" is 30x30 px',
          reason: 'Third-party widget pending upgrade',
          owner: 'ui-team',
          expires: '2027-06-01',
        },
        {
          id: 'expired-1',
          check: 'targets',
          match: 'button "Old"',
          reason: 'Old temporary exception',
          owner: 'ui-team',
          expires: '2026-01-01',
        },
        {
          id: 'bad-token-waiver',
          check: 'axe',
          match: 'tokens.json',
          reason: 'Lower contrast in tokens',
          owner: 'ui-team',
          expires: '2027-06-01',
        },
        {
          id: 'bad-check',
          check: 'unknown-check',
          match: 'foo',
          reason: 'bar',
          owner: 'ui-team',
          expires: '2027-06-01',
        },
      ],
    },
    '2026-12-09',
  );
  assert.equal(parsed.active.length, 1);
  assert.equal(parsed.expired.length, 1);
  assert.equal(parsed.invalid.length, 2);
  assert.ok(findMatchingWaiver('targets', 'button "X" is 30x30 px', parsed.active));
  assert.equal(findMatchingWaiver('axe', 'button "X" is 30x30 px', parsed.active), undefined);
});

test('headless audit passes good.html across all 7 checks and writes CLAUDE_PLUGIN_DATA state', async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-audit-state-'));
  try {
    const summary = await runAudit([fixture('good.html')], { stateDir, round: 1 });
    assert.equal(summary.pass, true, formatReportText(summary));
    assert.equal(summary.stopCapReached, false);
    assert.deepEqual(
      summary.report[0].results.map(r => r.check),
      ['axe', 'targets', 'text-spacing', 'focus-2-4-13', 'apca', 'width-matrix', 'reflow-320'],
    );
    assert.ok(summary.report[0].apcaSamples.length >= 2);
    for (const s of summary.report[0].apcaSamples) {
      assert.ok(Math.abs(s.lc) >= s.requiredLc, `expected ${s.label} to meet APCA`);
    }
    const saved = path.join(stateDir, 'last-audit.json');
    assert.ok(fs.existsSync(saved), 'state saved in CLAUDE_PLUGIN_DATA');
    const persisted = JSON.parse(fs.readFileSync(saved, 'utf8'));
    assert.equal(persisted.pass, true);
  } finally {
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
});

test('headless audit catches every failure mode across fixtures and respects 3-round cap', async () => {
  const cases: Array<[string, string]> = [
    ['no-focus.html', 'focus-2-4-13'],
    ['thin-focus.html', 'focus-2-4-13'],
    ['border-shift.html', 'focus-2-4-13'],
    ['thin-faint-halo.html', 'focus-2-4-13'],
    ['drop-shadow-focus.html', 'focus-2-4-13'],
    ['small-target.html', 'targets'],
    ['wide.html', 'width-matrix'],
    ['wide.html', 'reflow-320'],
    ['clipped.html', 'width-matrix'],
    ['clipped.html', 'reflow-320'],
    ['fixed-bar.html', 'reflow-320'],
    ['fixed-height.html', 'text-spacing'],
    ['low-contrast.html', 'axe'],
    ['low-apca.html', 'axe'],
    ['low-apca.html', 'apca'],
  ];
  const targets = [...new Set(cases.map(([f]) => fixture(f)))];
  const summary = await runAudit(targets, { round: 3, strictApca: true });
  assert.equal(summary.pass, false);
  assert.equal(summary.stopCapReached, true);
  assert.match(formatReportText(summary), /3-round cap/);

  const byFile = new Map(summary.report.map(r => [path.basename(r.target), r]));
  for (const [file, checkName] of cases) {
    const rep = byFile.get(file);
    assert.ok(rep, `missing report for ${file}`);
    const check = rep.results.find(c => c.check === checkName);
    assert.ok(check, `missing check ${checkName} for ${file}`);
    assert.equal(check.pass, false, `expected ${file} to fail ${checkName}`);
  }
  const clippedReflow = byFile.get('clipped.html')?.results.find(c => c.check === 'reflow-320');
  assert.ok(
    clippedReflow?.problems.some(p => /is clipped by overflow on div/.test(p)),
    `clipped.html must report the hidden-overflow clip: ${clippedReflow?.problems.join(' | ')}`,
  );
  // #626262 on white is about 6:1 (fails WCAG 7:1) but about Lc 80, so APCA alone passes it.
  const midApca = byFile.get('low-contrast.html')?.results.find(c => c.check === 'apca');
  assert.equal(midApca?.pass, true, 'low-contrast.html meets APCA Lc 75 while failing 7:1');
});

test('audit.mjs CLI supports --json, --waivers and exits 2 on bad usage', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-audit-cli-'));
  try {
    const waiversFile = path.join(dir, 'waivers.json');
    fs.writeFileSync(
      waiversFile,
      JSON.stringify({
        waivers: [
          {
            id: 'tiny-btn',
            check: 'targets',
            match: 'is 30x30 px',
            reason: 'Test fixture waiver',
            owner: 'qa',
            expires: '2099-01-01',
          },
        ],
      }),
      'utf8',
    );
    const { stdout } = await execFileAsync(process.execPath, [
      auditCli,
      fixture('small-target.html'),
      '--waivers',
      waiversFile,
      '--json',
    ]);
    const parsed = JSON.parse(stdout) as AuditRunReport;
    assert.equal(parsed.pass, true);
    const targetsCheck = parsed.report[0].results.find(r => r.check === 'targets');
    assert.equal(targetsCheck?.waived.length, 1);

    let exitCode = 0;
    try {
      await execFileAsync(process.execPath, [auditCli]);
    } catch (err) {
      exitCode = (err as { code?: number }).code ?? 0;
    }
    assert.equal(exitCode, 2, 'missing target must exit 2');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('audit.mjs rejects --round above the 3-round cap with exit 2', async () => {
  for (const bad of ['9', '4', '0', '1.5']) {
    let code = 0;
    let stderr = '';
    try {
      await execFileAsync(process.execPath, [auditCli, fixture('good.html'), '--round', bad]);
    } catch (err) {
      code = (err as { code?: number }).code ?? 0;
      stderr = (err as { stderr?: string }).stderr ?? '';
    }
    assert.equal(code, 2, `--round ${bad} must exit 2`);
    assert.match(stderr, /--round must be an integer from 1 to 3/);
  }
});

test('persistRoundState never throws and reports every folder it could not write', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-audit-persist-'));
  try {
    const blocker = path.join(work, 'blocker');
    fs.writeFileSync(blocker, 'not a folder', 'utf8');
    const summary: AuditRunReport = {
      pass: false,
      round: 1,
      maxRounds: 3,
      stopCapReached: false,
      waiverErrors: [],
      expiredWaivers: [],
      report: [{ target: 'page.html', results: [], apcaSamples: [] }],
    };
    const blockedA = path.join(blocker, 'a');
    const blockedB = path.join(blocker, 'b');
    const none = persistRoundState([blockedA, undefined, blockedA, blockedB], summary);
    assert.equal(none.file, undefined);
    assert.equal(none.warnings.length, 2, `one warning per distinct folder: ${none.warnings.join(' | ')}`);
    const text = formatReportText({ ...summary, stateWarnings: none.warnings });
    assert.match(text, /WARN state: could not save last-audit\.json in .*blocker/);
    assert.match(text, /last-audit\.json was not saved/);
    assert.match(text, /page\.html/);

    const good = path.join(work, 'good');
    const saved = persistRoundState([blockedA, good], summary);
    assert.equal(saved.file, path.join(good, 'last-audit.json'));
    assert.equal(saved.warnings.length, 1);
    assert.ok(fs.existsSync(path.join(good, 'last-audit.json')));
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

// Six CLI runs, five of them full browser audits, so this test gets a longer limit than the 120 s default.
test('installed layout: copied scripts find deps and save state only through --data-dir', {
  timeout: 600000,
}, async () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-audit-installed-'));
  try {
    // Copy the skill scripts outside the plugin so its own node_modules cannot resolve.
    const scripts = path.join(work, 'plugin', 'scripts');
    fs.cpSync(path.join(root, 'skills', 'clear-paper-audit', 'scripts'), scripts, { recursive: true });
    const cli = path.join(scripts, 'audit.mjs');
    // A data folder whose node_modules holds playwright and @axe-core/playwright.
    const dataDir = path.join(work, 'data');
    fs.mkdirSync(dataDir);
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(dataDir, 'node_modules'), 'junction');
    const project = path.join(work, 'project');
    fs.mkdirSync(project);
    fs.copyFileSync(fixture('small-target.html'), path.join(project, 'page.html'));
    fs.writeFileSync(
      path.join(project, '.clear-paper-waivers.json'),
      JSON.stringify({
        waivers: [
          { id: 'tiny', check: 'targets', match: 'is 30x30 px', reason: 'Fixture', owner: 'qa', expires: '2099-01-01' },
        ],
      }),
      'utf8',
    );
    const env = { ...process.env };
    delete env.CLAUDE_PLUGIN_DATA;
    delete env.EVAL_AUDIT_DATA_DIR;
    const opts = { cwd: project, env };

    // Without --data-dir (and without CLAUDE_PLUGIN_DATA) the deps are not found.
    let code = 0;
    let stderr = '';
    try {
      await execFileAsync(process.execPath, [cli, 'page.html'], opts);
    } catch (err) {
      code = (err as { code?: number }).code ?? 0;
      stderr = (err as { stderr?: string }).stderr ?? '';
    }
    assert.equal(code, 1, 'missing deps must exit 1');
    assert.match(stderr, /needs playwright and @axe-core\/playwright/);
    assert.match(stderr, /--data-dir/);

    // The skill command shape: --data-dir plus the default waivers_file, which is applied.
    const { stdout } = await execFileAsync(
      process.execPath,
      [cli, '--data-dir', dataDir, '--waivers', '.clear-paper-waivers.json', 'page.html', '--json'],
      opts,
    );
    const parsed = JSON.parse(stdout) as AuditRunReport;
    assert.equal(parsed.pass, true);
    assert.equal(parsed.report[0].results.find(r => r.check === 'targets')?.waived.length, 1);
    const saved = path.join(dataDir, 'last-audit.json');
    assert.ok(fs.existsSync(saved), 'last-audit.json saved in the --data-dir folder');
    assert.equal(JSON.parse(fs.readFileSync(saved, 'utf8')).pass, true);

    // EVAL_AUDIT_DATA_DIR supplies the data folder inside claude plugin eval runs.
    const evalDataDir = path.join(work, 'eval-data');
    fs.mkdirSync(evalDataDir);
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(evalDataDir, 'node_modules'), 'junction');
    const { stdout: evalOut } = await execFileAsync(
      process.execPath,
      [cli, '--waivers', '.clear-paper-waivers.json', 'page.html', '--json'],
      { cwd: project, env: { ...env, EVAL_AUDIT_DATA_DIR: evalDataDir } },
    );
    assert.equal((JSON.parse(evalOut) as AuditRunReport).pass, true);
    assert.ok(fs.existsSync(path.join(evalDataDir, 'last-audit.json')));

    // The skill command shape inside an eval run: --data-dir names a plugin data folder the run cannot write.
    // Playwright comes from EVAL_AUDIT_DATA_DIR, the state falls back there, and the report still prints.
    const blocker = path.join(work, 'blocker');
    fs.writeFileSync(blocker, 'not a folder', 'utf8');
    fs.rmSync(path.join(evalDataDir, 'last-audit.json'));
    let blockedCode = 0;
    let blockedOut = '';
    try {
      await execFileAsync(
        process.execPath,
        [cli, '--data-dir', path.join(blocker, 'data'), '--waivers', 'missing.json', 'page.html'],
        { cwd: project, env: { ...env, EVAL_AUDIT_DATA_DIR: evalDataDir } },
      );
    } catch (err) {
      blockedCode = (err as { code?: number }).code ?? 0;
      blockedOut = (err as { stdout?: string }).stdout ?? '';
    }
    assert.equal(blockedCode, 1, 'an unwritable --data-dir must not hide the targets failure');
    assert.match(blockedOut, /FAIL targets/);
    assert.match(blockedOut, /WARN state: could not save last-audit\.json in .*blocker/);
    assert.ok(fs.existsSync(path.join(evalDataDir, 'last-audit.json')), 'state falls back to EVAL_AUDIT_DATA_DIR');

    // When no state folder can be written (for instance a read-only eval sandbox),
    // the CLI still warns and prints the full report instead of crashing.
    let unsavedCode = 0;
    let unsavedOut = '';
    try {
      await execFileAsync(
        process.execPath,
        [auditCli, '--data-dir', path.join(blocker, 'data'), '--waivers', 'missing.json', 'page.html'],
        opts,
      );
    } catch (err) {
      unsavedCode = (err as { code?: number }).code ?? 0;
      unsavedOut = (err as { stdout?: string }).stdout ?? '';
    }
    assert.equal(unsavedCode, 1, 'unwritable state must still report the targets failure');
    assert.match(unsavedOut, /FAIL targets/);
    assert.match(unsavedOut, /WARN state: last-audit\.json was not saved\./);
    assert.ok(!fs.existsSync(path.join(project, 'last-audit.json')), 'never pollutes the project folder');

    // A missing or empty waivers file means no waivers, so the real targets failure shows.
    for (const waivers of ['missing.json', '']) {
      let failCode = 0;
      let out = '';
      try {
        await execFileAsync(process.execPath, [cli, '--data-dir', dataDir, '--waivers', waivers, 'page.html'], opts);
      } catch (err) {
        failCode = (err as { code?: number }).code ?? 0;
        out = (err as { stdout?: string }).stdout ?? '';
      }
      assert.equal(failCode, 1, `--waivers "${waivers}" must still run and fail the targets check`);
      assert.match(out, /FAIL targets/);
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test('eval audit-page-catches-issues seeds a failing page and greps the trace for it', () => {
  const dir = path.join(root, 'evals', 'audit-page-catches-issues');
  const caseYaml = fs.readFileSync(path.join(dir, 'case.yaml'), 'utf8');
  assert.match(caseYaml, /^schema_version: "1\.1"$/m);
  assert.match(caseYaml, /^\s+scaffold_script: scaffold\.sh$/m);
  const scaffold = fs.readFileSync(path.join(dir, 'scaffold.sh'), 'utf8');
  assert.match(scaffold, /cat >\s*page\.html/);
  assert.match(scaffold, /width: 30px; height: 30px/);
  const grader = fs.readFileSync(path.join(dir, 'graders', 'audit-found-targets.md'), 'utf8');
  assert.match(grader, /^target: trace$/m);
  assert.match(grader, /FAIL targets/);
});
