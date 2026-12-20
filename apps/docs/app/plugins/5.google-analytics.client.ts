import { isAutomationBrowser } from '~/utils/automation-browser';

/**
 * GA4 through Google's own gtag.js snippet. `@nuxt/scripts` (which loaded it
 * before) fails `nuxt prepare` on Nuxt 5, so this is the official snippet: a
 * `dataLayer` queue and `gtag()` stub set before the async script arrives.
 */
export default defineNuxtPlugin(() => {
  const gtagId = useRuntimeConfig().public.gtagId;

  // Automation browsers get no analytics — see utils/automation-browser.ts.
  if (!gtagId || isAutomationBrowser()) return;

  window.dataLayer = window.dataLayer ?? [];
  const queue = window.dataLayer;
  window.gtag = (...args: unknown[]) => {
    queue.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', gtagId);

  useHead({
    script: [
      {
        src: `https://www.googletagmanager.com/gtag/js?id=${gtagId}`,
        async: true,
      },
    ],
  });

  const gtag = (...args: unknown[]) => {
    (window.gtag as (...a: unknown[]) => void)(...args);
  };

  return {
    provide: {
      ga: { gtag },
    },
  };
});
