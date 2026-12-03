import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  applyBaseline,
  applyScopePlan,
  audit,
  combineConfigHashes,
  computeConfigHash,
  detectProject,
  detectSummary,
  encodeAnnotations,
  findMonorepoRoot,
  finishScopedReport,
  format,
  listRules,
  listWorkspacePackages,
  loadDoctorConfig,
  loadRuleDoc,
  normalizeCliArgv,
  mergeCliOverrides,
  mergeScopeParts,
  normalizeInitAnswers,
  planInit,
  describePushFailure,
  describePushSkip,
  pushFindings,
  resolvePushAuth,
  readSourceRevision,
  resolveScopePlan,
  scopeRequestFromFlags,
  scaffoldCiWorkflow,
  planCiUpgrade,
  renderVerboseTrace,
  gatedFindings,
  scoreDiagnostics,
  scoredFindings,
  applyConfigFilters,
  defaultRuleLevel,
  filterReportByRules,
  filterRuleIdsByCategory,
  RULE_REGISTRY,
  RULE_TAGS,
  loadConfiguredRules,
  setCategoryLevel,
  setRuleLevel,
  setTagIgnored,
  findGitRoot,
  findNestedWorkspaceExclusion,
  parseWarningExitCode,
  resolveCategoryScope,
  resolveExitCode,
  resolvePositionalScanInput,
  type AuditConfig,
  type AuditReport,
  type PushGate,
  type PushReportInfo,
  type BaselineSummary,
  type Diagnostic,
  type ConfigSource,
  type InitConfigFormat,
  type ListRulesFilter,
  type ProjectInfo,
  type RegisteredRule,
  type ReporterFormat,
  type ReporterInput,
  type ResolvedDoctorConfig,
  type RuleCategory,
  type RuleSource,
  type RuleTag,
  type Severity,
  type WorkspacePackage,
} from '@geoql/doctor-core';
import { runDesignScan } from './design.js';
import { cac } from 'cac';
import prompts from 'prompts';
import { runInstallSkill } from './install/install-skill.js';

interface InstallCliFlags {
  yes?: boolean;
  force?: boolean;
  dryRun?: boolean;
  agentHooks?: boolean;
}

interface DesignCliFlags {
  format?: string;
  failUnder?: string | number;
}

interface CiInstallCliFlags {
  pr?: boolean;
  comments?: boolean;
  provider?: string;
  yes?: boolean;
  force?: boolean;
  dryRun?: boolean;
}

function readVersion(): string {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    const pkg = JSON.parse(
      readFileSync(resolve(here, '../package.json'), 'utf-8'),
    ) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

interface ListRulesCliFlags {
  preset?: string;
  category?: string;
  source?: string;
  severity?: string;
  tag?: string;
  json?: boolean;
  jsonCompact?: boolean;
}

interface RulesCliFlags extends ListRulesCliFlags {
  dir: string;
  dryRun?: boolean;
  configured?: boolean;
  config?: string;
}

interface ExplainCliFlags {
  json?: boolean;
}

interface InspectCliFlags {
  json?: boolean;
  jsonCompact?: boolean;
}

interface InitCliFlags {
  yes?: boolean;
  configFormat?: string;
  force?: boolean;
  dryRun?: boolean;
}

interface ProjectInfoJsonPayload {
  framework: string;
  rootDirectory: string;
  packageJsonPath: string | null;
  vueVersion: string | null;
  nuxtVersion: string | null;
  nuxtCompatibilityVersion: 3 | 4 | null;
  nitroPreset: string | null;
  typescriptVersion: string | null;
  monorepoKind: string | null;
  hasAutoImports: boolean;
  hasComponentsAutoImport: boolean;
  hasPinia: boolean;
  hasVueRouter: boolean;
  capabilities: string[];
}

function isCiEnvironment(): boolean {
  const env = process.env;
  return Boolean(
    env.CI === 'true' ||
    env.CI === '1' ||
    env.GITHUB_ACTIONS === 'true' ||
    env.GITLAB_CI === 'true' ||
    env.CIRCLECI === 'true' ||
    env.TRAVIS === 'true' ||
    env.BUILDKITE === 'true' ||
    env.JENKINS_HOME,
  );
}

function projectInfoToJson(p: ProjectInfo): ProjectInfoJsonPayload {
  return {
    framework: p.framework,
    rootDirectory: p.rootDirectory,
    packageJsonPath: p.packageJsonPath,
    vueVersion: p.vueVersion,
    nuxtVersion: p.nuxtVersion,
    nuxtCompatibilityVersion: p.nuxtCompatibilityVersion,
    nitroPreset: p.nitroPreset,
    typescriptVersion: p.typescriptVersion,
    monorepoKind: p.monorepoKind,
    hasAutoImports: p.hasAutoImports,
    hasComponentsAutoImport: p.hasComponentsAutoImport,
    hasPinia: p.hasPinia,
    hasVueRouter: p.hasVueRouter,
    capabilities: [...p.capabilities].sort(),
  };
}

function renderInspect(p: ProjectInfo, rootDir: string): string {
  const lines: string[] = [];
  lines.push(`@geoql/nuxt-doctor v${readVersion()} — project capabilities`);
  lines.push('');
  lines.push('framework');
  lines.push(`  ${p.framework}`);
  lines.push(`  nuxt: ${p.nuxtVersion ?? '(none)'}`);
  lines.push(`  typescript: ${p.typescriptVersion ?? '(none)'}`);
  lines.push('');
  lines.push('project layout');
  lines.push(`  rootDirectory: ${rootDir}`);
  lines.push(`  packageJsonPath: ${p.packageJsonPath ?? '(none)'}`);
  lines.push(`  monorepoKind: ${p.monorepoKind ?? '(none)'}`);
  lines.push('');
  lines.push('ecosystem');
  lines.push(`  hasAutoImports:          ${p.hasAutoImports}`);
  lines.push(`  hasComponentsAutoImport: ${p.hasComponentsAutoImport}`);
  lines.push(`  hasPinia:                ${p.hasPinia}`);
  lines.push(`  hasVueRouter:            ${p.hasVueRouter}`);
  lines.push('');
  lines.push('capability tokens (used by rule gating)');
  lines.push(`  ${[...p.capabilities].sort().join('\n  ')}`);
  lines.push('');
  lines.push("run 'nuxt-doctor inspect --json' for machine output");
  lines.push(
    "run 'nuxt-doctor list-rules' to see which rules these capabilities enable",
  );
  return `${lines.join('\n')}\n`;
}

interface ExplainableDoc {
  id: string;
  severity: string;
  category: string;
  tags: readonly string[];
  source: string;
  recommended: boolean;
  helpUri: string;
  description: string;
  hasOverride: boolean;
}

function renderExplain(doc: ExplainableDoc): string {
  const lines: string[] = [];
  lines.push(`Rule:        ${doc.id}`);
  lines.push(`Severity:    ${doc.severity}`);
  lines.push(`Category:    ${doc.category}`);
  lines.push(`Source:      ${doc.source}`);
  lines.push(
    `Recommended: ${doc.recommended ? 'yes' : 'no (off in `recommended` preset)'}`,
  );
  lines.push(`Tags:        ${doc.tags.join(', ')}`);
  lines.push(`Help:        ${doc.helpUri}`);
  lines.push('');
  lines.push(doc.description);
  return `${lines.join('\n')}\n`;
}

const VALID_LIST_PRESETS = new Set(['recommended', 'all']);
const VALID_CATEGORIES = new Set<RuleCategory>(
  RULE_REGISTRY.map((rule) => rule.category),
);
const VALID_SOURCES = new Set<RuleSource>([
  'doctor',
  'oxlint-builtin',
  'eslint-plugin-vue',
]);
const VALID_CONFIG_FORMATS = new Set(['ts', 'json', 'package-json']);

function buildListRulesFilter(flags: ListRulesCliFlags): ListRulesFilter {
  const out: {
    preset?: 'recommended' | 'all';
    category?: RuleCategory;
    source?: RuleSource;
    severity?: Severity;
    tag?: RuleTag;
  } = {};
  if (flags.preset !== undefined) {
    if (!VALID_LIST_PRESETS.has(flags.preset)) {
      throw new Error(
        `unknown --preset '${flags.preset}' (expected: recommended | all)`,
      );
    }
    out.preset = flags.preset as 'recommended' | 'all';
  }
  if (flags.category !== undefined) {
    if (!VALID_CATEGORIES.has(flags.category as RuleCategory)) {
      throw new Error(`unknown --category '${flags.category}'`);
    }
    out.category = flags.category as RuleCategory;
  }
  if (flags.source !== undefined) {
    if (!VALID_SOURCES.has(flags.source as RuleSource)) {
      throw new Error(`unknown --source '${flags.source}'`);
    }
    out.source = flags.source as RuleSource;
  }
  if (flags.severity !== undefined) {
    if (
      flags.severity !== 'error' &&
      flags.severity !== 'warn' &&
      flags.severity !== 'info'
    ) {
      throw new Error(
        `unknown --severity '${flags.severity}' (expected: error | warn | info)`,
      );
    }
    out.severity = flags.severity;
  }
  if (flags.tag !== undefined) {
    if (!(RULE_TAGS as readonly string[]).includes(flags.tag)) {
      throw new Error(
        `unknown --tag '${flags.tag}' (expected: ${RULE_TAGS.join(' | ')})`,
      );
    }
    out.tag = flags.tag as RuleTag;
  }
  return out;
}

function renderRulesTable(rules: RegisteredRule[]): string {
  if (rules.length === 0) return 'No rules matched.\n';
  const lines: string[] = [
    `@geoql/nuxt-doctor — ${rules.length} rule${rules.length === 1 ? '' : 's'}`,
    '',
  ];
  const idWidth = Math.max(...rules.map((r) => r.id.length));
  const sevWidth = Math.max(...rules.map((r) => r.severity.length));
  const catWidth = Math.max(...rules.map((r) => r.category.length));
  for (const r of rules) {
    const tag = r.recommended ? '[recommended]' : '              ';
    const tags = `  #${r.tags.join(' #')}`;
    lines.push(
      `  ${r.id.padEnd(idWidth)}  ${r.severity.padEnd(sevWidth)}  ${r.category.padEnd(catWidth)}  ${r.source}  ${tag}${tags}`,
    );
  }
  return `${lines.join('\n')}\n`;
}

interface CliFlags {
  format?: string;
  config?: string;
  preset?: string;
  failOn?: string;
  json?: boolean;
  jsonCompact?: boolean;
  color?: boolean;
  quiet?: boolean;
  verbose?: boolean;
  output?: string;
  sarifOutput?: string;
  rule?: string | string[];
  include?: string | string[];
  exclude?: string | string[];
  deadCode?: boolean;
  lint?: boolean;
  respectInlineDisables?: boolean;
  threshold?: string;
  score?: boolean;
  annotations?: boolean;
  ci?: boolean;
  diff?: boolean;
  staged?: boolean;
  changedFilesFrom?: string;
  includeUntracked?: boolean;
  includeTestFiles?: boolean;
  full?: boolean;
  scope?: string;
  base?: string;
  baseline?: string;
  project?: string;
  prComment?: string | true;
  fix?: boolean;
  fixExclude?: string | string[];
  push?: boolean;
  pushUrl: string;
  apiKey?: string;
  pushProject?: string;
  pushWorkspace?: string;
  category?: string | string[];
  dimension?: string | string[];
  maxDuration?: string | number;
  warningExitCode?: string | number;
}

interface PreparedOptions {
  ruleOverrides: Record<string, Severity | 'off'> | undefined;
  threshold: number | undefined;
  categoryScope: ReadonlySet<RuleCategory> | undefined;
  maxDurationMs: number | undefined;
  positionalScope: string[] | undefined;
  announceNested: boolean;
  outputSurface: 'cli' | 'prComment';
}

function toArray(value: string | string[] | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [value];
}

function parseRuleOverrides(
  rules: string[] | undefined,
): Record<string, Severity | 'off'> | undefined {
  if (!rules || rules.length === 0) return undefined;
  const out: Record<string, Severity | 'off'> = {};
  for (const entry of rules) {
    const idx = entry.lastIndexOf(':');
    if (idx === -1) {
      throw new Error(
        `Invalid --rule "${entry}". Expected format <ruleId>:<error|warn|info|off>.`,
      );
    }
    const ruleId = entry.slice(0, idx);
    const level = entry.slice(idx + 1);
    if (
      level !== 'error' &&
      level !== 'warn' &&
      level !== 'info' &&
      level !== 'off'
    ) {
      throw new Error(
        `Invalid severity "${level}" for --rule "${entry}". Expected error|warn|info|off.`,
      );
    }
    if (ruleId.length === 0) {
      throw new Error(`Invalid --rule "${entry}". Rule id must not be empty.`);
    }
    out[ruleId] = level;
  }
  return out;
}

function resolveFormat(flags: CliFlags): ReporterFormat {
  if (flags.prComment !== undefined) return 'pr-comment';
  if (flags.jsonCompact) return 'json-compact';
  if (flags.json) return 'json';
  const kind = flags.format;
  const userPickedFormat =
    kind === 'pretty' ||
    kind === 'json' ||
    kind === 'json-compact' ||
    kind === 'sarif' ||
    kind === 'html' ||
    kind === 'pr-comment';
  if (userPickedFormat) {
    return kind as ReporterFormat;
  }
  if (
    typeof flags.output === 'string' &&
    flags.output.toLowerCase().endsWith('.html')
  ) {
    return 'html';
  }
  return 'agent';
}

function isFailOnLevel(v: string): v is 'error' | 'warn' | 'none' {
  return v === 'error' || v === 'warn' || v === 'none';
}

function parseMaxDurationMs(
  value: string | number | undefined,
): number | undefined {
  if (value === undefined) return undefined;
  const seconds = Number(value);
  if (!Number.isInteger(seconds) || seconds < 0) {
    throw new Error(
      `--max-duration must be a non-negative integer number of seconds, got "${value}".`,
    );
  }
  return seconds * 1000;
}

function intersectScopes(
  a: string[] | undefined,
  b: string[] | undefined,
): string[] | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  const keep = new Set(b);
  return a.filter((file) => keep.has(file));
}

async function runSingleAudit(
  rootDir: string,
  flags: CliFlags,
  prepared: PreparedOptions,
): Promise<SingleAuditResult> {
  const nested = await findNestedWorkspaceExclusion(
    rootDir,
    prepared.positionalScope ?? [],
  );
  if (prepared.announceNested && nested.excluded.length > 0 && !flags.quiet) {
    const names = nested.excluded.map((p) => p.name).join(', ');
    process.stderr.write(
      `nuxt-doctor: skipped ${nested.excluded.length} nested workspace project${nested.excluded.length === 1 ? '' : 's'} (${names}); audit them with --project <name> or from their own directory.\n`,
    );
  }
  const resolved = await loadDoctorConfig(rootDir, {
    ...(flags.config ? { explicitPath: flags.config } : {}),
    ...(flags.preset ? { presetOverride: flags.preset } : {}),
  });
  const plan = await resolveScopePlan(
    rootDir,
    scopeRequestFromFlags(flags, resolved),
  );
  const fixExclude = toArray(flags.fixExclude);
  const merged: ResolvedDoctorConfig = mergeCliOverrides(resolved, {
    failOn: flags.failOn as 'error' | 'warn' | 'none' | undefined,
    include: toArray(flags.include),
    exclude: toArray(flags.exclude),
    rules: prepared.ruleOverrides,
    threshold: prepared.threshold,
    ...(fixExclude ? { fixExcludes: fixExclude } : {}),
    ...(flags.includeTestFiles ? { includeTestFiles: true } : {}),
  });
  let allowedRuleIds = new Set(Object.keys(merged.rules));
  if (prepared.categoryScope) {
    allowedRuleIds = filterRuleIdsByCategory(
      allowedRuleIds,
      prepared.categoryScope,
    );
  }
  const gate: ReportGate = {
    failOn: merged.failOn,
    includeTestFiles: merged.includeTestFiles ?? false,
  };
  const runAudit = async (overrides: AuditConfig): Promise<AuditReport> =>
    applyConfigFilters(
      filterReportByRules(
        await audit({
          rootDir: merged.rootDir,
          include: merged.include,
          exclude: [...merged.exclude, ...nested.globs],
          rules: merged.rules,
          failOn: merged.failOn,
          threshold: merged.threshold,
          deadCode: flags.deadCode,
          lint: flags.lint,
          respectInlineDisables: flags.respectInlineDisables,
          ...(merged.includeTestFiles !== undefined
            ? { includeTestFiles: merged.includeTestFiles }
            : {}),
          fix: flags.fix,
          ...(merged.fixExcludes ? { fixExcludes: merged.fixExcludes } : {}),
          ...(prepared.maxDurationMs !== undefined
            ? { maxDurationMs: prepared.maxDurationMs }
            : {}),
          ...overrides,
        }),
        allowedRuleIds,
        merged.failOn,
        undefined,
        gate.includeTestFiles,
      ),
      {
        ...(merged.ignore ? { ignore: merged.ignore } : {}),
        ...(merged.surfaces ? { surfaces: merged.surfaces } : {}),
        failOn: merged.failOn,
        includeTestFiles: gate.includeTestFiles,
        outputSurface: prepared.outputSurface,
      },
    );
  const scopeFiles = intersectScopes(
    plan ? [...plan.files] : undefined,
    prepared.positionalScope,
  );
  const filtered = await runAudit(scopeFiles ? { scopeFiles } : {});
  const configHash = computeConfigHash({
    rules: Object.fromEntries(
      Object.entries(merged.rules).filter(([id]) => allowedRuleIds.has(id)),
    ),
    include: merged.include,
    exclude: merged.exclude,
    respectInlineDisables: flags.respectInlineDisables !== false,
    lint: flags.lint !== false,
    deadCode: flags.deadCode !== false,
    filters: {
      ignore: merged.ignore,
      surfaces: merged.surfaces,
      outputSurface: prepared.outputSurface,
    },
  });
  const report: AuditReport = { ...filtered, configHash };
  if (!plan) return { report, source: resolved.source, gate };
  const projectInfo = await detectProject(rootDir);
  const scoped = await applyScopePlan(report, plan, {
    rootDir,
    skipBaseComparison: flags.baseline !== undefined,
    auditBase: (snapshotRoot, files) =>
      runAudit({
        rootDir: snapshotRoot,
        scopeFiles: [...files],
        deadCode: false,
        fix: false,
        projectInfo,
      }),
  });
  return {
    report: scoped.report,
    source: resolved.source,
    gate,
    scopeFiles: plan.files,
    ...(scoped.keep ? { keep: scoped.keep } : {}),
    ...(scoped.summary ? { summary: scoped.summary } : {}),
  };
}

interface ReportGate {
  failOn: 'error' | 'warn' | 'none';
  includeTestFiles: boolean;
}

interface SingleAuditResult {
  report: AuditReport;
  source: ConfigSource;
  gate: ReportGate;
  /** Files a non-full scope covered (absolute). */
  scopeFiles?: readonly string[];
  /** Scope filter, applied after aggregation and --baseline. */
  keep?: (d: Diagnostic) => boolean;
  /** `--scope changed` base-revision summary. */
  summary?: BaselineSummary;
}

function aggregateReports(
  reports: AuditReport[],
  rootDirectory: string,
  includeTestFiles: boolean,
): AuditReport {
  const first = reports[0];
  const diagnostics = reports.flatMap((r) => r.diagnostics);
  let filesScanned = 0;
  let elapsedMs = 0;
  let exitCode: 0 | 1 | 2 = 0;
  for (const r of reports) {
    filesScanned += r.filesScanned;
    elapsedMs += r.elapsedMs;
    if (r.exitCode > exitCode) exitCode = r.exitCode;
  }
  const ruleCounts: Record<string, number> = {};
  for (const d of diagnostics) {
    ruleCounts[d.ruleId] = (ruleCounts[d.ruleId] ?? 0) + 1;
  }
  // Score and gate what each project scored and gated (its own surfaces,
  // ignore and test-file settings), not just what it listed.
  const scoredDiagnostics = reports.flatMap((r) =>
    scoredFindings(r, includeTestFiles),
  );
  const gatedDiagnostics = reports.flatMap((r) =>
    gatedFindings(r, includeTestFiles),
  );
  const scoreResult = scoreDiagnostics(scoredDiagnostics, {
    threshold: first.scoreResult.threshold,
  });
  const gate = reports.some((r) => r.gate)
    ? {
        errorCount: gatedDiagnostics.filter((d) => d.severity === 'error')
          .length,
        warnCount: gatedDiagnostics.filter((d) => d.severity === 'warn').length,
      }
    : undefined;
  const skippedCheckReasons = reports.flatMap(
    (r) => r.skippedCheckReasons ?? [],
  );
  const failedPasses = reports.flatMap((r) => r.failedPasses ?? []);
  return {
    rootDir: rootDirectory,
    filesScanned,
    diagnostics,
    score: scoreResult.score,
    errorCount: scoreResult.errorCount,
    warnCount: scoreResult.warnCount,
    infoCount: scoreResult.infoCount,
    exitCode,
    scoreResult,
    projectInfo: { ...first.projectInfo, rootDirectory },
    elapsedMs,
    timings: first.timings,
    ruleCounts,
    incomplete: reports.some((r) => r.incomplete),
    ...(skippedCheckReasons.length > 0 ? { skippedCheckReasons } : {}),
    ...(failedPasses.length > 0 ? { failedPasses } : {}),
    configHash: combineConfigHashes(reports.map((r) => r.configHash!)),
    scope: first.scope,
    scoredDiagnostics,
    gatedDiagnostics,
    ...(gate ? { gate } : {}),
  };
}

function toReporterInput(
  report: AuditReport,
  includeTestFiles: boolean,
): ReporterInput {
  return {
    toolName: '@geoql/nuxt-doctor',
    toolVersion: readVersion(),
    rootDirectory: report.rootDir,
    analyzedFileCount: report.filesScanned,
    elapsedMs: report.elapsedMs,
    diagnostics: report.diagnostics,
    score: report.scoreResult,
    projectInfo: report.projectInfo,
    incomplete: report.incomplete,
    ...(report.skippedCheckReasons
      ? { skippedCheckReasons: report.skippedCheckReasons }
      : {}),
    ...(report.failedPasses ? { failedPasses: report.failedPasses } : {}),
    ...(report.sourceRevision ? { sourceRevision: report.sourceRevision } : {}),
    configHash: report.configHash,
    ...(report.baseline ? { baseline: report.baseline } : {}),
    ...(report.scope ? { scope: report.scope } : {}),
    ...(report.push ? { push: report.push } : {}),
    includeTestFiles,
  };
}

function writeSarifReport(
  report: AuditReport,
  file: string,
  includeTestFiles: boolean,
): void {
  writeFileSync(
    resolve(file),
    format(toReporterInput(report, includeTestFiles), 'sarif'),
  );
}

function emitReport(
  report: AuditReport,
  reporter: ReporterFormat,
  flags: CliFlags,
  includeTestFiles: boolean,
): void {
  const input = toReporterInput(report, includeTestFiles);
  const out = format(input, reporter, {
    color: flags.color,
    quiet: flags.quiet,
  });
  if (flags.output) {
    writeFileSync(resolve(flags.output), out);
  } else {
    process.stdout.write(out);
  }
  const ciExplicitOptOut = flags.ci === false;
  const ciExplicitOptIn = flags.ci === true;
  const ciAutoDetected = !ciExplicitOptOut && isCiEnvironment();
  const wantsAnnotations =
    flags.annotations === true || ciExplicitOptIn || ciAutoDetected;
  const reporterCarriesAnnotations =
    reporter === 'agent' || reporter === 'pretty';
  if (
    wantsAnnotations &&
    reporterCarriesAnnotations &&
    !flags.quiet &&
    report.diagnostics.length > 0
  ) {
    process.stdout.write(
      `${encodeAnnotations(report.diagnostics, { includeTestFiles })}\n`,
    );
  }
}

async function maybePushFindings(
  report: AuditReport,
  flags: CliFlags,
  rootDir: string,
  includeTestFiles: boolean,
  gate: PushGate,
): Promise<PushReportInfo | undefined> {
  if (flags.push !== true) return undefined;
  // API key first; else a keyless GitHub Actions OIDC push (id-token: write).
  const auth = resolvePushAuth(flags.apiKey);
  if (auth.kind === 'none') {
    process.stderr.write(describePushSkip('nuxt-doctor', auth.reason));
    return undefined;
  }
  const url = flags.pushUrl;
  // --push-project is intentionally separate from --project (the #27 workspace
  // aggregation filter); reusing --project would make the CLI treat the SaaS
  // slug as a workspace package name and audit nothing. An OIDC push without
  // --push-project sends none: the server takes the token's repository.
  const project: string | undefined =
    flags.pushProject && flags.pushProject.length > 0
      ? flags.pushProject
      : auth.kind === 'oidc'
        ? undefined
        : basename(rootDir);
  const workspace: string | undefined =
    flags.pushWorkspace && flags.pushWorkspace.length > 0
      ? flags.pushWorkspace
      : undefined;
  // Only the findings the score counts: the pushed severity counts and
  // findings must agree (test-file and surfaces.score-excluded findings are
  // not scored).
  const findings = scoredFindings(report, includeTestFiles);
  const result = await pushFindings({
    project,
    workspace,
    score: report.score,
    errorCount: report.errorCount,
    warnCount: report.warnCount,
    infoCount: report.infoCount,
    diagnostics: findings,
    rootDir,
    url,
    auth,
    framework: 'nuxt',
    gate,
  });
  if (!result.ok) {
    process.stderr.write(describePushFailure('nuxt-doctor', result));
    return undefined;
  }
  process.stderr.write(
    `nuxt-doctor: pushed ${findings.length} finding${findings.length === 1 ? '' : 's'} to ${url} (HTTP ${result.status}).\n`,
  );
  if (!result.checkRunUrl) return undefined;
  process.stderr.write(
    `nuxt-doctor: GitHub check run queued: ${result.checkRunUrl}\n`,
  );
  return { checkRunUrl: result.checkRunUrl };
}

async function runProjectAudits(
  rootDir: string,
  flags: CliFlags,
  prepared: PreparedOptions,
  packages: WorkspacePackage[],
): Promise<SingleAuditResult | null> {
  const requested = flags
    .project!.split(',')
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
  const byName = new Map(packages.map((p) => [p.name, p]));
  const reports: AuditReport[] = [];
  const singles: SingleAuditResult[] = [];
  let source: ConfigSource = 'built-in';
  let gate: ReportGate = { failOn: 'error', includeTestFiles: false };
  for (const name of requested) {
    const match = byName.get(name);
    if (!match) {
      process.stderr.write(
        `nuxt-doctor: --project: unknown project "${name}" (skipped)\n`,
      );
      continue;
    }
    const single = await runSingleAudit(match.dir, flags, prepared);
    singles.push(single);
    reports.push(single.report);
    source = single.source;
    gate = single.gate;
  }
  if (reports.length === 0) {
    process.stderr.write(
      'nuxt-doctor: --project: no matching workspace projects\n',
    );
    return null;
  }
  const { root } = await findMonorepoRoot(rootDir);
  return {
    report: aggregateReports(reports, root, gate.includeTestFiles),
    source,
    gate,
    ...mergeScopeParts(singles),
  };
}

async function runInit(dir: string, flags: InitCliFlags): Promise<void> {
  const targetDir = resolve(dir);
  const configFormat = (flags.configFormat ?? 'ts') as InitConfigFormat;
  if (!VALID_CONFIG_FORMATS.has(configFormat)) {
    process.stderr.write(
      `nuxt-doctor init: --config-format must be ts | json | package-json, got '${flags.configFormat}'\n`,
    );
    process.exitCode = 2;
    return;
  }

  const resolvedAnswers = flags.yes
    ? {
        configFormat,
        preset: 'recommended' as const,
        threshold: undefined,
        exclude: undefined,
      }
    : await runInteractiveInit(configFormat);

  if (process.exitCode === 2) return;

  const plan = await planInit({
    dir: targetDir,
    configFormat: resolvedAnswers.configFormat,
    preset: resolvedAnswers.preset,
    threshold: resolvedAnswers.threshold,
    exclude: resolvedAnswers.exclude,
    binName: 'nuxt-doctor',
  });

  const summary = await detectSummary(targetDir);
  process.stdout.write(`${summary}\n`);

  if (plan.conflict && !flags.force) {
    process.stderr.write(
      `nuxt-doctor init: ${plan.conflictPath} already exists. Run with --force to overwrite.\n`,
    );
    process.exitCode = 2;
    return;
  }

  if (flags.dryRun) {
    for (const write of plan.writes) {
      process.stdout.write(`[dry-run] would write ${write.path}\n`);
      process.stdout.write(`${write.content}\n`);
    }
    process.exitCode = 0;
    return;
  }

  for (const write of plan.writes) {
    writeFileSync(write.path, write.content, 'utf8');
  }
  process.exitCode = 0;
}

async function runInteractiveInit(defaultFormat: InitConfigFormat): Promise<{
  configFormat: InitConfigFormat;
  preset: 'recommended' | 'strict' | 'minimal';
  threshold: number | undefined;
  exclude: string | undefined;
}> {
  const answers = await prompts(
    [
      {
        type: 'select',
        name: 'target',
        message: 'Config target?',
        choices: [
          { title: 'doctor.config.ts (recommended)', value: 'ts' },
          { title: 'doctor.config.json', value: 'json' },
          { title: 'package.json#doctor', value: 'package-json' },
        ],
        initial: defaultFormat === 'package-json' ? 2 : 0,
      },
      {
        type: 'select',
        name: 'preset',
        message: 'Base preset?',
        choices: [
          { title: 'recommended (errors + warnings)', value: 'recommended' },
          { title: 'strict (recommended + info)', value: 'strict' },
          { title: 'minimal (errors only)', value: 'minimal' },
        ],
        initial: 0,
      },
      {
        type: 'number',
        name: 'threshold',
        message: 'Minimum passing score (0-100, blank to skip)',
        min: 0,
        max: 100,
        initial: '',
      },
      {
        type: 'text',
        name: 'exclude',
        message: 'Exclude glob patterns (comma-separated, blank to skip)',
        initial: '',
      },
    ],
    {
      onCancel: () => {
        process.stderr.write('nuxt-doctor init: cancelled\n');
        process.exitCode = 2;
      },
    },
  );

  if (process.exitCode === 2)
    return {
      configFormat: 'ts' as InitConfigFormat,
      preset: 'recommended' as const,
      threshold: undefined,
      exclude: undefined,
    };

  return normalizeInitAnswers({
    target: answers.target as InitConfigFormat | undefined,
    preset: answers.preset as 'recommended' | 'strict' | 'minimal' | undefined,
    threshold: answers.threshold || undefined,
    exclude: answers.exclude as string | undefined,
  });
}

const VALID_CI_PROVIDERS = new Set(['github', 'gitlab', 'auto']);

async function runCiUpgrade(
  dir: string,
  flags: CiInstallCliFlags,
): Promise<void> {
  const projectDir = resolve(dir);
  const repoRoot = (await findGitRoot(projectDir)) ?? projectDir;
  const upgrades = await planCiUpgrade(repoRoot);
  if (upgrades.length === 0) {
    process.stderr.write(
      `nuxt-doctor ci upgrade: no workflow under ${join(repoRoot, '.github', 'workflows')} uses geoql/doctor-action. Run \`nuxt-doctor ci install\` first.\n`,
    );
    process.exitCode = 1;
    return;
  }
  const prefix = flags.dryRun ? '[dry-run] ' : '';
  for (const upgrade of upgrades) {
    for (const note of upgrade.notes) {
      process.stdout.write(`${upgrade.path}: ${note}\n`);
    }
    if (upgrade.changes.length === 0) {
      process.stdout.write(
        `nuxt-doctor ci upgrade: ${upgrade.path} is up to date\n`,
      );
      continue;
    }
    process.stdout.write(
      `${prefix}nuxt-doctor ci upgrade: ${upgrade.path} (${upgrade.changes.length} change${upgrade.changes.length === 1 ? '' : 's'})\n`,
    );
    for (const change of upgrade.changes) {
      process.stdout.write(`  line ${change.line}: ${change.reason}\n`);
      process.stdout.write(`    - ${change.before.trim()}\n`);
      if (change.after !== null) {
        process.stdout.write(`    + ${change.after.trim()}\n`);
      }
    }
    if (!flags.dryRun) writeFileSync(upgrade.path, upgrade.content, 'utf8');
  }
  process.exitCode = 0;
}

async function runCiInstall(
  dir: string,
  flags: CiInstallCliFlags,
): Promise<void> {
  const projectDir = existsSync(resolve(dir))
    ? realpathSync(resolve(dir))
    : resolve(dir);
  const gitRoot = await findGitRoot(projectDir);
  const targetDir = gitRoot ?? projectDir;
  const workingDirectory = relative(targetDir, projectDir);
  const provider = flags.provider ?? 'auto';
  if (!VALID_CI_PROVIDERS.has(provider)) {
    process.stderr.write(
      `nuxt-doctor ci install: --provider must be github | gitlab | auto, got '${flags.provider}'\n`,
    );
    process.exitCode = 2;
    return;
  }

  const plan = await scaffoldCiWorkflow({
    bin: 'nuxt-doctor',
    framework: 'nuxt',
    dir: targetDir,
    provider: provider as 'github' | 'gitlab' | 'auto',
    pr: flags.pr === true,
    noComments: flags.comments === false,
    force: flags.force === true,
    workingDirectory,
  });

  if (plan.conflict) {
    process.stderr.write(
      `nuxt-doctor ci install: ${plan.conflictPath} already exists. Run with --force to overwrite.\n`,
    );
    process.exitCode = 2;
    return;
  }

  if (flags.dryRun) {
    for (const write of plan.writes) {
      process.stdout.write(`[dry-run] would write ${write.path}\n`);
      process.stdout.write(`${write.content}\n`);
    }
    process.exitCode = 0;
    return;
  }

  if (!flags.yes) {
    const answers = await prompts(
      {
        type: 'confirm',
        name: 'confirm',
        message: `Scaffold the ${plan.provider} CI workflow at ${plan.writes[0]?.path}?`,
        initial: true,
      },
      {
        onCancel: () => {
          process.exitCode = 2;
        },
      },
    );
    if (process.exitCode === 2) return;
    if (!answers.confirm) {
      process.stdout.write('nuxt-doctor ci install: cancelled\n');
      process.exitCode = 0;
      return;
    }
  }

  for (const write of plan.writes) {
    mkdirSync(dirname(write.path), { recursive: true });
    writeFileSync(write.path, write.content, 'utf8');
    process.stdout.write(`nuxt-doctor ci install: wrote ${write.path}\n`);
  }
  process.exitCode = 0;
}

function renderConfiguredRulesTable(
  rules: RegisteredRule[],
  states: Awaited<ReturnType<typeof loadConfiguredRules>>,
): string {
  if (rules.length === 0) return 'No rules matched.\n';
  const lines: string[] = [
    `@geoql/nuxt-doctor — ${rules.length} rule${rules.length === 1 ? '' : 's'} as configured (preset: ${states.preset}; config: ${states.configFile ?? 'built-in defaults'})`,
    '',
  ];
  const idWidth = Math.max(...rules.map((r) => r.id.length));
  for (const r of rules) {
    const state = states.rules.get(r.id)!;
    const note = state.changed ? `  (preset: ${state.presetLevel})` : '';
    lines.push(`  ${r.id.padEnd(idWidth)}  ${state.level.padEnd(5)}${note}`);
  }
  return `${lines.join('\n')}\n`;
}

async function runListConfiguredRules(flags: RulesCliFlags): Promise<void> {
  try {
    const rules = listRules(buildListRulesFilter(flags));
    const states = await loadConfiguredRules(resolve(flags.dir), flags.config);
    if (flags.json || flags.jsonCompact) {
      const payload = {
        count: rules.length,
        preset: states.preset,
        configFile: states.configFile ?? null,
        rules: rules.map((rule) => ({
          ...rule,
          configured: states.rules.get(rule.id)!,
        })),
      };
      process.stdout.write(
        flags.jsonCompact
          ? JSON.stringify(payload)
          : `${JSON.stringify(payload, null, 2)}\n`,
      );
    } else {
      process.stdout.write(renderConfiguredRulesTable(rules, states));
    }
    process.exitCode = 0;
  } catch (err) {
    process.stderr.write(`nuxt-doctor rules: ${(err as Error).message}\n`);
    process.exitCode = 2;
  }
}

function runListRules(flags: ListRulesCliFlags, command: string): void {
  try {
    const rules = listRules(buildListRulesFilter(flags));
    if (flags.json || flags.jsonCompact) {
      const payload = { count: rules.length, rules };
      process.stdout.write(
        flags.jsonCompact
          ? JSON.stringify(payload)
          : `${JSON.stringify(payload, null, 2)}\n`,
      );
    } else {
      process.stdout.write(renderRulesTable(rules));
    }
    process.exitCode = 0;
  } catch (err) {
    process.stderr.write(`nuxt-doctor ${command}: ${(err as Error).message}\n`);
    process.exitCode = 2;
  }
}

function runExplain(ruleId: string, flags: ExplainCliFlags): void {
  const doc = loadRuleDoc(ruleId);
  if (!doc) {
    process.stderr.write(
      `nuxt-doctor explain: unknown rule '${ruleId}'. Try \`nuxt-doctor list-rules\` to see registered rules.\n`,
    );
    process.exitCode = 2;
    return;
  }
  if (flags.json) {
    process.stdout.write(`${JSON.stringify(doc, null, 2)}\n`);
  } else {
    process.stdout.write(renderExplain(doc));
  }
  process.exitCode = 0;
}

const RULES_EDIT_ARITY: Record<string, number> = {
  set: 2,
  enable: 1,
  disable: 1,
  category: 2,
  'ignore-tag': 1,
  'unignore-tag': 1,
};

const RULES_EDIT_USAGE: Record<string, string> = {
  set: '<rule> <off|info|warn|error>',
  enable: '<rule>',
  disable: '<rule>',
  category: '<category> <off|info|warn|error>',
  'ignore-tag': '<tag>',
  'unignore-tag': '<tag>',
};

async function runRulesConfigEdit(
  action: string,
  args: string[],
  flags: RulesCliFlags,
): Promise<{
  path: string;
  created: boolean;
  content: string;
  summary: string;
}> {
  const dir = resolve(flags.dir);
  const dryRun = flags.dryRun === true;
  if (action === 'category') {
    const result = await setCategoryLevel({
      dir,
      category: args[0],
      level: args[1],
      dryRun,
    });
    return {
      ...result,
      summary: `${result.ruleIds.length} '${args[0]}' rules = ${result.level}`,
    };
  }
  if (action === 'ignore-tag' || action === 'unignore-tag') {
    const result = await setTagIgnored({
      dir,
      tag: args[0],
      ignored: action === 'ignore-tag',
      dryRun,
    });
    return {
      ...result,
      summary: `ignore.tags = [${result.tags.join(', ')}]`,
    };
  }
  const ruleId = args[0];
  const level =
    action === 'set'
      ? args[1]
      : action === 'disable'
        ? 'off'
        : (defaultRuleLevel(ruleId) ?? 'error');
  const result = await setRuleLevel({ dir, ruleId, level, dryRun });
  return { ...result, summary: `${ruleId} = ${result.level}` };
}

async function runRulesEdit(
  action: string,
  args: string[],
  flags: RulesCliFlags,
): Promise<void> {
  const arity = RULES_EDIT_ARITY[action];
  if (arity === undefined) {
    process.stderr.write(
      `nuxt-doctor rules: unknown action '${action}' (expected: list | set | enable | disable | category | ignore-tag | unignore-tag | explain)\n`,
    );
    process.exitCode = 2;
    return;
  }
  if (args.length !== arity) {
    const usage = RULES_EDIT_USAGE[action];
    process.stderr.write(
      `nuxt-doctor rules ${action}: usage: rules ${action} ${usage}\n`,
    );
    process.exitCode = 2;
    return;
  }
  try {
    const result = await runRulesConfigEdit(action, args, flags);
    if (flags.dryRun) {
      process.stdout.write(
        `[dry-run] would write ${result.path}\n${result.content}`,
      );
    } else {
      process.stdout.write(
        `nuxt-doctor rules ${action}: ${result.summary} (${result.created ? 'created' : 'updated'} ${result.path})\n`,
      );
    }
    process.exitCode = 0;
  } catch (err) {
    process.stderr.write(
      `nuxt-doctor rules ${action}: ${(err as Error).message}\n`,
    );
    process.exitCode = 2;
  }
}

export async function run(argv: string[] = process.argv): Promise<number> {
  const cli = cac('nuxt-doctor');

  cli
    .command(
      '[...paths]',
      'Audit a Nuxt project (one directory), or only the given files/directories',
    )
    .option(
      '--format <kind>',
      'Output format (agent|pretty|json|json-compact|sarif|html|pr-comment)',
      {
        default: 'agent',
      },
    )
    .option('--json', 'Shorthand for --format json')
    .option('--json-compact', 'Emit single-line JSON')
    .option('--config <path>', 'Path to doctor.config.ts')
    .option('--preset <name>', 'Base preset: minimal|recommended|strict|all')
    .option(
      '--fail-on <level>',
      'Exit non-zero on this severity or worse (error|warn|none)',
      {
        default: 'error',
      },
    )
    .option('--quiet', 'Only show the summary')
    .option('--verbose', 'Emit per-pass timing and rule diagnostics to stderr')
    .option('--no-color', 'Disable colored output')
    .option(
      '--rule <id:level>',
      'Override a rule (repeatable), e.g. --rule a/b:off',
    )
    .option('--include <glob>', 'Glob of files to include (repeatable)')
    .option('--exclude <glob>', 'Glob of files to exclude (repeatable)')
    .option(
      '--category <name>',
      'Only score rules in this category (repeatable)',
    )
    .option(
      '--dimension <name>',
      'Only score this dimension: performance|correctness|security|maintainability|nuxt|design (repeatable)',
    )
    .option('--no-dead-code', 'Skip the dead-code (knip) analysis pass')
    .option('--no-lint', 'Skip the lint passes (template/SFC/oxlint)')
    .option(
      '--no-respect-inline-disables',
      'Surface findings even inside doctor-disable comments',
    )
    .option('--threshold <n>', 'Minimum passing score (0-100)')
    .option('--score', 'Output only the numeric score (for piping)')
    .option('--annotations', 'Emit GitHub Actions ::error::/::warning:: lines')
    .option('--ci', 'Auto-enable CI behavior (--annotations on GitHub Actions)')
    .option('--no-ci', 'Disable CI auto-detection even when CI env is set')
    .option(
      '--scope <mode>',
      'What to report: full (default) | files (all findings in changed files) | changed (only findings new vs --base) | lines (findings on changed lines) | contextual (findings whose owning element/function/component/file changed)',
    )
    .option(
      '--base <ref>',
      'Base git ref for --scope files/changed/lines/contextual (default: merge-base with the PR base / default branch)',
    )
    .option(
      '--diff',
      '[deprecated: --scope files --base HEAD] Only report findings in files changed vs HEAD',
    )
    .option(
      '--staged',
      'Use staged (index) changes as the change set; alone = --scope files on staged files',
    )
    .option(
      '--changed-files-from <ref>',
      '[deprecated: --scope files --base <ref>] Only report findings in source files changed since <ref>',
    )
    .option(
      '--include-untracked',
      'Fold non-ignored untracked files into the --scope / --staged change set',
    )
    .option(
      '--include-test-files',
      'Score findings in test/story files too (excluded from the score by default)',
    )
    .option('--full', 'Force a complete scan (overrides scope flags)')
    .option(
      '--baseline <report.json>',
      'Report and gate only findings that are new vs a saved --json report (score still covers all findings)',
    )
    .option(
      '--project <name>',
      'Comma-separated workspace project names to audit (monorepo)',
    )
    .option('--output <file>', 'Write the report to a file instead of stdout')
    .option(
      '--sarif-output <file>',
      'Also write a SARIF 2.1.0 report to this file, alongside the primary --format output (one audit, two reports)',
    )
    .option('--pr-comment', 'Emit a focused Markdown PR-comment body')
    .option(
      '--fix',
      'Auto-fix oxlint-pass findings in place (built-in vue/* rules only; template/SFC/dead-code/project findings are not fixable). Skipped for scoped runs (--scope/--diff/--staged or file paths).',
    )
    .option(
      '--fix-exclude <ruleId>',
      'Mark a rule as not-auto-fixable (repeatable). Note: oxlint applies built-in fixes globally, so this is enforced only for doctor plugin fixes; built-in vue/* fixes still apply.',
    )
    .option(
      '--push',
      'After the audit, POST privacy-stripped findings to the SaaS. Authenticates with --api-key / DOCTOR_API_KEY, else (in GitHub Actions with permissions: id-token: write) a GitHub OIDC token. Negatable with --no-push.',
    )
    .option(
      '--push-url <url>',
      'SaaS endpoint for --push (default: https://app.the-doctor.report/api/v1/findings). Its origin is the GitHub OIDC token audience.',
      {
        default: 'https://app.the-doctor.report/api/v1/findings',
      },
    )
    .option(
      '--api-key <key>',
      'API key for the SaaS, sent as the x-api-key header by --push. Defaults to the DOCTOR_API_KEY env var (preferred: keeps the key off argv). Wins over a GitHub OIDC token.',
    )
    .option(
      '--push-project <slug>',
      'SaaS dashboard project slug for --push (e.g. owner/repo). Defaults to the audited directory name.',
    )
    .option(
      '--push-workspace <path>',
      'Monorepo sub-app path for --push (e.g. packages/my-lib) so multiple apps in one repo keep separate score series.',
    )
    .option(
      '--max-duration <seconds>',
      'Abort remaining audit passes after N seconds; the report gains incomplete=true + skippedCheckReasons',
    )
    .option(
      '--warning-exit-code <code>',
      'Exit with this code (2-255) when the gate trips on warnings only; errors still exit 1. Ignored with --score',
    )
    .action(async (paths: string[], flags: CliFlags) => {
      const reporter = resolveFormat(flags);
      if (flags.failOn !== undefined && !isFailOnLevel(flags.failOn)) {
        process.stderr.write(
          `nuxt-doctor: --fail-on must be 'error', 'warn', or 'none', got '${flags.failOn}'\n`,
        );
        process.exitCode = 2;
        return;
      }
      try {
        const warningExitCode =
          flags.warningExitCode === undefined
            ? undefined
            : parseWarningExitCode(flags.warningExitCode);
        const positional = await resolvePositionalScanInput(paths);
        const rootDir = positional.rootDir;
        if (flags.score && (flags.json || flags.jsonCompact)) {
          throw new Error(
            '--score and --json are mutually exclusive (--score outputs a plaintext integer).',
          );
        }
        const ruleOverrides = parseRuleOverrides(toArray(flags.rule));
        const threshold =
          flags.threshold === undefined ? undefined : Number(flags.threshold);
        if (
          threshold !== undefined &&
          (!Number.isInteger(threshold) || threshold < 0 || threshold > 100)
        ) {
          throw new Error(
            `--threshold must be an integer 0-100, got "${flags.threshold}".`,
          );
        }
        // Validate scope flags up front (conflicts / unknown mode → exit 2).
        scopeRequestFromFlags(flags);
        if (flags.verbose && flags.quiet) {
          throw new Error('--verbose and --quiet are mutually exclusive.');
        }
        const fixActive = flags.fix === true;
        if (fixActive && flags.fixExclude !== undefined) {
          process.stderr.write(
            'nuxt-doctor: --fix-exclude is not enforced for built-in vue/* rules (oxlint applies their fixes globally); it currently scopes only future doctor plugin fixes.\n',
          );
        }
        const categoryScope = resolveCategoryScope({
          categories: toArray(flags.category),
          dimensions: toArray(flags.dimension),
        });
        const prepared: PreparedOptions = {
          ruleOverrides,
          threshold,
          categoryScope,
          maxDurationMs: parseMaxDurationMs(flags.maxDuration),
          positionalScope: positional.scopeFiles,
          announceNested: !flags.project,
          outputSurface: reporter === 'pr-comment' ? 'prComment' : 'cli',
        };

        const workspacePackages = flags.project
          ? await listWorkspacePackages(rootDir)
          : [];
        if (flags.project && workspacePackages.length === 0) {
          process.stderr.write(
            'nuxt-doctor: --project ignored: not a pnpm workspace\n',
          );
        }

        let result: SingleAuditResult;
        if (flags.project && workspacePackages.length > 0) {
          const aggregated = await runProjectAudits(
            rootDir,
            flags,
            prepared,
            workspacePackages,
          );
          if (!aggregated) {
            process.exitCode = 2;
            return;
          }
          result = aggregated;
        } else {
          result = await runSingleAudit(rootDir, flags, prepared);
        }
        const { source: configSource, gate } = result;
        let report = result.report;
        const sourceRevision = await readSourceRevision(rootDir);
        if (sourceRevision) report = { ...report, sourceRevision };
        // --push always ships the full current findings: the dashboard tracks
        // project health, not the delta against a local baseline.
        const pushReport = report;
        if (flags.baseline) {
          report = await applyBaseline(report, {
            baselineFile: flags.baseline,
            ...gate,
            ...(result.scopeFiles
              ? { scopeFiles: new Set(result.scopeFiles) }
              : {}),
          });
        }
        report = finishScopedReport(report, {
          ...gate,
          ...(result.keep ? { keep: result.keep } : {}),
          ...(result.summary ? { summary: result.summary } : {}),
        });

        if (flags.verbose) {
          const verboseOutput = renderVerboseTrace(report, {
            configSource,
          });
          process.stderr.write(`${verboseOutput}\n`);
        }
        if (
          fixActive &&
          (report.scope !== undefined || positional.scopeFiles !== undefined)
        ) {
          process.stderr.write(
            'nuxt-doctor: --fix skipped for a scoped run (auto-fix only runs on a full scan to avoid rewriting files outside the change).\n',
          );
        } else if (fixActive) {
          process.stderr.write(
            `nuxt-doctor: applied oxlint --fix; ${report.diagnostics.length} finding${report.diagnostics.length === 1 ? '' : 's'} remain (re-run to see them).\n`,
          );
        }
        const exitCode = flags.score
          ? report.exitCode
          : resolveExitCode(report, {
              failOn: gate.failOn,
              warningExitCode,
            });
        // Push before writing the report so the JSON can carry the check-run
        // URL the server returns (the action skips its own commit status then).
        const pushInfo = await maybePushFindings(
          pushReport,
          flags,
          rootDir,
          gate.includeTestFiles,
          {
            passed: exitCode === 0,
            failOn: gate.failOn,
            threshold: report.scoreResult.threshold,
            exitCode,
          },
        );
        if (pushInfo) report = { ...report, push: pushInfo };
        if (flags.score) {
          process.stdout.write(`${report.score}\n`);
        } else {
          emitReport(report, reporter, flags, gate.includeTestFiles);
        }
        if (flags.sarifOutput)
          writeSarifReport(report, flags.sarifOutput, gate.includeTestFiles);
        process.exitCode = exitCode;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stderr.write(`nuxt-doctor: ${msg}\n`);
        process.exitCode = 2;
      }
    });

  cli
    .command(
      'list-rules',
      'List every registered rule with id, severity, category, source, tags, and preset membership',
    )
    .option('--preset <name>', 'Filter to: recommended | all')
    .option('--category <name>', 'Filter by category')
    .option(
      '--source <name>',
      'Filter by source: doctor | oxlint-builtin | eslint-plugin-vue',
    )
    .option('--severity <level>', 'Filter by: error | warn | info')
    .option('--tag <name>', `Filter by tag: ${RULE_TAGS.join(' | ')}`)
    .option('--json', 'Emit JSON instead of formatted text')
    .option('--json-compact', 'With --json, single-line output')
    .action(async (flags: ListRulesCliFlags) => {
      runListRules(flags, 'list-rules');
    });

  cli
    .command(
      'rules [action] [...args]',
      'List rules (no action; --configured shows the effective levels), or edit the project config: set <rule> <off|info|warn|error> | enable <rule> | disable <rule> | category <category> <off|info|warn|error> | ignore-tag <tag> | unignore-tag <tag> | explain <rule>',
    )
    .option('--preset <name>', 'List filter: recommended | all')
    .option('--category <name>', 'List filter: category')
    .option('--source <name>', 'List filter: source')
    .option('--severity <level>', 'List filter: error | warn | info')
    .option('--tag <name>', 'List filter: tag')
    .option('--json', 'Emit JSON instead of formatted text')
    .option('--json-compact', 'With --json, single-line output')
    .option('--dir <path>', 'Project directory whose config is edited', {
      default: '.',
    })
    .option('--dry-run', 'Print the edited config, write nothing')
    .option(
      '--configured',
      'With list: show each rule at the level the project config gives it',
    )
    .option('--config <path>', 'With list --configured: config file to read')
    .action(
      async (
        action: string | undefined,
        args: string[],
        flags: RulesCliFlags,
      ) => {
        if (action === undefined || action === 'list') {
          if (flags.configured) {
            await runListConfiguredRules(flags);
            return;
          }
          runListRules(flags, 'rules');
          return;
        }
        if (action === 'explain') {
          runExplain(args[0] ?? '', flags);
          return;
        }
        await runRulesEdit(action, args, flags);
      },
    );

  cli
    .command(
      'explain <ruleId>',
      "Print the rule's severity, category, tags, recommendation, and helpUri",
    )
    .alias('why')
    .option('--json', 'Emit structured JSON instead of formatted text')
    .action(async (ruleId: string, flags: ExplainCliFlags) => {
      runExplain(ruleId, flags);
    });

  cli
    .command(
      'inspect [dir]',
      'Print the detected project capabilities doctor uses to gate rules',
    )
    .option('--json', 'Emit structured JSON instead of formatted text')
    .option('--json-compact', 'With --json, emit a single-line payload')
    .action(async (dir: string | undefined, flags: InspectCliFlags) => {
      const rootDir = resolve(dir ?? '.');
      const project = await detectProject(rootDir);
      if (flags.json || flags.jsonCompact) {
        const payload = projectInfoToJson(project);
        const out = flags.jsonCompact
          ? JSON.stringify(payload)
          : JSON.stringify(payload, null, 2);
        process.stdout.write(`${out}\n`);
      } else {
        process.stdout.write(renderInspect(project, rootDir));
      }
      process.exitCode = 0;
    });

  cli
    .command('init [dir]', 'Scaffold a doctor config for the project')
    .option('-y, --yes', 'Non-interactive, use recommended defaults')
    .option(
      '--config-format <ts|json|package-json>',
      'Config file format (default: ts)',
    )
    .option('--force', 'Overwrite existing config')
    .option('--dry-run', 'Print what would be written, touch nothing')
    .action(async (dir: string | undefined, flags: InitCliFlags) => {
      try {
        await runInit(dir ?? '.', flags);
      } catch (err) {
        process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
        process.exitCode = 2;
      }
    });

  cli
    .command(
      'install [dir]',
      'Scaffold the nuxt-doctor agent skill so AI agents run doctor after changes',
    )
    .option('-y, --yes', 'Non-interactive, write defaults without prompting')
    .option('--force', 'Overwrite an existing skill')
    .option(
      '--agent-hooks',
      'Also install Claude Code (.claude/settings.json) and Cursor (.cursor/hooks.json) end-of-turn hooks that audit changed files',
    )
    .option('--dry-run', 'Print what would be written, touch nothing')
    .action(async (dir: string | undefined, flags: InstallCliFlags) => {
      try {
        await runInstallSkill({
          dir: dir ?? '.',
          version: readVersion(),
          yes: flags.yes,
          force: flags.force,
          dryRun: flags.dryRun,
          agentHooks: flags.agentHooks,
        });
      } catch (err) {
        process.stderr.write(
          `nuxt-doctor install: ${err instanceof Error ? err.message : err}\n`,
        );
        process.exitCode = 2;
      }
    });

  cli
    .command(
      'ci <action> [dir]',
      "CI integrations. 'install' scaffolds a workflow referencing geoql/doctor-action@v2; 'upgrade' moves installed doctor workflows to the current action and inputs",
    )
    .option('--pr', 'Also scaffold a PR-review workflow')
    .option('--no-comments', 'Disable PR comments (sets pr-comment=false)')
    .option(
      '--provider <name>',
      'CI provider: github | gitlab | auto (default: auto)',
    )
    .option('-y, --yes', 'Non-interactive, write defaults without prompting')
    .option('--force', 'Overwrite an existing workflow')
    .option('--dry-run', 'Print what would be written, touch nothing')
    .action(
      async (
        action: string,
        dir: string | undefined,
        flags: CiInstallCliFlags,
      ) => {
        if (action === 'upgrade') {
          await runCiUpgrade(dir ?? '.', flags);
          return;
        }
        if (action !== 'install') {
          process.stderr.write(
            `nuxt-doctor ci: unknown action '${action}' (expected: install | upgrade)\n`,
          );
          process.exitCode = 2;
          return;
        }
        try {
          await runCiInstall(dir ?? '.', flags);
        } catch (err) {
          process.stderr.write(
            `nuxt-doctor ci install: ${err instanceof Error ? err.message : err}\n`,
          );
          process.exitCode = 2;
        }
      },
    );

  cli
    .command(
      'design [dir]',
      'Focused design-quality scan (a11y, states, polish) via shadscan-vue',
    )
    .option('--format <name>', 'Output format: human | json | agent')
    .option('--fail-under <score>', 'Exit 1 when the design score is below N')
    .action(async (dir: string | undefined, flags: DesignCliFlags) => {
      try {
        const result = await runDesignScan(dir ?? '.', {
          format: flags.format,
          failUnder:
            flags.failUnder === undefined ? undefined : Number(flags.failUnder),
        });
        process.stdout.write(`${result.output}\n`);
        if (result.exitCode !== 0) process.exitCode = result.exitCode;
      } catch (err) {
        process.stderr.write(
          `nuxt-doctor design: ${err instanceof Error ? err.message : err}\n`,
        );
        process.exitCode = 2;
      }
    });

  cli.help();
  cli.version(readVersion());
  cli.parse(normalizeCliArgv(argv), { run: false });
  await cli.runMatchedCommand();
  return process.exitCode ?? 0;
}
