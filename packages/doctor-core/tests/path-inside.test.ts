import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { isPathInside, relativeInside } from '../src/path-inside.js';

const root = join('/', 'repo');

describe('relativeInside', () => {
  it('returns "" for the root itself', () => {
    expect(relativeInside(root, root)).toBe('');
  });

  it('keeps names that start with ".." inside the root', () => {
    expect(relativeInside(join(root, '..foo.vue'), root)).toBe('..foo.vue');
    expect(relativeInside(join(root, '..dir', 'a.ts'), root)).toBe(
      join('..dir', 'a.ts'),
    );
  });

  it('rejects the parent and siblings', () => {
    expect(relativeInside(join('/', 'other', 'a.ts'), root)).toBeNull();
    expect(relativeInside('/', root)).toBeNull();
  });
});

describe('isPathInside', () => {
  it('mirrors relativeInside', () => {
    expect(isPathInside(join(root, '..foo.vue'), root)).toBe(true);
    expect(isPathInside(join('/', 'x'), root)).toBe(false);
  });
});
