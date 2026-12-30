import { rankSets } from './cardSearch'
import { JUMBO, listSets, searchCards } from './games'
import { sameNumber } from './identify'
import { getAppLang } from './i18n'
import { getPokeLang } from './pokeLang'
import type { Card, GameId, SetInfo } from './types'

/** Sans accents, majuscules ni tirets : « Dracaufeu-ex » = « dracaufeu ex », « Évoli » = « evoli ». */
export const loose = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[-–'’.:,()]+/g, ' ').replace(/\s+/g, ' ').trim()

/** Un numéro de carte : 199, 025, 199/165, TG11, SWSH190, LOB-001. */
const NUMBER = /^(?=.*\d)[a-z]{0,5}-?(?:fr|en)?\d{1,4}[a-z]?(?:\/[a-z]{0,5}\d{1,4})?$/i
/** « Dracaufeu ex n° 199/165 » → le nom, le numéro, et le nombre de cartes de l'extension. */
export function splitQuery(q: string): { name: string; number?: string; of?: number } {
  const words = q.replace(/(^|\s)(?:n\s?[°º]|#)\s*(?=[a-z]{0,5}\d)/gi, ' ').replace(/\s*\/\s*/g, '/').trim().split(/\s+/)
  // Le numéro est en général à la fin ; un nom peut finir par un chiffre (« Porygon 2 »), d'où l'essai sans numéro d'abord
  const i = words.findLastIndex(w => NUMBER.test(w))
  if (i < 0) return { name: words.join(' ') }
  const [number, of] = words[i].split('/')
  return { name: words.filter((_, k) => k !== i).join(' '), number, ...(of && /^\d+$/.test(of) ? { of: Number(of) } : {}) }
}

type Names = { fr: Map<string, string>; en: Map<string, string> }
let mons: Promise<Names> | null = null
/** Les noms français des Pokémon, sans accents → avec (« evoli » → « Évoli ») : la source, elle, tient compte des accents. Et les noms anglais → français. */
const accents = () => (mons ??= fetch('/data/pokemon-noms-fr.json').then(r => r.json() as Promise<Record<string, string>>).then(o => ({ fr: new Map(Object.values(o).map(n => [loose(n), n])), en: new Map(Object.entries(o).map(([e, n]) => [loose(e), n])) })).catch(() => { mons = null; return { fr: new Map(), en: new Map() } }))

const MAX = 60

async function pokemon(q: string): Promise<Card[]> {
  const sets = await listSets('pokemon').catch(() => [] as SetInfo[])
  const rank = rankSets(sets), total = new Map(sets.map(s => [s.id, s.total]))
  const { name, number, of } = splitQuery(q)
  let exact = new Set<string>()
  const order = (l: Card[]) => l.map((c, i) => ({ c, i, r: rank.get(c.setId) ?? 1e6 })).sort((a, b) => Number(!!b.c.image) - Number(!!a.c.image) || Number(exact.has(b.c.key)) - Number(exact.has(a.c.key)) || a.r - b.r || a.i - b.i).map(x => x.c).slice(0, MAX)
  const byName = async (name: string, number?: string) => {
    const { fr: names, en } = await accents()
    // En français, « charizard » cherche Dracaufeu : la carte garde son nom et son image français
    if (getAppLang() === 'fr' && getPokeLang() === 'fr') name = en.get(loose(name)) ?? name.split(/\s+/).map(w => (names.has(loose(w)) ? w : en.get(loose(w)) ?? w)).join(' ')
    const words = loose(name).split(' ')
    // La source cherche un morceau de texte exact : on lui donne un seul mot, le plus long, et on trie le reste ici
    const main = name.split(/[\s-]+/).reduce((a, w) => (w.length > a.length ? w : a), '')
    const ask = names.get(loose(name)) ?? names.get(loose(main)) ?? main
    const got = await searchCards('pokemon', ask.length < 2 ? name : ask, number, false, 300)
    const hit = got.filter(c => { const n = ` ${loose(c.name)}`; return words.every(w => n.includes(w.length < 3 ? ` ${w}` : w)) })
    // « Charizard ex » a pu être trouvé par son nom anglais, ou l'inverse : si aucun nom ne colle, on montre ce que la source a trouvé
    // « mew » : Mew avant Mewtwo
    const whole = (c: Card) => { const n = loose(c.name).split(' '); return words.every(w => n.includes(w)) }
    if (hit.length) exact = new Set(hit.filter(whole).map(c => c.key))
    return hit.length || number ? hit : got
  }
  const inSet = (l: Card[]) => { const x = of ? l.filter(c => total.get(c.setId) === of) : l; return x.length ? x : l }
  if (number && name.length >= 2) {
    const l = (await byName(name, number)).filter(c => sameNumber(c.number, number))
    if (l.length) return order(inSet(l))
  }
  if (number && !name) return order(inSet((await searchCards('pokemon', '', number, false, 300)).filter(c => sameNumber(c.number, number))))
  return order(await byName(number ? `${name} ${number}` : name || q))
}

/** Ce que la personne tape dans une recherche : un nom, un numéro, ou les deux. Les extensions récentes d'abord. */
export async function askCards(game: GameId, q: string, fr = false): Promise<Card[]> {
  q = q.trim()
  if (q.length < 2) return []
  if (game === 'pokemon') return JUMBO.test(q) ? searchCards(game, q) : pokemon(q)
  const l = await searchCards(game, q, undefined, fr)
  const { name, number } = splitQuery(q)
  if (l.length || !number || name.length < 2) return l
  if (game === 'magic') return searchCards(game, `${name} cn:${number}`, undefined, fr)
  const all = await searchCards(game, name, game === 'yugioh' ? number : undefined, fr)
  return all.filter(c => sameNumber(c.number, number) || loose(c.number).endsWith(loose(number)))
}
