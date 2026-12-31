import { euDown } from './euPrices'
import { gx } from './frNames'
import { isJumbo } from './jumbos'
import { isSport } from './sport'
import { loadSet, pokemonDetail } from './games'
import { getState, relabel, relabelSealed, renameFollowed, toEur, updatePrices, updateSealedPrices, type Sealed } from './store'
import { tcgSealedPrice } from './tcg'
import type { Price } from './types'

/** Remet à jour le prix de TOUTES les cartes de la collection (avant, seulement en ouvrant leur extension).
 *  Pokémon : carte par carte. Autres jeux : une extension à la fois. Foot et F1 n'ont pas de prix. */
const KEY = 'cardora-prices-at-3'
const DAY = 20 * 3600 * 1000
export const pricesAt = () => Number(localStorage.getItem(KEY) || 0)

/** Ce qui est rangé avec un nom anglais (cartes Magic, Lorcana, One Piece, cartes vendues, extensions, scellé) prend son nom français. */
export async function frenchNames() {
  const { canFr, cardsToFr, frSets, isFr, loadMons, setToFr, storedSealedFr } = await import('./frNames')
  if (!isFr()) return
  const none = new Map<string, string>()
  const s = getState(), all = [...Object.values(s.owned), ...Object.values(s.wish ?? {}), ...(s.sales ?? [])].map(x => x.card).filter(canFr)
  for (const game of new Set(all.map(c => c.game))) {
    const sets = await frSets(game).catch(() => none)
    const list = [...new Map(all.filter(c => c.game === game && (!c.en || ((isJumbo(c) || game === 'onepiece') && c.image.includes('tcgplayer')) || (c.setName && sets.size && setToFr(c.setName, sets) !== c.setName))).map(c => [c.key, c])).values()]
    const done: typeof list = []
    for (let i = 0; i < Math.min(list.length, 120); i += 12) {
      const part = list.slice(i, i + 12), fr = await cardsToFr(part).catch(() => part)
      fr.forEach((c, k) => { if (c.name !== part[k].name || c.setName !== part[k].setName || c.image !== part[k].image) done.push(c) })
    }
    relabel(done)
  }
  // Une fois : les cartes Magic rangées avec l'image française, parfois barrée « Localized Image Not Available » (voir scPic)
  if (!localStorage.getItem('cardora-magic-photos')) {
    const old = [...new Map(all.filter(c => c.game === 'magic' && c.image.includes('cards.scryfall.io') && /^[0-9a-f-]{36}$/.test(c.id) && !c.image.includes(c.id)).map(c => [c.key, c])).values()]
    for (let i = 0; i < old.length; i += 12) {
      const part = old.slice(i, i + 12).map(c => ({ ...c, image: `https://cards.scryfall.io/normal/front/${c.id[0]}/${c.id[1]}/${c.id}.jpg` }))
      // Sans réponse, la carte revient sans son nom français : on n'y touche pas
      relabel((await cardsToFr(part).catch(() => [])).filter((c, k) => c !== part[k] && c.image !== old[i + k].image))
    }
    localStorage.setItem('cardora-magic-photos', '1')
  }
  // Les classeurs suivis (« Whispers in the Well » → « Lueurs dans les Profondeurs »)
  const games = [...new Set(getState().followed.map(f => f.game).filter(g => g !== 'pokemon' && g !== 'pokemonjp' && g !== 'pokemonzh'))]
  const setNames = new Map(await Promise.all(games.map(async g => [g, await frSets(g).catch(() => none)] as const)))
  renameFollowed(f => (setNames.has(f.game) ? setToFr(f.name, setNames.get(f.game)!) : f.name))
  // Pokémon : « Mewtwo GX » déjà rangé devient « Mewtwo-GX »
  relabel([...Object.values(getState().owned), ...Object.values(getState().wish ?? {}), ...(getState().sales ?? [])].map(x => x.card).filter(c => c.game === 'pokemon' && gx(c.name) !== c.name).map(c => ({ ...c, name: gx(c.name) })))
  const names: Record<string, { name: string; setName: string }> = {}
  for (const x of s.sealed ?? []) {
    if (x.game === 'pokemon') await loadMons().catch(() => {})
    const n = storedSealedFr(x.name, x.setName, await frSets(x.game).catch(() => none), x.game)
    if (n) names[x.id] = n
  }
  relabelSealed(names)
}

/** Le scellé suivi dont le prix a plus de 20 heures. */
export const sealedDue = (list: Sealed[], now = Date.now()) => list.filter(x => x.src && !(x.valueAt && now - x.valueAt < DAY))
let sealedJob: Promise<void> | null = null
/** Remet à jour le prix du scellé suivi, dès l'ouverture de l'appli et sur toutes les pages :
 *  avant, seul le Portefeuille le faisait, et les autres pages gardaient l'ancien total. */
export function refreshSealed(): Promise<void> {
  if (sealedJob) return sealedJob
  const due = sealedDue(getState().sealed ?? [])
  if (!due.length) return Promise.resolve()
  sealedJob = (async () => {
    const found: Record<string, number> = {}
    await Promise.all(due.map(async x => {
      const v = toEur(await tcgSealedPrice(x.src!).catch(() => null))
      if (v != null) found[x.id] = v
    }))
    updateSealedPrices(found)
  })().finally(() => { sealedJob = null })
  return sealedJob
}

let job: Promise<void> | null = null
type Prog = (done: number, total: number) => void
const listeners = new Set<Prog>()
export const onRefresh = (f: Prog) => { listeners.add(f); return () => { listeners.delete(f) } }
export const refreshing = () => job != null

export function refreshPrices(force = false): Promise<void> {
  if (job) return job
  if (!force && Date.now() - pricesAt() < DAY) return Promise.resolve()
  job = (async () => {
    const owned = Object.values(getState().owned).filter(o => !isSport(o.card.game))
    const tcgPoke = (o: { card: { game: string; id: string } }) => o.card.game === 'pokemon' && /^\d+$/.test(o.card.id) // promos venues de TCGplayer
    const poke = owned.filter(o => o.card.game === 'pokemon' && !tcgPoke(o))
    const sets = [...new Set(owned.filter(o => o.card.game !== 'pokemon' || tcgPoke(o)).map(o => `${o.card.game}|${o.card.setId}`))]
    const total = poke.length + sets.length
    let done = 0
    const tick = () => { done++; listeners.forEach(f => f(done, total)) }
    listeners.forEach(f => f(0, total))
    const found: Record<string, Price> = {}
    const flush = () => { if (Object.keys(found).length) { updatePrices({ ...found }); for (const k in found) delete found[k] } }

    const tasks: (() => Promise<void>)[] = [
      ...poke.map(o => async () => {
        const { price, stale } = await pokemonDetail(o.card.id)
        if (price.value != null && !(stale && o.price?.currency === 'EUR')) found[o.card.key] = price
      }),
      ...sets.map(gs => async () => {
        const [game, setId] = gs.split('|')
        const d = await loadSet(game, setId)
        // Cardmarket en panne : on garde le prix européen déjà connu, au lieu de repasser au prix américain
        const keep = (o: (typeof owned)[number]) => euDown(game) && o.price?.source === 'Cardmarket' && d.prices[o.card.key]?.currency === 'USD'
        for (const o of owned) if (!keep(o) && o.card.game === game && o.card.setId === setId && d.prices[o.card.key]?.value != null) found[o.card.key] = d.prices[o.card.key]
      }),
    ]
    let i = 0
    await Promise.all(Array.from({ length: 5 }, async () => {
      while (i < tasks.length) {
        const t = tasks[i++]
        try { await t() } catch { /* source en panne : on garde l'ancien prix */ }
        tick()
        if (done % 10 === 0) flush()
      }
    }))
    flush()
    // Moyennes 7 et 30 jours pour les jeux dont la source n'en donne pas (One Piece, Lorcana…) et pour le scellé
    await import('./history').then(m => m.fillFromHistory()).catch(() => {})
    localStorage.setItem(KEY, String(Date.now()))
  })().finally(() => { job = null; listeners.forEach(f => f(-1, 0)) })
  return job
}
