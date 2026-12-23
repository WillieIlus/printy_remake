import { defineConfig } from 'vitest/config'

// tests/e2e holds Playwright specs, which `yarn test:e2e` runs.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } })
