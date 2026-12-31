import { defineConfig } from 'vitest/config'

// Tests vitest : ceux de src/ et celui des abonnements (les autres de scripts/ se lancent avec node, voir docs/REPRISE.md)
export default defineConfig({ test: { include: ['src/**/*.test.ts', 'scripts/plus.test.ts', 'scripts/formules.test.ts', 'scripts/mail-vente.test.ts', 'scripts/css.test.ts', 'scripts/tcg.test.ts', 'scripts/eyeGlare.test.ts', 'scripts/panne.test.ts', 'scripts/reverse.test.ts', 'scripts/noms-produits.test.ts', 'scripts/revue-cartes.test.ts'] } })
