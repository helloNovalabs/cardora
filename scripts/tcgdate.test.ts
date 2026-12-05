import assert from 'node:assert/strict'
import { groupDate } from '../src/lib/tcgDate.ts'
// vraie date de sortie
assert.equal(groupDate('2025-01-17T00:00:00'), '2025-01-17')
assert.equal(groupDate('2026-01-30T00:00:00'), '2026-01-30')
// date fabriquée par TCGCSV pour les vieux groupes (l'heure du jour, avec fractions et Z) : inconnue
assert.equal(groupDate('2026-12-04T20:00:05.4048602Z'), undefined)
assert.equal(groupDate(''), undefined)
console.log('tcgdate OK')
