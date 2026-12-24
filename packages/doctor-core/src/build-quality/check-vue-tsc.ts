import type { ProjectInfo } from '../types/project-info.js';
import type { BuildQualityIssue } from './types.js';
import { readDeps } from './read-deps.js';

const RULE_ID = 'vue-doctor/build-quality/vue-tsc-in-devDeps';
const DOCS = 'https://github.com/vuejs/language-tools/tree/master/packages/tsc';

/**
 * The packages that type-check `.vue` files. `vue-tsc` does not start on
 * TypeScript 7. There, TypeScript's own `tsc` (7.1 and later) reads `.vue`
 * files through `@vue/content-mapper`.
 */
export const VUE_TYPE_CHECKERS = ['vue-tsc', '@vue/content-mapper'] as const;

/**
 * True when this rule requires one of `VUE_TYPE_CHECKERS` in devDependencies.
 * Dead-code must then never report them unused: `nuxt typecheck` and editor
 * tooling spawn `vue-tsc` as a binary (issue #323), and `tsc` loads the content
 * mapper through tsconfig.json, so nothing imports either.
 */
export function requiresVueTsc(projectInfo: ProjectInfo): boolean {
  return projectInfo.framework === 'vue' || projectInfo.framework === 'nuxt';
}

export async function checkVueTsc(
  projectInfo: ProjectInfo,
): Promise<BuildQualityIssue[]> {
  if (projectInfo.packageJsonPath === null) return [];
  if (!requiresVueTsc(projectInfo)) return [];

  const deps = await readDeps(projectInfo.packageJsonPath);
  if (deps === null) return [];
  if (VUE_TYPE_CHECKERS.some((name) => deps.devDependencies[name])) return [];

  return [
    {
      ruleId: RULE_ID,
      file: projectInfo.packageJsonPath,
      line: 1,
      column: 1,
      severity: 'warn',
      message: `Vue projects should type-check with vue-tsc, but it is missing from devDependencies. See ${DOCS}`,
      recommendation:
        'Add vue-tsc to devDependencies. On TypeScript 7.1 or later, add @vue/content-mapper instead.',
    },
  ];
}
