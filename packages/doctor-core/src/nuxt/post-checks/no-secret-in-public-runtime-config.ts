import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseSync } from 'oxc-parser';
import type { ProjectInfo } from '../../types/project-info.js';
import type { NuxtPostCheckIssue } from './types.js';

const RULE_ID = 'nuxt-doctor/security/no-secret-in-public-runtime-config';

const SECRET_KEY =
  /secret|password|passwd|token|jwt|api[-_]?key|private[-_]?key|bearer|credential/i;

const CONFIG_FILES = ['nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs'];

// Browser-safe tokens documented by their providers. When the value is
// statically known it must match the documented public format too, so a secret
// pasted under a public name (e.g. a Paddle API key) still fires.
const PUBLIC_TOKEN_RULES: readonly {
  readonly name: RegExp;
  readonly value: RegExp;
}[] = [
  // Paddle.js client-side token: `live_…` / `test_…`. Paddle API keys look
  // like `pdl_live_apikey_…` and are not matched.
  {
    name: /paddle[-_]?(?:(?:js|live|test|sandbox)[-_]?)?client[-_]?token/i,
    value: /^(?:live|test)_[a-z0-9]{8,}$/i,
  },
];

// Stripe publishable keys are `pk_live_…` / `pk_test_…`; Stripe secret keys
// use `sk_` / `rk_`, so the prefix alone is decisive.
const PUBLISHABLE_KEY_VALUE = /^(?:pk|pk_extended)_(?:live|test)_[a-zA-Z0-9]+$/;

interface AstNode {
  type: string;
  [key: string]: unknown;
}

/** String literals a config value can resolve to (nullish/logical branches). */
function collectLiteralStrings(value: AstNode, out: string[]): void {
  if (value.type === 'Literal') {
    if (typeof value.value === 'string') out.push(value.value);
    return;
  }
  if (value.type === 'LogicalExpression') {
    collectLiteralStrings(value.left as AstNode, out);
    collectLiteralStrings(value.right as AstNode, out);
    return;
  }
  if (value.type === 'TSAsExpression' || value.type === 'TSNonNullExpression') {
    collectLiteralStrings(value.expression as AstNode, out);
  }
}

function isDocumentedPublicToken(name: string, value: AstNode): boolean {
  const literals: string[] = [];
  collectLiteralStrings(value, literals);
  const configured = literals.filter((literal) => literal.length > 0);
  const rule = PUBLIC_TOKEN_RULES.find((candidate) =>
    candidate.name.test(name),
  );
  if (rule !== undefined) {
    return configured.every((literal) => rule.value.test(literal));
  }
  return (
    configured.length > 0 &&
    configured.every((literal) => PUBLISHABLE_KEY_VALUE.test(literal))
  );
}

function offsetToPosition(
  source: string,
  offset: number,
): { line: number; column: number } {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset; i++) {
    if (source.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}

async function readConfigSource(
  dir: string,
): Promise<{ source: string; file: string } | null> {
  for (const name of CONFIG_FILES) {
    try {
      const file = join(dir, name);
      return { source: await readFile(file, 'utf8'), file };
    } catch {
      continue;
    }
  }
  return null;
}

function* objectEntries(obj: AstNode): Generator<[string, AstNode, AstNode]> {
  for (const prop of obj.properties as AstNode[]) {
    if (prop.type !== 'Property') continue;
    const key = prop.key as AstNode;
    if (key.type !== 'Identifier') continue;
    yield [key.name as string, prop.value as AstNode, key];
  }
}

function findEntry(obj: AstNode, name: string): AstNode | undefined {
  for (const [key, value] of objectEntries(obj)) {
    if (key === name) return value;
  }
  return undefined;
}

function extractConfigObject(source: string): AstNode | null {
  const result = parseSync('nuxt.config.ts', source, {
    sourceType: 'module',
    lang: 'ts',
  });
  const body = (result.program as unknown as AstNode).body as AstNode[];
  const exported = body.find((n) => n.type === 'ExportDefaultDeclaration');
  if (!exported) return null;
  const decl = exported.declaration as AstNode;
  if (decl.type === 'ObjectExpression') return decl;
  if (decl.type !== 'CallExpression') return null;
  const callee = decl.callee as AstNode;
  if (callee.type !== 'Identifier' || callee.name !== 'defineNuxtConfig') {
    return null;
  }
  const arg = (decl.arguments as AstNode[])[0];
  return arg?.type === 'ObjectExpression' ? arg : null;
}

export async function checkNoSecretInPublicRuntimeConfig(
  projectInfo: ProjectInfo,
): Promise<NuxtPostCheckIssue[]> {
  if (projectInfo.packageJsonPath === null) return [];

  const config = await readConfigSource(projectInfo.rootDirectory);
  if (config === null) return [];

  const root = extractConfigObject(config.source);
  if (!root) return [];

  const runtimeConfig = findEntry(root, 'runtimeConfig');
  if (runtimeConfig?.type !== 'ObjectExpression') return [];

  const publicBlock = findEntry(runtimeConfig, 'public');
  if (publicBlock?.type !== 'ObjectExpression') return [];

  const issues: NuxtPostCheckIssue[] = [];
  for (const [name, value, keyNode] of objectEntries(publicBlock)) {
    if (!SECRET_KEY.test(name)) continue;
    if (isDocumentedPublicToken(name, value)) continue;
    const offset = keyNode.start as number;
    const position = offsetToPosition(config.source, offset);
    issues.push({
      ruleId: RULE_ID,
      file: config.file,
      line: position.line,
      column: position.column,
      severity: 'error',
      message: `runtimeConfig.public.${name} is serialized to the client bundle, exposing the secret. Move it to the private root of runtimeConfig.`,
      recommendation: `Move ${name} out of runtimeConfig.public to the top level of runtimeConfig so it stays server-only.`,
    });
  }
  return issues;
}
