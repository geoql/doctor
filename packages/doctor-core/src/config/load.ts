import { existsSync } from 'node:fs';
import { extname, relative, resolve, sep } from 'node:path';
import { loadConfig } from 'c12';
import { BUILT_IN_RECOMMENDED } from './built-in.js';
import {
  ConfigCycleError,
  ConfigFileNotFoundError,
  InvalidConfigError,
} from './errors.js';
import { isPresetName, type PresetName, resolvePreset } from './presets.js';
import type {
  ConfigSource,
  DoctorUserConfig,
  ResolvedDoctorConfig,
} from './types.js';
import { validateConfig } from './validate.js';
import { stripRetiredRuleIds } from './retired-rules.js';
import { findMonorepoRoot } from '../project-info/find-monorepo-root.js';
import { listWorkspacePackages } from '../project-info/list-workspace-packages.js';
import { RULE_REGISTRY } from '../rule-registry.js';
import type { Severity } from '../types.js';

const SOURCE_MAP: Record<string, ConfigSource> = {
  ts: 'ts',
  mjs: 'mjs',
  js: 'js',
  json: 'json',
  jsonc: 'jsonc',
};

export interface LoadDoctorConfigOptions {
  readonly explicitPath?: string;
  readonly presetOverride?: string;
  /**
   * Add the workspace root's `ignore.files` when `rootDir` is a
   * workspace member (default `true`).
   */
  readonly inheritWorkspaceIgnores?: boolean;
}

/**
 * Rebase a workspace-root ignore glob onto the member at `prefix` (POSIX,
 * relative to the workspace root): `**\/x` applies everywhere, `<prefix>/x`
 * becomes `x`, globs for other paths and negations do not apply.
 */
function rebaseWorkspaceIgnore(pattern: string, prefix: string): string | null {
  const glob = pattern.replace(/^\.\//, '').replace(/^\//, '');
  if (glob.startsWith('**/')) return glob;
  if (glob.startsWith(`${prefix}/`)) return glob.slice(prefix.length + 1);
  return null;
}

/**
 * `ignore.files` of the workspace root's doctor config, rebased onto
 * `rootDir`, when `rootDir` is a declared member of that workspace. A member
 * scanned on its own then skips what the workspace told doctor to skip.
 */
async function inheritedWorkspaceIgnores(rootDir: string): Promise<string[]> {
  const root = resolve(rootDir);
  const { root: workspaceRoot, kind } = await findMonorepoRoot(root);
  if (kind === null || resolve(workspaceRoot) === root) return [];
  const members = await listWorkspacePackages(root);
  if (!members.some((pkg) => resolve(pkg.dir) === root)) return [];
  const prefix = relative(workspaceRoot, root).split(sep).join('/');
  const workspaceConfig = await loadDoctorConfig(workspaceRoot, {
    inheritWorkspaceIgnores: false,
  });
  return (workspaceConfig.ignore?.files ?? [])
    .map((pattern) => rebaseWorkspaceIgnore(pattern, prefix))
    .filter((pattern) => pattern !== null);
}

export async function loadDoctorConfig(
  rootDir: string,
  explicitPathOrOptions?: string | LoadDoctorConfigOptions,
): Promise<ResolvedDoctorConfig> {
  const opts: LoadDoctorConfigOptions =
    typeof explicitPathOrOptions === 'string'
      ? { explicitPath: explicitPathOrOptions }
      : (explicitPathOrOptions ?? {});
  const explicitPath = opts.explicitPath;
  if (opts.presetOverride !== undefined && !isPresetName(opts.presetOverride)) {
    throw new InvalidConfigError(
      `preset: must be one of 'minimal', 'recommended', 'strict', 'all', got ${JSON.stringify(opts.presetOverride)}`,
    );
  }
  if (explicitPath) {
    const absPath = resolve(rootDir, explicitPath);
    if (!existsSync(absPath)) {
      throw new ConfigFileNotFoundError(explicitPath);
    }
  }

  const chain: string[] = [];

  const result = await loadConfig<DoctorUserConfig>({
    cwd: rootDir,
    name: 'doctor',
    packageJson: 'doctor',
    rcFile: false,
    globalRc: false,
    ...(explicitPath ? { configFile: resolve(rootDir, explicitPath) } : {}),
    resolve(source, options) {
      const base = options.cwd;
      const key = resolve(base, source);
      if (chain.includes(key)) {
        throw new ConfigCycleError([...chain, key]);
      }
      chain.push(key);
      return undefined;
    },
  });

  validateConfig(result.config);
  const raw = stripRetiredRuleIds(result.config as DoctorUserConfig);

  let source: ConfigSource;
  let configFile: string | undefined;

  if (explicitPath) {
    source = 'flag';
    configFile = resolve(rootDir, explicitPath);
  } else if (result._configFile) {
    const ext = extname(result._configFile).slice(1) as keyof typeof SOURCE_MAP;
    source = SOURCE_MAP[ext];
    configFile = result._configFile;
  } else if (Object.keys(raw).length > 0) {
    source = 'package.json';
    configFile = resolve(rootDir, 'package.json');
  } else {
    source = 'built-in';
    configFile = undefined;
  }

  // Resolve preset name: CLI override wins, then config file, default 'recommended'.
  const presetName: PresetName = (opts.presetOverride ??
    raw.preset ??
    'recommended') as PresetName;
  const presetRules = resolvePreset(presetName);

  // User config: 'off' explicitly removes the rule from the base preset.
  const userRules: Record<string, Severity> = {};
  const userOff = new Set<string>();
  if (raw.rules && typeof raw.rules === 'object') {
    for (const [key, value] of Object.entries(raw.rules)) {
      if (value === 'off') {
        userOff.add(key);
      } else {
        userRules[key] = value as Severity;
      }
    }
  }

  // Merge: preset base -> user rules on top -> user 'off' removes entries.
  const mergedRules: Record<string, Severity> = {
    ...presetRules,
    ...userRules,
  };
  for (const key of userOff) delete mergedRules[key];

  // ignore.tags turns a whole rule family off before linting. An explicit
  // `rules` level is more specific and wins.
  const ignoredTags = new Set<string>(raw.ignore?.tags ?? []);
  if (ignoredTags.size > 0) {
    for (const rule of RULE_REGISTRY) {
      if (rule.id in userRules) continue;
      if (rule.tags.some((tag) => ignoredTags.has(tag))) {
        delete mergedRules[rule.id];
      }
    }
  }

  const workspaceIgnores =
    opts.inheritWorkspaceIgnores === false
      ? []
      : await inheritedWorkspaceIgnores(rootDir);

  return {
    rootDir,
    include: raw.include ?? BUILT_IN_RECOMMENDED.include,
    exclude: [
      ...(raw.exclude ?? BUILT_IN_RECOMMENDED.exclude),
      ...(raw.ignore?.files ?? []),
      ...workspaceIgnores,
    ],
    failOn: raw.failOn ?? BUILT_IN_RECOMMENDED.failOn,
    threshold: raw.threshold ?? BUILT_IN_RECOMMENDED.threshold,
    rules: mergedRules,
    preset: presetName,
    source,
    configFile,
    ...(raw.fixExcludes ? { fixExcludes: raw.fixExcludes } : {}),
    ...(raw.deadCodeEntries ? { deadCodeEntries: raw.deadCodeEntries } : {}),
    ...(raw.includeTestFiles !== undefined
      ? { includeTestFiles: raw.includeTestFiles }
      : {}),
    ...(raw.ignore ? { ignore: raw.ignore } : {}),
    ...(raw.surfaces ? { surfaces: raw.surfaces } : {}),
    ...(raw.scope ? { scope: raw.scope } : {}),
    ...(raw.base ? { base: raw.base } : {}),
  };
}
