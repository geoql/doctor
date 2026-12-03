import {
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
const VHTML = 'vue-doctor/security/no-v-html';

describe(`${BIN} rules category / ignore-tag / list --configured`, () => {
  let stdout: string[];
  let stderr: string[];
  let originalExitCode: typeof process.exitCode;
  let tmp: string;

  beforeEach(() => {
    stdout = [];
    stderr = [];
    originalExitCode = process.exitCode;
    tmp = realpathSync(mkdtempSync(join(tmpdir(), `${BIN}-rules-`)));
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
    rmSync(tmp, { recursive: true, force: true });
  });

  const out = () => stdout.join('');
  const config = () =>
    JSON.parse(readFileSync(join(tmp, 'doctor.config.json'), 'utf8'));

  it('rules category sets every rule of the category', async () => {
    expect(
      await run([
        'node',
        BIN,
        'rules',
        'category',
        'security',
        'off',
        '--dir',
        tmp,
      ]),
    ).toBe(0);
    expect(out()).toMatch(
      /rules category: \d+ 'security' rules = off \(created /,
    );
    expect(config().rules[VHTML]).toBe('off');
  });

  it('rules ignore-tag / unignore-tag edit ignore.tags', async () => {
    expect(
      await run(['node', BIN, 'rules', 'ignore-tag', 'design', '--dir', tmp]),
    ).toBe(0);
    expect(out()).toContain('ignore.tags = [design]');
    expect(config().ignore).toEqual({ tags: ['design'] });
    expect(
      await run(['node', BIN, 'rules', 'unignore-tag', 'design', '--dir', tmp]),
    ).toBe(0);
    expect(config().ignore).toEqual({ tags: [] });
  });

  it('validates arity, category and tag', async () => {
    expect(await run(['node', BIN, 'rules', 'category', 'security'])).toBe(2);
    expect(stderr.join('')).toContain(
      'usage: rules category <category> <off|info|warn|error>',
    );
    expect(await run(['node', BIN, 'rules', 'ignore-tag'])).toBe(2);
    expect(stderr.join('')).toContain('usage: rules ignore-tag <tag>');
    expect(
      await run([
        'node',
        BIN,
        'rules',
        'category',
        'nope',
        'off',
        '--dir',
        tmp,
      ]),
    ).toBe(2);
    expect(stderr.join('')).toContain("unknown category 'nope'");
    expect(
      await run(['node', BIN, 'rules', 'ignore-tag', 'nope', '--dir', tmp]),
    ).toBe(2);
    expect(stderr.join('')).toContain("unknown tag 'nope'");
  });

  it('rules list --configured shows effective levels (text)', async () => {
    writeFileSync(
      join(tmp, 'doctor.config.json'),
      JSON.stringify({ rules: { [VHTML]: 'off' } }),
    );
    expect(
      await run([
        'node',
        BIN,
        'rules',
        'list',
        '--configured',
        '--category',
        'security',
        '--dir',
        tmp,
      ]),
    ).toBe(0);
    expect(out()).toContain('as configured (preset: recommended; config: ');
    expect(out()).toMatch(
      new RegExp(
        `${VHTML.replaceAll('/', '\\/')}\\s+off\\s+\\(preset: error\\)`,
      ),
    );
  });

  it('rules --configured --json carries each rule state', async () => {
    expect(
      await run(['node', BIN, 'rules', '--configured', '--json', '--dir', tmp]),
    ).toBe(0);
    const payload = JSON.parse(out());
    expect(payload.preset).toBe('recommended');
    expect(payload.configFile).toBeNull();
    const vhtml = payload.rules.find((r: { id: string }) => r.id === VHTML);
    expect(vhtml.configured).toEqual({
      level: 'error',
      presetLevel: 'error',
      changed: false,
    });
    stdout.length = 0;
    await run([
      'node',
      BIN,
      'rules',
      '--configured',
      '--json-compact',
      '--tag',
      'design',
      '--dir',
      tmp,
    ]);
    expect(out()).not.toContain('\n');
  });

  it('rules list --configured handles no match and a bad filter or config', async () => {
    expect(
      await run([
        'node',
        BIN,
        'rules',
        '--configured',
        '--category',
        'nitro',
        '--source',
        'eslint-plugin-vue',
        '--dir',
        tmp,
      ]),
    ).toBe(0);
    expect(out()).toContain('No rules matched.');
    expect(
      await run(['node', BIN, 'rules', '--configured', '--tag', 'nope']),
    ).toBe(2);
    writeFileSync(join(tmp, 'doctor.config.json'), '{"threshold": 500}');
    expect(
      await run(['node', BIN, 'rules', '--configured', '--dir', tmp]),
    ).toBe(2);
    expect(stderr.join('')).toContain(`${BIN} rules: `);
  });

  it('rules --configured names one rule and the built-in defaults', async () => {
    expect(
      await run([
        'node',
        BIN,
        'rules',
        '--configured',
        '--category',
        'sfc',
        '--source',
        'doctor',
        '--dir',
        tmp,
      ]),
    ).toBe(0);
    expect(out()).toContain(
      '1 rule as configured (preset: recommended; config: built-in defaults)',
    );
  });

  it('list-rules --category accepts every registered category', async () => {
    expect(
      await run(['node', BIN, 'list-rules', '--category', 'security']),
    ).toBe(0);
    expect(out()).toContain(VHTML);
  });
});
