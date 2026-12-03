import { describe, expect, it } from 'vite-plus/test';
import { watchWithoutCleanup } from '../src/rules/vue/reactivity/watch-without-cleanup.js';
import { runRule } from './run-rule.js';

const rule = watchWithoutCleanup;

describe('reactivity/watch-without-cleanup', () => {
  it('fires when a watch callback adds an event listener without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { window.addEventListener('resize', onResize); });`,
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('cleanup');
    expect(reports[0]!.message).toContain('vuejs.org');
  });

  it('fires when a watch callback registers setInterval without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { setInterval(tick, 1000); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires when a watch callback registers setTimeout without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { setTimeout(tick, 1000); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new ResizeObserver without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new ResizeObserver(cb); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new IntersectionObserver without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new IntersectionObserver(cb); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new MutationObserver without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new MutationObserver(cb); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new PerformanceObserver without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new PerformanceObserver(cb); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new WebSocket without cleanup', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { new WebSocket('wss://x'); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new EventSource without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new EventSource('/sse'); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new BroadcastChannel without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new BroadcastChannel('ch'); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new RTCPeerConnection without cleanup', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { new RTCPeerConnection(); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for new WebSocket with a returned cleanup - return fn is a no-op for watch', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { const ws = new WebSocket('wss://x'); return () => ws.close(); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for watchEffect that registers a listener without onCleanup', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { window.addEventListener('scroll', h); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for a function-expression watch callback without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, function () { window.addEventListener('resize', h); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires when the callback returns a non-function value', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { setInterval(tick, 1); return 42; });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires when the callback has a bare return', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { setInterval(tick, 1); return; });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires when the watch callback returns an arrow cleanup - no-op for watch', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { window.addEventListener('resize', h); return () => window.removeEventListener('resize', h); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires when the watch callback returns a function-expression cleanup - no-op for watch', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { setInterval(tick, 1); return function () { clearInterval(); }; });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('does NOT fire when watchEffect returns a cleanup function', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { setInterval(tick, 1); return () => clearInterval(); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when watchEffect calls onCleanup', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { setInterval(tick, 1); onCleanup(() => {}); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when watchEffect calls onWatcherCleanup', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { window.addEventListener('scroll', h); onWatcherCleanup(() => {}); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on a watch callback with no side effects', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { count.value = count.value + 1; });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when watch has no callback argument', () => {
    const reports = runRule(rule, `watch(src);`);
    expect(reports).toEqual([]);
  });

  it('does NOT fire when watchEffect has no argument', () => {
    const reports = runRule(rule, `watchEffect();`);
    expect(reports).toEqual([]);
  });

  it('does NOT fire when the watch callback is an external identifier', () => {
    const reports = runRule(rule, `watch(src, handler);`);
    expect(reports).toEqual([]);
  });

  it('does NOT fire for computed-member or curried calls inside the callback', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { el[key](); make()(); make(); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire for non-observer or dynamically-constructed new expressions', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new Foo(); new (make())(); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on a member call named watch', () => {
    const reports = runRule(
      rule,
      `obj.watch(src, () => { setInterval(tick, 1); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire for a NewExpression outside any watch', () => {
    const reports = runRule(rule, `const o = new ResizeObserver(cb);`);
    expect(reports).toEqual([]);
  });

  it('does NOT fire for a ReturnStatement outside any watch', () => {
    const reports = runRule(rule, `function foo() { return () => {}; }`);
    expect(reports).toEqual([]);
  });

  it('handles nested watches independently', () => {
    const reports = runRule(
      rule,
      `watch(a, () => { window.addEventListener('resize', h); watch(b, () => { setInterval(tick, 1); }); onWatcherCleanup(() => window.removeEventListener('resize', h)); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('does NOT fire when watch calls onCleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { window.addEventListener('resize', h); onCleanup(() => {}); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire when watch calls onWatcherCleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { window.addEventListener('resize', h); onWatcherCleanup(() => {}); });`,
    );
    expect(reports).toEqual([]);
  });

  // react.doctor #2309: native timers reached through a global namespace
  // still need cleanup.
  it.each(['globalThis', 'window', 'self', 'global'])(
    'fires for %s.setInterval without cleanup',
    (ns) => {
      const reports = runRule(
        rule,
        `watch(src, () => { ${ns}.setInterval(tick, 1000); });`,
      );
      expect(reports).toHaveLength(1);
    },
  );

  it('does not fire for a timer-named method on an arbitrary receiver', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { socket.setTimeout(5000); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does not fire for a timer-named method on a computed member', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { timers['setTimeout'](tick); });`,
    );
    expect(reports).toEqual([]);
  });

  it('fires for a namespace-qualified observer constructor without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new window.ResizeObserver(cb); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('does not fire for a non-resource constructor on a namespace', () => {
    const reports = runRule(
      rule,
      `watch(src, () => { new window.Date(); new lib.Thing(); });`,
    );
    expect(reports).toEqual([]);
  });

  // react.doctor #1908/#1932/#1939: object URLs pin a Blob until revoked.
  it('fires for URL.createObjectURL without cleanup', () => {
    const reports = runRule(
      rule,
      `watch(file, (f) => { preview.value = URL.createObjectURL(f); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('fires for a namespace-qualified URL.createObjectURL without cleanup', () => {
    const reports = runRule(
      rule,
      `watchEffect(() => { url.value = window.URL.createObjectURL(blob.value); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('does not fire when the object URL is revoked in onCleanup', () => {
    const reports = runRule(
      rule,
      `watch(file, (f, _old, onCleanup) => {
         const url = URL.createObjectURL(f);
         preview.value = url;
         onCleanup(() => URL.revokeObjectURL(url));
       });`,
    );
    expect(reports).toEqual([]);
  });

  it('does not fire for createObjectURL on an unrelated receiver', () => {
    const reports = runRule(
      rule,
      `watch(file, (f) => { link.value = storage.createObjectURL(f); });`,
    );
    expect(reports).toEqual([]);
  });

  it('does not fire for timers or object URLs on nested or computed receivers', () => {
    const reports = runRule(
      rule,
      `watch(src, () => {
         this.timers.setTimeout(tick);
         URL['createObjectURL'](blob);
       });`,
    );
    expect(reports).toEqual([]);
  });
});

describe('reactivity/watch-without-cleanup — timers created after await in mount hooks', () => {
  it('fires for a timer created after await in an async onMounted callback', () => {
    const reports = runRule(
      rule,
      `onMounted(async () => {
         await load();
         setInterval(poll, 1000);
       });`,
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('after an await');
    expect(reports[0]!.message).toContain('onUnmounted');
  });

  it('fires for a named async helper passed to or called from onMounted', () => {
    const reports = runRule(
      rule,
      `async function startPolling() {
         await load();
         window.setTimeout(poll, 1000);
       }
       const resume = async () => {
         await ready;
         setInterval(poll, 500);
       };
       onMounted(startPolling);
       onMounted(() => { void resume(); });`,
    );
    expect(reports).toHaveLength(2);
  });

  it('fires for an async function expression and an awaited helper call', () => {
    const reports = runRule(
      rule,
      `const later = async function () { await a; setTimeout(b, 1); };
       onMounted(async function () { await later(); });`,
    );
    expect(reports).toHaveLength(1);
  });

  it('does not fire when an unmount hook clears a timer', () => {
    for (const hook of ['onUnmounted', 'onBeforeUnmount', 'onScopeDispose']) {
      const reports = runRule(
        rule,
        `let id;
         onMounted(async () => { await load(); id = setInterval(poll, 1000); });
         ${hook}(() => clearInterval(id));`,
      );
      expect(reports).toEqual([]);
    }
  });

  it('does not fire for a timer before the await, in a nested callback, or outside a mount hook', () => {
    const reports = runRule(
      rule,
      `onMounted(async () => { setInterval(poll, 1000); await load(); });
       onMounted(async () => { await load(); list.forEach(() => setTimeout(f)); });
       async function notMounted() { await load(); setInterval(poll, 1000); }
       async function helper() { await load(); setInterval(poll, 1000); }
       onMounted(() => { other.helper(); unknown(); });
       onMounted(missing);
       watch(src, async () => { await x; });
       useOther(async () => { await x; setInterval(f); });
       await topLevel;
       (async () => { await x; setInterval(f); })();`,
    );
    expect(reports).toEqual([]);
  });

  it('does not fire for sync mount hooks, cleared timers or object-scoped clears', () => {
    const reports = runRule(
      rule,
      `onMounted(() => { setInterval(poll, 1000); });
       onMounted(async () => { await a; const t = setTimeout(f); clearTimeout(t); });
       onMounted(async () => { await a; this.setInterval(f); });`,
    );
    expect(reports).toEqual([]);
  });
});
