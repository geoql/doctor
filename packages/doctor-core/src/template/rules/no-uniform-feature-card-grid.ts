import type { ElementNode } from '@vue/compiler-core';
import type { Diagnostic } from '../../types.js';
import { collectClassSources } from '../class-attr-helpers.js';
import { findStaticAttr } from '../directive-helpers.js';
import { walkElements } from '../walk.js';
import type { TemplateRuleContext, TemplateRuleResult } from './types.js';

const RULE_ID = 'vue-doctor/design/no-uniform-feature-card-grid';
const MESSAGE =
  'Uniform feature-card grids where every card is the same shape produce anonymous marketing. Break the grid with an oversized card, a testimonial, or asymmetric spans.';
const RECOMMENDATION =
  'Vary one card (span, size, or content type) so the grid reads as designed rather than generated.';

const NODE_ELEMENT = 1;

const GRID = /\bgrid\b/;
const GRID_COLS = /\bgrid-cols-(?:2|3|4)\b/;

// A grid of identical children is only a "feature-card grid" when the children
// are content cards. Tab bars and loading placeholders are UI chrome, not cards:
// - ARIA tab pattern: role="tablist" container, role="tab" triggers.
// - shadcn-vue / reka-ui tabs: TabsList / TabList and TabsTrigger / TabTrigger
//   (also kebab-case), matched on the normalized tag suffix.
// - Loading placeholders: skeleton / placeholder / shimmer components
//   (e.g. Skeleton, CardSkeleton, loading-placeholder, ShimmerBlock).
const TABLIST_TAG = /tabs?list$/;
const TAB_TRIGGER_TAG = /tabs?trigger$/;
const PLACEHOLDER_TAG = /(?:skeleton|placeholder|shimmer)/;

function normalizeTag(tag: string): string {
  return tag.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function staticAttrValue(el: ElementNode, name: string): string {
  const attr = findStaticAttr(el, name);
  if (!attr || !attr.value) return '';
  return attr.value.content;
}

function isTabList(el: ElementNode): boolean {
  if (TABLIST_TAG.test(normalizeTag(el.tag))) return true;
  return staticAttrValue(el, 'role') === 'tablist';
}

function isTabTrigger(el: ElementNode): boolean {
  if (TAB_TRIGGER_TAG.test(normalizeTag(el.tag))) return true;
  return staticAttrValue(el, 'role') === 'tab';
}

function isPlaceholder(el: ElementNode): boolean {
  return PLACEHOLDER_TAG.test(normalizeTag(el.tag));
}

function isCardChild(el: ElementNode): boolean {
  return !isTabTrigger(el) && !isPlaceholder(el);
}

function classString(el: ElementNode): string {
  return collectClassSources(el)
    .map((s) => s.text.trim())
    .join('|');
}

export function check(ctx: TemplateRuleContext): TemplateRuleResult {
  const diagnostics: Diagnostic[] = [];
  walkElements(ctx.template, (parent: ElementNode) => {
    const parentClasses = collectClassSources(parent)
      .map((s) => s.text)
      .join(' ');
    if (!GRID.test(parentClasses) || !GRID_COLS.test(parentClasses)) return;
    if (isTabList(parent)) return;
    const children = parent.children.filter(
      (c): c is ElementNode => c.type === NODE_ELEMENT,
    );
    if (children.length < 3) return;
    if (!children.every(isCardChild)) return;
    const first = classString(children[0]);
    if (first.length === 0) return;
    const allSame = children.every((c) => classString(c) === first);
    if (!allSame) return;
    diagnostics.push({
      file: ctx.file,
      line: parent.loc.start.line,
      column: parent.loc.start.column,
      endLine: parent.loc.end.line,
      endColumn: parent.loc.end.column,
      ruleId: RULE_ID,
      severity: 'warn',
      message: `<${parent.tag}> is a uniform feature-card grid of ${children.length} identical cards. ${MESSAGE}`,
      source: 'template',
      recommendation: RECOMMENDATION,
    });
  });
  return { diagnostics };
}
