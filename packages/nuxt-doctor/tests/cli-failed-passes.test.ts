import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';

function project(dir: string, name: string): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name, dependencies: { nuxt: '^4.4.0' } }),
  );
  writeFileSync(join(dir, 'App.vue'), '<template><div /></template>\n');
}

describe('nuxt-doctor failed passes', () => {
  let stdout: string[];
  let root: string;
  let originalExitCode: typeof process.exitCode;

  beforeEach(() => {
    stdout = [];
    root = mkdtempSync(join(tmpdir(), 'nuxt-failed-pass-'));
    originalExitCode = process.exitCode;
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      stdout.push(String(chunk));
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = originalExitCode;
    rmSync(root, { recursive: true, force: true });
  });

  it('prints the failed lint pass and its reason in the agent report', async () => {
    project(root, 'solo');
    writeFileSync(join(root, 'node_modules'), '');
    const { run } = await import('../src/cli.js');
    await run(['node', 'nuxt-doctor', '--no-dead-code', root]);
    const out = stdout.join('');
    expect(out).toContain('FAILED: lint pass: ENOTDIR: not a directory');
    expect(out).toContain(
      'INCOMPLETE: findings from the passes above are missing.',
    );
  });

  it('keeps every project failure in a --project roll-up', async () => {
    writeFileSync(
      join(root, 'pnpm-workspace.yaml'),
      "packages:\n  - 'a'\n  - 'b'\n",
    );
    project(root, 'root');
    project(join(root, 'a'), 'a');
    project(join(root, 'b'), 'b');
    writeFileSync(join(root, 'a', 'node_modules'), '');
    const { run } = await import('../src/cli.js');
    await run([
      'node',
      'nuxt-doctor',
      '--project',
      'a,b',
      '--no-dead-code',
      '--json',
      root,
    ]);
    const parsed = JSON.parse(stdout.join('')) as {
      failedPasses?: Array<{ pass: string }>;
    };
    expect(parsed.failedPasses?.map((f) => f.pass)).toEqual(['lint']);
  }, 40000);
});
