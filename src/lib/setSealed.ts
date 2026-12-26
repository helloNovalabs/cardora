import { cachedJson } from './cache'
import { gameMeta, isPokeTcgSet, swapGroup, tcgdexAt, type SetData } from './games'
import { frBoxes, boxPic } from './frBoxes'
import { getPokeLang } from './pokeLang'
import { kindOf } from './sealedSearch'
import { sealedPictures, tcgSealed, tcgSets, type TcgSealed } from './tcg'
import { toEur } from './store'
import type { GameId, SetInfo } from './types'

/** Tous les produits fermés d'une collection (coffrets, displays, boosters, decks), pour tous les jeux de cartes.
 *  Les jeux pris chez TCGplayer les ont déjà avec leurs cartes. Pokémon, Magic, Yu-Gi-Oh! et Lorcana viennent d'une autre source :
 *  on retrouve ici la même extension chez TCGplayer. Rien n'est deviné : sans correspondance sûre, aucun produit. */

/** Pokémon : les extensions que le nom anglais seul ne suffit pas à retrouver. */
const POKE: Record<string, number[]> = {
  base1: [604, 1663], ru1: [1433], hgssp: [1453], np: [1423], dpp: [1421], bwp: [1407], xyp: [1451], smp: [1861], swshp: [2545], svp: [22872], mep: [24451], basep: [1418],
  xy1: [1387], sm1: [1863], swsh1: [2585], sv01: [22873], 'sv03.5': [23237], ecard1: [1375],
}
const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '')
/** « SWSH10: Astral Radiance », « SM - Lost Thunder », « EX Deoxys » : le nom sans sa série. */
const bare = (s: string) => flat(s.replace(/^(ME|SV|SWSH|SM|XY)\d*\s*(:|-)\s*/i, '').replace(/^EX\s+/, ''))

export function pokeGroups(id: string, enName: string | undefined, groups: SetInfo[]): string[] {
  if (Object.hasOwn(POKE, id)) return POKE[id].map(String)
  const n = enName && bare(enName)
  return n ? groups.filter(g => bare(g.name) === n).map(g => g.id) : []
}

type Scry = { code: string; parent_set_code?: string; tcgplayer_id?: number; set_type: string; digital: boolean }
/** Magic : l'extension, et ses decks Commander (rangés à part chez TCGplayer). */
export function magicGroups(code: string, sets: Scry[]): string[] {
  const own = sets.filter(s => s.code === code || (s.parent_set_code === code && s.set_type === 'commander'))
  return [...new Set(own.filter(s => !s.digital && s.tcgplayer_id).map(s => String(s.tcgplayer_id)))]
}

/** Yu-Gi-Oh! : même nom, sinon la table faite d'après les numéros des cartes. Un groupe partagé par plus de trois extensions (promos diverses…) ne dit rien de sûr. */
export function ygoGroups(name: string, groups: SetInfo[], alias: Record<string, number[]>): string[] {
  const n = flat(name.replace(/^the /i, '')), same = groups.filter(g => flat(g.name.replace(/^the /i, '')) === n)
  if (same.length) return same.map(g => g.id)
  if (/sneak peek|participation|promotion|prize|collaboration|sweepstakes/i.test(name)) return []
  const uses = new Map<number, number>()
  for (const l of Object.values(alias)) for (const g of l) uses.set(g, (uses.get(g) ?? 0) + 1)
  return (alias[name.trim()] ?? []).filter(g => (uses.get(g) ?? 0) <= 3).map(String)
}

/** Lorcana : même nom ou même numéro de chapitre. */
export const lorcanaGroups = (set: SetInfo, groups: SetInfo[]) => groups.filter(g => flat(g.name) === flat(set.name) || (/^(\d+|Q\d)$/.test(set.id) && g.code === set.id)).map(g => g.id)

async function groupsOf(game: GameId, set: SetInfo): Promise<[cat: number, ids: string[]] | null> {
  if (game === 'pokemon') {
    const [en, gr] = await Promise.all([cachedJson<{ id: string; name: string }[]>(`${tcgdexAt('en')}/sets`, 72), tcgSets(3)])
    const kit = swapGroup(set.id)
    return [3, kit ? [String(kit)] : pokeGroups(set.id, en.find(s => s.id === set.id)?.name, gr)]
  }
  if (game === 'magic') return [1, magicGroups(set.id, (await cachedJson<{ data: Scry[] }>('https://api.scryfall.com/sets', 72)).data)]
  if (game === 'yugioh') {
    const [gr, alias] = await Promise.all([tcgSets(2), cachedJson<Record<string, number[]>>('/data/ygo-groupes.json', 24).catch((): Record<string, number[]> => ({}))])
    return [2, ygoGroups(set.id, gr, alias)]
  }
  if (game === 'lorcana') return [71, lorcanaGroups(set, await tcgSets(71))]
  // Anciennes pages One Piece (« OP-01 »)
  if (game === 'onepiece') return [68, (await tcgSets(68)).filter(g => flat(g.code ?? '') === flat(set.id)).map(g => g.id)]
  return null
}

/** Un carton entier (la caisse d'un magasin) : montré en dernier. */
const isCase = (n: string) => /\bcase\b/i.test(n)
const RANK = { coffret: 0, display: 1, booster: 2, deck: 3 }
/** Les coffrets d'abord, puis displays, boosters et decks ; dans chaque sorte, du plus cher au moins cher. Cartons et produits sans photo à la fin. */
export function sortSealed(list: TcgSealed[]): TcgSealed[] {
  const key = (x: TcgSealed) => (isCase(x.name) ? 20 : 0) + (x.image ? 0 : 10) + RANK[kindOf(x.name)]
  return [...list].sort((a, b) => key(a) - key(b) || (toEur(b.price) ?? 0) - (toEur(a.price) ?? 0))
}

/** Chaque produit avec son extension chez TCGplayer : c'est ce nom anglais qui permet de traduire le sien. */
export async function setSealed(game: GameId, d: SetData): Promise<{ x: TcgSealed; set: SetInfo; /** Son nom officiel en français */ fr?: string }[]> {
  let list = d.sealed ?? []
  if (!d.sealed && !isPokeTcgSet(d.set.id)) {
    const g = await groupsOf(game, d.set)
    if (!g) return []
    const seen = new Set<number>()
    list = (await Promise.all(g[1].map(id => tcgSealed(g[0], id)))).flat().filter(x => !seen.has(x.id) && seen.add(x.id)).map(x => ({ ...x }))
    sealedPictures(list)
  }
  const names = new Map<string, string>()
  if (game === 'pokemon' && getPokeLang() === 'fr' && list.length) {
    // La photo et le nom officiels français, quand la fiche montre ce produit seul
    const boxes = (await frBoxes().catch(() => [])).filter(b => b.src && !/^(lots|coffrets|collections|decks)\b/i.test(b.n))
    const pics = new Map(boxes.map(b => [b.src, boxPic(b)]))
    for (const b of boxes) names.set(b.src, b.n)
    list = list.map(x => (pics.has(x.src) ? { ...x, image: pics.get(x.src)! } : x))
  }
  if (!list.length) return []
  const sets = new Map((await tcgSets(gameMeta(game)!.tcg!)).map(s => [s.id, s]))
  return sortSealed(list).map(x => ({ x, set: sets.get(x.src.split('/')[1]) ?? d.set, fr: names.get(x.src) }))
}
