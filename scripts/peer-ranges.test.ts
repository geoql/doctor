import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vite-plus/test';

// A peer range is part of what a consumer installs against: narrowing it makes
// `npm install` fail (ERESOLVE) in a project that still runs the older tool.
//
// The 12 Dec 2026 dependency sweep (#441) rewrote these ranges to caret ranges on
// the newest major (`eslint >=9.0.0` -> `^10.17.0`, `oxlint ^1.66.0` -> `^1.97.0`,
// `knip ^6.14.2` -> `^6.55.0`) inside patch releases, and its own message said the
// published surface had not changed. This holds each range to what npm serves
// today. A change has to be made on purpose: edit the table below AND ship it as a
// breaking release (`feat!:` or a BREAKING CHANGE footer) so release-please bumps
// the minor, never a patch. devDependencies are free to move to the newest; only
// the peer range is pinned. The expected values are copied from the registry, not
// computed from the files under test.
const PUBLISHED: Record<string, Record<string, string>> = {
  'doctor-core': { knip: '^6.14.2', oxlint: '^1.66.0' },
  'doctor-language-server': {},
  'doctor-rule-core': {},
  'eslint-plugin-nuxt-doctor': { eslint: '>=9.0.0' },
  'eslint-plugin-vue-doctor': { eslint: '>=9.0.0' },
  'nuxt-doctor': {},
  'oxlint-plugin-nuxt-doctor': { oxlint: '^1.66.0' },
  'oxlint-plugin-vue-doctor': { oxlint: '^1.66.0' },
  'vue-doctor': {},
};

function peersOf(pkg: string): Record<string, string> {
  const file = fileURLToPath(
    new URL(`../packages/${pkg}/package.json`, import.meta.url),
  );
  const json = JSON.parse(readFileSync(file, 'utf8')) as {
    peerDependencies?: Record<string, string>;
  };
  return json.peerDependencies ?? {};
}

describe('published peer ranges', () => {
  for (const [pkg, expected] of Object.entries(PUBLISHED)) {
    it(`${pkg} keeps the peer range npm holds`, () => {
      expect(peersOf(pkg)).toEqual(expected);
    });
  }
});
