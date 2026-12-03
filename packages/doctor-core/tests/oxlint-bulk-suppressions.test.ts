import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { runScriptPass } from '../src/oxlint/run.js';

const EVAL_RULE = 'vue-doctor/security/no-eval-like';
const EVAL_SOURCE = 'export const x = eval("1");\n';

async function project(): Promise<string> {
  const dir = await realpath(
    await mkdtemp(join(tmpdir(), 'geoql-doctor-bulk-supp-')),
  );
  await writeFile(join(dir, 'bad.ts'), EVAL_SOURCE);
  await mkdir(join(dir, 'legacy'));
  await writeFile(join(dir, 'legacy', 'old.ts'), EVAL_SOURCE);
  await writeFile(
    join(dir, 'oxlint-suppressions.json'),
    JSON.stringify({
      'bad.ts': { [EVAL_RULE]: { count: 1 } },
      'legacy/old.ts': { [EVAL_RULE]: { count: 1 } },
    }),
  );
  return dir;
}

describe('project oxlint bulk suppressions (oxlint-suppressions.json)', () => {
  it('never drops doctor findings', async () => {
    const dir = await project();
    const result = await runScriptPass({
      rootDir: dir,
      targetPath: dir,
      timeoutMs: 60_000,
    });
    const hits = result.diagnostics.filter((d) => d.ruleId === EVAL_RULE);
    expect(hits.map((d) => d.file).sort()).toEqual([
      join(dir, 'bad.ts'),
      join(dir, 'legacy', 'old.ts'),
    ]);
  });

  it('keeps the project ignore patterns while isolated', async () => {
    const dir = await project();
    const result = await runScriptPass({
      rootDir: dir,
      targetPath: dir,
      timeoutMs: 60_000,
      exclude: ['legacy/**'],
    });
    const files = result.diagnostics
      .filter((d) => d.ruleId === EVAL_RULE)
      .map((d) => d.file);
    expect(files).toEqual([join(dir, 'bad.ts')]);
  });

  it('leaves the suppressions file untouched', async () => {
    const dir = await project();
    const before = await readFile(
      join(dir, 'oxlint-suppressions.json'),
      'utf8',
    );
    await runScriptPass({ rootDir: dir, targetPath: dir, timeoutMs: 60_000 });
    expect(await readFile(join(dir, 'oxlint-suppressions.json'), 'utf8')).toBe(
      before,
    );
  });
});
