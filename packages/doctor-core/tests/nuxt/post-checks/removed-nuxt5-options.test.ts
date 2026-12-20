import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { checkRemovedNuxt5Options } from '../../../src/nuxt/post-checks/removed-nuxt5-options.js';
import { fixture, makeNuxtProject } from './helpers.js';

const NUXT5_CAPS = new Set(['nuxt:5', 'nuxt4', 'nuxt:4']);

describe('checkRemovedNuxt5Options', () => {
  it('returns [] when packageJsonPath is null', () => {
    expect(
      checkRemovedNuxt5Options(
        makeNuxtProject({ packageJsonPath: null, capabilities: NUXT5_CAPS }),
        null,
      ),
    ).toEqual([]);
  });

  it('returns [] without the nuxt:5 capability', () => {
    expect(
      checkRemovedNuxt5Options(
        makeNuxtProject({
          nuxtVersion: '4.7.1',
          capabilities: new Set(['nuxt:4']),
        }),
        { removedNuxt5Options: ['generate'] },
      ),
    ).toEqual([]);
  });

  it('returns [] for a clean Nuxt 5 project', async () => {
    const dir = await fixture({ 'nuxt.config.ts': 'export default {}' });
    expect(
      checkRemovedNuxt5Options(
        makeNuxtProject({
          rootDirectory: dir,
          nuxtVersion: '5.0.0-alpha.0',
          nuxtConfigPath: join(dir, 'nuxt.config.ts'),
          capabilities: NUXT5_CAPS,
        }),
        {},
      ),
    ).toEqual([]);
  });

  it('reports each removed config option with a tailored recommendation', () => {
    const issues = checkRemovedNuxt5Options(
      makeNuxtProject({
        nuxtVersion: '5.0.0-alpha.0',
        nuxtConfigPath: '/x/nuxt.config.ts',
        capabilities: NUXT5_CAPS,
      }),
      {
        removedNuxt5Options: [
          'generate',
          'app.rootId',
          'app.teleportId',
          'experimental.externalVue',
          'experimental.routeTypedFetch',
          "routeRules['/static/**'].experimentalNoScripts",
        ],
      },
    );
    expect(issues).toHaveLength(6);
    for (const issue of issues) {
      expect(issue.ruleId).toBe('nuxt-doctor/nitro/removed-nuxt5-options');
      expect(issue.severity).toBe('warn');
      expect(issue.file).toBe('/x/nuxt.config.ts');
      expect(issue.message).toContain('removed in Nuxt 5');
    }
    const byOption = (needle: string) =>
      issues.find((i) => i.message.includes(needle))!;
    expect(byOption('generate').recommendation).toContain('prerender.routes');
    expect(byOption('app.rootId').recommendation).toContain('rootAttrs');
    expect(byOption('app.teleportId').recommendation).toContain(
      'teleportAttrs',
    );
    expect(byOption('experimental.externalVue').recommendation).toContain(
      'Remove experimental.externalVue',
    );
    expect(byOption('routeTypedFetch').recommendation).toContain(
      'generated route types',
    );
    expect(byOption('experimentalNoScripts').recommendation).toContain(
      'noScripts',
    );
  });

  it('falls back to a generic recommendation for an unmapped option', () => {
    const issues = checkRemovedNuxt5Options(
      makeNuxtProject({
        nuxtVersion: '5.0.0-alpha.0',
        nuxtConfigPath: '/x/nuxt.config.ts',
        capabilities: NUXT5_CAPS,
      }),
      { removedNuxt5Options: ['experimental.somethingElse'] },
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.recommendation).toContain('Remove this option');
  });

  it('uses packageJsonPath when nuxtConfigPath is null', () => {
    const issues = checkRemovedNuxt5Options(
      makeNuxtProject({
        nuxtVersion: '5.0.0-alpha.0',
        nuxtConfigPath: null,
        capabilities: NUXT5_CAPS,
      }),
      { removedNuxt5Options: ['generate'] },
    );
    expect(issues[0]!.file).toBe('/x/package.json');
  });

  it('reports a leftover nuxt.schema file', async () => {
    const dir = await fixture({
      'nuxt.schema.ts': 'export default defineNuxtSchema({});',
    });
    const issues = checkRemovedNuxt5Options(
      makeNuxtProject({
        rootDirectory: dir,
        nuxtVersion: '5.0.0-alpha.0',
        capabilities: NUXT5_CAPS,
      }),
      null,
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.ruleId).toBe('nuxt-doctor/nitro/removed-nuxt5-options');
    expect(issues[0]!.file).toBe(join(dir, 'nuxt.schema.ts'));
    expect(issues[0]!.message).toContain('nuxt.schema');
  });

  it('reports a server/modules directory that still holds files', async () => {
    const dir = await fixture({
      'server/modules/analytics.ts': 'export default () => {};',
    });
    const issues = checkRemovedNuxt5Options(
      makeNuxtProject({
        rootDirectory: dir,
        nuxtVersion: '5.0.0-alpha.0',
        capabilities: NUXT5_CAPS,
      }),
      null,
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.file).toBe(join(dir, 'server/modules'));
    expect(issues[0]!.message).toContain('server/modules');
  });

  it('ignores an empty server/modules directory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-empty-modules-'));
    await mkdir(join(dir, 'server/modules'), { recursive: true });
    await writeFile(join(dir, 'package.json'), '{"name":"x"}');
    const issues = checkRemovedNuxt5Options(
      makeNuxtProject({
        rootDirectory: dir,
        nuxtVersion: '5.0.0-alpha.0',
        capabilities: NUXT5_CAPS,
      }),
      null,
    );
    expect(issues).toEqual([]);
  });
});
