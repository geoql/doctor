import type { AuditReport } from '../types.js';

/** Diagnostic `source` values each audit pass produces. */
const PASS_SOURCES: Readonly<Record<string, readonly string[]>> = {
  template: ['template'],
  sfc: ['sfc'],
  lint: ['oxlint'],
  'dead-code': ['dead-code'],
  project: ['project', 'deps', 'cross-file'],
  'build-quality': ['project'],
  deps: ['deps'],
  'nuxt-project': ['project'],
  'cross-file': ['cross-file'],
};

/**
 * Diagnostic sources a report has no answer for, because their pass was
 * skipped (time budget) or failed. Findings from these sources are unknown
 * in that report, so a comparison must not count them as fixed.
 */
export function missingSources(
  report: Pick<AuditReport, 'skippedCheckReasons' | 'failedPasses'>,
): Set<string> {
  const passes = [
    ...(report.skippedCheckReasons ?? []).flatMap((r) => r.skippedPasses),
    ...(report.failedPasses ?? []).map((f) => f.pass),
  ];
  return new Set(passes.flatMap((pass) => PASS_SOURCES[pass] ?? []));
}
