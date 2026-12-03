import { defineRule } from '../../../define-rule.js';
import { nativeGlobalName } from '../../../shared/global-namespace.js';
import type { AstNode, RuleContext } from '../../../types.js';

const DOCS_URL =
  'https://vuejs.org/guide/essentials/watchers.html#side-effect-cleanup';
const MESSAGE =
  "This watcher registers a listener, timer, or observer but never cleans it up, so it leaks across re-runs and hot reloads. Register cleanup with onWatcherCleanup (or the callback's onCleanup argument) inside the watcher. See " +
  DOCS_URL;
const MESSAGE_EFFECT =
  'This watcher registers a listener, timer, or observer but never cleans it up, so it leaks across re-runs and hot reloads. Return a cleanup function (or call onWatcherCleanup) inside the watcher. See ' +
  DOCS_URL;

// Listeners are registered on arbitrary targets; timers only count when they
// resolve to the native global (bare or via globalThis/window/self/global),
// so `socket.setTimeout(ms)` is not mistaken for a timer.
const LISTENER_CALLS = new Set(['addEventListener']);
const TIMER_CALLS = new Set(['setInterval', 'setTimeout']);
const RETAINED_RESOURCE_CONSTRUCTORS = new Set([
  'IntersectionObserver',
  'MutationObserver',
  'ResizeObserver',
  'PerformanceObserver',
  'WebSocket',
  'EventSource',
  'BroadcastChannel',
  'RTCPeerConnection',
]);
const CLEANUP_CALLS = new Set(['onCleanup', 'onWatcherCleanup']);
const MESSAGE_MOUNTED =
  'This timer starts after an await in a mount hook (or an async helper it calls) and nothing clears it, so it keeps running after the component unmounts, including when it unmounts during the await. Keep the timer id and clear it in onUnmounted (or onBeforeUnmount / onScopeDispose). See https://vuejs.org/api/composition-api-lifecycle.html#onunmounted';
const MOUNT_HOOKS = new Set(['onMounted']);
const UNMOUNT_HOOKS = new Set([
  'onUnmounted',
  'onBeforeUnmount',
  'onScopeDispose',
]);
const CLEAR_CALLS = new Set(['clearInterval', 'clearTimeout']);

// One frame per function, for timers that start after an await.
interface FunctionFrame {
  isAsync: boolean;
  sawAwait: boolean;
  hasClear: boolean;
  isMountHook: boolean;
  isUnmountHook: boolean;
  name: string | undefined;
  timers: AstNode[];
  /** Bare identifier calls made directly in this function. */
  calls: string[];
}

interface WatchFrame {
  sourceCall: AstNode;
  isEffect: boolean;
  hasRegistration: boolean;
  hasCleanup: boolean;
}

function calleeIdentifierName(node: AstNode): string | undefined {
  const callee = node.callee as AstNode | undefined;
  if (callee?.type === 'Identifier') return callee.name as string;
  return undefined;
}

function calledMethodName(node: AstNode): string | undefined {
  const callee = node.callee as AstNode | undefined;
  if (callee?.type === 'Identifier') return callee.name as string;
  if (callee?.type === 'MemberExpression' && callee.computed !== true) {
    const property = callee.property as AstNode;
    return property.name as string;
  }
  return undefined;
}

/** `URL.createObjectURL(...)` (optionally namespace-qualified) pins a Blob. */
function isCreateObjectUrl(node: AstNode): boolean {
  const callee = node.callee as AstNode | undefined;
  if (callee?.type !== 'MemberExpression' || callee.computed === true) {
    return false;
  }
  const property = callee.property as AstNode;
  return (
    (property.name as string) === 'createObjectURL' &&
    nativeGlobalName(callee.object as AstNode) === 'URL'
  );
}

function isRegistration(node: AstNode): boolean {
  const method = calledMethodName(node);
  if (method !== undefined && LISTENER_CALLS.has(method)) return true;
  const timer = nativeGlobalName(node.callee as AstNode | undefined);
  if (timer !== undefined && TIMER_CALLS.has(timer)) return true;
  return isCreateObjectUrl(node);
}

function isFunction(node: AstNode | undefined): boolean {
  return (
    node?.type === 'ArrowFunctionExpression' ||
    node?.type === 'FunctionExpression'
  );
}

/** The hook name when `fn` is passed directly to `hook(...)`. */
function hookOf(fn: AstNode): string | undefined {
  const parent = fn.parent as AstNode | undefined;
  // An IIFE's function is the callee, whose identifier name is undefined.
  if (parent?.type !== 'CallExpression') return undefined;
  return calleeIdentifierName(parent);
}

/** `function name()` or `const name = () => {}` / `function () {}`. */
function functionName(fn: AstNode): string | undefined {
  const id = fn.id as AstNode | null | undefined;
  if (id?.type === 'Identifier') return id.name as string;
  const parent = fn.parent as AstNode | undefined;
  const target = parent?.id as AstNode | undefined;
  if (parent?.type === 'VariableDeclarator' && target?.type === 'Identifier') {
    return target.name as string;
  }
  return undefined;
}

/**
 * Timers created after an await inside an async `onMounted` callback, or an
 * async same-file helper it passes or calls by name (react.doctor #2434).
 * Conservative: a clear in the same function, or any clear inside an unmount
 * hook in the file, counts as cleanup.
 */
function createMountTimerTracker(context: RuleContext) {
  const frames: FunctionFrame[] = [];
  const helperTimers = new Map<string, AstNode[]>();
  const mountedTimers: AstNode[] = [];
  const mountedNames: string[] = [];
  let unmountClear = false;

  const enter = (node: AstNode): void => {
    const hook = hookOf(node);
    frames.push({
      isAsync: node.async === true,
      sawAwait: false,
      hasClear: false,
      isMountHook: hook !== undefined && MOUNT_HOOKS.has(hook),
      isUnmountHook: hook !== undefined && UNMOUNT_HOOKS.has(hook),
      name: functionName(node),
      timers: [],
      calls: [],
    });
  };
  const exit = (): void => {
    const frame = frames.pop()!;
    const timers = frame.hasClear ? [] : frame.timers;
    if (frame.name !== undefined && timers.length > 0) {
      helperTimers.set(frame.name, timers);
    }
    if (frame.isMountHook) {
      mountedTimers.push(...timers);
      mountedNames.push(...frame.calls);
    }
  };

  return {
    FunctionDeclaration: enter,
    'FunctionDeclaration:exit': exit,
    FunctionExpression: enter,
    'FunctionExpression:exit': exit,
    ArrowFunctionExpression: enter,
    'ArrowFunctionExpression:exit': exit,
    AwaitExpression() {
      const top = frames[frames.length - 1];
      if (top) top.sawAwait = true;
    },
    CallExpression(node: AstNode) {
      const callee = calleeIdentifierName(node);
      const args = node.arguments as AstNode[];
      if (callee !== undefined && MOUNT_HOOKS.has(callee)) {
        for (const arg of args) {
          if (arg.type === 'Identifier') mountedNames.push(arg.name as string);
        }
      }
      const top = frames[frames.length - 1];
      if (!top) return;
      if (callee !== undefined) top.calls.push(callee);
      const native = nativeGlobalName(node.callee as AstNode | undefined);
      if (native !== undefined && CLEAR_CALLS.has(native)) {
        top.hasClear = true;
        if (frames.some((f) => f.isUnmountHook)) unmountClear = true;
      }
      if (
        native !== undefined &&
        TIMER_CALLS.has(native) &&
        top.isAsync &&
        top.sawAwait
      ) {
        top.timers.push(node);
      }
    },
    'Program:exit'() {
      if (unmountClear) return;
      const reported = new Set<AstNode>(mountedTimers);
      for (const name of mountedNames) {
        for (const timer of helperTimers.get(name) ?? []) reported.add(timer);
      }
      for (const node of reported) {
        context.report({ node, message: MESSAGE_MOUNTED });
      }
    },
  };
}

export const watchWithoutCleanup = defineRule({
  create(context: RuleContext) {
    const watchStack: WatchFrame[] = [];
    const mount = createMountTimerTracker(context);

    return {
      ...mount,
      CallExpression(node: AstNode) {
        mount.CallExpression(node);
        const name = calleeIdentifierName(node);
        if (name === 'watch' || name === 'watchEffect') {
          const isEffect = name === 'watchEffect';
          const args = node.arguments as AstNode[];
          const callback = args[isEffect ? 0 : 1];
          if (!isFunction(callback)) return;
          watchStack.push({
            sourceCall: node,
            isEffect,
            hasRegistration: false,
            hasCleanup: false,
          });
          return;
        }
        if (watchStack.length === 0) return;
        const top = watchStack[watchStack.length - 1]!;
        const method = calledMethodName(node);
        if (isRegistration(node)) {
          top.hasRegistration = true;
        }
        // onCleanup (the watch callback's third argument) and onWatcherCleanup
        // are valid cleanup registration in BOTH watch and watchEffect
        // callbacks - the isEffect gate previously rejected the watch() forms,
        // leaving the only accepted pattern the return-a-function form Vue
        // ignores for watch() (geoql/doctor#179).
        if (method !== undefined && CLEANUP_CALLS.has(method)) {
          top.hasCleanup = true;
        }
      },
      NewExpression(node: AstNode) {
        if (watchStack.length === 0) return;
        const name = nativeGlobalName(node.callee as AstNode | undefined);
        if (name !== undefined && RETAINED_RESOURCE_CONSTRUCTORS.has(name)) {
          watchStack[watchStack.length - 1]!.hasRegistration = true;
        }
      },
      ReturnStatement(node: AstNode) {
        if (watchStack.length === 0) return;
        // Returning a function is cleanup ONLY for watchEffect - Vue ignores
        // a returned function from a watch() callback, so crediting it there
        // accepted the one pattern that actually leaks (geoql/doctor#179).
        const top = watchStack[watchStack.length - 1]!;
        if (top.isEffect && isFunction(node.argument as AstNode | undefined)) {
          top.hasCleanup = true;
        }
      },
      'CallExpression:exit'(node: AstNode) {
        if (watchStack.length === 0) return;
        const top = watchStack[watchStack.length - 1]!;
        if (top.sourceCall !== node) return;
        watchStack.pop();
        if (top.hasRegistration && !top.hasCleanup) {
          context.report({
            node,
            message: top.isEffect ? MESSAGE_EFFECT : MESSAGE,
          });
        }
      },
    };
  },
});
