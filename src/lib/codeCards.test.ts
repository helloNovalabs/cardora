import { expect, it } from 'vitest'
import { pctTxt, signed } from './portfolio'
import { gx } from './frNames'
import { isCodeCard } from './tcg'

it('les cartes à code du jeu en ligne ne sont jamais montrées', () => {
  expect(isCodeCard({ name: 'Booster Code Card - Detective Pikachu 4 Card Booster Pack' })).toBe(true)
  expect(isCodeCard({ name: 'Surging Sparks ETB', r: 'Code Card' })).toBe(true)
})
it('une vraie carte avec « code » dans son nom reste', () => {
  for (const name of ['Cyberse Code Magician', 'Code of Soul', 'Seven Code PAD', "Professor's Research (with Pokemon Go Code)"]) expect(isCodeCard({ name, r: 'Rare' })).toBe(false)
})
it('une seule écriture pour GX et EX', () => {
  expect([gx('Mewtwo GX'), gx('Mewtwo-GX'), gx('M-Lugia EX'), gx('Mewtwo ex')]).toEqual(['Mewtwo-GX', 'Mewtwo-GX', 'M-Lugia-EX', 'Mewtwo ex'])
})
it('rien gagné, rien perdu : pas de « + » devant zéro', () => {
  expect([pctTxt(0), signed(0, v => `${v} €`), pctTxt(2), signed(-3, v => `${v} €`)]).toEqual(['0 %', '0 €', '+2 %', '−3 €'])
})
