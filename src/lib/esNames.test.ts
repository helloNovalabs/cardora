import { expect, test } from 'vitest'
import { sealedToEs } from './esNames'
import { findProducts, fromRow } from './products'

const S = { 'Delta Reign': 'Dominio Delta', 'Scarlet & Violet': 'Escarlata y Púrpura' }
test('le type d’emballage passe en espagnol, et l’extension quand on la connaît', () => {
  expect(sealedToEs('Delta Reign Booster Pack', S)).toBe('Sobre Dominio Delta')
  expect(sealedToEs('Delta Reign Pokemon Center Elite Trainer Box (Exclusive)', S)).toBe('Caja de Entrenador Élite Pokémon Center Dominio Delta')
  expect(sealedToEs('Bloomburrow - Play Booster Display')).toBe('Caja de sobres de juego Bloomburrow')
  expect(sealedToEs("Marvel: Darkhold Destiny Commander Deck - Strange Academy (Collector's Edition)")).toBe("Mazo de Commander Marvel: Darkhold Destiny - Strange Academy (Collector's Edition)")
})
test('un type inconnu garde son nom : rien n’est inventé', () => {
  expect(sealedToEs("Hyperia City Illumineer's Trove")).toBe("Hyperia City Illumineer's Trove")
  expect(sealedToEs('Tinkaton Battle Kit')).toBe('Tinkaton Battle Kit')
})
test('en espagnol, le nom anglais se cherche encore', () => {
  const p = { ...fromRow([1, 'me06', 'Delta Reign Booster Pack', 'booster', 1, '2026-11-06']), name: 'Sobre Dominio Delta' }
  expect(findProducts([p], 'delta reign')).toHaveLength(1)
  expect(findProducts([p], 'dominio')).toHaveLength(1)
})
