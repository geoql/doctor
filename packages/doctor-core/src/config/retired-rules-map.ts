/**
 * Rule ids that a published release shipped and a later release removed or
 * renamed. The value is the replacement id, or `null` when the rule is gone.
 *
 * A config that still names one of these ids keeps loading: doctor warns once
 * and ignores the reference. Add an entry in the same commit that drops or
 * renames a rule id in RULE_REGISTRY. No published rule id has left the
 * registry yet.
 */
export const RETIRED_RULE_IDS: Readonly<Record<string, string | null>> = {};
