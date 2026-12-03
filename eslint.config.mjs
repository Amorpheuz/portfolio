// @ts-check
import { globalIgnores } from 'eslint/config'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  globalIgnores([
    '.wrangler/**',
    '.scratch/**',
    '.agents/**',
    'playwright-report/**',
    'test-results/**'
  ]),
  {
    rules: {
      // `ProseA` renders an `a`, so it is exempt for the reason inline elements are: a
      // line break inside it would put a space inside the link, before the punctuation
      // that follows it in a sentence.
      'vue/singleline-html-element-content-newline': ['error', { externalIgnores: ['ProseA'] }]
    }
  }
)
