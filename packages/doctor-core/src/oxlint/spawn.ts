import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve as resolvePath } from 'node:path';
import { OxlintOutputTooLarge, OxlintSpawnFailed } from './errors.js';
import type {
  OxlintRawDiagnostic,
  OxlintRunOptions,
  OxlintRunResult,
} from './types.js';

export const OXLINT_SPAWN_TIMEOUT_MS = 60_000;
export const OXLINT_MAX_OUTPUT_BYTES = 32 * 1024 * 1024;
/** oxlint (≥ 1.64) bulk suppressions, read from the spawn cwd only. */
export const OXLINT_SUPPRESSIONS_FILE = 'oxlint-suppressions.json';
/** Files per oxlint spawn in an isolated run (keeps argv under ARG_MAX). */
export const OXLINT_ISOLATED_BATCH_SIZE = 500;

interface OxlintJsonReport {
  diagnostics?: OxlintRawDiagnostic[];
}

interface CapturedRun {
  stdout: string;
  stderr: string;
  exitCode: number | null;
}

function sanitizedEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.NODE_OPTIONS;
  for (const key of Object.keys(env)) {
    if (key.startsWith('npm_config_')) delete env[key];
  }
  return env;
}

function configArgs(opts: OxlintRunOptions): string[] {
  const args = ['-c', opts.configPath, '--format', 'json'];
  if (opts.fix) args.push('--fix');
  return args;
}

function ignoreArgs(opts: OxlintRunOptions): string[] {
  // Config-file ignorePatterns resolve against the generated config's own
  // directory (a cache/temp dir), so project excludes never matched there.
  return (opts.ignorePatterns ?? []).flatMap((pattern) => [
    '--ignore-pattern',
    pattern,
  ]);
}

export async function runOxlint(
  opts: OxlintRunOptions,
): Promise<OxlintRunResult> {
  // `--` ends option parsing: a target such as `-Dall.vue` stays a path.
  const args = [
    ...configArgs(opts),
    ...ignoreArgs(opts),
    '--',
    opts.targetPath,
  ];
  if (!existsSync(join(opts.rootDir, OXLINT_SUPPRESSIONS_FILE))) {
    return lint(opts, args, opts.rootDir);
  }
  return runIsolatedFromSuppressions(opts, args);
}

let warnedOldOxlint = false;

/**
 * doctor-core depends on oxlint >= 1.70, but a project's own older oxlint
 * (resolved first) has no `--debug files`, so the isolation cannot run.
 */
function warnOldOxlintOnce(oxlintBin: string): void {
  if (warnedOldOxlint) return;
  warnedOldOxlint = true;
  process.stderr.write(
    `doctor: ${oxlintBin} is older than 1.70 (no \`--debug files\`), so the project ${OXLINT_SUPPRESSIONS_FILE} can hide doctor findings. Upgrade the project's oxlint to oxlint >= 1.70.\n`,
  );
}

/**
 * oxlint loads a project's bulk suppressions from its cwd and has no opt-out,
 * so a project `oxlint-suppressions.json` would silently drop doctor findings.
 * Select the files from the project root first (keeps ignore files and
 * `--ignore-pattern` semantics), then lint them from the generated config's
 * directory, which holds no suppressions file. oxlint builds without
 * `--debug files` (< 1.70) fall back to the plain run.
 */
async function runIsolatedFromSuppressions(
  opts: OxlintRunOptions,
  plainArgs: string[],
): Promise<OxlintRunResult> {
  const listing = await capture(
    opts,
    [
      '-c',
      opts.configPath,
      ...ignoreArgs(opts),
      '--debug',
      'files',
      '--',
      opts.targetPath,
    ],
    opts.rootDir,
  );
  if (listing.exitCode !== 0) {
    warnOldOxlintOnce(opts.oxlintBin);
    return lint(opts, plainArgs, opts.rootDir);
  }
  const files = listing.stdout
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => resolvePath(opts.rootDir, line));
  const cwd = dirname(opts.configPath);
  const merged: OxlintRunResult = { diagnostics: [], stderr: '', exitCode: 0 };
  for (let i = 0; i < files.length; i += OXLINT_ISOLATED_BATCH_SIZE) {
    const batch = files.slice(i, i + OXLINT_ISOLATED_BATCH_SIZE);
    const result = await lint(
      opts,
      [...configArgs(opts), '--no-ignore', '--', ...batch],
      cwd,
    );
    for (const diagnostic of result.diagnostics) {
      merged.diagnostics.push({
        ...diagnostic,
        filename: resolvePath(cwd, diagnostic.filename),
      });
    }
    merged.stderr += result.stderr;
    if (result.exitCode !== 0) merged.exitCode = result.exitCode;
  }
  return merged;
}

async function lint(
  opts: OxlintRunOptions,
  args: string[],
  cwd: string,
): Promise<OxlintRunResult> {
  const { stdout, stderr, exitCode } = await capture(opts, args, cwd);
  const diagnostics = parseOxlintJsonStream(stdout);
  if (exitCode !== 0 && exitCode !== null && diagnostics.length === 0) {
    throw new OxlintSpawnFailed(exitCode, stderr);
  }
  return { diagnostics, stderr, exitCode };
}

function capture(
  opts: OxlintRunOptions,
  args: string[],
  cwd: string,
): Promise<CapturedRun> {
  return new Promise<CapturedRun>((resolve, reject) => {
    const child = spawn(opts.oxlintBin, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: sanitizedEnv(),
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let settled = false;
    let timer: NodeJS.Timeout | undefined;
    const timeoutMs = opts.timeoutMs ?? OXLINT_SPAWN_TIMEOUT_MS;
    const maxOutputBytes = opts.maxOutputBytes ?? OXLINT_MAX_OUTPUT_BYTES;
    const onAbort = (): void => {
      child.kill('SIGKILL');
      finish(() => reject(new Error('oxlint subprocess aborted')));
    };
    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      fn();
    };
    if (opts.signal) {
      if (opts.signal.aborted) {
        onAbort();
        return;
      }
      opts.signal.addEventListener('abort', onAbort, { once: true });
    }
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        child.kill('SIGKILL');
        finish(() =>
          reject(new Error(`oxlint subprocess timed out after ${timeoutMs}ms`)),
        );
      }, timeoutMs);
    }
    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > maxOutputBytes) {
        child.kill('SIGKILL');
        finish(() => reject(new OxlintOutputTooLarge(maxOutputBytes)));
        return;
      }
      stdoutChunks.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));
    child.on('error', (err) => {
      finish(() => reject(err));
    });
    child.on('close', (exitCode) => {
      finish(() =>
        resolve({
          stdout: Buffer.concat(stdoutChunks).toString('utf8'),
          stderr: Buffer.concat(stderrChunks).toString('utf8'),
          exitCode,
        }),
      );
    });
  });
}

function parseOxlintJsonStream(stdout: string): OxlintRawDiagnostic[] {
  const trimmed = stdout.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as
      | OxlintJsonReport
      | OxlintRawDiagnostic[];
    if (Array.isArray(parsed)) return parsed;
    if (parsed.diagnostics) return parsed.diagnostics;
  } catch {
    return parseNdjson(trimmed);
  }
  return [];
}

function parseNdjson(text: string): OxlintRawDiagnostic[] {
  const out: OxlintRawDiagnostic[] = [];
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t) as OxlintRawDiagnostic;
      if (obj && typeof obj === 'object' && 'message' in obj) out.push(obj);
    } catch {
      // skip non-json line
    }
  }
  return out;
}
