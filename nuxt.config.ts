import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // cors: the dev server crashed (h3 expects a string, array, regex or function) for any request with an Origin header,
  // and returned its JSON error page in place of stylesheets, so buttons rendered unstyled. Nuxt's default CORS is kept.
  devServer: { host: '0.0.0.0', allowedHosts: true },
  // printy_api (Django). NUXT_API_BASE feeds the dev-server proxy; NUXT_PUBLIC_API_BASE
  // is baked into the (static) client build for production (e.g. https://api.printy.ke/api).
  runtimeConfig: {
    apiBase: process.env.NUXT_API_BASE || 'http://127.0.0.1:8000',
    partitionedCookies: process.env.NUXT_PARTITIONED_COOKIES || 'false',
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || '/api',
    },
  },
  // Signed-in areas depend on the browser's session cookie, so they render client-side.
  routeRules: {
    '/buyer/**': { ssr: false },
    '/manager/**': { ssr: false },
    '/printer/**': { ssr: false },
    '/admin/**': { ssr: false },
  },
  components: [{ path: '~/components', pathPrefix: false }],
  css: ['~/assets/css/main.css'],
  vite: { server: { allowedHosts: true }, plugins: [tailwindcss()] },
  app: {
    head: {
      title: 'Printy — Your printing, managed',
      meta: [
        { name: 'description', content: 'Managed printing in Kenya: quotes, a dedicated print manager, M-Pesa payment and order tracking.' },
        { name: 'theme-color', content: '#172B36' },
      ],
    },
  },
  typescript: { strict: true, typeCheck: true },
})
