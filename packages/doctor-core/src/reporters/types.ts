import type { ScoreResult } from '../score.js';
import type {
  BaselineSummary,
  Diagnostic,
  ReportScope,
  FailedPass,
  PushReportInfo,
  SkippedCheckReason,
} from '../types.js';
import type { Framework } from '../types/project-info.js';

export interface ProjectInfoLite {
  readonly framework: Framework;
  readonly frameworkDetected: boolean;
  readonly vueVersion: string | null;
  readonly nuxtVersion: string | null;
  readonly capabilities: readonly string[];
  readonly rootDirectory: string;
}

export interface ReporterInput {
  readonly toolName: string;
  readonly toolVersion: string;
  readonly rootDirectory: string;
  readonly analyzedFileCount: number;
  readonly elapsedMs: number;
  readonly diagnostics: readonly Diagnostic[];
  readonly score: ScoreResult;
  readonly projectInfo: ProjectInfoLite;
  readonly incomplete?: boolean;
  readonly skippedCheckReasons?: readonly SkippedCheckReason[];
  readonly failedPasses?: readonly FailedPass[];
  readonly sourceRevision?: string;
  readonly configHash?: string;
  readonly baseline?: BaselineSummary;
  readonly scope?: ReportScope;
  /** `--push` outcome the JSON report carries (e.g. the GitHub check-run URL). */
  readonly push?: PushReportInfo;
  /**
   * Whether test/story-file findings count toward the score and the gate.
   * Default `false`, matching `audit()`.
   */
  readonly includeTestFiles?: boolean;
}

export interface ReporterOptions {
  readonly color?: boolean;
  readonly quiet?: boolean;
}
