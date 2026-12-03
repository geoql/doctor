import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { glob } from 'tinyglobby';
import { findMonorepoRoot } from './find-monorepo-root.js';
import { readPackageJson } from './read-package-json.js';

export interface WorkspacePackage {
  name: string;
  dir: string;
}

function parsePackageGlobs(yaml: string): string[] {
  const globs: string[] = [];
  let inPackages = false;
  for (const raw of yaml.split('\n')) {
    if (!inPackages) {
      if (/^packages:/.test(raw)) inPackages = true;
      continue;
    }
    const item = raw.match(/^\s*-\s*(.+?)\s*$/);
    if (item) {
      globs.push(item[1].replace(/^['"]|['"]$/g, ''));
      continue;
    }
    if (raw.trim() === '') continue;
    break;
  }
  return globs;
}

/** `workspaces` of a root package.json: an array, or `{ packages: [...] }`. */
async function packageJsonWorkspaceGlobs(root: string): Promise<string[]> {
  const workspaces = (await readPackageJson(root))?.workspaces;
  if (Array.isArray(workspaces)) return workspaces;
  return workspaces?.packages ?? [];
}

/**
 * Packages of the workspace that contains `rootDir`: pnpm
 * (`pnpm-workspace.yaml`) or npm / yarn / bun (`package.json#workspaces`).
 * `!glob` entries exclude directories.
 */
export async function listWorkspacePackages(
  rootDir: string,
): Promise<WorkspacePackage[]> {
  const { root, kind } = await findMonorepoRoot(rootDir);
  if (kind === null || kind === 'turbo') return [];

  const globs =
    kind === 'pnpm'
      ? parsePackageGlobs(
          await readFile(join(root, 'pnpm-workspace.yaml'), 'utf8'),
        )
      : await packageJsonWorkspaceGlobs(root);
  const manifests = await glob(
    globs.filter((g) => !g.startsWith('!')).map((g) => `${g}/package.json`),
    {
      cwd: root,
      absolute: true,
      onlyFiles: true,
      dot: false,
      ignore: globs
        .filter((g) => g.startsWith('!'))
        .map((g) => `${g.slice(1)}/package.json`),
    },
  );

  const packages: WorkspacePackage[] = [];
  for (const manifest of manifests) {
    const dir = dirname(manifest);
    const pkg = await readPackageJson(dir);
    if (pkg?.name) packages.push({ name: pkg.name, dir });
  }
  packages.sort((a, b) => a.name.localeCompare(b.name));
  return packages;
}
