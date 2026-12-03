import { resolve } from 'node:path';
import { glob } from 'tinyglobby';

export interface ScanOptions {
  rootDir: string;
  include: string[];
  exclude: string[];
}

/**
 * `dot: false` keeps dot directories (`.nuxt`, `.git`, …) out of the scan,
 * but it also drops dot-prefixed file NAMES (`..foo.vue`, `.bar.ts`) that
 * oxlint does lint. A last segment written with a leading `.` matches them
 * explicitly, so each `…/*.ext` include gains a `…/.*.ext` twin.
 */
function withDotFileNames(include: readonly string[]): string[] {
  const twins = include.flatMap((pattern) => {
    const slash = pattern.lastIndexOf('/');
    const last = pattern.slice(slash + 1);
    return last.startsWith('*') && last !== '*' && last !== '**'
      ? [`${pattern.slice(0, slash + 1)}.${last}`]
      : [];
  });
  return [...include, ...twins];
}

export async function listSourceFiles(opts: ScanOptions): Promise<string[]> {
  const files = await glob(withDotFileNames(opts.include), {
    cwd: opts.rootDir,
    absolute: true,
    ignore: opts.exclude,
    onlyFiles: true,
    dot: false,
  });
  return files.map((f) => resolve(f)).sort();
}
