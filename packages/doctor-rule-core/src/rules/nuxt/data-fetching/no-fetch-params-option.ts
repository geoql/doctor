import { capabilitiesOf } from '../../../capabilities.js';
import { defineRule } from '../../../define-rule.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL = 'https://nuxt.com/docs/5.x/getting-started/upgrade';
const MESSAGE = `The params option was removed from $fetch and useFetch in Nuxt 5. Move it to query. See ${DOCS_URL}`;

const FETCHERS: ReadonlySet<string> = new Set([
  '$fetch',
  'useFetch',
  'useLazyFetch',
]);

function hasParamsProperty(options: AstNode): boolean {
  if (options.type !== 'ObjectExpression') return false;
  for (const prop of options.properties as AstNode[]) {
    if (prop.type !== 'Property') continue;
    const key = prop.key as AstNode;
    const keyName =
      key.type === 'Identifier'
        ? (key.name as string)
        : key.type === 'Literal'
          ? String(key.value)
          : null;
    if (keyName === 'params') return true;
  }
  return false;
}

export const noFetchParamsOption = defineRule({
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
        if (!FETCHERS.has((callee as AstNode & { name: string }).name)) return;
        const options = (node.arguments as AstNode[])[1];
        if (!options || !hasParamsProperty(options)) return;
        context.report({ node, message: MESSAGE });
      },
    };
  },
});
