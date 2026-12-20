import { relative } from 'node:path';
import type { ScoreBreakdownEntry } from '../score.js';
import type { Diagnostic, Severity } from '../types.js';
import { findingCounts, TEST_FILES_HINT } from './counts.js';
import { docsUrl } from './docs-url.js';
import type { ReporterInput, ReporterOptions } from './types.js';

const CODE_WIDTH = 80;
const WHY_WIDTH = 70;
const SEVERITY_WIDTH = 6;
const CONTINUATION_INDENT = ' '.repeat(10);

export interface Theme {
  severity: (severity: Severity) => string;
  scoreValue: (score: number) => string;
}

function relativize(file: string, rootDirectory: string): string {
  return relative(rootDirectory, file).replaceAll('\\', '/');
}

export function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function truncateCode(code: string): string {
  if (code.length <= CODE_WIDTH) return code;
  return `${code.slice(0, CODE_WIDTH - 1)}…`;
}

function wrapText(text: string, width: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (current === '') {
      current = word;
    } else if (`${current} ${word}`.length <= width) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current !== '') lines.push(current);
  return lines;
}

function formatWhy(message: string): string {
  return wrapText(message, WHY_WIDTH).join(`\n${CONTINUATION_INDENT}`);
}

function severityTag(severity: Severity, theme: Theme): string {
  const padding = ' '.repeat(SEVERITY_WIDTH - severity.length);
  return `${theme.severity(severity)}${padding}`;
}

function sortDiagnostics(
  diagnostics: readonly Diagnostic[],
  rootDirectory: string,
): Diagnostic[] {
  return [...diagnostics].sort((a, b) => {
    const byFile = compareStrings(
      relativize(a.file, rootDirectory),
      relativize(b.file, rootDirectory),
    );
    if (byFile !== 0) return byFile;
    if (a.line !== b.line) return a.line - b.line;
    if (a.column !== b.column) return a.column - b.column;
    return compareStrings(a.ruleId, b.ruleId);
  });
}

function diagnosticBlock(
  index: number,
  diagnostic: Diagnostic,
  rootDirectory: string,
  theme: Theme,
): string {
  const tag = severityTag(diagnostic.severity, theme);
  const location = `${relativize(diagnostic.file, rootDirectory)}:${diagnostic.line}:${diagnostic.column}`;
  const code = truncateCode(diagnostic.codeSnippet ?? '');
  const fix = diagnostic.recommendation ?? '(no automated fix)';
  const why = formatWhy(diagnostic.message);
  return [
    `[${index}] ${tag} ${diagnostic.ruleId}`,
    `    file: ${location}`,
    `    code: ${code}`,
    `    fix:  ${fix}`,
    `    why:  ${why}`,
    `    docs: ${docsUrl(diagnostic.ruleId)}`,
  ].join('\n');
}

function findingsLine(input: ReporterInput): string {
  const { score } = input;
  const counts = findingCounts(input);
  const severities = `(${score.errorCount} error, ${score.warnCount} warn, ${score.infoCount} info)`;
  if (counts.listed === counts.scored && counts.unscoredTestFiles === 0) {
    if (counts.listed === 0) return 'FINDINGS: 0 (clean)';
    return `FINDINGS: ${counts.listed} ${severities}`;
  }
  const parts = [
    `FINDINGS: ${counts.listed} listed`,
    `${counts.scored} scored ${severities}`,
  ];
  if (counts.unscoredTestFiles > 0) {
    parts.push(
      `${counts.unscoredTestFiles} in test files, not scored or gated (${TEST_FILES_HINT})`,
    );
  }
  return parts.join(' · ');
}

function passStatusLines(input: ReporterInput): string[] {
  const lines: string[] = [];
  for (const reason of input.skippedCheckReasons ?? []) {
    const deadline = (reason.deadlineMs / 1000).toFixed(0);
    const elapsed = (reason.elapsedMs / 1000).toFixed(1);
    lines.push(
      `SKIPPED: ${reason.skippedPasses.join(', ')} (time budget ${deadline}s exhausted after ${elapsed}s; raise --max-duration)`,
    );
  }
  for (const failure of input.failedPasses ?? []) {
    lines.push(`FAILED: ${failure.pass} pass: ${failure.reason}`);
  }
  if (lines.length > 0) {
    lines.push('INCOMPLETE: findings from the passes above are missing.');
  }
  return lines;
}

function nextSteps(breakdown: readonly ScoreBreakdownEntry[]): string {
  const top = breakdown.slice(0, 3);
  const lines = top.map(
    (entry) =>
      `  −${Math.round(entry.penalty)} pts  ${entry.occurrences}× ${entry.ruleId}`,
  );
  lines.push(
    `  Run \`vue-doctor explain ${breakdown[0]!.ruleId}\` for full context.`,
  );
  return ['NEXT STEPS:', ...lines].join('\n');
}

function scoreLines(input: ReporterInput, theme: Theme): string[] {
  const lines = [
    `SCORE: ${theme.scoreValue(input.score.score)}/100 (threshold: ${input.score.threshold})`,
  ];
  if (!input.score.passed) {
    lines.push(
      `FAIL: score ${input.score.score} is under threshold ${input.score.threshold}`,
    );
  }
  return lines;
}

export function render(
  input: ReporterInput,
  options: ReporterOptions | undefined,
  theme: Theme,
): string {
  if (options?.quiet) {
    return `${scoreLines(input, theme).join('\n')}\n`;
  }

  const seconds = (input.elapsedMs / 1000).toFixed(1);
  const segments: string[] = [
    `${input.toolName} v${input.toolVersion}`,
    `analyzed ${input.analyzedFileCount} files in ${seconds}s`,
    '',
    ...scoreLines(input, theme),
    '',
    findingsLine(input),
  ];
  if (input.scope) {
    segments.push(
      `SCOPE: ${input.scope.mode}${input.scope.base ? ` (vs ${input.scope.base})` : ' (staged)'}`,
    );
  }
  if (input.baseline) {
    const b = input.baseline;
    segments.push(
      `BASELINE: ${b.newCount} new, ${b.matchedCount} existing, ${b.fixedCount} fixed (vs ${b.file}; score covers all current findings)`,
    );
  }

  segments.push(...passStatusLines(input));

  const sorted = sortDiagnostics(input.diagnostics, input.rootDirectory);
  sorted.forEach((diagnostic, i) => {
    segments.push('');
    segments.push(
      diagnosticBlock(i + 1, diagnostic, input.rootDirectory, theme),
    );
  });

  if (input.score.breakdown.length > 0) {
    segments.push('');
    segments.push(nextSteps(input.score.breakdown));
  }

  return `${segments.join('\n')}\n`;
}
