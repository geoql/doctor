import { capabilitiesOf } from '../../../capabilities.js';
import { defineRule } from '../../../define-rule.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL = 'https://nuxt.com/docs/5.x/getting-started/upgrade';

const REMOVED_HEAD_COMPOSABLES: ReadonlySet<string> = new Set([
  'useServerHead',
  'useServerHeadSafe',
  'useServerSeoMeta',
]);

function propertyValue(obj: AstNode, name: string): AstNode | undefined {
  for (const prop of obj.properties as AstNode[]) {
    if (prop.type !== 'Property') continue;
    const key = prop.key as AstNode;
    const keyName =
      key.type === 'Identifier'
        ? (key.name as string)
        : key.type === 'Literal'
          ? String(key.value)
          : null;
    if (keyName === name) return prop.value as AstNode;
  }
  return undefined;
}

function isExternalUrlLiteral(node: AstNode | undefined): boolean {
  return (
    node?.type === 'Literal' &&
    typeof node.value === 'string' &&
    /^https?:\/\//.test(node.value)
  );
}

function isTruthyLiteral(node: AstNode | undefined): boolean {
  return node?.type === 'Literal' && Boolean(node.value);
}

export const noRemovedNuxt5Apis = defineRule({
  create(context: RuleContext) {
    let active = false;
    return {
      Program() {
        active = capabilitiesOf(context).has('nuxt:5');
      },
      CallExpression(node: AstNode) {
        if (!active) return;
        const callee = node.callee as AstNode | undefined;
        if (callee?.type !== 'Identifier') return;
        const name = (callee as AstNode & { name: string }).name;
        const args = node.arguments as AstNode[];

        if (REMOVED_HEAD_COMPOSABLES.has(name)) {
          context.report({
            node,
            message: `${name}() was removed in Nuxt 5. Use useHead() instead. See ${DOCS_URL}`,
          });
          return;
        }

        if (name === 'defineNuxtPlugin') {
          const options = args[0];
          if (
            options?.type === 'ObjectExpression' &&
            propertyValue(options, 'ssr') !== undefined
          ) {
            context.report({
              node,
              message: `The plugin ssr option was removed in Nuxt 5. Use mode: 'server' instead. See ${DOCS_URL}`,
            });
          }
          return;
        }

        if (name === 'getRouteRules') {
          const first = args[0];
          if (first?.type === 'Literal' && typeof first.value === 'string') {
            context.report({
              node,
              message: `getRouteRules() no longer accepts a path string in Nuxt 5. Pass getRouteRules({ path: '...' }). See ${DOCS_URL}`,
            });
          }
          return;
        }

        if (name === 'setResponseStatus') {
          const first = args[0];
          if (first?.type === 'Literal' && typeof first.value === 'number') {
            context.report({
              node,
              message: `setResponseStatus() requires the request event as its first argument in Nuxt 5. Call setResponseStatus(event, code, message). See ${DOCS_URL}`,
            });
          }
          return;
        }

        if (name === 'navigateTo') {
          const target = args[0];
          const options = args[1];
          if (
            isExternalUrlLiteral(target) &&
            options?.type === 'ObjectExpression' &&
            isTruthyLiteral(propertyValue(options, 'open')) &&
            propertyValue(options, 'external') === undefined
          ) {
            context.report({
              node,
              message: `navigateTo() with open: true on an external URL needs external: true in Nuxt 5. See ${DOCS_URL}`,
            });
          }
        }
      },
    };
  },
});
