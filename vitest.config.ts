import { defineConfig } from 'vitest/config'

// Tests vitest : seulement ceux de src/ (ceux de scripts/ se lancent avec node, voir docs/REPRISE.md)
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } })
