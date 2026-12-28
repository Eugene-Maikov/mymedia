import { createConfigForNuxt } from '@nuxt/eslint-config'

export default createConfigForNuxt({
  features: {
    stylistic: true,
    formatters: { css: true },
  },
}).prepend({
  ignores: ['test-results/**', 'playwright-report/**', '.benchmark/**'],
})
  .append({
    files: ['**/*.vue'],
    rules: {
      'vue/max-attributes-per-line': ['error', { singleline: 1, multiline: 1 }],
      'vue/first-attribute-linebreak': ['error', { singleline: 'ignore', multiline: 'below' }],
      'vue/html-closing-bracket-newline': ['error', { singleline: 'never', multiline: 'always' }],
    },
  })
