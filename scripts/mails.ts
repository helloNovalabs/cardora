// Refait les modèles à coller dans Supabase : node --import ./scripts/ts.mjs scripts/mails.ts
import { writeFileSync } from 'node:fs'
import { codeMail, welcomeMail } from '../api/_mail.ts'
writeFileSync('docs/a-coller/email-code.html', codeMail())
writeFileSync('docs/a-coller/email-bienvenue.html', welcomeMail())
console.log('docs/a-coller : email-code.html et email-bienvenue.html refaits')
