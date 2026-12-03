import { RULE_REGISTRY } from '../rule-registry.js';
import type { RuleLevel } from './edit-rule.js';
import { loadDoctorConfig } from './load.js';
import { resolvePreset } from './presets.js';

export interface ConfiguredRuleState {
  /** The level a scan uses after preset, `rules` and `ignore.tags`. */
  readonly level: RuleLevel;
  /** The level the preset alone gives. */
  readonly presetLevel: RuleLevel;
  /** `level` differs from `presetLevel` (the config changed it). */
  readonly changed: boolean;
}

export interface ConfiguredRules {
  readonly preset: string;
  /** The config file that was read; absent for the built-in defaults. */
  readonly configFile?: string;
  readonly rules: ReadonlyMap<string, ConfiguredRuleState>;
}

/**
 * The effective level of every registered rule for the project at `dir`, as
 * a scan would run it, next to the preset level it starts from.
 */
export async function loadConfiguredRules(
  dir: string,
  explicitPath?: string,
): Promise<ConfiguredRules> {
  const config = await loadDoctorConfig(dir, { explicitPath });
  const preset = resolvePreset(config.preset);
  const rules = new Map<string, ConfiguredRuleState>();
  for (const rule of RULE_REGISTRY) {
    const level = config.rules[rule.id] ?? 'off';
    const presetLevel = preset[rule.id] ?? 'off';
    rules.set(rule.id, { level, presetLevel, changed: level !== presetLevel });
  }
  return {
    preset: config.preset,
    ...(config.configFile ? { configFile: config.configFile } : {}),
    rules,
  };
}
