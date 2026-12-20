import { describe, expect, it } from 'vite-plus/test';
import { explicitServerImports } from '../src/rules/nuxt/server-routes/explicit-server-imports.js';
import { runRule } from './run-rule.js';

const rule = explicitServerImports;
const serverFile = 'server/api/keys.ts';

describe('server-routes/explicit-server-imports', () => {
  it('fires on defineEventHandler used without an import in a Nuxt 5 server file', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler(() => ({ ok: true }));`,
      { filename: serverFile, capabilities: ['nuxt:5', 'nitro:3'] },
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('defineEventHandler');
    expect(reports[0]!.message).toContain('nuxt/server');
  });

  it('fires on setResponseHeader and createError used without imports', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler((event) => {
        setResponseHeader(event, 'retry-after', '60');
        throw createError({ status: 429 });
      });`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports.map((r) => r.message)).toEqual([
      expect.stringContaining('defineEventHandler'),
      expect.stringContaining('setResponseHeader'),
      expect.stringContaining('createError'),
    ]);
  });

  it('fires on $fetch called without an import in a server file', () => {
    const reports = runRule(rule, `const data = await $fetch('/api/stats');`, {
      filename: serverFile,
      capabilities: ['nuxt:5'],
    });
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('$fetch');
  });

  it('does NOT fire when the helper is imported from nuxt/server', () => {
    const reports = runRule(
      rule,
      `import { defineHandler, getQuery } from 'nuxt/server';
      export default defineHandler((event) => getQuery(event));`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the helper is imported from nitro/h3', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler, setResponseHeader } from 'nitro/h3';
      export default defineEventHandler((event) => {
        setResponseHeader(event, 'x', '1');
      });`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the helper is declared locally', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler } from 'nuxt/server';
      function createError() { return new Error('x'); }
      export default defineEventHandler(() => { throw createError(); });`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the helper is bound through a destructuring variable', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler } from 'nuxt/server';
      const helpers = {};
      const { createError, getQuery: renamed, ...rest } = helpers;
      const [readBody, , setResponseHeader] = [helpers, 1, helpers];
      export default defineEventHandler(() => ({ createError, renamed, rest, readBody, setResponseHeader }));`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the bound names come from an anonymous function declaration sibling', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler } from 'nuxt/server';
      export default defineEventHandler(() => {
        function createError() { return 1; }
        return createError();
      });
      export function noop() {}
      const anon = function () { return 1; };
      export { anon };`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire in an app file even on Nuxt 5', () => {
    const reports = runRule(rule, `const r = getQuery(event);`, {
      filename: 'app/composables/use-thing.ts',
      capabilities: ['nuxt:5', 'nitro:3'],
    });
    expect(reports).toEqual([]);
  });

  it('does NOT fire without the nuxt:5 capability', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler(() => 1);`,
      {
        filename: serverFile,
        capabilities: ['nuxt:4'],
      },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when server auto-imports are enabled through nitroAutoImports or nitroLegacy', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler(() => 1);`,
      {
        filename: serverFile,
        capabilities: ['nuxt:5', 'auto-imports:nitro'],
      },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the identifier is a member-expression callee', () => {
    const reports = runRule(rule, `helpers.createError({ status: 400 });`, {
      filename: serverFile,
      capabilities: ['nuxt:5'],
    });
    expect(reports).toEqual([]);
  });

  it('does NOT fire on an identifier that is not a Nitro or h3 global', () => {
    const reports = runRule(rule, `console.log('ok');`, {
      filename: serverFile,
      capabilities: ['nuxt:5'],
    });
    expect(reports).toEqual([]);
  });

  it('does NOT fire when no filename is available', () => {
    const reports = runRule(
      rule,
      `export default defineEventHandler(() => 1);`,
      {
        capabilities: ['nuxt:5'],
      },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when a helper is bound through an array rest element', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler } from 'nuxt/server';
      const [createError, ...others] = helpers;
      export default defineEventHandler(() => ({ createError, others }));`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire under an anonymous default function declaration', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler } from 'nuxt/server';
      export default function () { return defineEventHandler(() => 1); }`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the helper is bound through a default-value destructuring pattern', () => {
    const reports = runRule(
      rule,
      `import { defineEventHandler } from 'nuxt/server';
      const { createError = fallback, getQuery: query = fallback } = helpers;
      export default defineEventHandler(() => ({ createError, query }));`,
      { filename: serverFile, capabilities: ['nuxt:5'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on an identifier call that is not a Nitro or h3 global', () => {
    const reports = runRule(rule, `doSomething();`, {
      filename: serverFile,
      capabilities: ['nuxt:5'],
    });
    expect(reports).toEqual([]);
  });

  it('stays inactive when the lint context has no filename accessor', () => {
    const reports: unknown[] = [];
    const visitors = explicitServerImports.create({
      report: (d) => reports.push(d),
      capabilities: new Set(['nuxt:5']),
    });
    visitors.Program?.({ type: 'Program' });
    visitors.CallExpression?.({
      type: 'CallExpression',
      callee: { type: 'Identifier', name: 'defineEventHandler' },
      arguments: [],
    });
    visitors['Program:exit']?.({ type: 'Program' });
    expect(reports).toEqual([]);
  });

  it('stays silent on imports, bindings and declarations without the nuxt:5 capability', () => {
    const reports = runRule(
      rule,
      `import { x } from './y';
      const a = x;
      function f() { return a; }
      export default defineEventHandler(() => f());`,
      { filename: serverFile, capabilities: ['nuxt:4'] },
    );
    expect(reports).toEqual([]);
  });
});
