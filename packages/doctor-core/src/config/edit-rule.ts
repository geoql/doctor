import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { stripJsonComments } from '../build-quality/strip-json-comments.js';
import { pathExists } from '../project-info/path-exists.js';
import { RULE_REGISTRY, RULE_TAGS } from '../rule-registry.js';
import { isRetiredRuleId, retiredRuleMessage } from './retired-rules.js';
import type { Severity } from '../types.js';

export type RuleLevel = Severity | 'off';

const LEVELS: readonly RuleLevel[] = ['error', 'warn', 'info', 'off'];

const SOURCE_CONFIG_FILES = [
  'doctor.config.ts',
  'doctor.config.mts',
  'doctor.config.js',
  'doctor.config.mjs',
];
const JSON_CONFIG_FILES = ['doctor.config.json', 'doctor.config.jsonc'];

export interface SetRuleLevelOptions {
  readonly dir: string;
  readonly ruleId: string;
  readonly level: string;
  /** Plan the edit without writing. */
  readonly dryRun?: boolean;
}

export interface SetRuleLevelResult {
  /** The config file that was (or would be) written. */
  readonly path: string;
  /** True when no config existed and a `doctor.config.json` was created. */
  readonly created: boolean;
  readonly level: RuleLevel;
  readonly content: string;
}

export function isRuleLevel(value: string): value is RuleLevel {
  return (LEVELS as readonly string[]).includes(value);
}

/** The registry default severity for a rule id, or `null` when unknown. */
export function defaultRuleLevel(ruleId: string): Severity | null {
  return RULE_REGISTRY.find((rule) => rule.id === ruleId)?.severity ?? null;
}

interface JsonConfig {
  rules?: Record<string, string>;
  [key: string]: unknown;
}

function withRule(config: JsonConfig, ruleId: string, level: RuleLevel) {
  return { ...config, rules: { ...(config.rules ?? {}), [ruleId]: level } };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/**
 * Insert or update `rules['<id>']` in a TS/JS config without a full AST
 * round-trip, so comments and formatting survive. Handles the shapes
 * `init` writes (`defineConfig({ ... })`, `export default { ... }`), with
 * or without an existing `rules` block. Returns `null` when the file has a
 * shape it cannot edit safely.
 */
export function upsertRuleInSource(
  source: string,
  ruleId: string,
  level: RuleLevel,
): string | null {
  const entry = `'${ruleId}': '${level}'`;
  const existing = new RegExp(
    `(['"])${escapeRegExp(ruleId)}\\1\\s*:\\s*(['"])(?:error|warn|info|off)\\2`,
  );
  if (existing.test(source)) return source.replace(existing, entry);
  const rulesBlock = /\brules\s*:\s*\{/;
  if (rulesBlock.test(source)) {
    return source.replace(rulesBlock, (match) => `${match}\n    ${entry},`);
  }
  const configObject = /(?:defineConfig\(\s*\{|export\s+default\s*\{)/;
  if (configObject.test(source)) {
    return source.replace(
      configObject,
      (match) => `${match}\n  rules: {\n    ${entry},\n  },`,
    );
  }
  return null;
}

async function firstExisting(
  dir: string,
  names: readonly string[],
): Promise<string | null> {
  for (const name of names) {
    const path = join(dir, name);
    if (await pathExists(path)) return path;
  }
  return null;
}

interface ConfigEdit {
  /** Edit a JSON config object (doctor.config.json or package.json#doctor). */
  readonly json: (config: JsonConfig) => JsonConfig;
  /** Edit TS/JS source text; `null` when the shape cannot be edited safely. */
  readonly source: (source: string) => string | null;
  /** What to add by hand when the source cannot be edited. */
  readonly manual: string;
}

interface EditResult {
  readonly path: string;
  readonly created: boolean;
  readonly content: string;
}

/**
 * Apply one edit to the project's doctor config, the way `init` lays it out:
 * an existing `doctor.config.{ts,mts,js,mjs}` is edited in place, a
 * `doctor.config.json{,c}` or `package.json#doctor` is edited as data, and
 * with no config at all a `doctor.config.json` is created.
 */
async function editConfig(
  dir: string,
  edit: ConfigEdit,
  dryRun: boolean | undefined,
): Promise<EditResult> {
  let path: string;
  let content: string;
  let created = false;

  const sourcePath = await firstExisting(dir, SOURCE_CONFIG_FILES);
  const jsonPath = await firstExisting(dir, JSON_CONFIG_FILES);
  const packageJsonPath = join(dir, 'package.json');
  const pkg = (await pathExists(packageJsonPath))
    ? (JSON.parse(await readFile(packageJsonPath, 'utf8')) as {
        doctor?: JsonConfig;
        [key: string]: unknown;
      })
    : null;

  if (sourcePath) {
    path = sourcePath;
    const edited = edit.source(await readFile(sourcePath, 'utf8'));
    if (edited === null) {
      throw new Error(
        `cannot edit ${sourcePath} automatically; ${edit.manual} by hand.`,
      );
    }
    content = edited;
  } else if (jsonPath) {
    path = jsonPath;
    const config = JSON.parse(
      stripJsonComments(await readFile(jsonPath, 'utf8')),
    ) as JsonConfig;
    content = `${JSON.stringify(edit.json(config), null, 2)}\n`;
  } else if (pkg?.doctor !== undefined) {
    path = packageJsonPath;
    content = `${JSON.stringify({ ...pkg, doctor: edit.json(pkg.doctor) }, null, 2)}\n`;
  } else {
    path = join(dir, 'doctor.config.json');
    created = true;
    content = `${JSON.stringify(edit.json({}), null, 2)}\n`;
  }

  if (!dryRun) await writeFile(path, content, 'utf8');
  return { path, created, content };
}

function assertLevel(level: string): RuleLevel {
  if (!isRuleLevel(level)) {
    throw new Error(
      `invalid level '${level}' (expected: off | info | warn | error)`,
    );
  }
  return level;
}

/**
 * Set a rule's level in the project's doctor config (see {@link editConfig}).
 * Throws on an unknown rule id or level, or a TS/JS config it cannot edit
 * safely.
 */
export async function setRuleLevel(
  options: SetRuleLevelOptions,
): Promise<SetRuleLevelResult> {
  const { dir, ruleId } = options;
  if (isRetiredRuleId(ruleId)) {
    throw new Error(`${retiredRuleMessage(ruleId)}; it cannot be set.`);
  }
  if (defaultRuleLevel(ruleId) === null) {
    throw new Error(
      `unknown rule '${ruleId}'. Run \`list-rules\` to see registered rules.`,
    );
  }
  const level = assertLevel(options.level);
  const result = await editConfig(
    dir,
    {
      json: (config) => withRule(config, ruleId, level),
      source: (source) => upsertRuleInSource(source, ruleId, level),
      manual: `add \`rules: { '${ruleId}': '${level}' }\` to it`,
    },
    options.dryRun,
  );
  return { ...result, level };
}

export interface SetCategoryLevelOptions {
  readonly dir: string;
  readonly category: string;
  readonly level: string;
  readonly dryRun?: boolean;
}

export interface SetCategoryLevelResult extends SetRuleLevelResult {
  /** Every rule id the edit set, sorted. */
  readonly ruleIds: readonly string[];
}

/**
 * Set every registered rule of one category to `level` in the project's
 * doctor config, as explicit `rules` entries (the config has no per-category
 * key). Throws on an unknown category or level.
 */
export async function setCategoryLevel(
  options: SetCategoryLevelOptions,
): Promise<SetCategoryLevelResult> {
  const ruleIds = RULE_REGISTRY.filter(
    (rule) => rule.category === options.category,
  )
    .map((rule) => rule.id)
    .sort();
  if (ruleIds.length === 0) {
    const known = [...new Set(RULE_REGISTRY.map((r) => r.category))].sort();
    throw new Error(
      `unknown category '${options.category}' (expected: ${known.join(' | ')})`,
    );
  }
  const level = assertLevel(options.level);
  const result = await editConfig(
    options.dir,
    {
      json: (config) =>
        ruleIds.reduce((acc, id) => withRule(acc, id, level), config),
      source: (source) =>
        ruleIds.reduce<string | null>(
          (acc, id) =>
            acc === null ? null : upsertRuleInSource(acc, id, level),
          source,
        ),
      manual: `set the ${ruleIds.length} '${options.category}' rules to '${level}' in \`rules\``,
    },
    options.dryRun,
  );
  return { ...result, level, ruleIds };
}

export interface SetTagIgnoredOptions {
  readonly dir: string;
  readonly tag: string;
  /** `true` adds the tag to `ignore.tags`, `false` removes it. */
  readonly ignored: boolean;
  readonly dryRun?: boolean;
}

export interface SetTagIgnoredResult {
  readonly path: string;
  readonly created: boolean;
  readonly content: string;
  /** `ignore.tags` after the edit. */
  readonly tags: readonly string[];
}

function withIgnoredTag(
  config: JsonConfig,
  tag: string,
  ignored: boolean,
): { config: JsonConfig; tags: string[] } {
  const ignore = (config.ignore ?? {}) as { tags?: string[] };
  const current = ignore.tags ?? [];
  if (!ignored && !current.includes(tag)) return { config, tags: current };
  const tags = ignored
    ? [...new Set([...current, tag])]
    : current.filter((t) => t !== tag);
  return { config: { ...config, ignore: { ...ignore, tags } }, tags };
}

const SOURCE_TAGS_ARRAY =
  /(\bignore\s*:\s*\{[^{}]*?\btags\s*:\s*\[)([^\]]*)(\])/;

function parseTagList(list: string): string[] {
  return list
    .split(',')
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
    .filter((item) => item !== '');
}

/**
 * Add or remove a tag in `ignore.tags` of a TS/JS config without an AST
 * round-trip. Handles an existing `ignore: { tags: [...] }`, an `ignore`
 * block without `tags`, and no `ignore` block at all. `null` when the shape
 * cannot be edited safely.
 */
export function upsertIgnoredTagInSource(
  source: string,
  tag: string,
  ignored: boolean,
): string | null {
  const match = SOURCE_TAGS_ARRAY.exec(source);
  if (match) {
    const items = parseTagList(match[2]);
    const next = ignored
      ? [...new Set([...items, tag])]
      : items.filter((item) => item !== tag);
    const list = next.map((item) => `'${item}'`).join(', ');
    return source.replace(SOURCE_TAGS_ARRAY, `$1${list}$3`);
  }
  if (!ignored) return source;
  const ignoreBlock = /\bignore\s*:\s*\{/;
  if (ignoreBlock.test(source)) {
    return source.replace(
      ignoreBlock,
      (block) => `${block}\n    tags: ['${tag}'],`,
    );
  }
  const configObject = /(?:defineConfig\(\s*\{|export\s+default\s*\{)/;
  if (configObject.test(source)) {
    return source.replace(
      configObject,
      (open) => `${open}\n  ignore: {\n    tags: ['${tag}'],\n  },`,
    );
  }
  return null;
}

/**
 * Add a tag to (or remove it from) `ignore.tags` in the project's doctor
 * config. An ignored tag turns off every rule carrying it unless the rule has
 * an explicit `rules` level. Throws on an unknown tag.
 */
export async function setTagIgnored(
  options: SetTagIgnoredOptions,
): Promise<SetTagIgnoredResult> {
  const { tag, ignored } = options;
  if (!(RULE_TAGS as readonly string[]).includes(tag)) {
    throw new Error(
      `unknown tag '${tag}' (expected: ${RULE_TAGS.join(' | ')})`,
    );
  }
  let tags: string[] = [];
  const result = await editConfig(
    options.dir,
    {
      json: (config) => {
        const next = withIgnoredTag(config, tag, ignored);
        tags = next.tags;
        return next.config;
      },
      source: (source) => {
        const edited = upsertIgnoredTagInSource(source, tag, ignored);
        const list = edited === null ? null : SOURCE_TAGS_ARRAY.exec(edited);
        tags = list ? parseTagList(list[2]) : [];
        return edited;
      },
      manual: ignored
        ? `add \`ignore: { tags: ['${tag}'] }\` to it`
        : `remove '${tag}' from \`ignore.tags\``,
    },
    options.dryRun,
  );
  return { ...result, tags };
}
