import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { scaffoldCiWorkflow } from '../src/ci/scaffold-workflow.js';
import {
  planCiUpgrade,
  upgradeWorkflowSource,
} from '../src/ci/upgrade-workflow.js';

const OLD = `name: doctor
on: [pull_request]
jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4 # keep this comment
      - name: Custom step the user added
        run: echo hi
      - uses: geoql/doctor-action@v1.3.0
        with:
          framework: nuxt
          diff: 'true'
          threshold: '80'
`;

describe('upgradeWorkflowSource', () => {
  it('moves an old workflow to the current action, checkout and inputs, keeping user edits', () => {
    const { content, changes, notes } = upgradeWorkflowSource(OLD);
    expect(content).toContain(
      '      - uses: actions/checkout@v7 # keep this comment',
    );
    expect(content).toContain('      - uses: geoql/doctor-action@v2');
    expect(content).toContain('          scope: files\n');
    expect(content).not.toContain('diff:');
    expect(content).toContain('run: echo hi');
    expect(content).toContain("threshold: '80'");
    expect(changes.map((c) => c.line)).toEqual([7, 10, 13]);
    expect(changes.map((c) => c.reason)).toEqual([
      'actions/checkout v4 → v7',
      'doctor-action v1.3.0 → v2',
      "deprecated diff: 'true' → scope: files",
    ]);
    expect(notes).toEqual([]);
  });

  it('is idempotent', () => {
    const once = upgradeWorkflowSource(OLD).content;
    expect(upgradeWorkflowSource(once)).toEqual({
      content: once,
      changes: [],
      notes: [],
    });
  });

  it('drops diff when scope is already set, and drops diff: false', () => {
    const { content, changes } = upgradeWorkflowSource(
      `      - uses: geoql/doctor-action@v2\n        with:\n          scope: changed\n          diff: "true"\n          diff: false\n`,
    );
    expect(content).toBe(
      `      - uses: geoql/doctor-action@v2\n        with:\n          scope: changed\n`,
    );
    expect(changes.map((c) => c.after)).toEqual([null, null]);
  });

  it('leaves SHA, branch and newer pins alone and notes non-version pins', () => {
    const src = [
      'uses: geoql/doctor-action@0123456789abcdef0123456789abcdef01234567',
      'uses: geoql/doctor-action@v2.2.3',
      'uses: geoql/doctor-action@main',
      'uses: actions/checkout@v7',
      'uses: actions/checkout@v9',
    ].join('\n');
    const { content, changes, notes } = upgradeWorkflowSource(src);
    expect(content).toBe(src);
    expect(changes).toEqual([]);
    expect(notes).toEqual([
      'line 1: geoql/doctor-action is pinned to 0123456789abcdef0123456789abcdef01234567; left as is',
      'line 3: geoql/doctor-action is pinned to main; left as is',
    ]);
  });

  it('leaves what ci install writes today untouched', async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-ci-up-')));
    const plan = await scaffoldCiWorkflow({
      bin: 'vue-doctor',
      framework: 'vue',
      dir,
      provider: 'github',
      pr: true,
    });
    for (const write of plan.writes) {
      expect(upgradeWorkflowSource(write.content).changes).toEqual([]);
    }
  });
});

describe('planCiUpgrade', () => {
  it('plans every doctor workflow and skips others', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-ci-plan-')));
    const wf = join(root, '.github', 'workflows');
    mkdirSync(wf, { recursive: true });
    writeFileSync(join(wf, 'doctor.yml'), OLD);
    writeFileSync(join(wf, 'build.yaml'), 'uses: actions/checkout@v4\n');
    writeFileSync(join(wf, 'notes.txt'), 'geoql/doctor-action@v1');
    const plan = await planCiUpgrade(root);
    expect(plan.map((p) => p.path)).toEqual([join(wf, 'doctor.yml')]);
    expect(plan[0]!.changes).toHaveLength(3);
  });

  it('returns nothing without a workflows dir', async () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'doctor-ci-none-')));
    expect(await planCiUpgrade(root)).toEqual([]);
  });
});
