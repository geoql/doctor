import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { relativeInside } from './path-inside.js';
import { RULE_REGISTRY } from './rule-registry.js';
import type { Diagnostic, Severity } from './types.js';

/**
 * The 6 fields the SaaS receives for each finding.
 * Everything else (message, codeSnippet, recommendation, etc.) is privacy-sensitive
 * and MUST be stripped before transmission.
 */
export interface PushedFinding {
  file: string;
  line: number;
  col: number;
  ruleId: string;
  severity: Severity;
  category: string;
}

/** The `--fail-on` / `--threshold` gate result, so the server can set a check-run conclusion. */
export interface PushGate {
  passed: boolean;
  failOn: 'error' | 'warn' | 'none';
  threshold: number;
  exitCode: number;
}

export interface PushPayloadInput {
  /** Dashboard slug. Optional on OIDC pushes (the server takes it from the token). */
  project?: string;
  /** Which CLI produced the run (`vue` | `nuxt`); names the check run. */
  framework?: 'vue' | 'nuxt';
  gate?: PushGate;
  score: number;
  errorCount: number;
  warnCount: number;
  infoCount: number;
  /** Monorepo sub-app path (e.g. "packages/v-maplibre"); omitted = single-app repo. */
  workspace?: string;
  findings: PushedFinding[];
}

export interface PushPayload extends PushPayloadInput {
  commitSha?: string;
  branch?: string;
  prNumber?: number;
  /** PR head commit (`pull_request.head.sha`), so a check run lands on the PR, not the merge ref. */
  headSha?: string;
}

/** How a push authenticates. */
export type PushCredential =
  | { kind: 'api-key'; apiKey: string }
  /** GitHub Actions OIDC: the token is fetched right before the POST. */
  | { kind: 'oidc'; requestUrl: string; requestToken: string };

export type PushSkipReason = 'no-key' | 'missing-id-token-permission';

export type PushAuth =
  | PushCredential
  | { kind: 'none'; reason: PushSkipReason };

interface PushBaseOptions {
  /** Dashboard slug. Omit on an OIDC push to let the server use the token's repository. */
  project?: string;
  framework?: 'vue' | 'nuxt';
  gate?: PushGate;
  /** Monorepo sub-app path forwarded to the SaaS so two frameworks in one repo keep separate score series. */
  workspace?: string;
  score: number;
  errorCount: number;
  warnCount: number;
  infoCount: number;
  diagnostics: Diagnostic[];
  /** Project root used to relativize absolute finding file paths. */
  rootDir?: string;
  url: string;
  fetchImpl?: typeof fetch;
  /** Overrides for the request timeout (ms). Defaults to 5000. Test-only. */
  timeoutMs?: number;
}

/** Pass `auth` (any credential) or the legacy `apiKey`. */
export type PushOptions = PushBaseOptions &
  (
    | { auth: PushCredential; apiKey?: undefined }
    | { apiKey: string; auth?: undefined }
  );

export type PushResult =
  | {
      ok: true;
      status?: number;
      /** The GitHub check run the server posted for this push, when it did. */
      checkRunUrl?: string;
      error?: undefined;
    }
  | {
      ok: false;
      status?: number;
      /** The server's `data.code` (e.g. `github_app_not_installed`). */
      code?: string;
      error: string;
    };

const PUSH_TIMEOUT_MS = 5000;

/** Environment variable the CLIs read the SaaS API key from. */
export const API_KEY_ENV = 'DOCTOR_API_KEY';

/**
 * The SaaS API key: the `--api-key` flag when set, else `DOCTOR_API_KEY`.
 * The env var keeps the key off argv, where `ps` and `npx` can show it.
 */
export function resolveApiKey(
  flag: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  if (flag) return flag;
  return env[API_KEY_ENV] || undefined;
}

/**
 * Pick the push credential: the API key (flag, then `DOCTOR_API_KEY`) wins;
 * else, inside GitHub Actions, a keyless OIDC push when the job has
 * `permissions: id-token: write` (GitHub then sets both request vars).
 */
export function resolvePushAuth(
  flag: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
): PushAuth {
  const apiKey = resolveApiKey(flag, env);
  if (apiKey) return { kind: 'api-key', apiKey };
  if (env.GITHUB_ACTIONS !== 'true') return { kind: 'none', reason: 'no-key' };
  const requestUrl = env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const requestToken = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!requestUrl || !requestToken) {
    return { kind: 'none', reason: 'missing-id-token-permission' };
  }
  return { kind: 'oidc', requestUrl, requestToken };
}

/** The one-line stderr notice for a skipped push. */
export function describePushSkip(tool: string, reason: PushSkipReason): string {
  if (reason === 'no-key') {
    return `${tool}: --push enabled but neither --api-key nor DOCTOR_API_KEY is set; skipping push (no findings were sent).\n`;
  }
  return `${tool}: --push in GitHub Actions has no API key and no OIDC token: add \`permissions: id-token: write\` to the job (keyless push through the the-doctor.report GitHub App) or set DOCTOR_API_KEY; skipping push (no findings were sent).\n`;
}

/**
 * The one-line stderr notice for a failed push. A server without a GitHub
 * App yet (dark launch) gets the no-key skip notice instead.
 */
export function describePushFailure(
  tool: string,
  result: Extract<PushResult, { ok: false }>,
): string {
  if (result.code === 'github_app_not_configured') {
    return describePushSkip(tool, 'no-key');
  }
  const detail = result.status !== undefined ? ` (HTTP ${result.status})` : '';
  return `${tool}: --push failed${detail}: ${result.error}. Audit exit code is unchanged.\n`;
}

/** The OIDC audience for a push: the origin of the push URL. */
export function oidcAudience(pushUrl: string): string {
  return new URL(pushUrl).origin;
}

const categoryByRuleId: ReadonlyMap<string, string> = new Map(
  RULE_REGISTRY.map((r) => [r.id, r.category]),
);

function lookupCategory(ruleId: string): string {
  return categoryByRuleId.get(ruleId) ?? 'unknown';
}

function toRepoRelative(file: string, rootDir: string | undefined): string {
  if (!rootDir || !isAbsolute(file)) return file;
  // Paths outside rootDir would relativize to ../../… which is more
  // confusing (and more revealing) than the original — keep those as-is.
  return relativeInside(file, rootDir) ?? file;
}

/**
 * Strip a list of Diagnostics down to the 6 allowed push fields.
 * Privacy boundary: this function is the single point of enforcement.
 * If you add a new privacy-sensitive field to Diagnostic, add it to the deny list here.
 *
 * Absolute file paths are relativized against rootDir so dashboards show
 * `src/Foo.vue` rather than the CI runner's `/home/runner/work/<repo>/…`.
 */
export function stripFindings(
  diagnostics: Diagnostic[],
  rootDir?: string,
): PushedFinding[] {
  const out: PushedFinding[] = new Array(diagnostics.length);
  for (let i = 0; i < diagnostics.length; i++) {
    const d = diagnostics[i]!;
    out[i] = {
      file: toRepoRelative(d.file, rootDir),
      line: d.line,
      col: d.column,
      ruleId: d.ruleId,
      severity: d.severity,
      category: lookupCategory(d.ruleId),
    };
  }
  return out;
}

function readOptionalEnv(name: string): string | undefined {
  const v = process.env[name];
  return v === undefined || v === '' ? undefined : v;
}

function readPrNumber(): number | undefined {
  const raw = readOptionalEnv('GITHUB_PR_NUMBER');
  if (raw === undefined) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

interface PullRequestRef {
  number?: number;
  headSha?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** `pull_request.number` + `pull_request.head.sha` from `GITHUB_EVENT_PATH`. */
function readPullRequestEvent(): PullRequestRef {
  const path = readOptionalEnv('GITHUB_EVENT_PATH');
  if (path === undefined) return {};
  let event: unknown;
  try {
    event = JSON.parse(readFileSync(path, 'utf-8'));
  } catch {
    return {};
  }
  const pr = isRecord(event) ? event.pull_request : undefined;
  if (!isRecord(pr)) return {};
  const head = pr.head;
  return {
    ...(typeof pr.number === 'number' ? { number: pr.number } : {}),
    ...(isRecord(head) && typeof head.sha === 'string'
      ? { headSha: head.sha }
      : {}),
  };
}

/**
 * Build the top-level POST body. CI fields (commitSha, branch, prNumber,
 * headSha) are included ONLY when the matching GITHUB_* env var or the
 * pull_request event file supplies them.
 */
export function buildPushPayload(input: PushPayloadInput): PushPayload {
  const payload: PushPayload = {
    ...(input.project ? { project: input.project } : {}),
    score: input.score,
    errorCount: input.errorCount,
    warnCount: input.warnCount,
    infoCount: input.infoCount,
    findings: input.findings,
  };
  if (input.workspace !== undefined && input.workspace !== '') {
    payload.workspace = input.workspace;
  }
  if (input.framework !== undefined) payload.framework = input.framework;
  if (input.gate !== undefined) payload.gate = { ...input.gate };
  const event = readPullRequestEvent();
  const commitSha = readOptionalEnv('GITHUB_SHA');
  const branch = readOptionalEnv('GITHUB_REF_NAME');
  const prNumber = readPrNumber() ?? event.number;
  if (commitSha !== undefined) payload.commitSha = commitSha;
  if (branch !== undefined) payload.branch = branch;
  if (prNumber !== undefined) payload.prNumber = prNumber;
  if (event.headSha !== undefined) payload.headSha = event.headSha;
  return payload;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** fetch + read the body under one abort timer, so a stalled server cannot block CI. */
async function timedFetch(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ res: Response; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal });
    const text = await res.text();
    return { res, text };
  } finally {
    clearTimeout(timer);
  }
}

type TokenResult =
  | { ok: true; token: string }
  | { ok: false; status?: number; error: string };

const OIDC_FAILED = 'GitHub OIDC token request failed';

/**
 * Ask the Actions runtime for an OIDC token. The runtime token and the OIDC
 * token never reach an error message or a log line.
 */
async function fetchOidcToken(
  cred: Extract<PushCredential, { kind: 'oidc' }>,
  pushUrl: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<TokenResult> {
  try {
    const tokenUrl = new URL(cred.requestUrl);
    tokenUrl.searchParams.set('audience', oidcAudience(pushUrl));
    const { res, text } = await timedFetch(
      fetchImpl,
      tokenUrl.href,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `bearer ${cred.requestToken}`,
        },
      },
      timeoutMs,
    );
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: `${OIDC_FAILED}: HTTP ${res.status}`,
      };
    }
    const body = parseJson(text);
    const value = isRecord(body) ? body.value : undefined;
    if (typeof value !== 'string') {
      return { ok: false, error: `${OIDC_FAILED}: the response has no token` };
    }
    return { ok: true, token: value };
  } catch (err) {
    return { ok: false, error: `${OIDC_FAILED}: ${errorMessage(err)}` };
  }
}

/** Server codes a user fixes on the dashboard's Integrations page. */
const INSTALL_HINT_CODES: ReadonlySet<string> = new Set([
  'github_app_not_installed',
  'github_installation_not_linked',
]);

/**
 * `HTTP 403 Forbidden: <message> (<data.code>)` from an h3 error body, plus an
 * install hint when the GitHub App is missing or not connected.
 */
function describeHttpError(
  res: Response,
  text: string,
  url: string,
): { error: string; code?: string } {
  const head = `HTTP ${res.status} ${res.statusText}`.trim();
  const body = parseJson(text);
  if (!isRecord(body)) return { error: head };
  const message = typeof body.message === 'string' ? `: ${body.message}` : '';
  const data = body.data;
  const code =
    isRecord(data) && typeof data.code === 'string' ? data.code : undefined;
  if (code === undefined) return { error: `${head}${message}` };
  const hint = INSTALL_HINT_CODES.has(code)
    ? `. Install the the-doctor.report GitHub App on the repository and connect it at ${oidcAudience(url)}/settings/integrations`
    : '';
  return { error: `${head}${message} (${code})${hint}`, code };
}

function readCheckRunUrl(text: string): string | undefined {
  const body = parseJson(text);
  const checkRun = isRecord(body) ? body.checkRun : undefined;
  return isRecord(checkRun) && typeof checkRun.url === 'string'
    ? checkRun.url
    : undefined;
}

/**
 * Strip + POST findings to a SaaS endpoint. Never throws — returns
 * `{ ok: false, error }` on any HTTP / network failure so the audit's
 * exit code is not affected by SaaS downtime.
 *
 * An OIDC credential fetches a fresh token immediately before the POST (the
 * token is short-lived and the server accepts each `jti` once) and sends it
 * as `Authorization: Bearer`; an API key goes in `x-api-key`.
 */
export async function pushFindings(opts: PushOptions): Promise<PushResult> {
  const findings = stripFindings(opts.diagnostics, opts.rootDir);
  const payload = buildPushPayload({
    project: opts.project,
    score: opts.score,
    errorCount: opts.errorCount,
    warnCount: opts.warnCount,
    infoCount: opts.infoCount,
    workspace: opts.workspace,
    framework: opts.framework,
    gate: opts.gate,
    findings,
  });

  const fetchImpl: typeof fetch = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? PUSH_TIMEOUT_MS;
  const credential: PushCredential = opts.auth ?? {
    kind: 'api-key',
    apiKey: opts.apiKey,
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (credential.kind === 'api-key') {
    headers['x-api-key'] = credential.apiKey;
  } else {
    const token = await fetchOidcToken(
      credential,
      opts.url,
      fetchImpl,
      timeoutMs,
    );
    if (!token.ok) return token;
    headers.Authorization = `Bearer ${token.token}`;
  }

  try {
    const { res, text } = await timedFetch(
      fetchImpl,
      opts.url,
      { method: 'POST', headers, body: JSON.stringify(payload) },
      timeoutMs,
    );
    if (res.ok) {
      const checkRunUrl = readCheckRunUrl(text);
      return checkRunUrl
        ? { ok: true, status: res.status, checkRunUrl }
        : { ok: true, status: res.status };
    }
    return {
      ok: false,
      status: res.status,
      ...describeHttpError(res, text, opts.url),
    };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
