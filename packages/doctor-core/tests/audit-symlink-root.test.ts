import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { audit } from '../src/audit.js';

const EVAL = 'vue-doctor/security/no-eval-like';

/** A real project dir plus a symlink that points at it. */
function linkedProject(): { real: string; link: string } {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-symlink-')));
  const real = join(base, 'real');
  mkdirSync(join(real, 'legacy'), { recursive: true });
  mkdirSync(join(real, 'src'));
  writeFileSync(
    join(real, 'package.json'),
    JSON.stringify({ name: 'x', dependencies: { vue: '^3.5.0' } }),
  );
  writeFileSync(join(real, 'legacy', 'a.ts'), 'export const a = eval("1");\n');
  writeFileSync(join(real, 'src', 'b.ts'), 'export const b = eval("1");\n');
  const link = join(base, 'link');
  symlinkSync(real, link, 'dir');
  return { real, link };
}

function evalFiles(diagnostics: { ruleId: string; file: string }[]): string[] {
  return [
    ...new Set(diagnostics.filter((d) => d.ruleId === EVAL).map((d) => d.file)),
  ].sort();
}

describe('audit() through a symlinked root', () => {
  it('applies excludes to oxlint the same as through the real path', async () => {
    const { real, link } = linkedProject();
    const exclude = ['legacy/**', '**/node_modules/**'];
    const viaLink = await audit({ rootDir: link, deadCode: false, exclude });
    expect(evalFiles(viaLink.diagnostics)).toEqual([join(link, 'src', 'b.ts')]);
    expect(viaLink.rootDir).toBe(link);
    const viaReal = await audit({ rootDir: real, deadCode: false, exclude });
    expect(evalFiles(viaReal.diagnostics)).toEqual([join(real, 'src', 'b.ts')]);
  });

  it('keeps scope files given through the symlink', async () => {
    const { real, link } = linkedProject();
    const report = await audit({
      rootDir: link,
      deadCode: false,
      scopeFiles: [join(link, 'legacy', 'a.ts')],
    });
    expect(evalFiles(report.diagnostics)).toEqual([
      join(link, 'legacy', 'a.ts'),
    ]);
  });
});

describe('runScriptPass with a target that does not exist', () => {
  it('passes the path to oxlint unresolved, which fails the pass', async () => {
    const { runScriptPass } = await import('../src/oxlint/run.js');
    const { real } = linkedProject();
    await expect(
      runScriptPass({
        rootDir: real,
        targetPath: join(real, 'missing'),
        timeoutMs: 60_000,
      }),
    ).rejects.toThrow('oxlint subprocess exited with code 1');
  });
});
