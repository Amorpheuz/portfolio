import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Named so CI's job summary tells this run from the contracts one.
    name: 'generated artifact',
    include: ['tests/generated/**/*.test.ts']
  }
})
