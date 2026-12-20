import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { detectProject } from '../src/detect-project.js';

async function tmp(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'geoql-doctor-detect-'));
}

async function scaffold(files: Record<string, string>): Promise<string> {
  const dir = await tmp();
  for (const [name, content] of Object.entries(files)) {
    const target = join(dir, name);
    await mkdir(join(target, '..'), { recursive: true });
    await writeFile(target, content);
  }
  return dir;
}

function caps(set: ReadonlySet<string>): string[] {
  return [...set].sort();
}

describe('detectProject', () => {
  it('detects a minimal Vue 3.4 project with typescript via tsconfig', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { vue: '^3.4.0' } }),
      'tsconfig.json': '{}',
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('vue');
    expect(info.rootDirectory).toBe(dir);
    expect(info.packageJsonPath).toBe(join(dir, 'package.json'));
    expect(info.vueVersion).toBe('3.4.0');
    expect(info.nuxtVersion).toBeNull();
    expect(info.typescriptVersion).toBeNull();
    expect(info.nuxtCompatibilityVersion).toBeNull();
    expect(info.hasPinia).toBe(false);
    expect(info.hasVueRouter).toBe(false);
    expect(caps(info.capabilities)).toEqual(['typescript', 'vue:3', 'vue:3.4']);
  });

  it('detects a Vue 3.5 project with unplugin auto-imports, pinia and router', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({
        dependencies: {
          vue: '^3.5.0',
          'unplugin-auto-import': '^0.18.0',
          'unplugin-vue-components': '^0.27.0',
          pinia: '^2.2.0',
          'vue-router': '^4.4.0',
        },
      }),
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('vue');
    expect(info.hasAutoImports).toBe(true);
    expect(info.hasComponentsAutoImport).toBe(true);
    expect(info.hasPinia).toBe(true);
    expect(info.hasVueRouter).toBe(true);
    expect(caps(info.capabilities)).toEqual([
      'auto-imports:vue',
      'components:auto',
      'pinia',
      'vue-router',
      'vue:3',
      'vue:3.4',
      'vue:3.5',
    ]);
  });

  it('detects a Nuxt 4 project deployed to Cloudflare Pages', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({
        dependencies: {
          nuxt: '^4.0.0',
          pinia: '^2.2.0',
          'vue-router': '^4.4.0',
        },
      }),
      'nuxt.config.ts': `export default defineNuxtConfig({
        compatibilityVersion: 4,
        nitro: { preset: 'cloudflare-pages' },
      });`,
      'wrangler.toml': 'name = "app"\n',
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('nuxt');
    expect(info.nuxtVersion).toBe('4.0.0');
    expect(info.nuxtCompatibilityVersion).toBe(4);
    expect(info.nitroPreset).toBe('cloudflare-pages');
    expect(info.hasVueRouter).toBe(false);
    expect(info.nuxtConfigPath).toBe(join(dir, 'nuxt.config.ts'));
    expect(info.hasWranglerConfig).toBe(true);
    expect(caps(info.capabilities)).toEqual([
      'auto-imports:vue',
      'cf-pages:enabled',
      'components:auto',
      'nuxt-config',
      'nuxt4',
      'nuxt:4',
      'pinia',
      'wrangler',
    ]);
  });

  it('detects a Nuxt 4.4 project on a node server', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ devDependencies: { nuxt: '^4.4.0' } }),
      'nuxt.config.ts': `export default defineNuxtConfig({ nitro: { preset: 'node-server' } });`,
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('nuxt');
    expect(info.nitroPreset).toBe('node-server');
    expect(info.nuxtCompatibilityVersion).toBe(4);
    expect(caps(info.capabilities)).toEqual([
      'auto-imports:vue',
      'components:auto',
      'nitro:node-server',
      'nuxt-config',
      'nuxt4',
      'nuxt:4',
      'nuxt:4.4',
    ]);
  });

  it('honors compatibilityVersion 4 even when nuxt is declared as v3', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^3.13.0' } }),
      'nuxt.config.ts': `export default defineNuxtConfig({ compatibilityVersion: 4 });`,
    });
    const info = await detectProject(dir);
    expect(info.nuxtVersion).toBe('3.13.0');
    expect(info.nuxtCompatibilityVersion).toBe(4);
    expect(info.capabilities.has('nuxt:4')).toBe(true);
    expect(info.capabilities.has('nuxt:4.4')).toBe(false);
    expect(info.capabilities.has('nuxt4')).toBe(false);
  });

  it('reports compatibilityVersion 3 from the nuxt config', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^3.13.0' } }),
      'nuxt.config.ts': `export default defineNuxtConfig({ compatibilityVersion: 3 });`,
    });
    const info = await detectProject(dir);
    expect(info.nuxtCompatibilityVersion).toBe(3);
    expect(info.capabilities.has('nuxt:4')).toBe(false);
  });

  it('treats a Nuxt 3 project without a config as compatibility null', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^3.13.0' } }),
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('nuxt');
    expect(info.nuxtVersion).toBe('3.13.0');
    expect(info.nuxtCompatibilityVersion).toBeNull();
    expect(info.nitroPreset).toBeNull();
    expect(info.capabilities.has('nuxt:4')).toBe(false);
    expect(caps(info.capabilities)).toEqual([
      'auto-imports:vue',
      'components:auto',
    ]);
  });

  it('disables auto-imports for Nuxt when imports.autoImport is false', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'nuxt.config.ts': `export default defineNuxtConfig({ imports: { autoImport: false } });`,
    });
    const info = await detectProject(dir);
    expect(info.hasAutoImports).toBe(false);
    expect(info.capabilities.has('auto-imports:vue')).toBe(false);
    expect(info.capabilities.has('components:auto')).toBe(true);
  });

  it('detects cloudflare pages from wrangler.jsonc in a plain Vue project', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { vue: '^3.5.0' } }),
      'wrangler.jsonc': '{}',
    });
    const info = await detectProject(dir);
    expect(info.capabilities.has('cf-pages:enabled')).toBe(true);
    expect(info.hasWranglerConfig).toBe(true);
    expect(info.capabilities.has('wrangler')).toBe(true);
    expect(info.nuxtConfigPath).toBeNull();
    expect(info.hasAppDir).toBe(false);
  });

  it('detects cloudflare pages from the nitro preset without wrangler files', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'nuxt.config.ts': `export default defineNuxtConfig({ nitro: { preset: 'cloudflare-pages' } });`,
    });
    const info = await detectProject(dir);
    expect(info.nitroPreset).toBe('cloudflare-pages');
    expect(info.capabilities.has('cf-pages:enabled')).toBe(true);
  });

  it('emits a typescript:6 capability for a TypeScript 6 dependency', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({
        dependencies: { vue: '^3.5.0' },
        devDependencies: { typescript: '^6.0.3' },
      }),
    });
    const info = await detectProject(dir);
    expect(info.typescriptVersion).toBe('6.0.3');
    expect(info.capabilities.has('typescript')).toBe(true);
    expect(info.capabilities.has('typescript:6')).toBe(true);
  });

  it('omits typescript:6 for a TypeScript 5 dependency', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({
        dependencies: { vue: '^3.5.0' },
        devDependencies: { typescript: '^5.4.0' },
      }),
    });
    const info = await detectProject(dir);
    expect(info.typescriptVersion).toBe('5.4.0');
    expect(info.capabilities.has('typescript')).toBe(true);
    expect(info.capabilities.has('typescript:6')).toBe(false);
  });

  it('detects a pnpm monorepo and keeps the nested app as the root directory', async () => {
    const repo = await tmp();
    await writeFile(
      join(repo, 'pnpm-workspace.yaml'),
      'packages:\n  - apps/*\n',
    );
    const web = join(repo, 'apps', 'web');
    await mkdir(web, { recursive: true });
    await writeFile(
      join(web, 'package.json'),
      JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
    );
    const info = await detectProject(web);
    expect(info.rootDirectory).toBe(web);
    expect(info.monorepoKind).toBe('pnpm');
    expect(info.capabilities.has('monorepo:pnpm')).toBe(true);
  });

  it('emits monorepo:yarn and monorepo:npm tokens by kind', async () => {
    const yarnRepo = await tmp();
    await writeFile(
      join(yarnRepo, 'package.json'),
      JSON.stringify({ workspaces: ['p/*'], dependencies: { vue: '^3.5.0' } }),
    );
    await writeFile(join(yarnRepo, 'yarn.lock'), '');
    const yarnInfo = await detectProject(yarnRepo);
    expect(yarnInfo.monorepoKind).toBe('yarn');
    expect(yarnInfo.capabilities.has('monorepo:yarn')).toBe(true);

    const npmRepo = await tmp();
    await writeFile(
      join(npmRepo, 'package.json'),
      JSON.stringify({ workspaces: ['p/*'], dependencies: { vue: '^3.5.0' } }),
    );
    await writeFile(join(npmRepo, 'package-lock.json'), '{}');
    const npmInfo = await detectProject(npmRepo);
    expect(npmInfo.monorepoKind).toBe('npm');
    expect(npmInfo.capabilities.has('monorepo:npm')).toBe(true);
  });

  it('sets monorepoKind turbo without emitting a monorepo capability', async () => {
    const repo = await tmp();
    await writeFile(join(repo, 'turbo.json'), '{}');
    await writeFile(
      join(repo, 'package.json'),
      JSON.stringify({ dependencies: { vue: '^3.5.0' } }),
    );
    const info = await detectProject(repo);
    expect(info.monorepoKind).toBe('turbo');
    expect([...info.capabilities].some((c) => c.startsWith('monorepo:'))).toBe(
      false,
    );
  });

  it('returns an unknown framework with no capabilities for a non-Vue project', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { express: '^4.19.0' } }),
      'tsconfig.json': '{}',
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('unknown');
    expect(info.packageJsonPath).toBe(join(dir, 'package.json'));
    expect(caps(info.capabilities)).toEqual([]);
  });

  it('returns best-effort info with a null packageJsonPath when no package.json exists', async () => {
    const dir = await tmp();
    const info = await detectProject(dir);
    expect(info.framework).toBe('unknown');
    expect(info.packageJsonPath).toBeNull();
    expect(info.vueVersion).toBeNull();
    expect(caps(info.capabilities)).toEqual([]);
  });

  it('skips version-pinned vue capabilities when the range is uncoercible', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { vue: 'workspace:*' } }),
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('vue');
    expect(info.vueVersion).toBeNull();
    expect(caps(info.capabilities)).toEqual([]);
  });

  it('emits vue:3 but not vue:3.4 for an early Vue 3.3 project', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { vue: '^3.3.0' } }),
      'tsconfig.json': '{}',
    });
    const info = await detectProject(dir);
    expect(info.typescriptVersion).toBeNull();
    expect(info.capabilities.has('typescript')).toBe(true);
    expect(info.capabilities.has('vue:3')).toBe(true);
    expect(info.capabilities.has('vue:3.4')).toBe(false);
  });

  it('emits no vue capabilities for a Vue 2 project', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { vue: '^2.7.0' } }),
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('vue');
    expect(info.vueVersion).toBe('2.7.0');
    expect(caps(info.capabilities)).toEqual([]);
  });

  it('reports null/false structure fields for a bare project', async () => {
    const dir = await tmp();
    const info = await detectProject(dir);
    expect(info.nuxtConfigPath).toBeNull();
    expect(info.hasAppDir).toBe(false);
    expect(info.appDirPath).toBeNull();
    expect(info.hasServerDir).toBe(false);
    expect(info.hasPagesDir).toBe(false);
    expect(info.hasWranglerConfig).toBe(false);
  });

  it('resolves a .js nuxt config path and emits the nuxt-config capability', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'nuxt.config.js': `export default defineNuxtConfig({});`,
    });
    const info = await detectProject(dir);
    expect(info.nuxtConfigPath).toBe(join(dir, 'nuxt.config.js'));
    expect(info.capabilities.has('nuxt-config')).toBe(true);
  });

  it('detects the Nuxt 4 app directory and its capability', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'app/app.vue': '<template><div /></template>',
    });
    const info = await detectProject(dir);
    expect(info.hasAppDir).toBe(true);
    expect(info.appDirPath).toBe(join(dir, 'app'));
    expect(info.capabilities.has('app-dir')).toBe(true);
  });

  it('detects the server directory and its capability', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'server/api/ping.ts': 'export default defineEventHandler(() => "ok");',
    });
    const info = await detectProject(dir);
    expect(info.hasServerDir).toBe(true);
    expect(info.capabilities.has('server-dir')).toBe(true);
  });

  it('detects a Nuxt 4 app/pages directory as a pages directory', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'app/pages/index.vue': '<template><div /></template>',
    });
    const info = await detectProject(dir);
    expect(info.hasAppDir).toBe(true);
    expect(info.hasPagesDir).toBe(true);
    expect(info.capabilities.has('pages-dir')).toBe(true);
  });

  it('detects a flat pages directory as a pages directory', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
      'pages/index.vue': '<template><div /></template>',
    });
    const info = await detectProject(dir);
    expect(info.hasAppDir).toBe(false);
    expect(info.hasPagesDir).toBe(true);
    expect(info.capabilities.has('pages-dir')).toBe(true);
  });

  it('emits the nuxt4 capability when the nuxt major is 4 or newer', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.0.0' } }),
    });
    const info = await detectProject(dir);
    expect(info.capabilities.has('nuxt4')).toBe(true);
  });

  it('omits structure capabilities for a non-framework project even when the dirs exist', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { express: '^4.19.0' } }),
      'app/index.ts': 'export const x = 1;',
      'server/index.ts': 'export const y = 2;',
      'pages/index.vue': '<template><div /></template>',
      'wrangler.toml': 'name = "app"\n',
      'nuxt.config.ts': 'export default {};',
    });
    const info = await detectProject(dir);
    expect(info.framework).toBe('unknown');
    expect(info.hasAppDir).toBe(true);
    expect(info.hasServerDir).toBe(true);
    expect(info.hasPagesDir).toBe(true);
    expect(info.hasWranglerConfig).toBe(true);
    expect(info.nuxtConfigPath).toBe(join(dir, 'nuxt.config.ts'));
    expect(caps(info.capabilities)).toEqual([]);
  });
});

describe('detectProject — Nuxt 5', () => {
  async function nuxt5(files: Record<string, string>): Promise<string> {
    return scaffold({
      'node_modules/nuxt/package.json': JSON.stringify({
        name: 'nuxt',
        version: '5.0.0-alpha.0',
      }),
      ...files,
    });
  }

  it('detects Nuxt 5 alpha and Nitro v3 when nitropack is not declared', async () => {
    const dir = await nuxt5({
      'package.json': JSON.stringify({
        dependencies: {
          nuxt: '5.0.0-alpha.0',
          vue: '^3.5.48',
          nitro: '3.0.261211-rc',
        },
      }),
    });
    const info = await detectProject(dir);
    expect(info.nuxtVersion).toBe('5.0.0-alpha.0');
    expect(info.nuxtCompatibilityVersion).toBe(4);
    expect(info.capabilities.has('nuxt:5')).toBe(true);
    expect(info.capabilities.has('nitro:3')).toBe(true);
    expect(info.capabilities.has('nitro:2')).toBe(false);
    expect(info.capabilities.has('auto-imports:nitro')).toBe(false);
    expect(info.capabilities.has('nitro-legacy')).toBe(false);
    expect(info.capabilities.has('nuxt:4')).toBe(true);
    expect(info.capabilities.has('nuxt4')).toBe(true);
  });

  it('detects the Nitro v2 builder when nitropack is declared on Nuxt 5', async () => {
    const dir = await nuxt5({
      'package.json': JSON.stringify({
        dependencies: {
          nuxt: '5.0.0-alpha.0',
          nitropack: '2.14.0',
          '@nuxt/nitropack-server': '5.0.0-alpha.0',
        },
      }),
    });
    const info = await detectProject(dir);
    expect(info.capabilities.has('nitro:2')).toBe(true);
    expect(info.capabilities.has('nitro:3')).toBe(false);
  });

  it('emits auto-imports:nitro when experimental.nitroAutoImports is set', async () => {
    const dir = await nuxt5({
      'package.json': JSON.stringify({
        dependencies: { nuxt: '5.0.0-alpha.0' },
      }),
      'nuxt.config.ts': `export default defineNuxtConfig({ experimental: { nitroAutoImports: true } });`,
    });
    const info = await detectProject(dir);
    expect(info.capabilities.has('auto-imports:nitro')).toBe(true);
    expect(info.capabilities.has('nitro-legacy')).toBe(false);
    expect(info.capabilities.has('nitro:3')).toBe(true);
  });

  it('emits auto-imports:nitro and nitro-legacy when nitroLegacy is enabled', async () => {
    const dir = await nuxt5({
      'package.json': JSON.stringify({
        dependencies: { nuxt: '5.0.0-alpha.0' },
      }),
      'nuxt.config.ts': `export default defineNuxtConfig({ nitroLegacy: true });`,
    });
    const info = await detectProject(dir);
    expect(info.capabilities.has('auto-imports:nitro')).toBe(true);
    expect(info.capabilities.has('nitro-legacy')).toBe(true);
  });

  it('does not emit Nuxt 5 capabilities for a Nuxt 4 project', async () => {
    const dir = await scaffold({
      'package.json': JSON.stringify({ dependencies: { nuxt: '^4.7.1' } }),
    });
    const info = await detectProject(dir);
    expect(info.capabilities.has('nuxt:5')).toBe(false);
    expect(info.capabilities.has('nitro:3')).toBe(false);
    expect(info.capabilities.has('nitro:2')).toBe(false);
    expect(info.capabilities.has('auto-imports:nitro')).toBe(false);
    expect(info.capabilities.has('nitro-legacy')).toBe(false);
  });
});
