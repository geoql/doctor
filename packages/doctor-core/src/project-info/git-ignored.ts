import { spawnSync } from 'node:child_process';
import { gitEnv } from '../git-env.js';

/**
 * Absolute paths that git reports as ignored (`git check-ignore`), honoring
 * every `.gitignore` from the repo root down, `.git/info/exclude` and the
 * global excludes file. Tracked files are never reported (a force-added file
 * stays in the scan). Outside a git checkout, or when git is missing or fails,
 * nothing is reported, so the caller keeps every file.
 */
export function listGitIgnored(
  cwd: string,
  files: readonly string[],
): Set<string> {
  if (files.length === 0) return new Set();
  const result = spawnSync('git', ['check-ignore', '-z', '--stdin'], {
    cwd,
    env: gitEnv(),
    input: `${files.join('\0')}\0`,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  // 0 = some paths ignored, 1 = none ignored, anything else = no answer.
  if (result.status !== 0) return new Set();
  return new Set(result.stdout.split('\0').filter((p) => p !== ''));
}

/** `files` without the untracked ones git ignores. */
export function dropGitIgnored(cwd: string, files: string[]): string[] {
  const ignored = listGitIgnored(cwd, files);
  return ignored.size === 0 ? files : files.filter((f) => !ignored.has(f));
}
