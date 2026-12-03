import {
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { loadConfiguredRules } from '../../src/config/configured-rules.js';
import {
  setCategoryLevel,
  setTagIgnored,
  upsertIgnoredTagInSource,
} from '../../src/config/edit-rule.js';
import { loadDoctorConfig } from '../../src/config/load.js';

const VHTML = 'vue-doctor/security/no-v-html';

function dir(): string {
  return realpathSync(mkdtempSync(join(tmpdir(), 'doctor-edit-groups-')));
}

describe('upsertIgnoredTagInSource', () => {
  it('adds to and removes from an existing tags array', () => {
    const src = `export default defineConfig({\n  ignore: { files: ['x/**'], tags: ["design"] },\n});\n`;
    expect(upsertIgnoredTagInSource(src, 'ai-slop', true)).toContain(
      `tags: ['design', 'ai-slop']`,
    );
    expect(upsertIgnoredTagInSource(src, 'design', true)).toContain(
      `tags: ['design']`,
    );
    expect(upsertIgnoredTagInSource(src, 'design', false)).toContain(
      'tags: []',
    );
  });

  it('inserts tags into an ignore block, or a new ignore block', () => {
    expect(
      upsertIgnoredTagInSource(
        `export default {\n  ignore: {\n    files: [],\n  },\n};\n`,
        'design',
        true,
      ),
    ).toContain(`ignore: {\n    tags: ['design'],\n    files: [],`);
    expect(
      upsertIgnoredTagInSource(
        `export default defineConfig({});\n`,
        'design',
        true,
      ),
    ).toContain(`ignore: {\n    tags: ['design'],\n  },`);
  });

  it('leaves the source alone when unignoring an absent tag, null on unknown shapes', () => {
    const src = `export default defineConfig({});\n`;
    expect(upsertIgnoredTagInSource(src, 'design', false)).toBe(src);
    expect(
      upsertIgnoredTagInSource('module.exports = cfg;\n', 'design', true),
    ).toBeNull();
  });
});

describe('setTagIgnored', () => {
  it('edits package.json#doctor and reports the tags', async () => {
    const d = dir();
    writeFileSync(
      join(d, 'package.json'),
      JSON.stringify({ name: 'x', doctor: {} }),
    );
    const added = await setTagIgnored({ dir: d, tag: 'design', ignored: true });
    expect(added.tags).toEqual(['design']);
    expect(
      JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')).doctor,
    ).toEqual({
      ignore: { tags: ['design'] },
    });
    expect(
      (await loadDoctorConfig(d)).rules[`vue-doctor/design/no-gradient-text`],
    ).toBeUndefined();
  });

  it('keeps a JSON config untouched when the tag is not ignored', async () => {
    const d = dir();
    writeFileSync(join(d, 'doctor.config.json'), '{"preset":"strict"}');
    const result = await setTagIgnored({
      dir: d,
      tag: 'design',
      ignored: false,
      dryRun: true,
    });
    expect(JSON.parse(result.content)).toEqual({ preset: 'strict' });
    expect(result.tags).toEqual([]);
  });

  it('reads the resulting tags back from a TS config, and fails on shapes it cannot edit', async () => {
    const d = dir();
    writeFileSync(
      join(d, 'doctor.config.ts'),
      `export default defineConfig({});\n`,
    );
    expect(
      (await setTagIgnored({ dir: d, tag: 'design', ignored: true })).tags,
    ).toEqual(['design']);
    expect(
      (await setTagIgnored({ dir: d, tag: 'design', ignored: false })).tags,
    ).toEqual([]);
    const other = dir();
    writeFileSync(
      join(other, 'doctor.config.ts'),
      `const c = {};\nexport default c;\n`,
    );
    await expect(
      setTagIgnored({ dir: other, tag: 'design', ignored: true }),
    ).rejects.toThrow("add `ignore: { tags: ['design'] }` to it by hand");
    await expect(
      setTagIgnored({ dir: other, tag: 'design', ignored: false }),
    ).resolves.toMatchObject({ tags: [] });
  });
});

describe('setCategoryLevel', () => {
  it('writes every rule of the category into a TS config', async () => {
    const d = dir();
    writeFileSync(
      join(d, 'doctor.config.ts'),
      `export default defineConfig({});\n`,
    );
    const result = await setCategoryLevel({
      dir: d,
      category: 'security',
      level: 'warn',
    });
    expect(result.ruleIds).toContain(VHTML);
    for (const id of result.ruleIds)
      expect(result.content).toContain(`'${id}': 'warn'`);
  });

  it('rejects an unknown level and a TS shape it cannot edit', async () => {
    const d = dir();
    await expect(
      setCategoryLevel({ dir: d, category: 'security', level: 'loud' }),
    ).rejects.toThrow("invalid level 'loud'");
    writeFileSync(
      join(d, 'doctor.config.ts'),
      `const c = {};\nexport default c;\n`,
    );
    await expect(
      setCategoryLevel({ dir: d, category: 'security', level: 'off' }),
    ).rejects.toThrow('set the');
  });
});

describe('loadConfiguredRules', () => {
  it('reports the effective level next to the preset level', async () => {
    const d = dir();
    writeFileSync(
      join(d, 'doctor.config.json'),
      JSON.stringify({
        rules: { [VHTML]: 'warn' },
        ignore: { tags: ['design'] },
      }),
    );
    const states = await loadConfiguredRules(d);
    expect(states.preset).toBe('recommended');
    expect(states.configFile).toBe(join(d, 'doctor.config.json'));
    expect(states.rules.get(VHTML)).toEqual({
      level: 'warn',
      presetLevel: 'error',
      changed: true,
    });
    expect(states.rules.get('vue-doctor/design/no-gradient-text')?.level).toBe(
      'off',
    );
    const bare = await loadConfiguredRules(dir());
    expect(bare.configFile).toBeUndefined();
  });
});

describe('group edits on a JSON config', () => {
  it('sets a category, ignores and unignores a tag', async () => {
    const d = dir();
    const category = await setCategoryLevel({
      dir: d,
      category: 'security',
      level: 'info',
    });
    expect(category.created).toBe(true);
    expect(JSON.parse(category.content).rules[VHTML]).toBe('info');
    await setTagIgnored({ dir: d, tag: 'design', ignored: true });
    await setTagIgnored({ dir: d, tag: 'ai-slop', ignored: true });
    const removed = await setTagIgnored({
      dir: d,
      tag: 'design',
      ignored: false,
    });
    expect(removed.tags).toEqual(['ai-slop']);
  });

  it('rejects an unknown category or tag', async () => {
    const d = dir();
    await expect(
      setCategoryLevel({ dir: d, category: 'nope', level: 'off' }),
    ).rejects.toThrow(/unknown category 'nope' \(expected: .*security/);
    await expect(
      setTagIgnored({ dir: d, tag: 'nope', ignored: true }),
    ).rejects.toThrow(/unknown tag 'nope' \(expected: .*design/);
  });
});
