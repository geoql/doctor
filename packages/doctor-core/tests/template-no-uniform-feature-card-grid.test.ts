import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vite-plus/test';
import { clearSfcCache } from '../src/template/parse-sfc.js';
import { runTemplatePass } from '../src/template/run.js';

let counter = 0;

async function writeVue(content: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'geoql-doctor-cards-'));
  const path = join(dir, `Comp${counter++}.vue`);
  await writeFile(path, content);
  return path;
}

const RULE = 'vue-doctor/design/no-uniform-feature-card-grid';

beforeEach(() => {
  clearSfcCache();
});

describe('runTemplatePass — no-uniform-feature-card-grid', () => {
  it('flags a 3-col grid of three identical cards', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-3"><div class="card p-4">a</div><div class="card p-4">b</div><div class="card p-4">c</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    const diag = diags.find((d) => d.ruleId === RULE);
    expect(diag).toBeDefined();
    expect(diag?.severity).toBe('warn');
    expect(diags.filter((d) => d.ruleId === RULE)).toHaveLength(1);
  });

  it('does not flag a grid whose cards differ', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-3"><div class="card col-span-2">a</div><div class="card">b</div><div class="card">c</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag a non-grid parent', async () => {
    const path = await writeVue(
      '<template><div class="flex"><div class="card">a</div><div class="card">b</div><div class="card">c</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag a grid without a matching grid-cols count', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-6"><div class="card">a</div><div class="card">b</div><div class="card">c</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag fewer than three cards', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-2"><div class="card">a</div><div class="card">b</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag identical classless cards', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-3"><div>a</div><div>b</div><div>c</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('flags a uniform feature-card grid of identical icon, title, and text cards', async () => {
    const card = (title: string) =>
      `<div class="card p-4"><Icon name="ph:zap" class="size-5" /><h3 class="font-semibold">${title}</h3><p class="text-sm">Short copy.</p></div>`;
    const path = await writeVue(
      `<template><div class="grid gap-4 md:grid-cols-3">${card('Fast')}${card('Private')}${card('Global')}</div></template>`,
    );
    const diags = await runTemplatePass({ files: [path] });
    const diag = diags.find((d) => d.ruleId === RULE);
    expect(diag).toBeDefined();
    expect(diags.filter((d) => d.ruleId === RULE)).toHaveLength(1);
  });

  it('still flags identical component cards that carry content through props', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-3"><FeatureCard title="Fast" class="p-4" /><FeatureCard title="Private" class="p-4" /><FeatureCard title="Global" class="p-4" /></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.filter((d) => d.ruleId === RULE)).toHaveLength(1);
  });

  it('does not flag a TabsList tab bar of identical TabsTrigger controls', async () => {
    const path = await writeVue(
      '<template><TabsList class="grid w-full grid-cols-3"><TabsTrigger value="embed" class="gap-1.5">Embed</TabsTrigger><TabsTrigger value="static" class="gap-1.5">Static</TabsTrigger><TabsTrigger value="code" class="gap-1.5">Code</TabsTrigger></TabsList></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag a grid whose children are tab triggers without a TabsList parent', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-3"><TabsTrigger value="a" class="tab">A</TabsTrigger><TabsTrigger value="b" class="tab">B</TabsTrigger><TabsTrigger value="c" class="tab">C</TabsTrigger></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag an ARIA tablist grid of role=tab buttons', async () => {
    const path = await writeVue(
      '<template><div role="tablist" class="grid grid-cols-3"><button role="tab" class="tab">One</button><button role="tab" class="tab">Two</button><button role="tab" class="tab">Three</button></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag a kebab-case tabs-list tab bar', async () => {
    const path = await writeVue(
      '<template><tabs-list class="grid grid-cols-3"><tabs-trigger value="a" class="tab">A</tabs-trigger><tabs-trigger value="b" class="tab">B</tabs-trigger><tabs-trigger value="c" class="tab">C</tabs-trigger></tabs-list></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag a grid of Skeleton loading placeholders inside a loading block', async () => {
    const path = await writeVue(
      '<template><div v-if="isLoading" class="space-y-6"><div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Skeleton class="h-32" /><Skeleton class="h-32" /><Skeleton class="h-32" /></div><Skeleton class="h-64" /></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('does not flag a grid of placeholder, shimmer, or skeleton variants', async () => {
    const path = await writeVue(
      '<template><div class="grid grid-cols-3"><CardSkeleton class="h-32" /><loading-placeholder class="h-32" /><ShimmerBlock class="h-32" /></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.some((d) => d.ruleId === RULE)).toBe(false);
  });

  it('still flags a card grid when the parent has a valueless role attribute', async () => {
    const path = await writeVue(
      '<template><div role class="grid grid-cols-3"><div class="card p-4">a</div><div class="card p-4">b</div><div class="card p-4">c</div></div></template>',
    );
    const diags = await runTemplatePass({ files: [path] });
    expect(diags.filter((d) => d.ruleId === RULE)).toHaveLength(1);
  });
});
