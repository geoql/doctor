import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import { run } from '../src/cli.js';

const BIN = 'nuxt-doctor';
const OLD = [
  'jobs:',
  '  audit:',
  '    steps:',
  '      - uses: actions/checkout@v4',
  '      - uses: geoql/doctor-action@v1',
  '        with:',
  "          diff: 'true'",
  '',
].join('\n');

describe(`${BIN} ci upgrade`, () => {
  let stdout: string[];
  let stderr: string[];
  let dir: string;
  let originalExitCode: typeof process.exitCode;

  beforeEach(() => {
    stdout = [];
    stderr = [];
    dir = realpathSync(mkdtempSync(join(tmpdir(), `${BIN}-ci-up-`)));
    originalExitCode = process.exitCode;
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      stdout.push(String(chunk));
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      stderr.push(String(chunk));
      return true;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = originalExitCode;
    rmSync(dir, { recursive: true, force: true });
  });

  function workflow(content: string): string {
    const wf = join(dir, '.github', 'workflows');
    mkdirSync(wf, { recursive: true });
    writeFileSync(join(wf, 'doctor.yml'), content);
    return join(wf, 'doctor.yml');
  }

  it('prints the plan and writes nothing with --dry-run', async () => {
    const path = workflow(OLD);
    expect(await run(['node', BIN, 'ci', 'upgrade', dir, '--dry-run'])).toBe(0);
    const out = stdout.join('');
    expect(out).toContain(`[dry-run] ${BIN} ci upgrade: ${path} (3 changes)`);
    expect(out).toContain('line 5: doctor-action v1 → v2');
    expect(out).toContain('    + - uses: geoql/doctor-action@v2');
    expect(out).toContain("    - diff: 'true'");
    expect(readFileSync(path, 'utf8')).toBe(OLD);
  });

  it('rewrites the workflow, then reports it up to date', async () => {
    const path = workflow(OLD);
    expect(await run(['node', BIN, 'ci', 'upgrade', dir])).toBe(0);
    const content = readFileSync(path, 'utf8');
    expect(content).toContain('geoql/doctor-action@v2');
    expect(content).toContain('actions/checkout@v7');
    expect(content).toContain('scope: files');
    stdout.length = 0;
    expect(await run(['node', BIN, 'ci', 'upgrade', dir])).toBe(0);
    expect(stdout.join('')).toContain(`${path} is up to date`);
  });

  it('notes a pinned action and names a single change', async () => {
    const path = workflow(
      'uses: geoql/doctor-action@main\nuses: actions/checkout@v6\n',
    );
    expect(await run(['node', BIN, 'ci', 'upgrade', dir])).toBe(0);
    const out = stdout.join('');
    expect(out).toContain(
      `${path}: line 1: geoql/doctor-action is pinned to main; left as is`,
    );
    expect(out).toContain('(1 change)');
  });

  it('defaults to the current directory and prints removed lines', async () => {
    workflow('uses: geoql/doctor-action@v2\ndiff: false\n');
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      expect(await run(['node', BIN, 'ci', 'upgrade', '--dry-run'])).toBe(0);
    } finally {
      process.chdir(cwd);
    }
    const out = stdout.join('');
    expect(out).toContain('line 2: deprecated diff input removed');
    expect(out).toContain('    - diff: false');
    expect(out).not.toContain('    + ');
  });

  it('exits 1 when no doctor workflow is installed', async () => {
    expect(await run(['node', BIN, 'ci', 'upgrade', dir])).toBe(1);
    expect(stderr.join('')).toContain(`Run \`${BIN} ci install\` first.`);
  });

  it('names upgrade in the unknown-action error', async () => {
    expect(await run(['node', BIN, 'ci', 'frob', dir])).toBe(2);
    expect(stderr.join('')).toContain('(expected: install | upgrade)');
  });
});
