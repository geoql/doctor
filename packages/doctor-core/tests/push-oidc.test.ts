import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import {
  buildPushPayload,
  describePushFailure,
  describePushSkip,
  oidcAudience,
  pushFindings,
  resolvePushAuth,
} from '../src/push.js';

interface Captured {
  method: string | undefined;
  url: string;
  headers: IncomingMessage['headers'];
  body: string;
}

type Handler = (req: Captured, res: ServerResponse) => void;

/** One local server plays both GitHub's OIDC token endpoint and the SaaS ingest. */
async function startServer(handlers: Record<string, Handler>): Promise<{
  server: Server;
  origin: string;
  captured: Captured[];
}> {
  const captured: Captured[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const entry: Captured = {
        method: req.method,
        url: req.url ?? '',
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf-8'),
      };
      captured.push(entry);
      const path = new URL(entry.url, 'http://x').pathname;
      const handler = handlers[path];
      if (handler) handler(entry, res);
      else {
        res.writeHead(404);
        res.end();
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, origin: `http://127.0.0.1:${port}`, captured };
}

function close(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

const JWT = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJyZXBvIn0.c2lnbmF0dXJl';

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

const baseOpts = {
  project: 'acme/widgets',
  score: 90,
  errorCount: 0,
  warnCount: 1,
  infoCount: 0,
  diagnostics: [],
};

describe('resolvePushAuth', () => {
  const oidcEnv = {
    GITHUB_ACTIONS: 'true',
    ACTIONS_ID_TOKEN_REQUEST_URL: 'https://token.example/req?api-version=2.0',
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'runtime-token',
  };

  it('uses the --api-key flag first, even in Actions with id-token available', () => {
    expect(resolvePushAuth('flag-key', oidcEnv)).toEqual({
      kind: 'api-key',
      apiKey: 'flag-key',
    });
  });

  it('uses DOCTOR_API_KEY before OIDC', () => {
    expect(
      resolvePushAuth(undefined, { ...oidcEnv, DOCTOR_API_KEY: 'env-key' }),
    ).toEqual({ kind: 'api-key', apiKey: 'env-key' });
  });

  it('picks OIDC in GitHub Actions when no key is set and both request vars exist', () => {
    expect(resolvePushAuth(undefined, oidcEnv)).toEqual({
      kind: 'oidc',
      requestUrl: 'https://token.example/req?api-version=2.0',
      requestToken: 'runtime-token',
    });
  });

  it('reports the missing id-token permission in Actions when a request var is absent', () => {
    expect(
      resolvePushAuth(undefined, {
        GITHUB_ACTIONS: 'true',
        ACTIONS_ID_TOKEN_REQUEST_URL: 'https://token.example/req',
      }),
    ).toEqual({ kind: 'none', reason: 'missing-id-token-permission' });
    expect(
      resolvePushAuth(undefined, {
        GITHUB_ACTIONS: 'true',
        ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'runtime-token',
      }),
    ).toEqual({ kind: 'none', reason: 'missing-id-token-permission' });
  });

  it('reports no key outside GitHub Actions, even when request vars leak in', () => {
    expect(
      resolvePushAuth(undefined, {
        ACTIONS_ID_TOKEN_REQUEST_URL: 'https://token.example/req',
        ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'runtime-token',
      }),
    ).toEqual({ kind: 'none', reason: 'no-key' });
  });

  it('defaults to process.env', () => {
    const saved = {
      key: process.env.DOCTOR_API_KEY,
      gha: process.env.GITHUB_ACTIONS,
    };
    process.env.DOCTOR_API_KEY = 'process-key';
    try {
      expect(resolvePushAuth(undefined)).toEqual({
        kind: 'api-key',
        apiKey: 'process-key',
      });
    } finally {
      if (saved.key === undefined) delete process.env.DOCTOR_API_KEY;
      else process.env.DOCTOR_API_KEY = saved.key;
    }
  });
});

describe('describePushSkip', () => {
  it('keeps the existing no-key wording', () => {
    expect(describePushSkip('vue-doctor', 'no-key')).toBe(
      'vue-doctor: --push enabled but neither --api-key nor DOCTOR_API_KEY is set; skipping push (no findings were sent).\n',
    );
  });

  it('names the id-token: write permission in one actionable line', () => {
    const msg = describePushSkip('nuxt-doctor', 'missing-id-token-permission');
    expect(msg.startsWith('nuxt-doctor: ')).toBe(true);
    expect(msg).toContain('permissions: id-token: write');
    expect(msg).toContain('DOCTOR_API_KEY');
    expect(msg).toContain('no findings were sent');
    expect(msg.endsWith('\n')).toBe(true);
    expect(msg.trimEnd().includes('\n')).toBe(false);
  });
});

describe('describePushFailure', () => {
  it('falls back to the no-key skip notice while the server has no GitHub App (dark launch)', () => {
    expect(
      describePushFailure('vue-doctor', {
        ok: false,
        status: 503,
        code: 'github_app_not_configured',
        error: 'HTTP 503',
      }),
    ).toBe(describePushSkip('vue-doctor', 'no-key'));
  });

  it('prints the failure with its status and keeps the exit-code promise', () => {
    expect(
      describePushFailure('nuxt-doctor', {
        ok: false,
        status: 403,
        code: 'project_mismatch',
        error: 'HTTP 403 Forbidden: x (project_mismatch)',
      }),
    ).toBe(
      'nuxt-doctor: --push failed (HTTP 403): HTTP 403 Forbidden: x (project_mismatch). Audit exit code is unchanged.\n',
    );
    expect(
      describePushFailure('vue-doctor', { ok: false, error: 'ECONNREFUSED' }),
    ).toBe(
      'vue-doctor: --push failed: ECONNREFUSED. Audit exit code is unchanged.\n',
    );
  });
});

describe('oidcAudience', () => {
  it('is the origin of the push URL', () => {
    expect(oidcAudience('https://app.the-doctor.report/api/v1/findings')).toBe(
      'https://app.the-doctor.report',
    );
    expect(oidcAudience('http://127.0.0.1:8787/api/v1/findings?x=1')).toBe(
      'http://127.0.0.1:8787',
    );
  });
});

describe('buildPushPayload — GitHub event, framework, gate', () => {
  const keys = [
    'GITHUB_SHA',
    'GITHUB_REF_NAME',
    'GITHUB_PR_NUMBER',
    'GITHUB_EVENT_PATH',
  ] as const;
  let saved: Record<string, string | undefined> = {};
  let dir: string;

  beforeEach(() => {
    saved = {};
    for (const k of keys) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
    dir = mkdtempSync(join(tmpdir(), 'doctor-event-'));
  });

  afterEach(() => {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    rmSync(dir, { recursive: true, force: true });
  });

  function writeEvent(event: unknown): void {
    const file = join(dir, 'event.json');
    writeFileSync(file, JSON.stringify(event));
    process.env.GITHUB_EVENT_PATH = file;
  }

  const input = {
    project: 'acme/widgets',
    score: 90,
    errorCount: 0,
    warnCount: 1,
    infoCount: 0,
    findings: [],
  };

  it('reads prNumber and headSha from the pull_request event file', () => {
    writeEvent({ pull_request: { number: 17, head: { sha: 'abc123' } } });
    const payload = buildPushPayload(input);
    expect(payload.prNumber).toBe(17);
    expect(payload.headSha).toBe('abc123');
  });

  it('lets GITHUB_PR_NUMBER win over the event file', () => {
    writeEvent({ pull_request: { number: 17, head: { sha: 'abc123' } } });
    process.env.GITHUB_PR_NUMBER = '42';
    expect(buildPushPayload(input).prNumber).toBe(42);
  });

  it('omits both on a push event, a missing file, or a malformed file', () => {
    writeEvent({ ref: 'refs/heads/main', head_commit: { id: 'x' } });
    let payload = buildPushPayload(input);
    expect('prNumber' in payload).toBe(false);
    expect('headSha' in payload).toBe(false);

    process.env.GITHUB_EVENT_PATH = join(dir, 'missing.json');
    payload = buildPushPayload(input);
    expect('headSha' in payload).toBe(false);

    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '{not json');
    process.env.GITHUB_EVENT_PATH = bad;
    payload = buildPushPayload(input);
    expect('headSha' in payload).toBe(false);

    writeEvent({ pull_request: { number: 'x', head: { sha: 5 } } });
    payload = buildPushPayload(input);
    expect('prNumber' in payload).toBe(false);
    expect('headSha' in payload).toBe(false);

    writeEvent(null);
    expect('headSha' in buildPushPayload(input)).toBe(false);
  });

  it('forwards framework and gate when given', () => {
    const gate = {
      passed: false,
      failOn: 'error' as const,
      threshold: 80,
      exitCode: 1,
    };
    const payload = buildPushPayload({ ...input, framework: 'nuxt', gate });
    expect(payload.framework).toBe('nuxt');
    expect(payload.gate).toEqual({
      passed: false,
      failOn: 'error',
      threshold: 80,
      exitCode: 1,
    });
    const bare = buildPushPayload(input);
    expect('framework' in bare).toBe(false);
    expect('gate' in bare).toBe(false);
  });

  it('drops gate fields the server would reject with a 400, so the push still lands', () => {
    const gate = buildPushPayload({
      ...input,
      gate: {
        passed: true,
        failOn: 'warning' as 'warn',
        threshold: 50.5,
        exitCode: 300,
      },
    }).gate;
    expect(gate).toEqual({ passed: true });
    const edges = buildPushPayload({
      ...input,
      gate: { passed: false, failOn: 'none', threshold: 100, exitCode: 255 },
    }).gate;
    expect(edges).toEqual({
      passed: false,
      failOn: 'none',
      threshold: 100,
      exitCode: 255,
    });
    const low = buildPushPayload({
      ...input,
      gate: { passed: true, failOn: 'warn', threshold: -1, exitCode: -1 },
    }).gate;
    expect(low).toEqual({ passed: true, failOn: 'warn' });
  });
});

describe('pushFindings — GitHub OIDC (local HTTP server)', () => {
  it('fetches a token for the push-URL audience right before the POST and sends it as a Bearer token', async () => {
    const { server, origin, captured } = await startServer({
      '/oidc': (_req, res) => json(res, 200, { value: JWT }),
      '/api/v1/findings': (_req, res) => json(res, 200, { ok: true }),
    });
    try {
      const result = await pushFindings({
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        auth: {
          kind: 'oidc',
          requestUrl: `${origin}/oidc?api-version=2.0`,
          requestToken: 'runtime-token',
        },
      });
      expect(result).toEqual({ ok: true, status: 200 });
      expect(captured.map((c) => c.method)).toEqual(['GET', 'POST']);

      const tokenReq = new URL(captured[0]!.url, origin);
      expect(tokenReq.searchParams.get('api-version')).toBe('2.0');
      expect(tokenReq.searchParams.get('audience')).toBe(origin);
      expect(captured[0]!.headers.authorization).toBe('bearer runtime-token');

      const ingest = captured[1]!;
      expect(ingest.headers.authorization).toBe(`Bearer ${JWT}`);
      expect(ingest.headers['x-api-key']).toBeUndefined();
      expect(JSON.parse(ingest.body).project).toBe('acme/widgets');
    } finally {
      await close(server);
    }
  });

  it('fetches a fresh token per push (the server treats jti as single-use)', async () => {
    let n = 0;
    const { server, origin, captured } = await startServer({
      '/oidc': (_req, res) => json(res, 200, { value: `${JWT}${++n}` }),
      '/api/v1/findings': (_req, res) => json(res, 200, {}),
    });
    try {
      const opts = {
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        auth: {
          kind: 'oidc' as const,
          requestUrl: `${origin}/oidc`,
          requestToken: 't',
        },
      };
      await pushFindings(opts);
      await pushFindings(opts);
      const auths = captured
        .filter((c) => c.method === 'POST')
        .map((c) => c.headers.authorization);
      expect(auths).toEqual([`Bearer ${JWT}1`, `Bearer ${JWT}2`]);
    } finally {
      await close(server);
    }
  });

  it('does not POST and never leaks the runtime token when the token request fails', async () => {
    const { server, origin, captured } = await startServer({
      '/oidc': (_req, res) => json(res, 500, { message: 'boom' }),
    });
    try {
      const result = await pushFindings({
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        auth: {
          kind: 'oidc',
          requestUrl: `${origin}/oidc`,
          requestToken: 'secret-runtime-token',
        },
      });
      expect(result.ok).toBe(false);
      expect(result.status).toBe(500);
      expect(result.error).toContain('GitHub OIDC token request failed');
      expect(result.error).not.toContain('secret-runtime-token');
      expect(captured.filter((c) => c.method === 'POST')).toHaveLength(0);
    } finally {
      await close(server);
    }
  });

  it('fails cleanly when the token response has no value or is not JSON', async () => {
    for (const reply of [{ count: 1 }, 'not json']) {
      const { server, origin, captured } = await startServer({
        '/oidc': (_req, res) => {
          res.writeHead(200);
          res.end(typeof reply === 'string' ? reply : JSON.stringify(reply));
        },
      });
      try {
        const result = await pushFindings({
          ...baseOpts,
          url: `${origin}/api/v1/findings`,
          auth: {
            kind: 'oidc',
            requestUrl: `${origin}/oidc`,
            requestToken: 't',
          },
        });
        expect(result.ok).toBe(false);
        expect(result.error).toBe(
          'GitHub OIDC token request failed: the response has no token',
        );
        expect(captured).toHaveLength(1);
      } finally {
        await close(server);
      }
    }
  });

  it('fails cleanly when the token endpoint is unreachable or the URL is invalid', async () => {
    const unreachable = await pushFindings({
      ...baseOpts,
      url: 'http://127.0.0.1:1/api/v1/findings',
      auth: {
        kind: 'oidc',
        requestUrl: 'http://127.0.0.1:1/oidc',
        requestToken: 't',
      },
    });
    expect(unreachable.ok).toBe(false);
    expect(unreachable.error).toContain('GitHub OIDC token request failed');

    const invalid = await pushFindings({
      ...baseOpts,
      url: 'http://127.0.0.1:1/api/v1/findings',
      auth: { kind: 'oidc', requestUrl: 'not a url', requestToken: 't' },
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toContain('GitHub OIDC token request failed');
  });

  it('returns the check-run URL from a 2xx response', async () => {
    const { server, origin } = await startServer({
      '/api/v1/findings': (_req, res) =>
        json(res, 201, {
          ok: true,
          checkRun: { url: 'https://github.com/acme/widgets/runs/1' },
        }),
    });
    try {
      const result = await pushFindings({
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        auth: { kind: 'api-key', apiKey: 'doc_x' },
      });
      expect(result).toEqual({
        ok: true,
        status: 201,
        checkRunUrl: 'https://github.com/acme/widgets/runs/1',
      });
    } finally {
      await close(server);
    }
  });

  it('ignores a 2xx body that is not JSON or has no string check-run URL', async () => {
    const bodies = [
      'plain text',
      '{"checkRun":{"url":5}}',
      '{"checkRun":null}',
    ];
    for (const body of bodies) {
      const { server, origin } = await startServer({
        '/api/v1/findings': (_req, res) => {
          res.writeHead(200);
          res.end(body);
        },
      });
      try {
        const result = await pushFindings({
          ...baseOpts,
          url: `${origin}/api/v1/findings`,
          apiKey: 'doc_x',
        });
        expect(result).toEqual({ ok: true, status: 200 });
      } finally {
        await close(server);
      }
    }
  });

  it('adds the server error code and an install hint to a 403 GitHub App error', async () => {
    const { server, origin } = await startServer({
      '/api/v1/findings': (_req, res) =>
        json(res, 403, {
          status: 403,
          message: 'The GitHub App is not installed on this repository',
          data: { code: 'github_app_not_installed' },
        }),
    });
    try {
      const result = await pushFindings({
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        apiKey: 'doc_x',
      });
      expect(result.ok).toBe(false);
      expect(result.status).toBe(403);
      expect(result.error).toContain('HTTP 403');
      expect(result.error).toContain('github_app_not_installed');
      expect(result.error).toContain(
        'The GitHub App is not installed on this repository',
      );
      expect(result.error).toContain(`${origin}/settings/integrations`);
      expect(result.ok ? undefined : result.code).toBe(
        'github_app_not_installed',
      );
    } finally {
      await close(server);
    }
  });

  it('reads data.code for every server error, and hints only for an unlinked or missing app', async () => {
    const cases: Array<[number, string, boolean]> = [
      [403, 'github_installation_not_linked', true],
      [403, 'linker_lacks_repo_access', true],
      [401, 'oidc_audience_mismatch', false],
      [403, 'project_mismatch', false],
    ];
    for (const [status, code, hint] of cases) {
      const { server, origin } = await startServer({
        '/api/v1/findings': (_req, res) =>
          json(res, status, { message: 'nope', data: { code } }),
      });
      try {
        const result = await pushFindings({
          ...baseOpts,
          url: `${origin}/api/v1/findings`,
          apiKey: 'doc_x',
        });
        expect(result.ok ? undefined : result.code).toBe(code);
        expect(result.error).toContain(`: nope (${code})`);
        expect(result.error?.includes('/settings/integrations')).toBe(hint);
      } finally {
        await close(server);
      }
    }
  });

  it('adds an actionable hint for each review-era error code', async () => {
    const cases: Array<[number, string, RegExp]> = [
      [
        403,
        'linker_lacks_repo_access',
        /GitHub account that connected the app cannot read this repository/,
      ],
      [403, 'auto_create_limit', /more than 25 projects .* today/],
      [409, 'project_conflict', /tracks a different GitHub repository/],
      [403, 'plan_limit_private_projects', /private-project limit/],
    ];
    for (const [status, code, hint] of cases) {
      const { server, origin } = await startServer({
        '/api/v1/findings': (_req, res) =>
          json(res, status, { message: 'denied', data: { code } }),
      });
      try {
        const result = await pushFindings({
          ...baseOpts,
          url: `${origin}/api/v1/findings`,
          apiKey: 'doc_x',
        });
        expect(result.status).toBe(status);
        expect(result.error).toContain(`: denied (${code}). `);
        expect(result.error).toMatch(hint);
      } finally {
        await close(server);
      }
    }
  });

  it('omits project from the body when none is given (OIDC derives it from the token)', async () => {
    const { server, origin, captured } = await startServer({
      '/api/v1/findings': (_req, res) => json(res, 200, {}),
    });
    try {
      const { project: _drop, ...noProject } = baseOpts;
      await pushFindings({
        ...noProject,
        url: `${origin}/api/v1/findings`,
        apiKey: 'doc_x',
      });
      expect('project' in JSON.parse(captured[0]!.body)).toBe(false);
    } finally {
      await close(server);
    }
  });

  it('adds the server message to a JSON error without a GitHub code', async () => {
    const { server, origin } = await startServer({
      '/api/v1/findings': (_req, res) =>
        json(res, 404, { message: 'Project not found' }),
    });
    try {
      const result = await pushFindings({
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        apiKey: 'doc_x',
      });
      expect(result.error).toBe('HTTP 404 Not Found: Project not found');
    } finally {
      await close(server);
    }
  });

  it('keeps the bare status line for a JSON error without a message', async () => {
    const { server, origin } = await startServer({
      '/api/v1/findings': (_req, res) => json(res, 500, { status: 500 }),
    });
    try {
      const result = await pushFindings({
        ...baseOpts,
        url: `${origin}/api/v1/findings`,
        apiKey: 'doc_x',
      });
      expect(result.error).toBe('HTTP 500 Internal Server Error');
    } finally {
      await close(server);
    }
  });

  it('never throws on an invalid push URL with an OIDC credential', async () => {
    const result = await pushFindings({
      ...baseOpts,
      url: 'not a url',
      auth: {
        kind: 'oidc',
        requestUrl: 'http://127.0.0.1:1/oidc',
        requestToken: 't',
      },
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('GitHub OIDC token request failed');
  });
});
