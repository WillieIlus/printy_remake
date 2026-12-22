import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // cors: the dev server crashed (h3 expects a string, array, regex or function) for any request with an Origin header,
  // and returned its JSON error page in place of stylesheets, so buttons rendered unstyled. Nuxt's default CORS is kept.
  devServer: { host: '0.0.0.0', allowedHosts: true },
  modules: ['@pinia/nuxt'],
  components: [
    { path: '~/components/shared', pathPrefix: false },
    { path: '~/components/jobs', pathPrefix: false },
    { path: '~/components/quotes', pathPrefix: false },
    { path: '~/components/manager', pathPrefix: false },
  ],
  css: ['~/assets/css/main.css'],
  vite: { server: { allowedHosts: true }, plugins: [tailwindcss()] },
  app: {
    head: {
      title: 'Printy — Your printing, managed',
      meta: [
        { name: 'description', content: 'A local product prototype for managed printing workflows.' },
        { name: 'theme-color', content: '#172B36' },
      ],
    },
  },
  typescript: { strict: true, typeCheck: true },
})
