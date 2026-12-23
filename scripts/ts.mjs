// Lancer un fichier TypeScript du serveur avec node seul : node --import ./scripts/ts.mjs scripts/scan.test.ts
// Le serveur importe « x.js » (Vercel le veut ainsi) alors que le fichier du projet s'appelle « x.ts ».
import { registerHooks } from 'node:module'
registerHooks({ resolve(s, c, next) { try { return next(s, c) } catch (e) { if (/^\.\.?\/.*\.js$/.test(s)) return next(s.replace(/\.js$/, '.ts'), c); throw e } } })
