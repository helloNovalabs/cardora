import { expect, it } from 'vitest'
import { frError } from './sync'

it('une panne de l’envoi d’e-mails n’accuse pas la connexion internet (Brevo, 23/12/2026)', () => {
  expect(frError('{}', 504)).toMatch(/e-mail n’a pas pu partir/)
  expect(frError('Error sending magic link email', 500)).toMatch(/e-mail n’a pas pu partir/)
  expect(frError('Load failed', 0)).toMatch(/Pas de connexion internet/)
  expect(frError('Token has expired or is invalid', 403)).toMatch(/Ce code ne marche pas/)
})
