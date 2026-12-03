import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** The `geoql/doctor-action` ref that `ci install` writes. */
export const CURRENT_ACTION_REF = 'v2';
/** The `actions/checkout` major that `ci install` writes. */
export const CURRENT_CHECKOUT_MAJOR = 7;

export interface WorkflowChange {
  /** 1-based line in the original file. */
  readonly line: number;
  readonly before: string;
  /** `null` when the line is removed. */
  readonly after: string | null;
  readonly reason: string;
}

export interface WorkflowUpgrade {
  readonly path: string;
  /** The upgraded file (equal to the original when nothing changed). */
  readonly content: string;
  readonly changes: readonly WorkflowChange[];
  /** Things left as they are on purpose, e.g. a SHA-pinned action. */
  readonly notes: readonly string[];
}

const ACTION_USE = /^(\s*(?:-\s*)?uses:\s*)geoql\/doctor-action@([^\s#]+)(.*)$/;
const CHECKOUT_USE = /^(\s*(?:-\s*)?uses:\s*)actions\/checkout@v(\d+)\b(.*)$/;
const DIFF_INPUT = /^(\s*)diff:\s*(['"]?)(true|false)\2\s*(#.*)?$/;
const SCOPE_INPUT = /^\s*scope:/m;
const VERSION_REF = /^v(\d+)(?:\.\d+){0,2}$/;

/**
 * Upgrade one workflow file's text to what `ci install` writes today, line
 * by line, so the rest of the file (other steps, inputs, comments) is kept:
 *
 * - `geoql/doctor-action@v0|v1[.x[.y]]` → `@v2`. A newer, SHA or branch pin
 *   is left as is and noted.
 * - `actions/checkout@vN` with N below the template's major → the template's.
 * - The deprecated `diff: 'true'` input → `scope: files` (same result); it is
 *   dropped when the file already sets `scope`. `diff: 'false'` is dropped.
 *
 * Running it on its own output changes nothing.
 */
export function upgradeWorkflowSource(source: string): {
  content: string;
  changes: WorkflowChange[];
  notes: string[];
} {
  const changes: WorkflowChange[] = [];
  const notes: string[] = [];
  const hasScope = SCOPE_INPUT.test(source);
  const out: string[] = [];
  source.split('\n').forEach((text, index) => {
    const line = index + 1;
    const action = ACTION_USE.exec(text);
    if (action) {
      const ref = action[2];
      const version = VERSION_REF.exec(ref);
      if (version && Number(version[1]) < 2) {
        const after = `${action[1]}geoql/doctor-action@${CURRENT_ACTION_REF}${action[3]}`;
        changes.push({
          line,
          before: text,
          after,
          reason: `doctor-action ${ref} → ${CURRENT_ACTION_REF}`,
        });
        out.push(after);
        return;
      }
      if (ref !== CURRENT_ACTION_REF && !version) {
        notes.push(
          `line ${line}: geoql/doctor-action is pinned to ${ref}; left as is`,
        );
      }
      out.push(text);
      return;
    }
    const checkout = CHECKOUT_USE.exec(text);
    if (checkout && Number(checkout[2]) < CURRENT_CHECKOUT_MAJOR) {
      const after = `${checkout[1]}actions/checkout@v${CURRENT_CHECKOUT_MAJOR}${checkout[3]}`;
      changes.push({
        line,
        before: text,
        after,
        reason: `actions/checkout v${checkout[2]} → v${CURRENT_CHECKOUT_MAJOR}`,
      });
      out.push(after);
      return;
    }
    const diff = DIFF_INPUT.exec(text);
    if (diff) {
      if (diff[3] === 'true' && !hasScope) {
        const after = `${diff[1]}scope: files`;
        changes.push({
          line,
          before: text,
          after,
          reason: "deprecated diff: 'true' → scope: files",
        });
        out.push(after);
        return;
      }
      changes.push({
        line,
        before: text,
        after: null,
        reason: 'deprecated diff input removed',
      });
      return;
    }
    out.push(text);
  });
  return { content: out.join('\n'), changes, notes };
}

/**
 * Every GitHub workflow under `<repoRoot>/.github/workflows` that uses
 * `geoql/doctor-action`, with its planned upgrade. Files are not written.
 */
export async function planCiUpgrade(
  repoRoot: string,
): Promise<WorkflowUpgrade[]> {
  const dir = join(repoRoot, '.github', 'workflows');
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return [];
  }
  const upgrades: WorkflowUpgrade[] = [];
  for (const name of names.filter((n) => /\.ya?ml$/.test(n)).sort()) {
    const path = join(dir, name);
    const source = await readFile(path, 'utf8');
    if (!source.includes('geoql/doctor-action@')) continue;
    upgrades.push({ path, ...upgradeWorkflowSource(source) });
  }
  return upgrades;
}
