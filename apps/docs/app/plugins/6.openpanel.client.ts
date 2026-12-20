import { OpenPanel } from '@openpanel/web';
import type { OpenPanelHandle } from '~/types/analytics';
import { isAutomationBrowser } from '~/utils/automation-browser';

/**
 * OpenPanel through `@openpanel/web`, the plain library: the `@openpanel/nuxt`
 * module has no Nuxt 5-compatible release. Automation browsers get no client,
 * so nothing leaves the browser there.
 */
export default defineNuxtPlugin(() => {
  const { clientId, apiUrl } = useRuntimeConfig().public.openpanel;
  const openpanel: OpenPanelHandle | undefined =
    clientId && apiUrl && !isAutomationBrowser()
      ? new OpenPanel({
          clientId,
          apiUrl,
          trackScreenViews: true,
          trackOutgoingLinks: true,
          trackAttributes: true,
        })
      : undefined;

  return { provide: { openpanel } };
});
