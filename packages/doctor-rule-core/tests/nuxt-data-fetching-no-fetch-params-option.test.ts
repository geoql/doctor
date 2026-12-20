import { describe, expect, it } from 'vite-plus/test';
import { noFetchParamsOption } from '../src/rules/nuxt/data-fetching/no-fetch-params-option.js';
import { runRule } from './run-rule.js';

const rule = noFetchParamsOption;
const caps = ['nuxt:5'];

describe('data-fetching/no-fetch-params-option', () => {
  it('fires on useFetch with a params option', () => {
    const reports = runRule(
      rule,
      `const { data } = await useFetch('/api/search', { params: { q: 'nuxt' } });`,
      { capabilities: caps },
    );
    expect(reports).toHaveLength(1);
    expect(reports[0]!.message).toContain('query');
  });

  it('fires on $fetch with a params option', () => {
    const reports = runRule(rule, `$fetch('/api/search', { params });`, {
      capabilities: caps,
    });
    expect(reports).toHaveLength(1);
  });

  it('fires on useLazyFetch with a params option', () => {
    const reports = runRule(
      rule,
      `useLazyFetch('/api/search', { params: { page: 1 } });`,
      { capabilities: caps },
    );
    expect(reports).toHaveLength(1);
  });

  it('does NOT fire on useFetch with a query option', () => {
    const reports = runRule(
      rule,
      `useFetch('/api/search', { query: { q: 'nuxt' } });`,
      { capabilities: caps },
    );
    expect(reports).toEqual([]);
  });

  it('fires on a string-literal params key', () => {
    const reports = runRule(rule, `$fetch('/api/search', { 'params': {} });`, {
      capabilities: caps,
    });
    expect(reports).toHaveLength(1);
  });

  it('does NOT fire on a computed key, a spread option or a non-params key', () => {
    expect(
      runRule(rule, `useFetch('/api/search', { [\`p\`]: {} });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
    expect(
      runRule(rule, `useFetch('/api/search', { ...options, key: 'x' });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
  });

  it('does NOT fire when the second argument is not an object literal', () => {
    const reports = runRule(rule, `useFetch('/api/search', options);`, {
      capabilities: caps,
    });
    expect(reports).toEqual([]);
  });

  it('does NOT fire without the nuxt:5 capability', () => {
    const reports = runRule(
      rule,
      `useFetch('/api/search', { params: { q: 'nuxt' } });`,
      { capabilities: ['nuxt:4'] },
    );
    expect(reports).toEqual([]);
  });

  it('does NOT fire on an unrelated call or member-expression callee', () => {
    expect(
      runRule(rule, `api.get('/api/search', { params: {} });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
    expect(
      runRule(rule, `doFetch('/api/search', { params: {} });`, {
        capabilities: caps,
      }),
    ).toEqual([]);
  });
});
