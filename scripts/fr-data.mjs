/**
 * Fabrique les noms français officiels gardés dans public/data (à relancer quand une extension sort) :
 *   node scripts/fr-data.mjs
 * - lorcana-fr.json : cartes et chapitres Lorcana (nom, image française), via LorcanaJSON
 * - pokemon-noms-fr.json : les Pokémon, anglais → français, via PokeAPI
 */
import { mkdir, writeFile } from 'node:fs/promises'

const json = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json() }
const LOR = 'https://lorcanajson.org/files/current'
const [fr, en, csv] = await Promise.all([
  json(`${LOR}/fr/allCards.json`), json(`${LOR}/en/allCards.json`),
  fetch('https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/pokemon_species_names.csv').then(r => r.text()),
])

const IMG = 'https://api.lorcana.ravensburger.com/images/fr/'
const enName = new Map(en.cards.map(c => [c.id, c.fullName]))
const cards = {}
for (const c of fr.cards) {
  const k = `${c.setCode}-${c.number}${c.variant ?? ''}`
  if (!cards[k]) cards[k] = [c.fullName, c.images?.full?.startsWith(IMG) ? c.images.full.slice(IMG.length) : '', enName.get(c.id) ?? '']
}
const sets = {}
for (const [k, s] of Object.entries(en.sets)) if (fr.sets[k]) sets[s.name] = fr.sets[k].name

const names = {}
for (const line of csv.split('\n').slice(1)) {
  const [id, lang, name] = line.split(',')
  if (lang === '5' || lang === '9') (names[id] ??= {})[lang === '5' ? 'fr' : 'en'] = name
}
const mons = {}
for (const n of Object.values(names)) if (n.en && n.fr && n.en !== n.fr) mons[n.en] = n.fr

await mkdir('public/data', { recursive: true })
await writeFile('public/data/lorcana-fr.json', JSON.stringify({ sets, cards }))
await writeFile('public/data/pokemon-noms-fr.json', JSON.stringify(mons))
console.log(Object.keys(cards).length, 'cartes Lorcana,', Object.keys(sets).length, 'chapitres,', Object.keys(mons).length, 'Pokémon')
