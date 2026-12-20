import { renderRulePrompt } from '@geoql/doctor-core/prompts';
import { defineEventHandler, getRouterParam } from 'h3';

// Rule ids have 3 segments (e.g. `vue-doctor/template/v-for-has-key`), so a
// catch-all reconstructs the full id from the path after `/prompts/rules/`.
// The `.md` suffix is stripped from the final segment. The file name has no
// `.md` segment: a route pattern ending `**:slug.md` names the radix3 param
// `slug.md`, so `getRouterParam(event, 'slug')` returned undefined. Returns a
// native Response — h3 2.x `setResponseHeader` throws during prerender when
// `event.response.headers` is undefined (see server/routes/og).
export default defineEventHandler((event) => {
  const slug = getRouterParam(event, 'slug') ?? '';
  const ruleId = decodeURIComponent(slug).replace(/\.md$/, '');
  const markdown = renderRulePrompt(ruleId);

  if (markdown === null) {
    return new Response(`Unknown rule: ${ruleId}\n`, {
      status: 404,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  return new Response(markdown, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
});
