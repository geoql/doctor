import { realpathSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vite-plus/test';
import { audit } from '../src/audit.js';

async function fixture(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-audit-'));
  for (const [name, content] of Object.entries(files)) {
    const filePath = join(dir, name);
    await mkdir(join(dir, name.split('/').slice(0, -1).join('/') || '.'), {
      recursive: true,
    });
    await writeFile(filePath, content);
  }
  return dir;
}

describe('audit', () => {
  it('scores a clean fixture 100 with exitCode 0', async () => {
    const dir = await fixture({
      'clean.vue': '<template><div /></template>\n',
    });
    const report = await audit({ rootDir: dir });
    expect(report.score).toBe(100);
    expect(report.errorCount).toBe(0);
    expect(report.exitCode).toBe(0);
    expect(report.rootDir).toBe(dir);
    expect(report.filesScanned).toBeGreaterThanOrEqual(1);
  });

  it('flags a template v-for-without-key error and sets exitCode 1', async () => {
    const dir = await fixture({
      'bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({ rootDir: dir });
    expect(report.errorCount).toBeGreaterThanOrEqual(1);
    expect(report.exitCode).toBe(1);
    expect(report.score).toBeLessThan(100);
    expect(
      report.diagnostics.some((d) => d.ruleId.includes('v-for-has-key')),
    ).toBe(true);
  });

  it('never scans NESTED node_modules with the default exclude (no config)', async () => {
    const dir = await fixture({
      'clean.vue': '<template><div /></template>\n',
      'apps/docs/node_modules/dep/dist/leak.vue':
        '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({ rootDir: dir });
    expect(
      report.diagnostics.some((d) => d.file.includes('node_modules')),
    ).toBe(false);
    expect(report.score).toBe(100);
    expect(report.exitCode).toBe(0);
  });

  // react.doctor #1852/#1983: deploy-adapter build output (.cloudflare,
  // .wrangler, .vercel, .netlify) holds bundled code, not app source.
  it('never scans deploy-adapter build output with the default exclude', async () => {
    const leak = [
      '<script>',
      'export default {',
      '  computed: {',
      '    foo() {',
      '      const x = 1;',
      '    },',
      '  },',
      '};',
      '</script>',
      '',
    ].join('\n');
    const dir = await fixture({
      'Control.vue': leak,
      '.cloudflare/worker/Leak.vue': leak,
      '.wrangler/tmp/Leak.vue': leak,
      '.vercel/output/Leak.vue': leak,
      '.netlify/functions/Leak.vue': leak,
      '.nuxt/Leak.vue': leak,
    });
    const report = await audit({ rootDir: dir, deadCode: false });
    const files = report.diagnostics
      .filter((d) => d.ruleId === 'vue/return-in-computed-property')
      .map((d) => d.file);
    expect(files).toHaveLength(1);
    expect(files[0]).toContain('Control.vue');
  });

  it('fires new vue builtin rules through the real oxlint script pass', async () => {
    const dir = await fixture({
      'Computed.vue': [
        '<script>',
        'export default {',
        '  computed: {',
        '    foo() {',
        '      const x = 1;',
        '    },',
        '  },',
        '};',
        '</script>',
        '',
      ].join('\n'),
      'Props.vue': [
        '<script setup>',
        'defineProps({',
        "  x: { type: String, required: true, default: 'a' },",
        '});',
        '</script>',
        '',
      ].join('\n'),
    });
    const report = await audit({ rootDir: dir, deadCode: false });
    const ruleIds = report.diagnostics.map((d) => d.ruleId);
    expect(ruleIds).toContain('vue/return-in-computed-property');
    expect(ruleIds).toContain('vue/no-required-prop-with-default');
    const returnDiag = report.diagnostics.find(
      (d) => d.ruleId === 'vue/return-in-computed-property',
    );
    expect(returnDiag?.severity).toBe('error');
    expect(returnDiag?.source).toBe('oxlint');
    const propDiag = report.diagnostics.find(
      (d) => d.ruleId === 'vue/no-required-prop-with-default',
    );
    expect(propDiag?.severity).toBe('warn');
    expect(report.score).toBeLessThan(100);
  });

  it('flips a warn-only result to exitCode 1 when failOn is warn', async () => {
    const dir = await fixture({
      'warn.vue':
        '<template><li v-for="i in items" :key="i">{{ i }}</li></template>\n',
    });
    const report = await audit({
      rootDir: dir,
      rules: { 'vue-doctor/template/v-for-has-key': 'warn' },
      failOn: 'warn',
    });
    if (report.warnCount > 0) {
      expect(report.exitCode).toBe(1);
    } else {
      expect(report.exitCode).toBe(0);
    }
  });

  it('exits 0 with failOn=none even when errors are present', async () => {
    const dir = await fixture({
      'Bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      failOn: 'none',
    });
    expect(report.errorCount).toBeGreaterThan(0);
    expect(report.exitCode).toBe(0);
  });

  it('flags a mixed Options/Composition SFC via the sfc pass', async () => {
    const dir = await fixture({
      'mixed.vue':
        '<script setup>const x = 1;</script>\n' +
        '<script>export default { data() {} };</script>\n',
    });
    const report = await audit({ rootDir: dir });
    expect(report.score).toBeLessThan(100);
    const diag = report.diagnostics.find(
      (d) => d.ruleId === 'vue-doctor/sfc/no-mixed-options-and-composition-api',
    );
    expect(diag).toBeDefined();
    expect(diag?.source).toBe('sfc');
    expect(report.exitCode).toBe(1);
  });

  it('defaults rootDir to process.cwd() when not provided', async () => {
    const dir = await fixture({
      'clean.vue': '<template><div /></template>\n',
    });
    const original = process.cwd();
    process.chdir(dir);
    try {
      const report = await audit();
      expect(report.rootDir).toBe(realpathSync(dir));
      expect(report.filesScanned).toBeGreaterThanOrEqual(1);
      expect(report.score).toBe(100);
      expect(report.exitCode).toBe(0);
    } finally {
      process.chdir(original);
    }
  });

  it('includes dead-code diagnostics from knip in the audit report', async () => {
    const dir = await fixture({
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
      }),
      'index.html': '<div id="app"></div>',
      'src/main.ts':
        'import { createApp } from "vue";\ncreateApp({}).mount("#app");',
      'src/unused.ts': 'export const unused = 1;',
    });
    const report = await audit({ rootDir: dir });
    const deadCodeDiags = report.diagnostics.filter(
      (d) => d.source === 'dead-code',
    );
    expect(deadCodeDiags.length).toBeGreaterThan(0);
    expect(
      deadCodeDiags.some((d) => d.ruleId === 'dead-code/unused-file'),
    ).toBe(true);
  });

  it('skips dead-code pass when deadCode config is false', async () => {
    const dir = await fixture({
      'clean.vue': '<template><div /></template>\n',
    });
    const report = await audit({ rootDir: dir, deadCode: false });
    expect(
      report.diagnostics.filter((d) => d.source === 'dead-code'),
    ).toHaveLength(0);
  });

  it('survives dead-code pass failure gracefully', async () => {
    const dir = await fixture({
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
        devDependencies: {
          'vue-tsc': '^2.0.0',
          'eslint-plugin-vue': '^9.0.0',
        },
      }),
      'index.html': '<div id="app"></div>',
      'src/main.ts':
        'import { createApp } from "vue";\ncreateApp({}).mount("#app");',
    });
    const { _knipLoader } = await import('../src/check-dead-code.js');
    vi.spyOn(_knipLoader, 'load').mockRejectedValueOnce(
      new Error('knip failed'),
    );
    const report = await audit({ rootDir: dir });
    expect(report.score).toBe(100);
  });

  it('surfaces a dead-code pass failure under DOCTOR_DEBUG', async () => {
    const dir = await fixture({
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
      }),
      'index.html': '<div id="app"></div>',
      'src/main.ts':
        'import { createApp } from "vue";\ncreateApp({}).mount("#app");',
    });
    const { _knipLoader } = await import('../src/check-dead-code.js');
    vi.spyOn(_knipLoader, 'load').mockRejectedValueOnce(
      new Error('knip exploded'),
    );
    const original = process.env.DOCTOR_DEBUG;
    process.env.DOCTOR_DEBUG = '1';
    const stderrChunks: string[] = [];
    const stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation((chunk: string | Uint8Array): boolean => {
        stderrChunks.push(typeof chunk === 'string' ? chunk : chunk.toString());
        return true;
      });
    try {
      const report = await audit({ rootDir: dir });
      expect(report).toBeDefined();
      expect(stderrChunks.join('')).toContain('dead-code pass failed');
    } finally {
      stderrSpy.mockRestore();
      if (original === undefined) delete process.env.DOCTOR_DEBUG;
      else process.env.DOCTOR_DEBUG = original;
    }
  });

  it('remaps a build-quality diagnostic severity via a rule override', async () => {
    const dir = await fixture({
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
        devDependencies: { 'eslint-plugin-vue': '^9.0.0' },
      }),
    });
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      rules: { 'vue-doctor/build-quality/vue-tsc-in-devDeps': 'error' },
    });
    const diag = report.diagnostics.find(
      (d) => d.ruleId === 'vue-doctor/build-quality/vue-tsc-in-devDeps',
    );
    expect(diag).toBeDefined();
    expect(diag?.severity).toBe('error');
    expect(diag?.source).toBe('project');
    expect(report.exitCode).toBe(1);
  });

  it('disables a build-quality diagnostic via an off rule override', async () => {
    const dir = await fixture({
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
        devDependencies: { 'eslint-plugin-vue': '^9.0.0' },
      }),
    });
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      rules: { 'vue-doctor/build-quality/vue-tsc-in-devDeps': 'off' },
    });
    expect(
      report.diagnostics.some(
        (d) => d.ruleId === 'vue-doctor/build-quality/vue-tsc-in-devDeps',
      ),
    ).toBe(false);
  });

  it('restricts diagnostics to scopeFiles when provided', async () => {
    const dir = await fixture({
      'A.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
      'B.vue': '<template><li v-for="j in items">{{ j }}</li></template>\n',
    });
    const full = await audit({ rootDir: dir, deadCode: false });
    expect(full.diagnostics.length).toBeGreaterThanOrEqual(2);

    const scoped = await audit({
      rootDir: dir,
      deadCode: false,
      scopeFiles: [resolve(dir, 'A.vue')],
    });
    expect(scoped.diagnostics.length).toBeGreaterThan(0);
    expect(scoped.diagnostics.every((d) => d.file.endsWith('A.vue'))).toBe(
      true,
    );
  });

  it('yields an empty diagnostic set when scopeFiles is empty', async () => {
    const dir = await fixture({
      'Bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      scopeFiles: [],
    });
    expect(report.diagnostics).toEqual([]);
    expect(report.score).toBe(100);
  });

  it('suppresses a diagnostic guarded by an inline doctor-disable directive', async () => {
    const dir = await fixture({
      'Bad.vue': [
        '<template>',
        '  <!-- doctor-disable-next-line v-for-has-key -->',
        '  <li v-for="i in items">{{ i }}</li>',
        '</template>',
        '',
      ].join('\n'),
    });
    const report = await audit({ rootDir: dir, deadCode: false });
    expect(report.diagnostics).toEqual([]);
    expect(report.score).toBe(100);
    expect(report.exitCode).toBe(0);
  });

  it('surfaces the suppressed diagnostic when respectInlineDisables is false', async () => {
    const dir = await fixture({
      'Bad.vue': [
        '<template>',
        '  <!-- doctor-disable-next-line v-for-has-key -->',
        '  <li v-for="i in items">{{ i }}</li>',
        '</template>',
        '',
      ].join('\n'),
    });
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      respectInlineDisables: false,
    });
    expect(
      report.diagnostics.some((d) => d.ruleId.includes('v-for-has-key')),
    ).toBe(true);
    expect(report.exitCode).toBe(1);
  });

  it('skips the lint passes when lint is false', async () => {
    const dir = await fixture({
      'Bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const full = await audit({ rootDir: dir, deadCode: false });
    expect(full.diagnostics.length).toBeGreaterThan(0);

    const noLint = await audit({ rootDir: dir, deadCode: false, lint: false });
    expect(noLint.diagnostics).toEqual([]);
    expect(noLint.score).toBe(100);
    expect(noLint.exitCode).toBe(0);
  });

  it('populates timings with template, sfc, script, deadCode, and total fields', async () => {
    const dir = await fixture({
      'Bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({ rootDir: dir, deadCode: false });
    expect(report.timings).toBeDefined();
    expect(report.timings!.template).toBeGreaterThanOrEqual(0);
    expect(report.timings!.sfc).toBeGreaterThanOrEqual(0);
    expect(report.timings!.script).toBeGreaterThanOrEqual(0);
    expect(report.timings!.deadCode).toBe(0);
    expect(report.timings!.total).toBeGreaterThan(0);
  });

  it('populates timings.deadCode when dead code pass runs', async () => {
    const dir = await fixture({
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
      }),
      'index.html': '<div id="app"></div>',
      'src/main.ts':
        'import { createApp } from "vue";\ncreateApp({}).mount("#app");',
      'src/unused.ts': 'export const unused = 1;',
    });
    const report = await audit({ rootDir: dir });
    expect(report.timings!.deadCode).toBeGreaterThan(0);
  });

  it('populates ruleCounts mapping ruleId to occurrence count', async () => {
    const dir = await fixture({
      'Bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({ rootDir: dir, deadCode: false });
    expect(report.ruleCounts).toBeDefined();
    const vForKeyDiags = report.diagnostics.filter((d) =>
      d.ruleId.includes('v-for-has-key'),
    );
    expect(vForKeyDiags.length).toBeGreaterThan(0);
    expect(report.ruleCounts!['vue-doctor/template/v-for-has-key']).toBe(
      vForKeyDiags.length,
    );
  });

  it('ruleCounts sums occurrences across all passes', async () => {
    const dir = await fixture({
      'Bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
      'package.json': JSON.stringify({
        name: 'test',
        dependencies: { vue: '^3.0.0' },
      }),
      'index.html': '<div id="app"></div>',
      'src/main.ts':
        'import { createApp } from "vue";\ncreateApp({}).mount("#app");',
      'src/unused.ts': 'export const unused = 1;',
    });
    const report = await audit({ rootDir: dir });
    const totalRules = Object.values(report.ruleCounts ?? {}).reduce(
      (sum, count) => sum + count,
      0,
    );
    expect(totalRules).toBe(report.diagnostics.length);
  });
});

describe('audit threshold gate', () => {
  function warnFixture(): Promise<string> {
    return fixture({
      'Component.vue':
        '<template>\n  <Item v-for="x in xs" :key="x.id" :style="{ bold: true }" />\n</template>\n',
    });
  }

  it('exits 1 under the threshold and 0 at or above it (known score 98)', async () => {
    const dir = await warnFixture();
    const under = await audit({ rootDir: dir, deadCode: false, threshold: 99 });
    expect(under.score).toBe(98);
    expect(under.errorCount).toBe(0);
    expect(under.scoreResult.passed).toBe(false);
    expect(under.exitCode).toBe(1);

    const equal = await audit({ rootDir: dir, deadCode: false, threshold: 98 });
    expect(equal.scoreResult.passed).toBe(true);
    expect(equal.exitCode).toBe(0);

    const over = await audit({ rootDir: dir, deadCode: false, threshold: 90 });
    expect(over.exitCode).toBe(0);
  });

  it('exits 0 when no threshold is given (default 0)', async () => {
    const dir = await warnFixture();
    const report = await audit({ rootDir: dir, deadCode: false });
    expect(report.score).toBe(98);
    expect(report.exitCode).toBe(0);
  });

  it('exits 1 under the threshold even with failOn none', async () => {
    const dir = await warnFixture();
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      threshold: 99,
      failOn: 'none',
    });
    expect(report.exitCode).toBe(1);
  });

  it('exits 1 on an error finding while the score is over the threshold', async () => {
    const dir = await fixture({
      'bad.vue': '<template><li v-for="i in items">{{ i }}</li></template>\n',
    });
    const report = await audit({
      rootDir: dir,
      deadCode: false,
      threshold: 50,
    });
    expect(report.score).toBeGreaterThan(50);
    expect(report.scoreResult.passed).toBe(true);
    expect(report.errorCount).toBeGreaterThanOrEqual(1);
    expect(report.exitCode).toBe(1);
  });
});
