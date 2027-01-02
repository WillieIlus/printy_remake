// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

// NUXT_PUBLIC_API_BASE_URL is the name the previous printy_ui app used; both are accepted.
const publicApiBase = process.env.NUXT_PUBLIC_API_BASE || process.env.NUXT_PUBLIC_API_BASE_URL || ''

// A static build has no server to proxy through, so it needs to know where printy_api is.
// When unset we default to the production API origin instead of failing the build
// (DO push-to-deploy can build without the BUILD_TIME env from the app spec).
const PRODUCTION_API_BASE = 'https://api.printy.ke/api'
if (process.argv.includes('generate') && !publicApiBase) {
  console.warn(`[nuxt.config] NUXT_PUBLIC_API_BASE not set; defaulting to ${PRODUCTION_API_BASE}`)
}
const resolvedPublicApiBase = publicApiBase || (process.argv.includes('generate') ? PRODUCTION_API_BASE : '')

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },

  // Nuxt 4 app directory layout (app/pages, app/components, app/composables ...).
  srcDir: 'app/',
  serverDir: 'server/',

  css: ['~/assets/styles/main.css'],

  modules: ['@pinia/nuxt'],

  // Register components by filename only (like the live printy.ke app), so a
  // template reference always resolves; every component is also imported
  // explicitly where it is used.
  components: [{ path: '~/components', pathPrefix: false }],

  // The dev server may be proxied through a preview host, so accept any
  // Host header in development only. Production serves are configured by the
  // deployment's own reverse proxy.
  devServer: {
    host: '0.0.0.0',
    allowedHosts: true,
  },

  runtimeConfig: {
    // Server-side / dev proxy target for the Django REST Framework API.
    apiBase: process.env.NUXT_API_BASE || 'http://127.0.0.1:8000/api',
    public: {
      // Static builds: absolute API origin the browser calls directly.
      // Leave empty to use the relative /api path (proxied by Nitro in dev,
      // or by the deployment's reverse proxy in production).
      apiBase: resolvedPublicApiBase,
      siteName: 'Printy',
    },
  },

  nitro: {
    // Dev-only: forward browser /api/* to the Django API so cookies are
    // first-party during local development and the preview proxy.
    devProxy: {
      '/api': {
        target: (process.env.NUXT_API_BASE || 'http://127.0.0.1:8000/api') + '/',
        changeOrigin: true,
      },
    },
    // Static deploy (`nuxt generate`): the public pages are prerendered;
    // signed-in areas have nothing to prerender and are served from 200.html.
    prerender: {
      routes: ['/terms', '/privacy', '/help', '/legal'],
      // /notifications is a client-only legacy redirect into the protected
      // buyer inbox; prerendering it would bake the anonymous sign-in redirect
      // into a static meta-refresh file.
      ignore: ['/buyer', '/manager', '/printer', '/admin', '/auth', '/onboarding', '/settings', '/notifications', '/api'],
    },
  },

  // Signed-in areas depend on the browser's session cookie, so they render
  // client-side (the static host serves their shell from 200.html).
  routeRules: {
    '/buyer/**': { ssr: false },
    '/manager/**': { ssr: false },
    '/printer/**': { ssr: false },
    '/admin/**': { ssr: false },
    '/auth/**': { ssr: false },
    '/settings/**': { ssr: false },
    '/onboarding': { ssr: false },
  },

  vite: {
    // Tailwind v4 runs as a Vite plugin (utilities + preflight + theme).
    plugins: [tailwindcss()],
    server: {
      hmr: { protocol: 'ws', host: '0.0.0.0' },
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },
})
