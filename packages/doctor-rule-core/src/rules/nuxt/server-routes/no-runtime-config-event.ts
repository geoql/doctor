import { capabilitiesOf } from '../../../capabilities.js';
import { defineRule } from '../../../define-rule.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL = 'https://nuxt.com/docs/5.x/guide/going-further/server-imports';
const MESSAGE = `useRuntimeConfig() no longer accepts the request event in Nuxt 5 with Nitro v3. Call useRuntimeConfig() with no arguments. See ${DOCS_URL}`;

export const noRuntimeConfigEvent = defineRule({
  create(context: RuleContext) {
    let active = false;
    return {
      Program() {
        const caps = capabilitiesOf(context);
        active =
          caps.has('nuxt:5') &&
          caps.has('nitro:3') &&
          !caps.has('nitro-legacy');
      },
      CallExpression(node: AstNode) {
        if (!active) return;
        const callee = node.callee as AstNode | undefined;
        if (callee?.type !== 'Identifier') return;
        if ((callee as AstNode & { name: string }).name !== 'useRuntimeConfig')
          return;
        const args = node.arguments as AstNode[];
        if (args.length === 0) return;
        context.report({ node, message: MESSAGE });
      },
    };
  },
});
