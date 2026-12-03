import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { audit } from '../src/audit.js';
import { loadDoctorConfig } from '../src/config/load.js';
import {
  dropGitIgnored,
  listGitIgnored,
} from '../src/project-info/git-ignored.js';

const MISSING_KEY = '<template><div v-for="i in 3">{{ i }}</div></template>\n';

function write(path: string, content: string): void {
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, content);
}

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', args, { cwd, stdio: 'ignore' });
}

/** pnpm workspace in a git repo: root .gitignore + doctor config, member a. */
function workspace(rootConfig: unknown = {}): { root: string; pkg: string } {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-ws-ignore-')));
  write(join(root, 'package.json'), JSON.stringify({ name: 'root' }));
  write(join(root, 'pnpm-workspace.yaml'), "packages:\n  - 'packages/*'\n");
  write(join(root, '.gitignore'), 'generated/\n');
  write(join(root, 'doctor.config.json'), JSON.stringify(rootConfig));
  const pkg = join(root, 'packages', 'a');
  write(
    join(pkg, 'package.json'),
    JSON.stringify({ name: 'a', dependencies: { vue: '^3.5.0' } }),
  );
  for (const dir of ['src', 'generated', 'legacy', 'old']) {
    write(join(pkg, dir, 'C.vue'), MISSING_KEY);
  }
  git(root, 'init', '-q');
  return { root, pkg };
}

describe('git-ignored files', () => {
  it('lists untracked files that a workspace .gitignore ignores', () => {
    const { pkg } = workspace();
    const files = [join(pkg, 'generated', 'C.vue'), join(pkg, 'src', 'C.vue')];
    expect([...listGitIgnored(pkg, files)]).toEqual([files[0]]);
    expect(dropGitIgnored(pkg, files)).toEqual([files[1]]);
  });

  it('keeps a force-tracked ignored file', () => {
    const { root, pkg } = workspace();
    const tracked = join(pkg, 'generated', 'C.vue');
    git(root, 'add', '-f', tracked);
    expect(dropGitIgnored(pkg, [tracked])).toEqual([tracked]);
  });

  it('keeps every file outside a git checkout or with no input', () => {
    const lone = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-no-git-')));
    const files = [join(lone, 'a.vue')];
    expect(dropGitIgnored(lone, files)).toBe(files);
    expect(listGitIgnored(lone, [])).toEqual(new Set());
  });

  it('keeps every file when git is not on PATH', () => {
    const { pkg } = workspace();
    const files = [join(pkg, 'generated', 'C.vue')];
    const path = process.env.PATH;
    process.env.PATH = '';
    try {
      expect(dropGitIgnored(pkg, files)).toBe(files);
    } finally {
      process.env.PATH = path;
    }
  });

  it('audit() of a member package skips files the workspace .gitignore ignores', async () => {
    const { pkg } = workspace();
    const report = await audit({ rootDir: pkg, deadCode: false });
    const files = new Set(report.diagnostics.map((d) => d.file));
    expect(files.has(join(pkg, 'src', 'C.vue'))).toBe(true);
    expect(files.has(join(pkg, 'generated', 'C.vue'))).toBe(false);
  });
});

describe('workspace doctor config ignore.files', () => {
  it('applies to a member package scan, rebased to the package', async () => {
    const { pkg } = workspace({
      ignore: {
        files: [
          '**/legacy/**',
          'packages/a/old/**',
          './packages/a/gen2/**',
          'packages/b/**',
          '!packages/a/src/**',
        ],
      },
    });
    const config = await loadDoctorConfig(pkg);
    expect(config.exclude).toEqual(
      expect.arrayContaining(['**/legacy/**', 'old/**', 'gen2/**']),
    );
    expect(config.exclude.some((p) => p.includes('packages/b'))).toBe(false);
    expect(config.exclude.some((p) => p.startsWith('!'))).toBe(false);
  });

  it('applies in an npm workspace (package.json workspaces)', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-npm-ws-')));
    write(
      join(root, 'package.json'),
      JSON.stringify({ name: 'root', workspaces: ['packages/*'] }),
    );
    write(join(root, 'package-lock.json'), '{}');
    write(
      join(root, 'doctor.config.json'),
      JSON.stringify({ ignore: { files: ['packages/a/old/**'] } }),
    );
    const pkg = join(root, 'packages', 'a');
    write(join(pkg, 'package.json'), JSON.stringify({ name: 'a' }));
    expect((await loadDoctorConfig(pkg)).exclude).toContain('old/**');
  });

  it('is not inherited by the workspace root itself or a non-member dir', async () => {
    const { root } = workspace({ ignore: { files: ['packages/a/old/**'] } });
    expect((await loadDoctorConfig(root)).exclude).not.toContain('old/**');
    const stray = join(root, 'tools', 'x');
    write(join(stray, 'package.json'), JSON.stringify({ name: 'x' }));
    expect((await loadDoctorConfig(stray)).exclude).not.toContain('old/**');
  });

  it('adds nothing when the workspace root has no ignore.files', async () => {
    const { pkg } = workspace({ preset: 'strict' });
    const base = await loadDoctorConfig(pkg);
    expect(base.exclude.some((p) => p.startsWith('old'))).toBe(false);
  });
});
