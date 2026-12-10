import assert from 'node:assert/strict'
import { shelfOf, shelfOrder, sortByShelf } from '../src/lib/shelves.ts'

const s = (name: string, code?: string, more: { soon?: boolean; type?: string } = {}) => ({ name, code, ...more })

// À venir toujours en tête, quel que soit le nom
assert.equal(shelfOf('digimon', s('Starter Deck 30: X', 'ST-30', { soon: true })), 'À venir')

// Règle commune (Riftbound, Star Wars Unlimited, petits jeux)
assert.equal(shelfOf('riftbound', s('Spiritforged', 'SFD')), 'Boosters')
assert.equal(shelfOf('riftbound', s('Riftbound Judge Promotional Cards', 'JDG')), 'Promos')
assert.equal(shelfOf('riftbound', s('Gift of the Rift Bundle', 'GRFT')), 'Coffrets et éditions spéciales')
assert.equal(shelfOf('swu', s('Homeworlds: Weekly Play Promos', 'HMWP')), 'Promos')
assert.equal(shelfOf('swu', s('Intro Battle: Hoth', 'IBH')), 'Decks')
assert.equal(shelfOf('swu', s('2026 Convention Exclusive', 'C26')), 'Promos')
assert.equal(shelfOf('weiss', s('Date A Live Vol.3', 'DAL/')), 'Boosters')
assert.equal(shelfOf('akora', s('')), 'Boosters')

// Digimon
assert.equal(shelfOf('digimon', s('Ignition of X', 'BT27')), 'Boosters (BT)')
assert.equal(shelfOf('digimon', s('Malevolent VII', 'EX-14')), 'Boosters spéciaux (EX)')
assert.equal(shelfOf('digimon', s('Starter Deck 23: Beatbreak', 'ST-23')), 'Decks de démarrage')
assert.equal(shelfOf('digimon', s('Starter Deck 23: Beatbreak Release Event Cards', 'ST-23_PR')), 'Cartes d’événement')
assert.equal(shelfOf('digimon', s('Limited Card Pack -Final Crest-', 'LM-08')), 'Packs limités (LM)')

// Dragon Ball Fusion World, Gundam
assert.equal(shelfOf('dbfw', s('Reach the God', 'FB12')), 'Boosters (FB)')
assert.equal(shelfOf('dbfw', s('Manga Booster 02', 'SB02')), 'Boosters manga et histoire')
assert.equal(shelfOf('dbfw', s('Story Booster 01', 'ST01')), 'Boosters manga et histoire')
assert.equal(shelfOf('dbfw', s('Starter Deck EX: The Beat of Ki', 'FS12')), 'Decks de démarrage')
assert.equal(shelfOf('gundam', s('Blazing Fist', 'GD07')), 'Boosters (GD)')
assert.equal(shelfOf('gundam', s('Eternal Nexus', 'EB01')), 'Boosters extra (EB)')
assert.equal(shelfOf('gundam', s('Deck Build Box Freedom Ascension', 'SC01')), 'Decks')

// Flesh and Blood
assert.equal(shelfOf('fab', s('Outbreak', 'OBK')), 'Extensions')
assert.equal(shelfOf('fab', s('Armory Deck: Min', 'AMG')), 'Decks')
assert.equal(shelfOf('fab', s('Mastery Pack Brute', 'MPB')), 'Packs (Mastery, GEM)')
assert.equal(shelfOf('fab', s('Silver Age: Outbreak')), 'Silver Age')
assert.equal(shelfOf('fab', s('Outbreak Pre-Release Kit')), 'Avant-premières')

// Union Arena, Vanguard
assert.equal(shelfOf('unionarena', s('UE22BT: CHAINSAW MAN', 'UE22BT')), 'Boosters')
assert.equal(shelfOf('unionarena', s('UE24ST: Re:ZERO Starter Deck', 'UE24ST')), 'Decks de démarrage')
assert.equal(shelfOf('unionarena', s('UE22BT: CHAINSAW MAN Release Event Cards', 'UE22BT_RE')), 'Cartes d’événement')
assert.equal(shelfOf('vanguard', s('DZ-BT17: Parallactic Fate', 'DZ-BT17')), 'Boosters')
assert.equal(shelfOf('vanguard', s('DZ-TBP02: Persona 30th Anniversary', 'DZ-TBP02')), 'Boosters à thème')
assert.equal(shelfOf('vanguard', s('Trial Deck 16: Divine Judgement of the Bluish Flames')), 'Decks')
assert.equal(shelfOf('yugioh', s('Exclusive Pack')), 'Promos et tournois')
assert.equal(shelfOf('vanguard', s('DZ-SS13: Blaster Blade Start Deck', 'DZ-SS13')), 'Decks')

// Lorcana
assert.equal(shelfOf('lorcana', s('Into the Inkdark', '15')), 'Chapitres')
assert.equal(shelfOf('lorcana', s('Hunny Rescue – Illumineer’s Quest', 'Q3')), 'Illumineer’s Quest')
assert.equal(shelfOf('lorcana', s('Promo Set 4', 'P4')), 'Promos')
assert.equal(shelfOf('lorcana', s('Curator’s Collection: Heroines Edition', 'CC1')), 'Collections spéciales')

// Magic (type Scryfall)
assert.equal(shelfOf('magic', s('Foundations', 'fdn', { type: 'expansion' })), 'Extensions principales')
assert.equal(shelfOf('magic', s('Magic 2015', 'm15', { type: 'core' })), 'Extensions principales')
assert.equal(shelfOf('magic', s('Commander Masters', 'cmm', { type: 'masters' })), 'Masters et rééditions')
assert.equal(shelfOf('magic', s('Duskmourn Commander', 'dsc', { type: 'commander' })), 'Commander')
assert.equal(shelfOf('magic', s('Modern Horizons 3', 'mh3', { type: 'draft_innovation' })), 'Draft spéciaux')
assert.equal(shelfOf('magic', s('Unfinity', 'unf', { type: 'funny' })), 'Extensions humoristiques')
assert.equal(shelfOf('magic', s('Signature Spellbook', 'ss1', { type: 'spellbook' })), 'Decks et coffrets')
assert.equal(shelfOf('magic', s('Foundations Tokens', 'tfdn', { type: 'token' })), 'Jetons')
assert.equal(shelfOf('magic', s('Foundations Promos', 'pfdn', { type: 'promo' })), 'Promos')
assert.equal(shelfOf('magic', s('Planechase 2012', 'pc2', { type: 'planechase' })), 'Decks et coffrets')

// Yu-Gi-Oh!
assert.equal(shelfOf('yugioh', s('Maze of Machines', 'MZMC')), 'Boosters')
assert.equal(shelfOf('yugioh', s('Structure Deck: HERO Force', 'SDHF')), 'Decks de structure')
assert.equal(shelfOf('yugioh', s('Starter Deck: Yugi', 'SDY')), 'Decks de démarrage')
assert.equal(shelfOf('yugioh', s('Speed Duel Starter Decks: Ultimate Predators', 'SS02')), 'Speed Duel')
assert.equal(shelfOf('yugioh', s('Legendary Modern Decks 2026', 'L26D')), 'Collections et rééditions')
assert.equal(shelfOf('yugioh', s('Rarity Collection 5', 'RA05')), 'Collections et rééditions')
assert.equal(shelfOf('yugioh', s('2024 Tin of the Pharaoh’s Gods', 'MP24')), 'Boîtes métal')
assert.equal(shelfOf('yugioh', s('OTS Tournament Pack 30', 'OP30')), 'Promos et tournois')
assert.equal(shelfOf('yugioh', s('Shonen Jump Magazine Promos', 'SJMP')), 'Promos et tournois')

// Ordre : rayon puis le plus récent d'abord ; rayon inconnu à la fin
const sorted = sortByShelf('digimon', [
  { id: 'a', name: 'Old BT', total: 0, code: 'BT-01', date: '2022-01-01' },
  { id: 'b', name: 'Starter Deck 1', total: 0, code: 'ST-1', date: '2025-01-01' },
  { id: 'c', name: 'New BT', total: 0, code: 'BT-27', date: '2026-01-01' },
  { id: 'd', name: 'Soon', total: 0, code: 'BT-28', date: '2027-01-01', soon: true },
])
assert.deepEqual(sorted.map(x => x.id), ['d', 'c', 'a', 'b'])
assert.deepEqual(sorted.map(x => x.group), ['À venir', 'Boosters (BT)', 'Boosters (BT)', 'Decks de démarrage'])
assert.equal(shelfOrder('digimon')[0], 'À venir')
assert.equal(shelfOrder('akora').at(-1), 'Autres')

console.log('shelves ok')
