import { describe, expect, it } from 'vite-plus/test';
import { noRuntimeConfigEvent } from '../src/rules/nuxt/server-routes/no-runtime-config-event.js';
import { runRule } from './run-rule.js';

const rule = noRuntimeConfigEvent;

describe('server-routes/no-runtime-config-event', () => {
  it('fires on useRuntimeConfig(event) on Nuxt 5 with Nitro v3', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler((event) => useRuntimeConfig(event));`,
      { filename: 'server/api/x.ts', capabilities: ['nuxt:5', 'nitro:3'] },
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('useRuntimeConfig()');
  });

  it('does NOT fire on useRuntimeConfig() with no argument', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler(() => useRuntimeConfig());`,
      { filename: 'server/api/x.ts', capabilities: ['nuxt:5', 'nitro:3'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on the Nitro v2 builder', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler((event) => useRuntimeConfig(event));`,
      { filename: 'server/api/x.ts', capabilities: ['nuxt:5', 'nitro:2'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when nitroLegacy compatibility is enabled', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler((event) => useRuntimeConfig(event));`,
      {
        filename: 'server/api/x.ts',
        capabilities: ['nuxt:5', 'nitro:3', 'nitro-legacy'],
      },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire without the nuxt:5 capability', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler((event) => useRuntimeConfig(event));`,
      { filename: 'server/api/x.ts', capabilities: ['nuxt:4'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on a member-expression callee', () => {
    const reports = runRule(rule, `const cfg = nuxt.useRuntimeConfig(event);`, {
      capabilities: ['nuxt:5', 'nitro:3'],
    });
    expect(reports).toEqual([]);
  });

  it('does NOT fire on an unrelated identifier call', () => {
    const reports = runRule(rule, `useRuntimeConfigForTests(event);`, {
      capabilities: ['nuxt:5', 'nitro:3'],
    });
    expect(reports).toEqual([]);
  });
});
