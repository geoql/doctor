import { relative, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { checkBuildQuality } from './check-build-quality.js';
import { checkDeadCode } from './check-dead-code.js';
import { checkDeps } from './check-deps.js';
import { checkNuxtProject } from './check-nuxt-project.js';
import { dedupeDeadCodeAgainstLint } from './dead-code/dedupe.js';
import { applyInlineDisables } from './disables/index.js';
import { attachFingerprints } from './baseline/fingerprint.js';
import { attachCodeSnippets } from './code-snippet.js';
import { detectProject } from './detect-project.js';
import { listSourceFiles } from './file-scan.js';
import { dropGitIgnored } from './project-info/git-ignored.js';
import { mergeDiagnostics } from './merge-diagnostics.js';
import { runScriptPass } from './oxlint/run.js';
import type { ProjectInfoLite } from './reporters/types.js';
import { scoreDiagnostics } from './score.js';
import { isTestSurfacePath } from './test-surface.js';
import { dropAutoImportFindingsInPlainTests } from './test-auto-imports.js';
import { runSfcPass } from './sfc/run.js';
import { clearSfcDescriptorCache } from './sfc/parse-sfc-descriptor.js';
import { clearSfcCache } from './template/parse-sfc.js';
import { runCrossFilePass } from './nuxt/cross-file/run.js';
import { runTemplatePass } from './template/run.js';
import type {
  AuditConfig,
  AuditReport,
  Diagnostic,
  AuditTimings,
  FailedPass,
  SkippedCheckReason,
} from './types.js';

const DEFAULT_INCLUDE = [
  '**/*.vue',
  '**/*.ts',
  '**/*.tsx',
  '**/*.js',
  '**/*.jsx',
];
const DEFAULT_EXCLUDE = [
  '**/node_modules/**',
  '**/dist/**',
  '**/.nuxt/**',
  '**/.output/**',
  '**/coverage/**',
  // Deploy-adapter build output (bundled code, not app source).
  '**/.cloudflare/**',
  '**/.wrangler/**',
  '**/.vercel/**',
  '**/.netlify/**',
];

function countRuleCounts(diagnostics: Diagnostic[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const d of diagnostics) {
    counts[d.ruleId] = (counts[d.ruleId] ?? 0) + 1;
  }
  return counts;
}

export async function audit(config: AuditConfig = {}): Promise<AuditReport> {
  const rootDir = resolve(config.rootDir ?? process.cwd());
  const include = config.include ?? DEFAULT_INCLUDE;
  const exclude = config.exclude ?? DEFAULT_EXCLUDE;
  const failOn = config.failOn ?? 'error';
  const threshold = config.threshold ?? 0;
  const lintEnabled = config.lint !== false;

  // The SFC parse caches are path-keyed; a second audit in the same process
  // (base-vs-head comparisons, long-lived hosts) must re-read edited files.
  clearSfcCache();
  clearSfcDescriptorCache();
  // Untracked files a .gitignore (in this package or any ancestor up to the
  // repo root) excludes are generated output; oxlint already skips them.
  const files = dropGitIgnored(
    rootDir,
    await listSourceFiles({ rootDir, include, exclude }),
  );

  const overallStart = performance.now();
  const maxDurationMs = config.maxDurationMs;
  const deadlineMs = maxDurationMs ?? 0;
  const budgetExhausted = (): boolean =>
    maxDurationMs !== undefined &&
    performance.now() - overallStart >= maxDurationMs;
  const skippedPasses: string[] = [];
  const failedPasses: FailedPass[] = [];
  const recordFailure = (pass: string, err: unknown): void => {
    failedPasses.push({ pass, reason: failureReason(err) });
  };
  const deadlineController = new AbortController();
  let deadlineTimer: NodeJS.Timeout | undefined;
  if (maxDurationMs !== undefined) {
    deadlineTimer = setTimeout(() => deadlineController.abort(), maxDurationMs);
  }

  const project = config.projectInfo ?? (await detectProject(rootDir));

  const templateStart = performance.now();
  let templateDiagnostics: Diagnostic[] = [];
  if (lintEnabled) {
    if (budgetExhausted()) {
      skippedPasses.push('template');
    } else {
      templateDiagnostics = await runTemplatePass({
        files,
        ruleOverrides: config.rules,
      });
    }
  }
  const templateElapsed = performance.now() - templateStart;

  const sfcStart = performance.now();
  let sfcDiagnostics: Diagnostic[] = [];
  if (lintEnabled) {
    if (budgetExhausted()) {
      skippedPasses.push('sfc');
    } else {
      sfcDiagnostics = await runSfcPass({
        files,
        ruleOverrides: config.rules,
        projectInfo: project,
      });
    }
  }
  const sfcElapsed = performance.now() - sfcStart;

  let scriptDiagnostics: Diagnostic[] = [];
  let oxlintStderr = '';
  const scriptStart = performance.now();
  if (lintEnabled) {
    if (budgetExhausted()) {
      skippedPasses.push('lint');
    } else {
      try {
        const result = await runScriptPass({
          rootDir,
          targetPath: rootDir,
          ruleOverrides: config.rules,
          framework: project.framework === 'nuxt' ? 'nuxt' : 'vue',
          fix: config.fix === true && config.scopeFiles === undefined,
          fixExcludes: config.fixExcludes,
          exclude,
          signal: deadlineController.signal,
          capabilities: [...project.capabilities],
        });
        scriptDiagnostics = result.diagnostics;
        oxlintStderr = result.stderr;
      } catch (err) {
        if (deadlineController.signal.aborted) {
          // Aborted by the --max-duration deadline: record the skip instead of
          // disguising it as an oxlint failure (which would exit 2).
          skippedPasses.push('lint');
          oxlintStderr = 'aborted: time-budget exhausted';
        } else {
          oxlintStderr = err instanceof Error ? err.message : String(err);
          recordFailure('lint', err);
          if (process.env.DOCTOR_DEBUG) {
            process.stderr.write(
              `[doctor-core] script pass failed: ${oxlintStderr}\n`,
            );
          }
        }
      }
    }
  }
  const scriptElapsed = performance.now() - scriptStart;

  let deadCodeDiagnostics: Diagnostic[] = [];
  let deadCodeElapsed = 0;
  const deadCodeEnabled = config.deadCode !== false && !budgetExhausted();
  if (config.deadCode !== false && !deadCodeEnabled) {
    skippedPasses.push('dead-code');
  }
  if (deadCodeEnabled) {
    const deadCodeStart = performance.now();
    try {
      const { loadDoctorConfig } = await import('./config/load.js');
      const doctorConfig = await loadDoctorConfig(rootDir);
      const raw = await checkDeadCode({
        projectInfo: project,
        doctorConfig,
        enabled: true,
      });
      const deduplicated = dedupeDeadCodeAgainstLint(raw, [
        ...templateDiagnostics,
        ...sfcDiagnostics,
        ...scriptDiagnostics,
      ]);
      deadCodeDiagnostics = deduplicated.filter(
        (d) => config.rules?.[d.ruleId] !== 'off',
      );
    } catch (err) {
      // knip failed — diagnostics remain empty for this pass. The report names
      // the failure so a degraded run is never disguised as a clean pass.
      recordFailure('dead-code', err);
      if (process.env.DOCTOR_DEBUG) {
        process.stderr.write(
          `[doctor-core] dead-code pass failed: ${String(err)}\n`,
        );
      }
    }
    deadCodeElapsed = performance.now() - deadCodeStart;
  }

  let buildQualityDiagnostics: Diagnostic[] = [];
  let depsDiagnostics: Diagnostic[] = [];
  let nuxtProjectDiagnostics: Diagnostic[] = [];
  let crossFileDiagnostics: Diagnostic[] = [];
  if (budgetExhausted()) {
    skippedPasses.push('project');
  } else {
    try {
      const raw = await checkBuildQuality(project);
      buildQualityDiagnostics = raw
        .filter((d) => config.rules?.[d.ruleId] !== 'off')
        .map((d) => {
          const override = config.rules?.[d.ruleId];
          return override ? { ...d, severity: override } : d;
        });
    } catch (err) {
      // build-quality pass failed — diagnostics remain empty for this pass
      recordFailure('build-quality', err);
    }

    try {
      const raw = await checkDeps(project);
      depsDiagnostics = raw
        .filter((d) => config.rules?.[d.ruleId] !== 'off')
        .map((d) => {
          const override = config.rules?.[d.ruleId];
          return override ? { ...d, severity: override } : d;
        });
    } catch (err) {
      // deps pass failed — diagnostics remain empty for this pass
      recordFailure('deps', err);
    }

    if (project.framework === 'nuxt') {
      try {
        const raw = await checkNuxtProject(project);
        nuxtProjectDiagnostics = raw
          .filter((d) => config.rules?.[d.ruleId] !== 'off')
          .map((d) => {
            const override = config.rules?.[d.ruleId];
            return override ? { ...d, severity: override } : d;
          });
      } catch (err) {
        // nuxt-project pass failed — diagnostics remain empty for this pass
        recordFailure('nuxt-project', err);
      }

      try {
        const raw = await runCrossFilePass({ files, projectInfo: project });
        crossFileDiagnostics = raw
          .filter((d) => config.rules?.[d.ruleId] !== 'off')
          .map((d) => {
            const override = config.rules?.[d.ruleId];
            return override ? { ...d, severity: override } : d;
          });
      } catch (err) {
        // cross-file pass failed — diagnostics remain empty for this pass
        recordFailure('cross-file', err);
      }
    }
  }

  if (deadlineTimer) clearTimeout(deadlineTimer);

  const elapsedMs = performance.now() - overallStart;

  const timings: AuditTimings = {
    template: templateElapsed,
    sfc: sfcElapsed,
    script: scriptElapsed,
    deadCode: deadCodeElapsed,
    total: elapsedMs,
  };

  const merged = await dropAutoImportFindingsInPlainTests(
    mergeDiagnostics(
      templateDiagnostics,
      sfcDiagnostics,
      scriptDiagnostics,
      deadCodeDiagnostics,
      buildQualityDiagnostics,
      depsDiagnostics,
      nuxtProjectDiagnostics,
      crossFileDiagnostics,
    ),
    rootDir,
  );
  let afterDisables = applyInlineDisables(merged, {
    respect: config.respectInlineDisables !== false,
  });
  if (config.scopeFiles) {
    const scope = new Set(config.scopeFiles.map((f) => resolve(rootDir, f)));
    afterDisables = afterDisables.filter((d) =>
      scope.has(resolve(rootDir, d.file)),
    );
  }
  const diagnostics = (
    await attachFingerprints(await attachCodeSnippets(afterDisables), rootDir)
  ).map((d) =>
    isTestSurfacePath(relative(rootDir, d.file))
      ? { ...d, surface: 'test' as const }
      : d,
  );
  // Test/story findings stay in the report but are excluded from the score
  // and the CI gate unless the project opts them in.
  const scoredDiagnostics = config.includeTestFiles
    ? diagnostics
    : diagnostics.filter((d) => d.surface !== 'test');
  const scored = scoreDiagnostics(scoredDiagnostics, { threshold });

  const ruleCounts = countRuleCounts(diagnostics);

  const projectInfo: ProjectInfoLite = {
    framework: project.framework,
    frameworkDetected: project.frameworkDetected,
    vueVersion: project.vueVersion,
    nuxtVersion: project.nuxtVersion,
    capabilities: [...project.capabilities].sort(),
    rootDirectory: project.rootDirectory,
  };

  let exitCode: 0 | 1 | 2 = 0;
  if (
    oxlintStderr &&
    scriptDiagnostics.length === 0 &&
    oxlintStderr.includes('Failed')
  ) {
    exitCode = 2;
  } else {
    const tripping =
      failOn === 'none'
        ? 0
        : failOn === 'warn'
          ? scored.errorCount + scored.warnCount
          : scored.errorCount;
    if (tripping > 0 || !scored.passed) exitCode = 1;
  }

  // A failed pass leaves the report just as partial as a skipped one.
  const incomplete = skippedPasses.length > 0 || failedPasses.length > 0;
  const skippedCheckReasons: SkippedCheckReason[] | undefined =
    skippedPasses.length > 0
      ? [
          {
            kind: 'time-budget-exhausted',
            deadlineMs,
            elapsedMs,
            skippedPasses,
          },
        ]
      : undefined;

  return {
    rootDir,
    filesScanned: files.length,
    diagnostics,
    score: scored.score,
    errorCount: scored.errorCount,
    warnCount: scored.warnCount,
    infoCount: scored.infoCount,
    exitCode,
    scoreResult: scored,
    projectInfo,
    elapsedMs,
    timings,
    ruleCounts,
    incomplete,
    ...(skippedCheckReasons ? { skippedCheckReasons } : {}),
    ...(failedPasses.length > 0 ? { failedPasses } : {}),
  };
}

const FAILURE_REASON_MAX = 200;

function failureReason(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  const line = text.trim().split('\n')[0]!.trim();
  return line.length > FAILURE_REASON_MAX
    ? `${line.slice(0, FAILURE_REASON_MAX - 1)}…`
    : line;
}
