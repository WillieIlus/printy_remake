// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },

  // Nuxt 4 app directory layout (app/pages, app/components, app/composables ...).
  srcDir: 'app/',
  serverDir: 'server/',

  css: ['~/assets/styles/main.css'],

  modules: ['@pinia/nuxt'],

  // The dev server may be proxied through a preview host, so accept any
  // Host header in development only. Production serves are configured by the
  // deployment's own reverse proxy.
  devServer: {
    allowedHosts: true,
  },

  runtimeConfig: {
    // Server-side / dev proxy target for the Django REST Framework API.
    apiBase: process.env.NUXT_API_BASE || 'http://127.0.0.1:8000/api',
    public: {
      // Static builds: absolute API origin the browser calls directly.
      // Leave empty to use the relative /api path (proxied by Nitro in dev,
      // or by the deployment's reverse proxy in production).
      apiBase: process.env.NUXT_PUBLIC_API_BASE || '',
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
