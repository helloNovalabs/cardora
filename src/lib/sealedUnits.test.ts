import { expect, test } from 'vitest'
import en from '../i18n/en'
import es from '../i18n/es'
import { BIT_TEXT, boxContent } from './boxContent'
import { sealedToFr } from './frNames'
import { name30 } from './names30'
import { isSealed } from './tcg'
import { baseOf, groupUnits, isLot, labelOf, noLots, shelf, type Tile } from './sealedUnits'

const x = (id: number, name: string, value: number | null = null, est?: 'ask') => ({ id, name, image: 'x', price: value == null ? null : { value, currency: 'EUR' as const, source: '', ...(est ? { est } : {}) }, src: '' })
test('les cartons, présentoirs et lots ne sont pas des produits', () => {
  for (const n of ['Flowing Fists Booster Box Case', '30th Celebration Mini Tin Display', '30th Celebration ex Tin [Set of 2] (Retail Version)', 'Costco 30th Celebration Figure Collection [Set of 2]', '30th Celebration Ultra-Premium Collection Set [Day & Night]', 'Flowing Fists Half Booster Box', 'Come In, World Sleeved Booster Pack Art Bundle [Set of 4]', 'Costco Galar Pals Mini Tins 5-Pack', 'Double Pack Set Vol. 14 Display', 'Homeworlds - Spotlight Deck Pair: Chewbacca & Grand Moff Tarkin/Death Star']) expect(isLot(n), n).toBe(true)
  for (const n of ['Flowing Fists Booster Box', 'Homeworlds - Booster Display', 'Nauctis: The Sunken Realm - Collector Booster Display', '30th Celebration Booster Bundle', 'Flowing Fists 3-Pack Blister', 'Double Pack Set Vol. 14', 'Radiance - Vault Bundle', 'Kanto Friends Mini Tin [Pikachu]']) expect(isLot(n), n).toBe(false)
})
test('un lot reste quand il est la seule trace du produit, jamais un carton', () => {
  const names = (l: string[]) => noLots(l.map((name, id) => ({ x: x(id, name) }))).map(i => i.x.name)
  expect(names(['Mini Tin [Mew]', 'Mini Tin Display', 'Mini Tin Display Case'])).toEqual(['Mini Tin [Mew]'])
  expect(names(['Marnie Premium Collection Display', 'Autre Box Case'])).toEqual(['Marnie Premium Collection Display'])
})
test('les modèles d’un même produit partagent leur nom, pas les éditions', () => {
  expect(baseOf('30th Celebration Mini Tin [Espeon]')).toBe('30th Celebration Mini Tin')
  expect(baseOf('30th Celebration ex Tin [Greninja ex] (International Version)')).toBe('30th Celebration ex Tin')
  expect(baseOf('Final Fantasy Deck (Collector\'s Edition)')).toBe('Final Fantasy Deck (Collector\'s Edition)')
  expect(baseOf('Flowing Fists Sleeved Booster Pack')).toBe('Flowing Fists Booster Pack')
  expect(labelOf('Mini-boîte 30ᵉ Anniversaire (Mentali)')).toBe('Mentali')
})
const tile = (id: number, name: string, title: string, v: number | null, est?: 'ask', badge?: string, kind = 'coffret') => ({ x: x(id, name, v, est), set: { id: 's', name: 's', total: 0 }, setName: 's', name, q: name, kind, title, badge }) as Tile & { title: string }
test('1re édition, réimpression, étui carton, à suspendre : un seul produit', () => {
  for (const n of ['Pride and Soul Booster Pack [1st Edition]', 'Pride and Soul Booster Pack [Unlimited Edition]', 'Pride and Soul Booster Pack (Unlimited)', 'Pride and Soul Sleeved Booster Pack', 'Pride and Soul Booster Hanger Pack']) expect(baseOf(n), n).toBe('Pride and Soul Booster Pack')
  const u = groupUnits([tile(1, 'Neo Booster (1re édition)', 'Neo Booster', 90, undefined, undefined, 'booster'), tile(2, 'Neo Booster (édition illimitée)', 'Neo Booster', 40, undefined, undefined, 'booster')])
  expect(u.map(a => [a.title, a.from, a.opts.map(o => o.label)])).toEqual([['Neo Booster', 40, ['1re édition', 'édition illimitée']]])
})
test('tous les decks ensemble ou un présentoir de decks : jamais montrés', () => {
  const l = ['Theros - All 5 Intro Packs', 'Born of the Gods - Intro Display (2x of all 5)', 'Journey Into Nyx - Event Deck Display (6)', 'Mirrodin Theme Deck Box', 'Dragon\'s Maze - Prerelease Guild Kit (10-Pack)', 'Stellar Crown Sleeved Booster Master Carton', 'Yugi/Kaiba Starter Deck Display [1st Edition]', 'Cyrus/Klara Premium Tournament Collection Display']
  expect(noLots(l.map((name, id) => ({ x: x(id, name) })))).toEqual([])
  for (const n of ['Retro Pack 2 Blister (3-Pack)', 'Homeworlds - Booster Display (60)', 'Two-Player Starter Set']) expect(isLot(n), n).toBe(false)
})
test('un exemplaire par modèle, les versions d’un même modèle ensemble', () => {
  const u = groupUnits([tile(1, 'Tin (Mew)', 'Tin', 30), tile(2, 'Tin (Évoli)', 'Tin', 20), tile(4, 'Tin (Mew) (version internationale)', 'Tin', 40, undefined, 'Version Europe'), tile(5, 'Box', 'Box', 9)])
  expect(u.map(a => [a.x.id, a.title, a.from, a.badge, a.opts.length])).toEqual([[4, 'Tin – Mew', 30, undefined, 2], [2, 'Tin – Évoli', 20, undefined, 1], [5, 'Box', 9, undefined, 1]])
  expect(u[0].family).toBe(u[1].family)
})
test('les illustrations d’un booster ne font qu’un produit, sans compter une simple annonce', () => {
  const u = groupUnits([tile(1, 'Booster (Lugia)', 'Booster', 5, 'ask', undefined, 'booster'), tile(2, 'Booster (Zygarde)', 'Booster', 7, undefined, undefined, 'booster')])
  expect(u.map(a => [a.title, a.from])).toEqual([['Booster', 7]])
})
test('l’ordre de l’étagère', () => {
  const l = ['X Battle Deck', 'X Mini Tin [Mew]', 'X 2-Pack Blister', 'X Elite Trainer Box', 'X Booster Bundle', 'X Booster Box', 'X Poster Collection', 'X Booster Pack']
  const k = (n: string) => (/deck/i.test(n) ? 'deck' : 'coffret') as Tile['kind']
  expect([...l].sort((a, b) => shelf({ kind: k(a), x: x(1, a) }) - shelf({ kind: k(b), x: x(1, b) }))).toEqual(['X Booster Pack', 'X Booster Box', 'X Booster Bundle', 'X Elite Trainer Box', 'X Poster Collection', 'X 2-Pack Blister', 'X Mini Tin [Mew]', 'X Battle Deck'])
})
test('les noms français officiels du 30ᵉ Anniversaire', () => {
  expect(name30('30th Celebration Mini Tin [Espeon]')).toBe('Mini-boîte 30ᵉ Anniversaire – Mentali et Miaouss')
  expect(name30('30th Celebration Ultra-Premium Collection [Day]')).toBe('Collection Ultra-Premium 30ᵉ Anniversaire – Journée')
  expect(name30('Mega Evolution Booster Box')).toBeUndefined()
})
test('le contenu d’un coffret : seulement les lignes comptées', () => {
  expect(boxContent('<strong>Fun!</strong><br>Celebrate 30 years of Pokémon cards<br>Each box contains:\r\n<br>• 9 Pokemon TCG: 30th Celebration booster packs <em>(cards vary by pack)</em>\r\n<br>• 1 full-art foil promo featuring Nidorina\r\n<br>• 16 foil Basic Energy cards\r\n<br>• 65-ct standard-sized card sleeves\r\n<br>• A player\'s guide to the expansion\r\n<br>• 6 damage-counter dice\r\n<br>• A code card for Pokémon Trading Card Game Live'))
    .toEqual([['booster', 9], ['promo', 1], ['energy', 16], ['sleeves', 65], ['dice', 6], ['guide', 1]])
  expect(boxContent('Expand your collection with this Booster bundle containing six booster packs from Pokémon TCG!')).toEqual([['booster', 6]])
  expect(boxContent('Each pack contains 6 random holographic cards')).toEqual([])
  expect(boxContent(undefined)).toEqual([])
})
test('chaque ligne de contenu existe en anglais et en espagnol', () => {
  for (const d of [en, es] as Record<string, string>[]) for (const k of Object.values(BIT_TEXT).flat()) expect(d[k], k).toBeTruthy()
})
test('les 50 cartes sans numéro d’un coffret japonais de 1998 ne sont pas des produits', () => {
  expect(isSealed({ id: 672707, name: 'Pikachu (Ken Sugimori)' })).toBe(false)
  expect(isSealed({ id: 1, name: 'Booster Box' })).toBe(true)
})
test('un paquet d’événement est un produit fermé, pas une carte', () => {
  for (const name of ['Event Pack 14', 'Judge Pack Vol.17 -Event-', 'Special Anniversary Pack 2020', '-History of Son Goku- Theme Selection Case']) expect(isSealed({ name, r: 'None' }), name).toBe(true)
  for (const name of ['Soul Calibur VI DLC Pack 2', 'Kotenken Token', 'Flame-Flame Fruit Trophy Card (Flame-Flame Fruit Coliseum)']) expect(isSealed({ name, r: 'None' }), name).toBe(false)
})
test('les noms de coffrets sont en français jusqu’au bout', () => {
  const fr = (n: string, set = 'Autre') => sealedToFr(n, set, new Map(), 'pokemon').name
  expect(fr('Legends of Galar Tin [Zacian V]')).toBe('Boîte Légendes de Galar (Zacian-V)')
  expect(fr('Knock Out Collection [Kyogre]')).toBe('Collection K.O. (Kyogre)')
  expect(fr('Sword & Shield Single Blister Pack [Wooloo]')).toMatch(/^Blister 1 booster Épée et Bouclier/)
})
