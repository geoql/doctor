import { describe, expect, it } from 'vite-plus/test';
import { noRemovedNuxt5Apis } from '../src/rules/nuxt/ai-slop/no-removed-nuxt5-apis.js';
import { runRule } from './run-rule.js';

const rule = noRemovedNuxt5Apis;
const caps = ['nuxt:5'];

describe('ai-slop/no-removed-nuxt5-apis', () => {
  it('fires on each removed server-only head composable', () => {
    for (const name of [
      'useServerHead',
      'useServerHeadSafe',
      'useServerSeoMeta',
    ]) {
      const reports = runRule(rule, `${name}({ title: 'x' });`, {
        capabilities: caps,
      });
      expect(reports).toHaveLength(1);
      expect(reports[0]!.message).toContain(name);
    }
  });

  it('fires on defineNuxtPlugin with the removed ssr option', () => {
    const reports = runRule(
      rule,
      `export default defineNuxtPlugin({ ssr: true, setup() {} });`,
      { capabilities: caps },
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('ssr');
  });

  it('fires on defineNuxtPlugin with a string-literal ssr key', () => {
    const reports = runRule(
      rule,
      `export default defineNuxtPlugin({ 'ssr': true, setup() {} });`,
      { capabilities: caps },
    );
    expect(reports).toHaveLength(1);
  });

  it('does NOT fire on defineNuxtPlugin with mode: server', () => {
    const reports = runRule(
      rule,
      `export default defineNuxtPlugin({ mode: 'server', setup() {} });`,
      { capabilities: caps },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on defineNuxtPlugin with spread-only options', () => {
    const reports = runRule(
      rule,
      `export default defineNuxtPlugin({ ...options });`,
      { capabilities: caps },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on defineNuxtPlugin with a computed non-literal key', () => {
    const reports = runRule(
      rule,
      `export default defineNuxtPlugin({ [\`x\`]: true, setup() {} });`,
      { capabilities: caps },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on defineNuxtPlugin with a non-object first argument', () => {
    const reports = runRule(rule, `defineNuxtPlugin(setupFn);`, {
      capabilities: caps,
    });
    expect(reports).toEqual([]);
  });

  it('fires on getRouteRules called with a path string', () => {
    const reports = runRule(rule, `const rules = getRouteRules('/about');`, {
      capabilities: caps,
    });
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('getRouteRules');
  });

  it('does NOT fire on getRouteRules with a path object or event', () => {
    expect(
      runRule(rule, `const rules = getRouteRules({ path: '/about' });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
    expect(
      runRule(rule, `const rules = getRouteRules(event);`, {
        capabilities: caps,
      }),
    ).toEqual([]);
  });

  it('fires on setResponseStatus called with the removed numeric overload', () => {
    const reports = runRule(rule, `setResponseStatus(404, 'Page Not Found');`, {
      capabilities: caps,
    });
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('setResponseStatus');
  });

  it('does NOT fire on setResponseStatus with the event argument', () => {
    const reports = runRule(
      rule,
      `setResponseStatus(event, 404, 'Not Found');`,
      {
        capabilities: caps,
      },
    );
    expect(reports).toEqual([]);
  });

  it('fires on navigateTo opening an external URL without external: true', () => {
    const reports = runRule(
      rule,
      `navigateTo('https://example.com/docs', { open: true });`,
      { capabilities: caps },
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('navigateTo');
  });

  it('does NOT fire on navigateTo with external: true or an internal URL', () => {
    expect(
      runRule(
        rule,
        `navigateTo('https://example.com', { open: true, external: true });`,
        { capabilities: caps },
      ),
    ).toEqual([]);
    expect(
      runRule(rule, `navigateTo('/docs', { open: true });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
  });

  it('does NOT fire on navigateTo with open: false or non-literal options', () => {
    expect(
      runRule(rule, `navigateTo('https://example.com', { open: false });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
    expect(
      runRule(rule, `navigateTo('https://example.com', options);`, {
        capabilities: caps,
      }),
    ).toEqual([]);
  });

  it('does NOT fire without the nuxt:5 capability', () => {
    expect(
      runRule(rule, `useServerHead({ title: 'x' });`, {
        capabilities: ['nuxt:4'],
      }),
    ).toEqual([]);
  });

  it('does NOT fire on non-identifier callees or unrelated calls', () => {
    expect(
      runRule(rule, `nuxt.useServerHead({ title: 'x' });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
    expect(
      runRule(rule, `useHead({ title: 'x' });`, { capabilities: caps }),
    ).toEqual([]);
  });
});
