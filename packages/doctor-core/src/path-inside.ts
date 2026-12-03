import { isAbsolute, relative, sep } from 'node:path';

/**
 * The path of `child` relative to `parent` when `child` is `parent` itself or
 * lives below it, else `null`.
 *
 * Containment is decided on path segments, not on a `'..'` string prefix: a
 * file named `..foo.vue` is inside its directory, `..` and `../x` are not.
 */
export function relativeInside(child: string, parent: string): string | null {
  const rel = relative(parent, child);
  if (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`)) {
    return null;
  }
  return rel;
}

/** Whether `child` is `parent` itself or lives below it. */
export function isPathInside(child: string, parent: string): boolean {
  return relativeInside(child, parent) !== null;
}
