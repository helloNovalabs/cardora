import type { GameId, SetInfo } from './types'

/** Ce qu'on sait d'une extension pour la ranger : son nom, son code, si elle n'est pas sortie,
 *  et pour Magic son type Scryfall (expansion, commander, masters…). */
export interface ShelfInput { name: string; code?: string; soon?: boolean; type?: string }

type Rule = [shelf: string, test: (name: string, code: string) => boolean]

const SOON = 'À venir'
const EVENT = 'Cartes d’événement'
const OTHERS = 'Autres'

const has = (re: RegExp): Rule[1] => (n) => re.test(n)
const codeIs = (re: RegExp): Rule[1] => (_, c) => re.test(c)

/** Cartes d'avant-première et de sortie : à part, même quand elles viennent d'un deck. */
const EVENT_RULE: Rule = [EVENT, (n, c) => /release event|pre-?release/i.test(n) || /_(RE|PR)$/i.test(c)]

/** La règle commune, pour tous les jeux qui n'ont pas mieux. */
const COMMON: Rule[] = [
  ['Promos', has(/promo|\bjudges?\b|organized play|weekly play|championship|convention|exclusive|tournament pack|prize|\bopen 20\d\d|event (pack|cards)|giveaway|loot cards/i)],
  // Decks : par leur nom, ou par leur code dans le nom (« D-TD01: », « S-SD02: », « X-TD03: »…)
  ['Decks', (n) => /deck|starter|trial|intro battle/i.test(n) || /(^|[\s-])(T?TD|LTD|SD)\d/.test(n)],
  ['Coffrets et éditions spéciales', has(/\bbox\b|bundle|gift|collection|\btins?\b|\bkit\b|chronicle set|collector'?s set|premium set|card set|treasure pack/i)],
]
const COMMON_ORDER = ['Boosters', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT]

/** first : règles vues avant les cartes d'événement ; rules : après. */
interface Plan { first?: Rule[]; rules: Rule[]; fallback: string; order: string[]; common?: boolean }

const MAGIC_TYPES: Record<string, string> = {
  expansion: 'Extensions principales', core: 'Extensions principales',
  commander: 'Commander', masters: 'Masters et rééditions', draft_innovation: 'Draft spéciaux',
  funny: 'Extensions humoristiques', eternal: 'Masters et rééditions',
  masterpiece: 'Masterpieces', promo: 'Promos', token: 'Jetons',
  memorabilia: 'Objets de collection', minigame: 'Objets de collection',
}

const PLANS: Partial<Record<GameId, Plan>> = {
  magic: {
    rules: [], fallback: 'Decks et coffrets', common: false,
    order: ['Extensions principales', 'Commander', 'Masters et rééditions', 'Draft spéciaux', 'Decks et coffrets', 'Extensions humoristiques', 'Masterpieces', 'Promos', 'Objets de collection', 'Jetons'],
  },
  yugioh: {
    rules: [
      ['Speed Duel', has(/speed duel/i)],
      ['Coffrets et éditions spéciales', has(/\bSE$|special edition|advanced edition|advent calendar|adventskalender|value box/i)],
      ['Boîtes métal', has(/\btins?\b/i)],
      ['Decks de structure', has(/structure deck/i)],
      ['Decks de démarrage', has(/starter deck|starter set/i)],
      ['Collections et rééditions', has(/legendary|rarity collection|battles of legend|duelist pack|collection|anniversary|hidden arsenal|gold series|premium gold|retro pack|history|duel power|maximum gold|ghosts from the past|king's court|dragons of legend/i)],
      ['Promos et tournois', has(/promo|exclusive|tournament|\bOTS\b|shonen jump|\bWSJ\b|weekly|champion|hobby league|sneak peek|prize|participation|astral pack|turbo pack|duel terminal|magazine|movie pack/i)],
    ],
    fallback: 'Boosters',
    order: ['Boosters', 'Decks de structure', 'Decks de démarrage', 'Speed Duel', 'Collections et rééditions', 'Boîtes métal', 'Promos et tournois', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT],
  },
  lorcana: {
    rules: [
      ['Chapitres', codeIs(/^\d+$/)],
      ['Illumineer’s Quest', (n, c) => /^Q\d/i.test(c) || /illumineer/i.test(n)],
      ['Promos', (n, c) => /promo|challenge|d23|festival/i.test(n) || /^(P\d|cp)$/i.test(c)],
    ],
    fallback: 'Collections spéciales', common: false,
    order: ['Chapitres', 'Illumineer’s Quest', 'Collections spéciales', 'Promos'],
  },
  digimon: {
    rules: [
      ['Boosters spéciaux (EX)', codeIs(/^EX/i)],
      ['Packs limités (LM)', codeIs(/^LM/i)],
      ['Decks de démarrage', (n, c) => /^(ST|BD)/i.test(c) || /starter deck/i.test(n)],
      ['Boosters (BT)', codeIs(/^BT/i)],
    ],
    fallback: 'Boosters (BT)',
    order: ['Boosters (BT)', 'Boosters spéciaux (EX)', 'Decks de démarrage', 'Packs limités (LM)', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT],
  },
  dbfw: {
    rules: [
      ['Boosters manga et histoire', has(/manga booster|story booster/i)],
      ['Decks de démarrage', (n, c) => /^FS/i.test(c) || /starter deck/i.test(n)],
      ['Boosters (FB)', codeIs(/^FB/i)],
    ],
    fallback: 'Boosters (FB)',
    order: ['Boosters (FB)', 'Boosters manga et histoire', 'Decks de démarrage', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT],
  },
  gundam: {
    rules: [
      ['Boosters extra (EB)', codeIs(/^EB/i)],
      ['Decks', (n, c) => /^(ST|SC)/i.test(c) || /deck/i.test(n)],
      ['Boosters (GD)', codeIs(/^GD/i)],
    ],
    fallback: 'Boosters (GD)',
    order: ['Boosters (GD)', 'Boosters extra (EB)', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT],
  },
  fab: {
    first: [
      ['Silver Age', has(/silver age/i)],
      ['Avant-premières', has(/pre-?release/i)],
    ],
    rules: [
      ['Packs (Mastery, GEM)', has(/mastery pack|gem pack/i)],
      ['Decks', has(/deck|blitz/i)],
    ],
    fallback: 'Extensions',
    order: ['Extensions', 'Decks', 'Packs (Mastery, GEM)', 'Silver Age', 'Coffrets et éditions spéciales', 'Promos', 'Avant-premières', EVENT],
  },
  unionarena: {
    rules: [
      ['Decks de démarrage', (n, c) => /(ST|DC)$/i.test(c) || /starter deck|advanced deck/i.test(n)],
    ],
    fallback: 'Boosters',
    order: ['Boosters', 'Decks de démarrage', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT],
  },
  vanguard: {
    rules: [
      ['Boosters à thème', codeIs(/-(TBP?|LBT)\d/i)],
    ],
    fallback: 'Boosters',
    order: ['Boosters', 'Boosters à thème', 'Decks', 'Coffrets et éditions spéciales', 'Promos', EVENT],
  },
}

const planOf = (game: GameId): Plan => PLANS[game] ?? { rules: [], fallback: 'Boosters', order: COMMON_ORDER }

/** Le rayon d'une extension sur la page de son jeu. */
export function shelfOf(game: GameId, s: ShelfInput): string {
  if (s.soon) return SOON
  if (game === 'magic') return MAGIC_TYPES[s.type ?? ''] ?? PLANS.magic!.fallback
  const name = s.name ?? '', code = s.code ?? ''
  const plan = planOf(game)
  const rules = plan.common === false ? plan.rules : [...(plan.first ?? []), EVENT_RULE, ...plan.rules, ...COMMON]
  return rules.find(([, test]) => test(name, code))?.[0] ?? plan.fallback
}

/** L'ordre des rayons d'un jeu : les extensions sorties d'abord, puis « Autres », et « À venir » à la fin. */
export function shelfOrder(game: GameId): string[] {
  return [...planOf(game).order, OTHERS, SOON]
}

/** Range les extensions en rayons, puis la plus récente d'abord dans chaque rayon. */
export function sortByShelf<T extends SetInfo>(game: GameId, list: (T & { type?: string })[]): T[] {
  const order = shelfOrder(game)
  const rank = (g: string) => { const i = order.indexOf(g); return i < 0 ? order.length : i }
  return list
    .map(s => ({ ...s, group: shelfOf(game, s) }))
    .sort((a, b) => rank(a.group) - rank(b.group) || (b.date ?? '').localeCompare(a.date ?? ''))
}
