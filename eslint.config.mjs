import { createConfigForNuxt } from '@nuxt/eslint-config'

export default createConfigForNuxt({
  features: { stylistic: true },
}).prepend({
  ignores: ['test-results/**', 'playwright-report/**', '.benchmark/**'],
})
