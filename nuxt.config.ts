import tailwindcss from '@tailwindcss/vite'

// NUXT_PUBLIC_API_BASE_URL is the name the previous printy_ui app used; both are accepted.
const publicApiBase = process.env.NUXT_PUBLIC_API_BASE || process.env.NUXT_PUBLIC_API_BASE_URL || ''

// A static build has no server to proxy through, so it needs to know where printy_api is.
if (process.argv.includes('generate') && !publicApiBase) {
  throw new Error('Set NUXT_PUBLIC_API_BASE (for example https://api.printy.ke/api) before building the static site.')
}

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // cors: the dev server crashed (h3 expects a string, array, regex or function) for any request with an Origin header,
  // and returned its JSON error page in place of stylesheets, so buttons rendered unstyled. Nuxt's default CORS is kept.
  devServer: { host: '0.0.0.0', allowedHosts: true },
  // printy_api (Django). NUXT_PUBLIC_API_BASE is for the static site: the browser calls the API
  // directly, and the value is fixed at build time. Left empty (yarn dev, Node server), the browser
  // calls this app, which proxies to NUXT_API_BASE.
  runtimeConfig: { apiBase: 'http://127.0.0.1:8000', partitionedCookies: 'false', public: { apiBase: publicApiBase } },
  // Signed-in screens have nothing to prerender, and the old /sign-in addresses must keep their
  // query string, so the host serves all of these from 200.html.
  nitro: {
    prerender: {
      routes: ['/terms', '/privacy', '/help', '/legal', '/join/manager'],
      ignore: ['/buyer', '/manager', '/printer', '/admin', '/api', '/media', '/sign-in', '/sign-up', '/notifications'],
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
  css: ['~/assets/css/aglet.css', '~/assets/css/main.css'],
  vite: { server: { allowedHosts: true }, plugins: [tailwindcss()] },
  app: {
    head: {
      title: 'Printy — Your printing, managed',
      link: [{ rel: 'icon', href: '/favicon.ico', sizes: '32x32' }, { rel: 'icon', type: 'image/svg+xml', href: '/brand/printy-mark.svg' }],
      meta: [
        { name: 'description', content: 'Managed printing in Kenya: quotes, a dedicated print manager, M-Pesa payment and order tracking.' },
        { name: 'theme-color', content: '#172B36' },
      ],
    },
  },
  typescript: { strict: true, typeCheck: true },
})
