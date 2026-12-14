import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    server: {
      deps: {
        // Process the accounts kit through Vite so vi.resetModules() also resets
        // its module-level account state between tests.
        inline: ['@wordspy/accounts'],
      },
    },
  },
})
