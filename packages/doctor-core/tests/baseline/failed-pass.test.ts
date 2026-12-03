import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { applyBaseline, readBaselineReport } from '../../src/baseline/apply.js';
import { missingSources } from '../../src/baseline/missing-sources.js';
import { scoreDiagnostics } from '../../src/score.js';
import type { AuditReport, Diagnostic } from '../../src/types.js';

function diag(overrides: Partial<Diagnostic>): Diagnostic {
  return {
    file: '/r/a.ts',
    line: 1,
    column: 1,
    ruleId: 'vue-doctor/x',
    severity: 'error',
    message: 'm',
    source: 'template',
    fingerprint: 'fp',
    ...overrides,
  };
}

function report(
  diagnostics: Diagnostic[],
  overrides: Partial<AuditReport>,
): AuditReport {
  const scoreResult = scoreDiagnostics(diagnostics, { threshold: 0 });
  return {
    rootDir: '/r',
    filesScanned: 1,
    diagnostics,
    score: scoreResult.score,
    errorCount: scoreResult.errorCount,
    warnCount: scoreResult.warnCount,
    infoCount: scoreResult.infoCount,
    exitCode: 0,
    scoreResult,
    projectInfo: {
      framework: 'vue',
      frameworkDetected: true,
      vueVersion: null,
      nuxtVersion: null,
      capabilities: [],
      rootDirectory: '/r',
    },
    elapsedMs: 1,
    timings: { template: 0, sfc: 0, script: 0, deadCode: 0, total: 1 },
    ruleCounts: {},
    incomplete: true,
    configHash: 'hash',
    ...overrides,
  };
}

function baselineFile(): string {
  const file = join(mkdtempSync(join(tmpdir(), 'failed-pass-')), 'base.json');
  writeFileSync(
    file,
    JSON.stringify({
      schemaVersion: '1',
      configHash: 'hash',
      diagnostics: [
        {
          file: 'a.ts',
          line: 1,
          ruleId: 'vue-doctor/x',
          message: 'm',
          fingerprint: 'fp',
          source: 'template',
        },
        {
          file: 'b.ts',
          line: 1,
          ruleId: 'vue-doctor/eval',
          message: 'e',
          fingerprint: 'e1',
          source: 'oxlint',
        },
        {
          file: 'c.ts',
          line: 1,
          ruleId: 'dead-code/unused-file',
          message: 'u',
          fingerprint: 'u1',
          source: 'dead-code',
        },
        {
          file: 'd.ts',
          line: 1,
          ruleId: 'vue-doctor/y',
          message: 'gone',
          fingerprint: 'g1',
          source: 'template',
        },
      ],
    }),
  );
  return file;
}

describe('baseline comparison with a failed pass', () => {
  it('does not count findings of a failed pass as fixed', async () => {
    const head = report([diag({})], {
      failedPasses: [
        { pass: 'lint', reason: 'boom' },
        { pass: 'dead-code', reason: 'boom' },
      ],
    });
    const out = await applyBaseline(head, {
      baselineFile: baselineFile(),
      failOn: 'error',
    });
    expect(out.baseline).toMatchObject({
      matchedCount: 1,
      newCount: 0,
      fixedCount: 1,
    });
  });

  it('does not count findings of a time-budget-skipped pass as fixed', async () => {
    const head = report([diag({})], {
      skippedCheckReasons: [
        {
          kind: 'time-budget-exhausted',
          deadlineMs: 1,
          elapsedMs: 2,
          skippedPasses: ['lint', 'dead-code'],
        },
      ],
    });
    const out = await applyBaseline(head, {
      baselineFile: baselineFile(),
      failOn: 'error',
    });
    expect(out.baseline?.fixedCount).toBe(1);
  });

  it('rejects a saved report with a failed pass as a baseline', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'failed-base-')), 'b.json');
    writeFileSync(
      file,
      JSON.stringify({
        schemaVersion: '1',
        configHash: 'h',
        diagnostics: [],
        incomplete: true,
      }),
    );
    expect(() => readBaselineReport(file)).toThrow(
      'the report is incomplete (a pass was skipped or failed)',
    );
  });
});

describe('missingSources', () => {
  it('maps every pass to the sources it produces', () => {
    expect(missingSources({})).toEqual(new Set());
    expect(
      [
        ...missingSources({
          failedPasses: [
            { pass: 'build-quality', reason: 'x' },
            { pass: 'deps', reason: 'x' },
            { pass: 'nuxt-project', reason: 'x' },
            { pass: 'cross-file', reason: 'x' },
            { pass: 'unknown-pass', reason: 'x' },
          ],
          skippedCheckReasons: [
            {
              kind: 'time-budget-exhausted',
              deadlineMs: 1,
              elapsedMs: 1,
              skippedPasses: ['template', 'sfc', 'project'],
            },
          ],
        }),
      ].sort(),
    ).toEqual(['cross-file', 'deps', 'project', 'sfc', 'template']);
  });
});

describe('--scope changed with a failed head pass', () => {
  it('does not count base findings of the failed pass as fixed', async () => {
    const { execFileSync } = await import('node:child_process');
    const { realpathSync } = await import('node:fs');
    const { compareWithBaseRevision } =
      await import('../../src/scope/base-snapshot.js');
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'failed-scope-')));
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd: root, stdio: 'ignore' });
    git('init', '-q');
    git('config', 'user.email', 't@e.com');
    git('config', 'user.name', 'T');
    writeFileSync(join(root, 'a.ts'), 'export const a = 1;\n');
    git('add', '.');
    git('commit', '-qm', 'base');
    const head = report([], {
      rootDir: root,
      failedPasses: [{ pass: 'lint', reason: 'boom' }],
    });
    const comparison = await compareWithBaseRevision(
      head,
      {
        mode: 'changed',
        diffBase: 'HEAD',
        changes: [
          { path: 'a.ts', oldPath: 'a.ts', status: 'modified', hunks: [] },
        ],
        files: [join(root, 'a.ts')],
      },
      {
        rootDir: root,
        auditBase: async (snapshotRoot) =>
          report(
            [
              diag({ file: join(snapshotRoot, 'a.ts'), source: 'oxlint' }),
              diag({
                file: join(snapshotRoot, 'a.ts'),
                source: 'template',
                ruleId: 'vue-doctor/t',
              }),
            ],
            { rootDir: snapshotRoot, incomplete: false },
          ),
      },
    );
    expect(comparison.summary.fixedCount).toBe(1);
  });
});
