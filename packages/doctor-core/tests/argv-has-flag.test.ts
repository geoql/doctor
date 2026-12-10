import { describe, expect, it } from 'vite-plus/test';
import { argvHasFlag } from '../src/index.js';

describe('argvHasFlag', () => {
  it('finds a bare boolean flag', () => {
    expect(argvHasFlag(['node', 'vue-doctor', '--ci'], 'ci')).toBe(true);
  });

  it('finds a flag with an inline value', () => {
    expect(argvHasFlag(['node', 'cli', '--ci=true'], 'ci')).toBe(true);
    expect(argvHasFlag(['node', 'cli', '--ci=false'], 'ci')).toBe(false);
  });

  it('ignores the negated form', () => {
    expect(argvHasFlag(['node', 'cli', '--no-ci'], 'ci')).toBe(false);
  });

  it('ignores tokens after a passthrough separator', () => {
    expect(argvHasFlag(['node', 'cli', '--', '--ci'], 'ci')).toBe(false);
  });

  it('ignores other flags and positionals', () => {
    expect(
      argvHasFlag(['node', 'cli', '--annotations', 'src', '--quiet'], 'ci'),
    ).toBe(false);
  });
});
