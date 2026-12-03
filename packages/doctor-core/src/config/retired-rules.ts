import { RETIRED_RULE_IDS } from './retired-rules-map.js';
import type { DoctorUserConfig } from './types.js';

const warned = new Set<string>();

/** Whether `id` names a rule that an earlier release removed or renamed. */
export function isRetiredRuleId(id: string): boolean {
  return Object.hasOwn(RETIRED_RULE_IDS, id);
}

/** `rule '<id>' was renamed to '<new>'`, or `rule '<id>' was retired`. */
export function retiredRuleMessage(id: string): string {
  const replacement = RETIRED_RULE_IDS[id];
  return replacement
    ? `rule '${id}' was renamed to '${replacement}'`
    : `rule '${id}' was retired`;
}

function warnOnce(id: string): void {
  if (warned.has(id)) return;
  warned.add(id);
  process.stderr.write(
    `doctor: ${retiredRuleMessage(id)}; the config entry is ignored.\n`,
  );
}

function keep(id: string): boolean {
  if (!isRetiredRuleId(id)) return true;
  warnOnce(id);
  return false;
}

function keepAll(ids: string[] | undefined): string[] | undefined {
  return ids?.filter(keep);
}

function mentionsRetired(raw: DoctorUserConfig): boolean {
  const ids = [
    ...Object.keys(raw.rules ?? {}),
    ...(raw.ignore?.rules ?? []),
    ...(raw.ignore?.overrides ?? []).flatMap((o) => o.rules ?? []),
    ...Object.values(raw.surfaces ?? {}).flatMap((controls) => [
      ...(controls?.includeRules ?? []),
      ...(controls?.excludeRules ?? []),
    ]),
  ];
  return ids.some(isRetiredRuleId);
}

/**
 * The config without references to retired rule ids. Each retired id is
 * reported once per process on stderr. A config with no retired id is
 * returned as is.
 */
export function stripRetiredRuleIds(raw: DoctorUserConfig): DoctorUserConfig {
  if (!mentionsRetired(raw)) return raw;
  const out: DoctorUserConfig = { ...raw };
  if (raw.rules) {
    out.rules = Object.fromEntries(
      Object.entries(raw.rules).filter(([id]) => keep(id)),
    );
  }
  if (raw.ignore) {
    out.ignore = {
      ...raw.ignore,
      ...(raw.ignore.rules ? { rules: keepAll(raw.ignore.rules) } : {}),
      ...(raw.ignore.overrides
        ? {
            overrides: raw.ignore.overrides.map((o) =>
              o.rules ? { ...o, rules: keepAll(o.rules) } : o,
            ),
          }
        : {}),
    };
  }
  if (raw.surfaces) {
    out.surfaces = Object.fromEntries(
      Object.entries(raw.surfaces).map(([surface, controls]) => [
        surface,
        controls && {
          ...controls,
          ...(controls.includeRules
            ? { includeRules: keepAll(controls.includeRules) }
            : {}),
          ...(controls.excludeRules
            ? { excludeRules: keepAll(controls.excludeRules) }
            : {}),
        },
      ]),
    );
  }
  return out;
}
