import { resolve } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { detectProject } from '../src/detect-project.js';
import { loadDoctorConfig } from '../src/config/load.js';
import { checkDeadCode } from '../src/check-dead-code.js';

const FIXTURE = resolve(
  import.meta.dirname,
  'fixtures',
  'dead-code',
  'nuxt-convention-files',
);

const SHARED_AND_BUILDER_FIXTURE = resolve(
  import.meta.dirname,
  'fixtures',
  'dead-code',
  'nuxt-shared-and-builder',
);

async function deadCode() {
  const projectInfo = await detectProject(FIXTURE);
  const doctorConfig = await loadDoctorConfig(FIXTURE);
  return checkDeadCode({
    projectInfo,
    doctorConfig,
    enabled: true,
    timeoutMs: 60_000,
  });
}

describe('checkDeadCode — Nuxt convention and hook-run files', () => {
  it('does not flag content.config.ts or scripts run by git hooks / package scripts, but still flags a real orphan (#322)', async () => {
    const diagnostics = await deadCode();
    const unusedFiles = diagnostics
      .filter((d) => d.ruleId === 'dead-code/unused-file')
      .map((d) => d.file);
    expect(unusedFiles.some((f) => f.endsWith('content.config.ts'))).toBe(
      false,
    );
    expect(unusedFiles.some((f) => f.endsWith('scripts/check-push.ts'))).toBe(
      false,
    );
    expect(
      unusedFiles.some((f) => f.endsWith('scripts/release-check.ts')),
    ).toBe(false);
    expect(unusedFiles.some((f) => f.endsWith('scripts/orphan.ts'))).toBe(true);
  }, 60_000);

  it('does not report vue-tsc as an unused devDependency, since vue-tsc-in-devDeps requires it (#323)', async () => {
    const diagnostics = await deadCode();
    const unusedDeps = diagnostics
      .filter((d) => d.ruleId === 'dead-code/unused-dependency')
      .map((d) => d.message);
    expect(unusedDeps.some((m) => m.includes('vue-tsc'))).toBe(false);
  }, 60_000);

  it('keeps Nuxt shared/utils and shared/types auto-imports and the Nitro builder package out of dead-code, while still flagging real orphans and unused deps', async () => {
    const projectInfo = await detectProject(SHARED_AND_BUILDER_FIXTURE);
    const doctorConfig = await loadDoctorConfig(SHARED_AND_BUILDER_FIXTURE);
    const diagnostics = await checkDeadCode({
      projectInfo,
      doctorConfig,
      enabled: true,
      timeoutMs: 60_000,
    });
    const unusedFiles = diagnostics
      .filter((d) => d.ruleId === 'dead-code/unused-file')
      .map((d) => d.file);
    const unusedDeps = diagnostics
      .filter((d) => d.ruleId === 'dead-code/unused-dependency')
      .map((d) => d.message);
    expect(unusedFiles.some((f) => f.endsWith('shared/types/plans.ts'))).toBe(
      false,
    );
    // Nuxt 5 no longer auto-imports `.d.ts` files from shared/types/ (#322).
    expect(
      unusedFiles.some((f) => f.endsWith('shared/types/legacy.d.ts')),
    ).toBe(true);
    expect(unusedFiles.some((f) => f.endsWith('shared/utils/format.ts'))).toBe(
      false,
    );
    expect(unusedFiles.some((f) => f.endsWith('shared/orphan.ts'))).toBe(true);
    expect(unusedDeps.some((m) => m.includes('@nuxt/nitropack-server'))).toBe(
      false,
    );
    expect(unusedDeps.some((m) => m.includes('left-pad'))).toBe(true);
  }, 60_000);
});
