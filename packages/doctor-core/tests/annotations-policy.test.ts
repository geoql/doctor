import { describe, expect, it } from 'vite-plus/test';
import { shouldEmitAnnotations } from '../src/index.js';

const gha = { GITHUB_ACTIONS: 'true' } as const;
const otherCi = { CI: 'true', GITLAB_CI: 'true', TRAVIS: 'true' } as const;

describe('shouldEmitAnnotations', () => {
  it('stays quiet when the reporter carries no findings', () => {
    expect(
      shouldEmitAnnotations({ hasDiagnostics: false, env: gha, ci: true }),
    ).toBe(false);
  });

  it('stays quiet under --quiet', () => {
    expect(
      shouldEmitAnnotations({
        hasDiagnostics: true,
        quiet: true,
        env: gha,
        annotations: true,
      }),
    ).toBe(false);
  });

  it('does not emit outside GitHub Actions when no flag was passed', () => {
    // cac defaults `ci` to true because `--no-ci` is registered, so `ci: true`
    // alone must never be read as intent.
    expect(
      shouldEmitAnnotations({ hasDiagnostics: true, ci: true, env: {} }),
    ).toBe(false);
  });

  it('does not emit for non-GitHub CI providers', () => {
    expect(
      shouldEmitAnnotations({ hasDiagnostics: true, ci: true, env: otherCi }),
    ).toBe(false);
  });

  it('emits when GITHUB_ACTIONS=true', () => {
    expect(
      shouldEmitAnnotations({ hasDiagnostics: true, ci: true, env: gha }),
    ).toBe(true);
  });

  it('emits with an explicit --ci outside GitHub Actions', () => {
    expect(
      shouldEmitAnnotations({
        hasDiagnostics: true,
        ci: true,
        ciExplicit: true,
        env: {},
      }),
    ).toBe(true);
  });

  it('emits with an explicit --annotations anywhere', () => {
    expect(
      shouldEmitAnnotations({
        hasDiagnostics: true,
        annotations: true,
        env: {},
      }),
    ).toBe(true);
  });

  it('lets --no-ci win over GitHub Actions detection', () => {
    expect(
      shouldEmitAnnotations({ hasDiagnostics: true, ci: false, env: gha }),
    ).toBe(false);
  });

  it('lets an explicit --annotations win over --no-ci', () => {
    expect(
      shouldEmitAnnotations({
        hasDiagnostics: true,
        ci: false,
        annotations: true,
        env: gha,
      }),
    ).toBe(true);
  });

  it('reads process.env when no env is passed', () => {
    const saved = process.env.GITHUB_ACTIONS;
    delete process.env.GITHUB_ACTIONS;
    try {
      expect(shouldEmitAnnotations({ hasDiagnostics: true })).toBe(false);
      process.env.GITHUB_ACTIONS = 'true';
      expect(shouldEmitAnnotations({ hasDiagnostics: true })).toBe(true);
    } finally {
      if (saved === undefined) delete process.env.GITHUB_ACTIONS;
      else process.env.GITHUB_ACTIONS = saved;
    }
  });
  it('requires the literal GITHUB_ACTIONS=true', () => {
    expect(
      shouldEmitAnnotations({
        hasDiagnostics: true,
        env: { GITHUB_ACTIONS: 'false' },
      }),
    ).toBe(false);
    expect(
      shouldEmitAnnotations({
        hasDiagnostics: true,
        env: { GITHUB_ACTIONS: '1' },
      }),
    ).toBe(false);
  });
});
