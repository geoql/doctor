import { defineRule } from '../../../define-rule.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL = 'https://nuxt.com/docs/5.x/guide/data-fetching';
const MESSAGE = `readBody() reads the request body without validation. Use readValidatedBody to parse and validate the request body in one step (on Nuxt 5 import it from 'nuxt/server'). See ${DOCS_URL}`;

export const validateBodyWithH3V2 = defineRule({
  create(context: RuleContext) {
    return {
      CallExpression(node: AstNode) {
        const callee = node.callee as AstNode | undefined;
        if (callee?.type !== 'Identifier') return;
        if ((callee as AstNode & { name: string }).name !== 'readBody') return;
        context.report({ node, message: MESSAGE });
      },
    };
  },
});
