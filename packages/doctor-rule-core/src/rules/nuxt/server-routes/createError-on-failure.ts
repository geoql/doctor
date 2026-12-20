import { defineRule } from '../../../define-rule.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL = 'https://nuxt.com/docs/5.x/guide/going-further/server-imports';
const MESSAGE = `throw new Error() leaks the call stack and exposes internal details. Use throw createError() for proper HTTP errors with no stack leak (on Nuxt 5 import it from 'nuxt/server' and pass { status, statusText }). See ${DOCS_URL}`;

const HANDLER_WRAPPERS: ReadonlySet<string> = new Set([
  'defineEventHandler',
  'defineHandler',
]);

function isHandlerWrapper(node: AstNode): boolean {
  const callee = node.callee as AstNode | undefined;
  if (callee?.type !== 'Identifier') return false;
  return HANDLER_WRAPPERS.has((callee as AstNode & { name: string }).name);
}

export const createErrorOnFailure = defineRule({
  create(context: RuleContext) {
    let handlerDepth = 0;

    return {
      CallExpression(node: AstNode) {
        if (!isHandlerWrapper(node)) return;
        handlerDepth++;
      },
      'CallExpression:exit'(node: AstNode) {
        if (!isHandlerWrapper(node)) return;
        handlerDepth--;
      },
      ThrowStatement(node: AstNode) {
        if (handlerDepth === 0) return;
        const arg = node.argument as AstNode | undefined;
        if (!arg || arg.type !== 'NewExpression') return;
        const ctor = arg.callee as AstNode | undefined;
        if (ctor?.type !== 'Identifier') return;
        if ((ctor as AstNode & { name: string }).name !== 'Error') return;
        context.report({ node, message: MESSAGE });
      },
    };
  },
});
