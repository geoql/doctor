import { chmod, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it, vi } from 'vite-plus/test';
import {
  OXLINT_ISOLATED_BATCH_SIZE,
  OXLINT_SUPPRESSIONS_FILE,
  runOxlint,
} from '../src/oxlint/spawn.js';
import type { OxlintRunOptions } from '../src/oxlint/types.js';

async function tmp(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'geoql-doctor-spawn-'));
}

async function fakeBin(body: string): Promise<string> {
  const dir = await tmp();
  const path = join(dir, 'fake-oxlint.sh');
  await writeFile(path, `#!/bin/sh\n${body}\n`);
  await chmod(path, 0o755);
  return path;
}

function opts(
  oxlintBin: string,
  extra: Partial<OxlintRunOptions> = {},
): OxlintRunOptions {
  return {
    rootDir: tmpdir(),
    targetPath: tmpdir(),
    configPath: '/tmp/.oxlintrc.json',
    oxlintBin,
    ...extra,
  };
}

describe('runOxlint', () => {
  it('parses a JSON object with a diagnostics array', async () => {
    const bin = await fakeBin(
      `printf '%s' '{"diagnostics":[{"filename":"a.vue","message":"m","severity":"error"}]}'`,
    );
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics).toHaveLength(1);
    expect(res.diagnostics[0]?.message).toBe('m');
    expect(res.exitCode).toBe(0);
  });

  it('parses a top-level JSON array', async () => {
    const bin = await fakeBin(
      `printf '%s' '[{"filename":"a.vue","message":"arr","severity":"warning"}]'`,
    );
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics).toHaveLength(1);
    expect(res.diagnostics[0]?.message).toBe('arr');
  });

  it('returns [] for a JSON object without a diagnostics field', async () => {
    const bin = await fakeBin(`printf '%s' '{"other":true}'`);
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics).toEqual([]);
  });

  it('returns [] for empty stdout', async () => {
    const bin = await fakeBin(`printf ''`);
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics).toEqual([]);
  });

  it('falls back to NDJSON parsing and skips non-JSON lines', async () => {
    const bin = await fakeBin(
      `printf '%s\\n%s\\n%s\\n' '{"filename":"a.vue","message":"one","severity":"error"}' 'not json at all' '{"filename":"b.vue","message":"two","severity":"warning"}'`,
    );
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics).toHaveLength(2);
    expect(res.diagnostics.map((d) => d.message)).toEqual(['one', 'two']);
  });

  it('skips blank lines in an NDJSON stream', async () => {
    const bin = await fakeBin(
      `printf '%s\\n\\n%s\\n' '{"filename":"a.vue","message":"first","severity":"error"}' '{"filename":"b.vue","message":"second","severity":"warning"}'`,
    );
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics.map((d) => d.message)).toEqual(['first', 'second']);
  });

  it('skips NDJSON objects lacking a message field', async () => {
    const bin = await fakeBin(
      `printf '%s\\n%s\\n' '{"nomessage":1}' '{"message":"kept","filename":"c.vue","severity":"error"}'`,
    );
    const res = await runOxlint(opts(bin));
    expect(res.diagnostics).toHaveLength(1);
    expect(res.diagnostics[0]?.message).toBe('kept');
  });

  it('captures stderr output', async () => {
    const bin = await fakeBin(`printf 'oops' 1>&2; printf '[]'`);
    const res = await runOxlint(opts(bin));
    expect(res.stderr).toContain('oops');
    expect(res.diagnostics).toEqual([]);
  });

  it('rejects when the binary does not exist (error event)', async () => {
    await expect(
      runOxlint(opts('/no/such/oxlint/binary-xyz')),
    ).rejects.toThrow();
  });

  it('rejects on a spawn error even with the timeout disabled', async () => {
    await expect(
      runOxlint(opts('/no/such/oxlint/binary-xyz', { timeoutMs: 0 })),
    ).rejects.toThrow();
  });

  it('rejects and kills the child when it exceeds the timeout', async () => {
    const bin = await fakeBin(`sleep 5; printf '[]'`);
    await expect(runOxlint(opts(bin, { timeoutMs: 50 }))).rejects.toThrow(
      /timed out after 50ms/,
    );
  });

  it('disables the timeout timer when timeoutMs is 0', async () => {
    const bin = await fakeBin(`printf '[]'`);
    const res = await runOxlint(opts(bin, { timeoutMs: 0 }));
    expect(res.diagnostics).toEqual([]);
  });

  it('appends --fix to args when fix:true is set', async () => {
    const bin = await fakeBin(`printf '{"diagnostics":[]}'`);
    const res = await runOxlint(opts(bin, { fix: true }));
    expect(res.diagnostics).toEqual([]);
  });

  it('passes each ignore pattern as an --ignore-pattern arg', async () => {
    const bin = await fakeBin(
      `printf '{"diagnostics":[{"filename":"a.vue","message":"%s","severity":"error"}]}' "$*"`,
    );
    const res = await runOxlint(
      opts(bin, { ignorePatterns: ['**/.wrangler/**', '**/dist/**'] }),
    );
    expect(res.diagnostics[0]?.message).toContain(
      '--ignore-pattern **/.wrangler/** --ignore-pattern **/dist/**',
    );
  });

  it('passes the target path after a -- separator so it is never parsed as a flag', async () => {
    const bin = await fakeBin(
      `printf '{"diagnostics":[{"filename":"a.vue","message":"%s","severity":"error"}]}' "$*"`,
    );
    const res = await runOxlint(opts(bin, { targetPath: '-Dall.vue' }));
    expect(res.diagnostics[0]?.message).toMatch(/ -- -Dall\.vue$/);
  });

  describe('with a project oxlint-suppressions.json', () => {
    async function suppressedRoot(): Promise<string> {
      const root = await tmp();
      await writeFile(join(root, OXLINT_SUPPRESSIONS_FILE), '{}');
      return root;
    }

    async function isolatedOpts(
      listing: string,
      lintBody: string,
    ): Promise<OxlintRunOptions> {
      const rootDir = await suppressedRoot();
      const configDir = await tmp();
      const bin = await fakeBin(
        `case "$*" in *"--debug files"*) ${listing} ;; *) ${lintBody} ;; esac`,
      );
      return opts(bin, {
        rootDir,
        targetPath: rootDir,
        configPath: join(configDir, '.oxlintrc.json'),
        ignorePatterns: ['legacy/**'],
      });
    }

    it('lints the selected files by absolute path from the config dir', async () => {
      const o = await isolatedOpts(
        `printf 'a.vue\\nsub/b.ts\\n'`,
        `printf '{"diagnostics":[{"filename":"%s","message":"%s","severity":"error"}]}' "$(pwd -P)/x.vue" "$*"`,
      );
      const res = await runOxlint(o);
      expect(res.diagnostics).toHaveLength(1);
      const message = res.diagnostics[0]!.message;
      expect(message).toContain('--no-ignore --');
      expect(message).toContain(join(o.rootDir, 'a.vue'));
      expect(message).toContain(join(o.rootDir, 'sub', 'b.ts'));
      expect(message).not.toContain('--ignore-pattern');
      expect(res.diagnostics[0]!.filename.endsWith('/x.vue')).toBe(true);
      expect(res.exitCode).toBe(0);
    });

    it('resolves relative filenames against the isolated cwd', async () => {
      const o = await isolatedOpts(
        `printf 'a.vue\\n'`,
        `printf '{"diagnostics":[{"filename":"rel.vue","message":"m","severity":"error"}]}'; exit 1`,
      );
      const res = await runOxlint(o);
      expect(res.diagnostics[0]!.filename).toBe(
        join(dirname(o.configPath), 'rel.vue'),
      );
      expect(res.exitCode).toBe(1);
    });

    it('splits large selections into batches', async () => {
      const listing = Array.from(
        { length: OXLINT_ISOLATED_BATCH_SIZE + 1 },
        (_, i) => `f${i}.ts`,
      ).join('\\n');
      const o = await isolatedOpts(
        `printf '${listing}\\n'`,
        `printf '{"diagnostics":[{"filename":"/x.ts","message":"%s","severity":"error"}]}' "$#"; printf 'warn;' >&2`,
      );
      const res = await runOxlint(o);
      expect(res.diagnostics).toHaveLength(2);
      expect(res.stderr).toBe('warn;warn;');
    });

    it('runs nothing when no file is selected', async () => {
      const o = await isolatedOpts(`printf ''`, `exit 3`);
      expect(await runOxlint(o)).toEqual({
        diagnostics: [],
        stderr: '',
        exitCode: 0,
      });
    });

    it('falls back to the plain run when oxlint lacks --debug files', async () => {
      const o = await isolatedOpts(
        `echo "not a known debug option" >&2; exit 1`,
        `printf '{"diagnostics":[{"filename":"a.vue","message":"%s","severity":"error"}]}' "$*"`,
      );
      const res = await runOxlint(o);
      expect(res.diagnostics[0]!.message).toContain(
        `--ignore-pattern legacy/** -- ${o.rootDir}`,
      );
      expect(res.diagnostics[0]!.filename).toBe('a.vue');
    });

    it('warns once that the old oxlint lets the suppressions file hide findings', async () => {
      const o = await isolatedOpts(`exit 1`, `printf '{"diagnostics":[]}'`);
      const chunks: string[] = [];
      const spy = vi
        .spyOn(process.stderr, 'write')
        .mockImplementation((chunk: string | Uint8Array): boolean => {
          chunks.push(String(chunk));
          return true;
        });
      vi.resetModules();
      const fresh = await import('../src/oxlint/spawn.js');
      try {
        await fresh.runOxlint(o);
        await fresh.runOxlint(o);
      } finally {
        spy.mockRestore();
      }
      const warnings = chunks.filter((c) =>
        c.includes(OXLINT_SUPPRESSIONS_FILE),
      );
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain(o.oxlintBin);
      expect(warnings[0]).toContain('oxlint >= 1.70');
    });
  });
});
