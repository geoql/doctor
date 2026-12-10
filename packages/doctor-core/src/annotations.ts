import type { Diagnostic } from './types.js';
import { detectCiProvider } from './ci/provider-detect.js';

function escapeProperty(value: string): string {
  return value
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A')
    .replace(/:/g, '%3A')
    .replace(/,/g, '%2C');
}

function escapeData(value: string): string {
  return value.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

export interface AnnotationOptions {
  /** Test/story-file findings count toward the gate. Default `false`. */
  readonly includeTestFiles?: boolean;
}

/**
 * One GitHub Actions workflow command per finding. A test/story-file finding
 * that the `--fail-on` gate ignores is emitted as a `notice` (title tagged
 * "test file, not gated"), so an `::error` line always means a gated error.
 */
export function encodeAnnotation(
  diagnostic: Diagnostic,
  options: AnnotationOptions = {},
): string {
  const ungated =
    diagnostic.surface === 'test' && options.includeTestFiles !== true;
  const level = ungated
    ? 'notice'
    : diagnostic.severity === 'error'
      ? 'error'
      : 'warning';
  const title = ungated
    ? `${diagnostic.ruleId} (test file, not gated)`
    : diagnostic.ruleId;
  const props = [
    `file=${escapeProperty(diagnostic.file)}`,
    `line=${diagnostic.line}`,
    `col=${diagnostic.column}`,
    `title=${escapeProperty(title)}`,
  ].join(',');
  return `::${level} ${props}::${escapeData(diagnostic.message)}`;
}

export function encodeAnnotations(
  diagnostics: Diagnostic[],
  options: AnnotationOptions = {},
): string {
  return diagnostics.map((d) => encodeAnnotation(d, options)).join('\n');
}

/**
 * True only inside GitHub Actions, the one CI whose runner understands the
 * `::error` / `::warning` workflow-command lines. `CI=true` alone is not
 * enough: GitLab, CircleCI, Buildkite and friends would print them as noise.
 */
function isGitHubActions(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return detectCiProvider(env) === 'github';
}

export interface AnnotationsPolicyInput {
  /** `--annotations`: emit wherever the CLI runs. */
  readonly annotations?: boolean;
  /**
   * `--ci` / `--no-ci` as parsed. A negatable option makes the parser default
   * `ci` to `true` (see `argvHasFlag`), so `ci === true` alone proves nothing.
   */
  readonly ci?: boolean;
  /** True when `--ci` actually appeared on the command line. */
  readonly ciExplicit?: boolean;
  readonly quiet?: boolean;
  readonly hasDiagnostics: boolean;
  /** Injectable for tests; defaults to `process.env`. */
  readonly env?: Record<string, string | undefined>;
}

/**
 * Decide whether to append GitHub Actions annotations to a human report.
 * Explicit flags win: `--annotations` forces them, `--no-ci` suppresses them
 * even on GitHub Actions. Auto-detection is GitHub Actions only.
 */
export function shouldEmitAnnotations(input: AnnotationsPolicyInput): boolean {
  if (input.quiet === true || !input.hasDiagnostics) return false;
  if (input.annotations === true) return true;
  if (input.ci === false) return false;
  return input.ciExplicit === true || isGitHubActions(input.env);
}
