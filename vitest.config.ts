import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Named so CI's job summary tells this run from the generated-artifact one; both
    // run in the same step and would otherwise share the default heading.
    name: 'contracts',
    include: ['tests/contracts/**/*.test.ts']
  }
})
