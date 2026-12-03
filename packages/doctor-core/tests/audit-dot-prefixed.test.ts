import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { audit } from '../src/audit.js';

describe('audit of a dot-prefixed file name', () => {
  it('reports template findings in `..foo.vue`', async () => {
    const root = mkdtempSync(join(tmpdir(), 'doctor-dot-prefixed-'));
    writeFileSync(join(root, 'package.json'), '{"name":"x"}\n');
    writeFileSync(
      join(root, '..foo.vue'),
      [
        '<template><ul><li v-for="i in items">{{ i }}</li></ul></template>',
        '<script setup lang="ts">const items = [1];</script>',
        '',
      ].join('\n'),
    );
    const report = await audit({
      rootDir: root,
      deadCode: false,
      scopeFiles: [join(root, '..foo.vue')],
    });
    expect(report.diagnostics.map((d) => d.ruleId)).toContain(
      'vue-doctor/template/v-for-has-key',
    );
  });
});
