import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { NuxtConfigInfo } from '../../project-info/parse-nuxt-config.js';
import { resolveExistingFile } from '../../project-info/fs-checks.js';
import type { ProjectInfo } from '../../types/project-info.js';
import type { NuxtPostCheckIssue } from './types.js';

const RULE_ID = 'nuxt-doctor/nitro/removed-nuxt5-options';

const SCHEMA_FILES = ['nuxt.schema.ts', 'nuxt.schema.js', 'nuxt.schema.mjs'];

const RECOMMENDATIONS: Readonly<Record<string, string>> = {
  generate:
    'Move generate.routes to prerender.routes and generate.exclude to prerender.ignore, then remove generate.',
  'app.rootId': "Use app.rootAttrs: { id: '...' } instead of app.rootId.",
  'app.teleportId':
    "Use app.teleportAttrs: { id: '...' } instead of app.teleportId.",
  'experimental.externalVue':
    'Remove experimental.externalVue; Vue is resolved from the project.',
  'experimental.serverAppConfig':
    'Remove experimental.serverAppConfig; useAppConfig() is always available on the server.',
  'experimental.normalizeComponentNames':
    'Remove experimental.normalizeComponentNames; it is always on in Nuxt 5.',
  'experimental.viteEnvironmentApi':
    'Remove experimental.viteEnvironmentApi; it is always on in Nuxt 5.',
  'experimental.routeTypedFetch':
    'Remove experimental.routeTypedFetch; $fetch is always typed from the generated route types.',
  'experimental.renderJsonPayloads':
    'Remove experimental.renderJsonPayloads; payloads are always rendered as JSON.',
  'experimental.inlineErrorRendering':
    'Remove experimental.inlineErrorRendering; pages always render the error page.',
};

const FALLBACK_RECOMMENDATION =
  'Remove this option from nuxt.config; it was removed in Nuxt 5.';

function recommendationFor(option: string): string {
  if (option.includes('experimentalNoScripts')) {
    return 'Remove experimentalNoScripts from the route rule; opt in with noScripts: true where the route should render without scripts.';
  }
  return RECOMMENDATIONS[option] ?? FALLBACK_RECOMMENDATION;
}

function hasEntries(dir: string): boolean {
  try {
    return readdirSync(dir).length > 0;
  } catch {
    return false;
  }
}

export function checkRemovedNuxt5Options(
  projectInfo: ProjectInfo,
  nuxtConfig: NuxtConfigInfo | null,
): NuxtPostCheckIssue[] {
  if (projectInfo.packageJsonPath === null) return [];
  if (!projectInfo.capabilities.has('nuxt:5')) return [];

  const configFile = projectInfo.nuxtConfigPath ?? projectInfo.packageJsonPath;
  const issues: NuxtPostCheckIssue[] = [];

  for (const option of nuxtConfig?.removedNuxt5Options ?? []) {
    issues.push({
      ruleId: RULE_ID,
      file: configFile,
      line: 1,
      column: 1,
      severity: 'warn',
      message: `${option} was removed in Nuxt 5.`,
      recommendation: recommendationFor(option),
    });
  }

  const schemaFile = resolveExistingFile(
    projectInfo.rootDirectory,
    SCHEMA_FILES,
  );
  if (schemaFile !== null) {
    issues.push({
      ruleId: RULE_ID,
      file: schemaFile,
      line: 1,
      column: 1,
      severity: 'warn',
      message: 'nuxt.schema files are removed in Nuxt 5.',
      recommendation:
        'Declare app config schemas with appConfig in nuxt.config instead.',
    });
  }

  const serverModules = join(projectInfo.rootDirectory, 'server', 'modules');
  if (hasEntries(serverModules)) {
    issues.push({
      ruleId: RULE_ID,
      file: serverModules,
      line: 1,
      column: 1,
      severity: 'warn',
      message:
        'server/modules is no longer scanned in Nuxt 5, so these files are skipped.',
      recommendation:
        'Move the logic into a Nuxt module in modules/, or list it in nitro.modules.',
    });
  }

  return issues;
}
