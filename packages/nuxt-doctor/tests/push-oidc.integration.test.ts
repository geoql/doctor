import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import { run } from '../src/cli.js';

const ENV_KEYS = [
  'CI',
  'GITHUB_ACTIONS',
  'GITHUB_SHA',
  'GITHUB_REF_NAME',
  'GITHUB_PR_NUMBER',
  'GITHUB_EVENT_PATH',
  'ACTIONS_ID_TOKEN_REQUEST_URL',
  'ACTIONS_ID_TOKEN_REQUEST_TOKEN',
  'DOCTOR_API_KEY',
] as const;

const JWT = 'eyJhbGciOiJSUzI1NiJ9.eyJyZXBvc2l0b3J5IjoiYWNtZS93In0.c2ln';
const RUNTIME_TOKEN = 'actions-runtime-secret';
const CHECK_RUN_URL = 'https://github.com/acme/widgets/runs/77';

interface Captured {
  method: string | undefined;
  url: string;
  headers: IncomingMessage['headers'];
  body: string;
}

/** Plays GitHub's OIDC token endpoint (`/oidc`) and the SaaS ingest (`/api/v1/findings`). */
async function startServer(
  ingestBody: unknown,
  ingestStatus = 200,
): Promise<{
  server: Server;
  origin: string;
  captured: Captured[];
}> {
  const captured: Captured[] = [];
  const server = createServer((req, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const url = req.url ?? '';
      captured.push({
        method: req.method,
        url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf-8'),
      });
      const oidc = url.startsWith('/oidc');
      res.writeHead(oidc ? 200 : ingestStatus, {
        'content-type': 'application/json',
      });
      res.end(JSON.stringify(oidc ? { value: JWT } : ingestBody));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, origin: `http://127.0.0.1:${port}`, captured };
}

const violationDir = new URL('./fixtures/violation', import.meta.url).pathname;

describe('nuxt-doctor --push with GitHub Actions OIDC (real CLI + local HTTP server)', () => {
  let saved: Record<string, string | undefined>;
  let originalExitCode: typeof process.exitCode;
  let dir: string;
  let stderr: string[];

  beforeEach(() => {
    originalExitCode = process.exitCode;
    saved = {};
    for (const k of ENV_KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
    dir = mkdtempSync(join(tmpdir(), 'nuxt-doctor-oidc-'));
    stderr = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      stderr.push(String(chunk));
      return true;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = originalExitCode;
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    rmSync(dir, { recursive: true, force: true });
  });

  function enterActions(origin: string): void {
    process.env.GITHUB_ACTIONS = 'true';
    process.env.ACTIONS_ID_TOKEN_REQUEST_URL = `${origin}/oidc?api-version=2.0`;
    process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN = RUNTIME_TOKEN;
  }

  it('pushes with a Bearer OIDC token, sends headSha/prNumber/gate, and writes the check-run URL to the JSON report', async () => {
    const { server, origin, captured } = await startServer({
      ok: true,
      checkRun: { url: CHECK_RUN_URL },
    });
    try {
      enterActions(origin);
      const eventPath = join(dir, 'event.json');
      writeFileSync(
        eventPath,
        JSON.stringify({
          pull_request: { number: 9, head: { sha: 'cafe01' } },
        }),
      );
      process.env.GITHUB_EVENT_PATH = eventPath;
      const reportPath = join(dir, 'report.json');

      const code = await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        '--push-project',
        'acme/widgets',
        '--threshold',
        '50',
        '--format',
        'json',
        '--output',
        reportPath,
        violationDir,
      ]);

      expect(code).toBe(1);
      expect(captured.map((c) => c.method)).toEqual(['GET', 'POST']);
      const tokenUrl = new URL(captured[0]!.url, origin);
      expect(tokenUrl.pathname).toBe('/oidc');
      expect(tokenUrl.searchParams.get('audience')).toBe(origin);
      expect(captured[0]!.headers.authorization).toBe(
        `bearer ${RUNTIME_TOKEN}`,
      );

      const ingest = captured[1]!;
      expect(ingest.url).toBe('/api/v1/findings');
      expect(ingest.headers.authorization).toBe(`Bearer ${JWT}`);
      expect(ingest.headers['x-api-key']).toBeUndefined();
      const body = JSON.parse(ingest.body) as Record<string, unknown>;
      expect(body.project).toBe('acme/widgets');
      expect(body.framework).toBe('nuxt');
      expect(body.headSha).toBe('cafe01');
      expect(body.prNumber).toBe(9);
      expect(body.gate).toEqual({
        passed: false,
        failOn: 'error',
        threshold: 50,
        exitCode: 1,
      });

      const report = JSON.parse(readFileSync(reportPath, 'utf-8')) as {
        push?: { checkRunUrl: string };
      };
      expect(report.push).toEqual({ checkRunUrl: CHECK_RUN_URL });

      const text = stderr.join('');
      expect(text).toContain(`check run queued: ${CHECK_RUN_URL}`);
      expect(text).not.toContain(JWT);
      expect(text).not.toContain(RUNTIME_TOKEN);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('sends no project on an OIDC push without --push-project (the server uses the token repository)', async () => {
    const { server, origin, captured } = await startServer({ ok: true });
    try {
      enterActions(origin);
      await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        violationDir,
      ]);
      const ingest = captured.find((c) => c.method === 'POST')!;
      expect('project' in JSON.parse(ingest.body)).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('prints the no-key notice while the server has no GitHub App yet (503 github_app_not_configured)', async () => {
    const { server, origin } = await startServer(
      {
        message: 'GitHub App not configured',
        data: { code: 'github_app_not_configured' },
      },
      503,
    );
    try {
      enterActions(origin);
      const code = await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        violationDir,
      ]);
      expect(code).toBe(1);
      const text = stderr.join('');
      expect(text).toContain(
        'nuxt-doctor: --push enabled but neither --api-key nor DOCTOR_API_KEY is set; skipping push (no findings were sent).',
      );
      expect(text).not.toContain('--push failed');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('leaves the JSON report without push when the server posts no check run', async () => {
    const { server, origin } = await startServer({ ok: true });
    try {
      enterActions(origin);
      const reportPath = join(dir, 'report.json');
      await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        '--format',
        'json',
        '--output',
        reportPath,
        violationDir,
      ]);
      const report = JSON.parse(readFileSync(reportPath, 'utf-8')) as object;
      expect('push' in report).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('keeps the API key first: no OIDC request when DOCTOR_API_KEY is set', async () => {
    const { server, origin, captured } = await startServer({ ok: true });
    try {
      enterActions(origin);
      process.env.DOCTOR_API_KEY = 'doc_env_key';
      await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        violationDir,
      ]);
      expect(captured.map((c) => c.method)).toEqual(['POST']);
      expect(captured[0]!.headers['x-api-key']).toBe('doc_env_key');
      expect(captured[0]!.headers.authorization).toBeUndefined();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('names the id-token: write permission and sends nothing when Actions gives no OIDC request vars', async () => {
    const { server, origin, captured } = await startServer({ ok: true });
    try {
      process.env.GITHUB_ACTIONS = 'true';
      const code = await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        violationDir,
      ]);
      expect(code).toBe(1);
      expect(captured).toHaveLength(0);
      const text = stderr.join('');
      expect(text).toContain('permissions: id-token: write');
      expect(text).toContain('skipping push');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('keeps the existing no-key warning outside GitHub Actions', async () => {
    const { server, origin, captured } = await startServer({ ok: true });
    try {
      await run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        `${origin}/api/v1/findings`,
        violationDir,
      ]);
      expect(captured).toHaveLength(0);
      expect(stderr.join('')).toContain(
        'nuxt-doctor: --push enabled but neither --api-key nor DOCTOR_API_KEY is set; skipping push (no findings were sent).',
      );
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('reports a failed OIDC token request without changing the exit code', async () => {
    const code = await (async () => {
      process.env.GITHUB_ACTIONS = 'true';
      process.env.ACTIONS_ID_TOKEN_REQUEST_URL = 'http://127.0.0.1:1/oidc';
      process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN = RUNTIME_TOKEN;
      return run([
        'node',
        'nuxt-doctor',
        '--no-dead-code',
        '--push',
        '--push-url',
        'http://127.0.0.1:1/api/v1/findings',
        violationDir,
      ]);
    })();
    expect(code).toBe(1);
    const text = stderr.join('');
    expect(text).toContain('--push failed');
    expect(text).toContain('GitHub OIDC token request failed');
    expect(text).not.toContain(RUNTIME_TOKEN);
  });
});
