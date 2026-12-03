import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

vi.mock('../../src/config/retired-rules-map.js', () => ({
  RETIRED_RULE_IDS: {
    'vue-doctor/old/renamed': 'vue-doctor/security/no-eval-like',
    'vue-doctor/old/removed': null,
    'vue-doctor/old/once': null,
    'vue-doctor/old/edit': 'vue-doctor/security/no-eval-like',
  },
}));

const { loadDoctorConfig } = await import('../../src/config/load.js');
const { validateConfig } = await import('../../src/config/validate.js');
const { setRuleLevel } = await import('../../src/config/edit-rule.js');
const { isRetiredRuleId, retiredRuleMessage, stripRetiredRuleIds } =
  await import('../../src/config/retired-rules.js');

async function projectWith(config: unknown): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-retired-'));
  await writeFile(join(dir, 'doctor.config.json'), JSON.stringify(config));
  return dir;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('retired rule ids', () => {
  it('validates a config that names a retired id', () => {
    expect(() =>
      validateConfig({ rules: { 'vue-doctor/old/removed': 'off' } }),
    ).not.toThrow();
  });

  it('keeps rejecting unknown ids that were never retired', () => {
    expect(() =>
      validateConfig({ rules: { 'vue-doctor/never/existed': 'off' } }),
    ).toThrow('unknown rule id');
  });

  it('loads, ignores and warns about every retired reference', async () => {
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const dir = await projectWith({
      rules: {
        'vue-doctor/old/renamed': 'error',
        'vue-doctor/security/no-eval-like': 'warn',
      },
      ignore: {
        rules: ['vue-doctor/old/removed', 'vue-doctor/security/no-eval-like'],
        overrides: [{ files: ['a/**'], rules: ['vue-doctor/old/removed'] }],
      },
      surfaces: {
        score: { excludeRules: ['vue-doctor/old/removed'] },
        cli: { includeRules: ['vue-doctor/old/renamed'] },
      },
    });
    const config = await loadDoctorConfig(dir);
    expect(config.rules['vue-doctor/old/renamed']).toBeUndefined();
    expect(config.rules['vue-doctor/security/no-eval-like']).toBe('warn');
    expect(config.ignore).toEqual({
      rules: ['vue-doctor/security/no-eval-like'],
      overrides: [{ files: ['a/**'], rules: [] }],
    });
    expect(config.surfaces).toEqual({
      score: { excludeRules: [] },
      cli: { includeRules: [] },
    });
    const text = write.mock.calls.map((c) => String(c[0])).join('');
    expect(text).toContain(
      "rule 'vue-doctor/old/renamed' was renamed to 'vue-doctor/security/no-eval-like'",
    );
    expect(text).toContain("rule 'vue-doctor/old/removed' was retired");
    expect(text.match(/old\/removed/g)).toHaveLength(1);
  });

  it('warns only once per id per process', async () => {
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const dir = await projectWith({ rules: { 'vue-doctor/old/once': 'off' } });
    await loadDoctorConfig(dir);
    await loadDoctorConfig(dir);
    const text = write.mock.calls.map((c) => String(c[0])).join('');
    expect(text.match(/old\/once/g)).toHaveLength(1);
  });

  it('leaves a config without retired ids untouched', () => {
    const raw = {
      rules: { 'vue-doctor/security/no-eval-like': 'off' as const },
    };
    expect(stripRetiredRuleIds(raw)).toBe(raw);
    expect(stripRetiredRuleIds({})).toEqual({});
  });

  it('names the replacement when `rules set` gets a retired id', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-retired-edit-'));
    await expect(
      setRuleLevel({ dir, ruleId: 'vue-doctor/old/edit', level: 'off' }),
    ).rejects.toThrow(
      "rule 'vue-doctor/old/edit' was renamed to 'vue-doctor/security/no-eval-like'",
    );
  });

  it('strips partial configs without touching absent sections', () => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(
      stripRetiredRuleIds({
        ignore: {
          files: ['x/**'],
          overrides: [
            { files: ['a/**'] },
            { files: ['b/**'], rules: ['vue-doctor/old/removed'] },
          ],
        },
        surfaces: { ciGate: { includeTags: ['design'] } },
      }),
    ).toEqual({
      ignore: {
        files: ['x/**'],
        overrides: [{ files: ['a/**'] }, { files: ['b/**'], rules: [] }],
      },
      surfaces: { ciGate: { includeTags: ['design'] } },
    });
    expect(
      stripRetiredRuleIds({ ignore: { rules: ['vue-doctor/old/removed'] } }),
    ).toEqual({ ignore: { rules: [] } });
  });

  it('exposes lookup helpers', () => {
    expect(isRetiredRuleId('vue-doctor/old/removed')).toBe(true);
    expect(isRetiredRuleId('vue-doctor/security/no-eval-like')).toBe(false);
    expect(isRetiredRuleId('toString')).toBe(false);
    expect(retiredRuleMessage('vue-doctor/old/removed')).toBe(
      "rule 'vue-doctor/old/removed' was retired",
    );
  });
});
