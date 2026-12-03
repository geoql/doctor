import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { audit } from '../src/audit.js';

async function vueProject(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-failed-pass-'));
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'x', dependencies: { vue: '^3.5.0' } }),
  );
  await writeFile(join(dir, 'App.vue'), '<template><div /></template>\n');
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('audit failedPasses', () => {
  it('is absent when every pass runs', async () => {
    const report = await audit({
      rootDir: await vueProject(),
      deadCode: false,
    });
    expect(report.failedPasses).toBeUndefined();
    expect(report.incomplete).toBe(false);
  });

  it('names the lint and dead-code passes when they throw (node_modules is a file)', async () => {
    const dir = await vueProject();
    await writeFile(join(dir, 'node_modules'), '');
    const report = await audit({ rootDir: dir });
    expect(report.failedPasses?.map((f) => f.pass)).toEqual([
      'lint',
      'dead-code',
    ]);
    expect(report.incomplete).toBe(true);
    for (const failure of report.failedPasses!) {
      expect(failure.reason).toMatch(/^ENOTDIR: not a directory/);
    }
  });

  it('records build-quality and deps failures with a one-line, capped reason', async () => {
    const quality = await import('../src/check-build-quality.js');
    const deps = await import('../src/check-deps.js');
    vi.spyOn(quality, 'checkBuildQuality').mockRejectedValueOnce(
      new Error(`  ${'x'.repeat(300)}\nsecond line`),
    );
    vi.spyOn(deps, 'checkDeps').mockRejectedValueOnce('plain string failure');
    const report = await audit({
      rootDir: await vueProject(),
      deadCode: false,
      lint: false,
    });
    expect(report.failedPasses).toEqual([
      { pass: 'build-quality', reason: `${'x'.repeat(199)}…` },
      { pass: 'deps', reason: 'plain string failure' },
    ]);
  });

  it('records nuxt-project and cross-file failures', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-failed-nuxt-'));
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({ name: 'x', dependencies: { nuxt: '^4.4.0' } }),
    );
    await writeFile(join(dir, 'app.vue'), '<template><div /></template>\n');
    const nuxt = await import('../src/check-nuxt-project.js');
    const cross = await import('../src/nuxt/cross-file/run.js');
    vi.spyOn(nuxt, 'checkNuxtProject').mockRejectedValueOnce(
      new Error('nuxt pass exploded'),
    );
    vi.spyOn(cross, 'runCrossFilePass').mockRejectedValueOnce(
      new Error('cross-file exploded'),
    );
    const report = await audit({ rootDir: dir, deadCode: false, lint: false });
    expect(report.failedPasses).toEqual([
      { pass: 'nuxt-project', reason: 'nuxt pass exploded' },
      { pass: 'cross-file', reason: 'cross-file exploded' },
    ]);
  });
});
