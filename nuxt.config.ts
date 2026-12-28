// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  devtools: { enabled: true },
  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg', sizes: 'any' },
      ],
    },
  },
  css: ['~/assets/scss/main.scss'],
  compatibilityDate: '2025-07-15',
  vite: {
    worker: { format: 'es' },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "~/assets/scss/mixins" as *;\n',
        },
      },
    },
  },
})
