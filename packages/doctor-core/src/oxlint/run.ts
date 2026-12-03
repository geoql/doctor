import { realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Diagnostic, Severity } from '../types.js';
import { toCanonicalDiagnostics } from './diagnostic.js';
import { generateOxlintConfig } from './generate-config.js';
import {
  resolveNuxtDoctorPluginPath,
  resolveOxlintBin,
  resolveVueDoctorPluginPath,
} from './resolve-plugin.js';
import { runOxlint } from './spawn.js';

export interface ScriptPassOptions {
  rootDir: string;
  targetPath: string;
  ruleOverrides?: Record<string, Severity | 'off'>;
  timeoutMs?: number;
  framework?: 'vue' | 'nuxt';
  fix?: boolean;
  fixExcludes?: string[];
  exclude?: string[];
  signal?: AbortSignal;
  /** Detected project capabilities for capability-gated plugin rules. */
  capabilities?: readonly string[];
}

export interface ScriptPassResult {
  diagnostics: Diagnostic[];
  stderr: string;
  exitCode: number | null;
}

/** The real path of `path`, or `path` itself when it does not exist. */
function realPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

export async function runScriptPass(
  opts: ScriptPassOptions,
): Promise<ScriptPassResult> {
  const vuePluginPath = resolveVueDoctorPluginPath(opts.rootDir);
  const oxlintBin = resolveOxlintBin(opts.rootDir);
  let pluginPaths: string[];
  if (opts.framework === 'nuxt') {
    const nuxtPluginPath = resolveNuxtDoctorPluginPath(opts.rootDir);
    pluginPaths = [nuxtPluginPath, vuePluginPath];
  } else {
    pluginPaths = [vuePluginPath];
  }
  const { configPath, cleanup } = await generateOxlintConfig({
    pluginPaths,
    ruleOverrides: opts.ruleOverrides,
    rootDir: opts.rootDir,
    framework: opts.framework,
    exclude: opts.exclude,
    capabilities: opts.capabilities,
  });
  // oxlint resolves symlinks (e.g. macOS /var -> /private/var), so it must
  // run from the real root or `--ignore-pattern` excludes and bulk
  // suppressions never match. Paths come back under the caller's root.
  const realRoot = realPath(opts.rootDir);
  try {
    const raw = await runOxlint({
      rootDir: realRoot,
      targetPath: realPath(opts.targetPath),
      configPath,
      oxlintBin,
      timeoutMs: opts.timeoutMs,
      fix: opts.fix,
      ignorePatterns: opts.exclude,
      signal: opts.signal,
    });
    return {
      // oxlint only walks the target, so every file is under realRoot.
      diagnostics: toCanonicalDiagnostics(raw.diagnostics, realRoot).map(
        (d) => ({ ...d, file: join(opts.rootDir, relative(realRoot, d.file)) }),
      ),
      stderr: raw.stderr,
      exitCode: raw.exitCode,
    };
  } finally {
    await cleanup();
  }
}
