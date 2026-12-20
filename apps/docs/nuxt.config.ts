import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';

// Single source of truth for the version pill: the published CLI version.
// Reading vue-doctor's package.json at build time keeps the docs badge in
// lockstep with the npm release without a network call.
const cliVersion = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../packages/vue-doctor/package.json', import.meta.url),
    ),
    'utf8',
  ),
).version as string;

// Production analytics ids for docs.the-doctor.report.
const ANALYTICS = {
  gtagId: 'G-5SDY696ZEV',
  plausibleScriptId: 'pa-FH8TlVz5RStV_65yFCsAT',
  plausibleApiHost: 'https://analytics.geoql.in',
  openpanelClientId: '05e66e59-37aa-492a-994e-55df6b5f6b3c',
};

export default defineNuxtConfig({
  compatibilityDate: '2026-05-26',
  devtools: { enabled: false },

  // Nuxt 5 builds with Nitro v3 by default. The docs app stays on the Nitro v2
  // builder (nitropack + @nuxt/nitropack-server): @nuxt/content 3.17 needs
  // h3 v1, and the docs site builds its content database through it.
  server: { builder: '@nuxt/nitropack-server' },

  vite: {
    plugins: [tailwindcss()],
  },

  modules: [
    // Order is load-bearing: robots before sitemap (injects the sitemap URL
    // into robots.txt), and sitemap before @nuxt/content (v8 sitemap only
    // enumerates Content v3 collections registered before it).
    '@nuxtjs/robots',
    '@nuxtjs/sitemap',
    '@nuxt/content',
    '@nuxt/eslint',
    '@nuxt/icon',
    '@nuxtjs/color-mode',
    '@vueuse/nuxt',
    'motion-v/nuxt',
    'shadcn-nuxt',
    // Analytics: GA4 via Google's gtag.js snippet
    // (app/plugins/5.google-analytics.client.ts), Plausible via the official
    // pa-*.js snippet (app/plugins/7.plausible.client.ts), OpenPanel via
    // @openpanel/web (app/plugins/6.openpanel.client.ts). All three fan out
    // from useAnalytics(). @nuxt/scripts and @openpanel/nuxt do not run on
    // Nuxt 5 and were replaced.
  ],

  css: ['~/assets/css/fonts.css', '~/assets/css/main.css'],

  // The docs root sends visitors straight to the first guide. The marketing
  // landing lives at the-doctor.report; docs.* is purely the reference, so the
  // home route should not be a second landing page.
  routeRules: {
    '/': { redirect: { to: '/getting-started/installation', statusCode: 301 } },
    // llms.txt / llms-full.txt are built from the content tree at build time.
    '/llms.txt': { prerender: true },
    '/llms-full.txt': { prerender: true },
  },

  colorMode: {
    classSuffix: '',
    preference: 'dark',
    fallback: 'dark',
  },

  // provider:'server' + local bundle keeps icons same-origin (no runtime
  // api.iconify.design call) — matches apps/web + apps/marketing and avoids a
  // CSP-blocked third-party fetch.
  icon: {
    provider: 'server',
    serverBundle: 'local',
    clientBundle: { scan: true, sizeLimitKb: 512 },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en', 'data-theme': 'dark' },
      title: 'the-doctor.report — Vue 3 / Nuxt 4/5 Code Audit',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Documentation for @geoql/doctor — a Vue 3 / Nuxt 4/5 code audit. Deterministic, offline, MIT.',
        },
        {
          name: 'theme-color',
          content: '#29241c',
          media: '(prefers-color-scheme: dark)',
        },
        {
          name: 'theme-color',
          content: '#fbf8f1',
          media: '(prefers-color-scheme: light)',
        },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  runtimeConfig: {
    public: {
      version: cliVersion,
      baseUrl:
        process.env.NUXT_PUBLIC_BASE_URL || 'https://docs.the-doctor.report',
      // Public analytics ids (they ship in the HTML — not secrets). Override
      // with NUXT_PUBLIC_GTAG_ID / NUXT_PUBLIC_PLAUSIBLE_SCRIPT_ID /
      // NUXT_PUBLIC_PLAUSIBLE_API_HOST / NUXT_PUBLIC_OPENPANEL_CLIENT_ID.
      gtagId: ANALYTICS.gtagId,
      plausibleScriptId: ANALYTICS.plausibleScriptId,
      plausibleApiHost: ANALYTICS.plausibleApiHost,
      // Read by app/plugins/6.openpanel.client.ts: self-hosted OpenPanel
      // (events.geoql.in), project `the-doctorreport`.
      openpanel: {
        clientId: ANALYTICS.openpanelClientId,
        apiUrl: 'https://events.geoql.in/api',
      },
    },
  },

  site: {
    url: process.env.NUXT_PUBLIC_BASE_URL || 'https://docs.the-doctor.report',
  },

  content: {
    build: {
      markdown: {
        highlight: {
          theme: {
            default: 'material-theme',
            dark: 'material-theme-palenight',
            light: 'material-theme-lighter',
          },
          langs: [
            'bash',
            'json',
            'js',
            'ts',
            'html',
            'css',
            'vue',
            'shell',
            'md',
            'yaml',
            'toml',
            'docker',
          ],
        },
      },
    },
    database: {
      type: 'd1',
      bindingName: 'DB',
    },
  },

  nitro: {
    // The raw Markdown tree (hand-written + generated rule pages) backs
    // server/routes/llms*.txt via useStorage('assets:docs').
    serverAssets: [
      {
        baseName: 'docs',
        dir: fileURLToPath(new URL('./content', import.meta.url)),
      },
    ],
    // Workers, not Pages: the Pages build wraps the WASM OG-image route
    // (@cf-wasm/resvg) in a CJS `require` shim that workerd cannot execute,
    // so `wrangler pages deploy` dies with "require is not defined".
    preset: 'cloudflare_module',
    cloudflare: {
      // Single source of truth — Nitro writes .output/server/wrangler.json at
      // build time, so there is no local wrangler.json. The DB binding backs
      // Nuxt Content v3 (database.type: 'd1').
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        name: 'geoql-doctor-docs',
        compatibility_date: '2026-06-16',
        workers_dev: false,
        d1_databases: [
          {
            binding: 'DB',
            database_name: 'geoql-doctor-docs-db',
            database_id: 'c9376a38-b408-4d52-843d-a2cf3225f26e',
          },
        ],
        placement: { mode: 'smart' },
        // Nested logs+traces form (NOT the flat { enabled } form): the flat
        // form expands to logs.* only and hard-defaults traces.enabled to
        // false, so traces must be opted in explicitly.
        observability: {
          logs: {
            enabled: true,
            invocation_logs: true,
            head_sampling_rate: 1,
          },
          traces: {
            enabled: true,
            head_sampling_rate: 1,
          },
        },
      },
    },
    experimental: {
      wasm: true,
    },
    // No `lazy`: with @cf-wasm/og 0.8 the lazy proxy hands workerd a
    // non-Module and /og/*.png fails (see vinayakkulkarni.dev's Nuxt 5 move).
    wasm: {
      esmImport: true,
    },
    // @nuxt/content's D1 bootstrap route is served at runtime (the deploy
    // migrates the database); prerendering it answers 404 on Nuxt 5.
    prerender: {
      ignore: ['/__nuxt_content/content/sql_dump.txt'],
    },
    rollupConfig: {
      output: {
        generatedCode: {
          constBindings: true,
        },
      },
    },
    replace: {
      'process.stdout': 'undefined',
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },

  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },
});
