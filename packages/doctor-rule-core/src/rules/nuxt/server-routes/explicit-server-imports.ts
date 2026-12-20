import { capabilitiesOf } from '../../../capabilities.js';
import { defineRule } from '../../../define-rule.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL = 'https://nuxt.com/docs/5.x/guide/going-further/server-imports';

// Nitro and h3 utilities that Nitro v2 auto-imported and Nuxt 5 no longer
// imports into server code by default (NUXT_B9007). A call to one of these
// without a local binding fails on Nuxt 5 until the import is added.
const SERVER_GLOBALS: ReadonlySet<string> = new Set([
  'defineEventHandler',
  'defineHandler',
  'defineNitroPlugin',
  'defineRouteMeta',
  'defineCachedEventHandler',
  'defineCachedHandler',
  'cachedEventHandler',
  'cachedFunction',
  'getQuery',
  'getValidatedQuery',
  'readBody',
  'readValidatedBody',
  'getRouterParam',
  'getRouterParams',
  'getRequestURL',
  'getRequestHost',
  'getRequestProtocol',
  'getRequestHeader',
  'getRequestHeaders',
  'getRequestIP',
  'getCookie',
  'setCookie',
  'deleteCookie',
  'parseCookies',
  'setResponseHeader',
  'appendResponseHeader',
  'removeResponseHeader',
  'getResponseHeader',
  'getResponseStatus',
  'setResponseStatus',
  'sendRedirect',
  'sendNoContent',
  'handleCors',
  'createError',
  'isError',
  'useRuntimeConfig',
  'useAppConfig',
  'getRouteRules',
  'proxyRequest',
  'readRawBody',
  'readMultipartFormData',
  'toWebRequest',
  'assertMethod',
  'defineTask',
  'runTask',
  'useSession',
  'getSession',
  'updateSession',
  'clearSession',
  'useNitroApp',
  'useStorage',
  '$fetch',
]);

function isServerFile(filename: string): boolean {
  const normalized = filename.replace(/\\/g, '/');
  return /(^|\/)server\//.test(normalized);
}

function collectBindingNames(id: AstNode, out: Set<string>): void {
  if (id.type === 'Identifier') {
    out.add(id.name as string);
    return;
  }
  if (id.type === 'ObjectPattern') {
    for (const prop of id.properties as AstNode[]) {
      collectBindingNames((prop.value ?? prop.argument) as AstNode, out);
    }
    return;
  }
  if (id.type === 'ArrayPattern') {
    for (const element of id.elements as (AstNode | null)[]) {
      if (element) collectBindingNames(element, out);
    }
    return;
  }
  if (id.type === 'RestElement') {
    collectBindingNames(id.argument as AstNode, out);
    return;
  }
  // AssignmentPattern: `const { createError = fallback } = helpers`.
  collectBindingNames(id.left as AstNode, out);
}

export const explicitServerImports = defineRule({
  create(context: RuleContext) {
    let active = false;
    const bound = new Set<string>();
    const calls: Array<{ node: AstNode; name: string }> = [];

    return {
      Program() {
        const caps = capabilitiesOf(context);
        active =
          caps.has('nuxt:5') &&
          !caps.has('auto-imports:nitro') &&
          isServerFile(context.getFilename?.() ?? '');
      },
      ImportDeclaration(node: AstNode) {
        if (!active) return;
        for (const spec of node.specifiers as AstNode[]) {
          const local = spec.local as AstNode;
          bound.add(local.name as string);
        }
      },
      VariableDeclarator(node: AstNode) {
        if (!active) return;
        collectBindingNames(node.id as AstNode, bound);
      },
      FunctionDeclaration(node: AstNode) {
        if (!active) return;
        const id = node.id as AstNode | null;
        if (id?.type === 'Identifier') bound.add(id.name as string);
      },
      CallExpression(node: AstNode) {
        if (!active) return;
        const callee = node.callee as AstNode | undefined;
        if (callee?.type !== 'Identifier') return;
        const name = callee.name as string;
        if (!SERVER_GLOBALS.has(name)) return;
        calls.push({ node, name });
      },
      'Program:exit'() {
        if (!active) return;
        for (const { node, name } of calls) {
          if (bound.has(name)) continue;
          context.report({
            node,
            message: `Nuxt 5 turns server auto-imports off: import ${name} explicitly (from 'nuxt/server', 'nitro/h3' or 'nitro'). See ${DOCS_URL}`,
          });
        }
      },
    };
  },
});
