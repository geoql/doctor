import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseSync } from 'oxc-parser';

export interface NuxtConfigInfo {
  compatibilityVersion?: number;
  compatibilityDate?: string;
  nitroPreset?: string;
  modules?: string[];
  importsAutoImport?: boolean;
  hasRuntimeConfig?: boolean;
  htmlLang?: string;
  /** `nitroLegacy` is set (boolean true or an options object). */
  nitroLegacy?: boolean;
  /** `experimental.nitroAutoImports: true` restores server auto-imports. */
  nitroAutoImports?: boolean;
  /** Dotted paths of config options removed in Nuxt 5. */
  removedNuxt5Options?: string[];
}

const REMOVED_EXPERIMENTAL_OPTIONS = new Set([
  'externalVue',
  'serverAppConfig',
  'normalizeComponentNames',
  'viteEnvironmentApi',
  'routeTypedFetch',
  'renderJsonPayloads',
  'inlineErrorRendering',
]);

const REMOVED_APP_OPTIONS = new Set(['rootId', 'teleportId']);

interface AstNode {
  type: string;
  [key: string]: unknown;
}

const CONFIG_FILES = ['nuxt.config.ts', 'nuxt.config.js', 'nuxt.config.mjs'];

async function readConfigSource(dir: string): Promise<string | null> {
  for (const name of CONFIG_FILES) {
    try {
      return await readFile(join(dir, name), 'utf8');
    } catch {
      continue;
    }
  }
  return null;
}

function* objectEntries(obj: AstNode): Generator<[string, AstNode]> {
  for (const prop of obj.properties as AstNode[]) {
    if (prop.type !== 'Property') continue;
    const key = prop.key as AstNode;
    if (key.type !== 'Identifier') continue;
    yield [key.name as string, prop.value as AstNode];
  }
}

function findEntry(obj: AstNode, name: string): AstNode | undefined {
  for (const [key, value] of objectEntries(obj)) {
    if (key === name) return value;
  }
  return undefined;
}

function stringLiteral(node: AstNode): string | undefined {
  return node.type === 'Literal' && typeof node.value === 'string'
    ? node.value
    : undefined;
}

function unwrapDefault(decl: AstNode): AstNode | null {
  if (decl.type !== 'CallExpression') return decl;
  const callee = decl.callee as AstNode;
  if (callee.type !== 'Identifier') return null;
  if (callee.name !== 'defineNuxtConfig') return null;
  return (decl.arguments as AstNode[])[0] ?? null;
}

function extractConfigObject(source: string): AstNode | null {
  const result = parseSync('nuxt.config.ts', source, {
    sourceType: 'module',
    lang: 'ts',
  });
  const body = (result.program as unknown as AstNode).body as AstNode[];
  const exported = body.find((n) => n.type === 'ExportDefaultDeclaration');
  if (!exported) return null;
  const node = unwrapDefault(exported.declaration as AstNode);
  if (!node) return null;
  return node.type === 'ObjectExpression' ? node : null;
}

function readNitroPreset(value: AstNode): string | undefined {
  if (value.type !== 'ObjectExpression') return undefined;
  const preset = findEntry(value, 'preset');
  return preset ? stringLiteral(preset) : undefined;
}

function readImportsAutoImport(value: AstNode): boolean | undefined {
  if (value.type !== 'ObjectExpression') return undefined;
  const node = findEntry(value, 'autoImport');
  if (node?.type === 'Literal' && typeof node.value === 'boolean') {
    return node.value;
  }
  return undefined;
}

function readModules(value: AstNode): string[] | undefined {
  if (value.type !== 'ArrayExpression') return undefined;
  const out: string[] = [];
  for (const element of value.elements as (AstNode | null)[]) {
    if (!element) continue;
    const str = stringLiteral(element);
    if (str !== undefined) out.push(str);
  }
  return out;
}

function readCompatibility(value: AstNode): number | undefined {
  return value.type === 'Literal' && typeof value.value === 'number'
    ? value.value
    : undefined;
}

function readTrueBoolean(value: AstNode): boolean | undefined {
  return value.type === 'Literal' && value.value === true ? true : undefined;
}

function readNitroLegacy(value: AstNode): boolean {
  if (value.type === 'ObjectExpression') return true;
  return value.type === 'Literal' && value.value === true;
}

function stringKey(prop: AstNode): string | undefined {
  const key = prop.key as AstNode;
  if (key.type === 'Identifier') return key.name as string;
  return stringLiteral(key);
}

function collectRemovedNuxt5Options(
  config: AstNode,
  key: string,
  value: AstNode,
  out: string[],
): void {
  if (key === 'generate') {
    out.push('generate');
    return;
  }
  if (key === 'experimental' && value.type === 'ObjectExpression') {
    for (const [name] of objectEntries(value)) {
      if (REMOVED_EXPERIMENTAL_OPTIONS.has(name)) {
        out.push(`experimental.${name}`);
      }
    }
    return;
  }
  if (key === 'app' && value.type === 'ObjectExpression') {
    for (const [name] of objectEntries(value)) {
      if (REMOVED_APP_OPTIONS.has(name)) out.push(`app.${name}`);
    }
    return;
  }
  if (key === 'routeRules' && value.type === 'ObjectExpression') {
    for (const prop of value.properties as AstNode[]) {
      if (prop.type !== 'Property') continue;
      const pattern = stringKey(prop);
      const rule = prop.value as AstNode;
      if (pattern === undefined || rule.type !== 'ObjectExpression') continue;
      if (findEntry(rule, 'experimentalNoScripts') !== undefined) {
        out.push(`routeRules['${pattern}'].experimentalNoScripts`);
      }
    }
  }
}

function readHtmlLang(value: AstNode): string | undefined {
  if (value.type !== 'ObjectExpression') return undefined;
  const head = findEntry(value, 'head');
  if (head?.type !== 'ObjectExpression') return undefined;
  const htmlAttrs = findEntry(head, 'htmlAttrs');
  if (htmlAttrs?.type !== 'ObjectExpression') return undefined;
  const lang = findEntry(htmlAttrs, 'lang');
  return lang ? stringLiteral(lang) : undefined;
}

function isNoindexDirective(value: string): boolean {
  return /\b(?:noindex|none)\b/i.test(value);
}

function headersSetNoindex(headers: AstNode): boolean {
  if (headers.type !== 'ObjectExpression') return false;
  for (const prop of headers.properties as AstNode[]) {
    if (prop.type !== 'Property') continue;
    const key = prop.key as AstNode;
    const name =
      key.type === 'Identifier' ? (key.name as string) : stringLiteral(key);
    if (name?.toLowerCase() !== 'x-robots-tag') continue;
    const value = stringLiteral(prop.value as AstNode);
    if (value !== undefined && isNoindexDirective(value)) return true;
  }
  return false;
}

function ruleIsNoindex(rule: AstNode): boolean {
  if (rule.type !== 'ObjectExpression') return false;
  const robots = findEntry(rule, 'robots');
  if (robots?.type === 'Literal') {
    if (robots.value === false) return true;
    if (typeof robots.value === 'string' && isNoindexDirective(robots.value))
      return true;
  }
  const headers = findEntry(rule, 'headers');
  return headers !== undefined && headersSetNoindex(headers);
}

/**
 * Route patterns whose `routeRules` entry keeps the route out of search
 * indexes: `robots: false`, a `noindex` robots string, or an `X-Robots-Tag`
 * header carrying `noindex`. Synchronous so per-file SFC rules can call it.
 */
export function parseNoindexRoutePatterns(source: string): string[] {
  const config = extractConfigObject(source);
  if (!config) return [];
  const routeRules = findEntry(config, 'routeRules');
  if (routeRules?.type !== 'ObjectExpression') return [];
  const patterns: string[] = [];
  for (const prop of routeRules.properties as AstNode[]) {
    if (prop.type !== 'Property') continue;
    const pattern = stringLiteral(prop.key as AstNode);
    if (pattern === undefined) continue;
    if (ruleIsNoindex(prop.value as AstNode)) patterns.push(pattern);
  }
  return patterns;
}

export async function parseNuxtConfig(
  dir: string,
): Promise<NuxtConfigInfo | null> {
  const source = await readConfigSource(dir);
  if (source === null) return null;

  const info: NuxtConfigInfo = {};
  const config = extractConfigObject(source);
  if (!config) return info;
  const removedNuxt5Options: string[] = [];

  for (const [key, value] of objectEntries(config)) {
    if (key === 'compatibilityVersion') {
      const compat = readCompatibility(value);
      if (compat !== undefined) info.compatibilityVersion = compat;
    } else if (key === 'compatibilityDate') {
      const date = stringLiteral(value);
      if (date !== undefined) info.compatibilityDate = date;
    } else if (key === 'nitro') {
      const preset = readNitroPreset(value);
      if (preset !== undefined) info.nitroPreset = preset;
    } else if (key === 'modules') {
      const modules = readModules(value);
      if (modules !== undefined) info.modules = modules;
    } else if (key === 'imports') {
      const autoImport = readImportsAutoImport(value);
      if (autoImport !== undefined) info.importsAutoImport = autoImport;
    } else if (key === 'runtimeConfig') {
      info.hasRuntimeConfig = true;
    } else if (key === 'app') {
      const lang = readHtmlLang(value);
      if (lang !== undefined) info.htmlLang = lang;
    } else if (key === 'nitroLegacy') {
      if (readNitroLegacy(value)) info.nitroLegacy = true;
    } else if (key === 'experimental') {
      if (value.type === 'ObjectExpression') {
        const nitroAutoImports = findEntry(value, 'nitroAutoImports');
        if (nitroAutoImports && readTrueBoolean(nitroAutoImports)) {
          info.nitroAutoImports = true;
        }
      }
    }
    collectRemovedNuxt5Options(config, key, value, removedNuxt5Options);
  }
  if (removedNuxt5Options.length > 0) {
    info.removedNuxt5Options = removedNuxt5Options;
  }
  return info;
}
