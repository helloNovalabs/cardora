import type { AskMode, DealRead, PageRead, ScanRead, ScanReply } from './scanTypes'
import type { Card, SetInfo } from './types'
import type { TcgSealed } from './tcg'
import { guessKind } from './sealedKind.ts'
import { frPhoto } from './frPhotos.ts'
import { bestPack, frBlister } from './packs.ts'
import { byDeal, judge, type Deal } from './deals.ts'

/** Du scan de l'IA à la vraie carte ou au vrai produit.
 *  Les fonctions de classement sont pures (testées dans scripts/identify.test.ts) ;
 *  les catalogues et Supabase ne sont chargés qu'au moment de scanner. */

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

/** Un numéro sans ce qui change d'une photo à l'autre : majuscules, total imprimé (« 199/165 » → « 199 »),
 *  zéros devant, rareté écrite derrière (« EX12-047 SR »), langue des cartes Yu-Gi-Oh! (« LOB-FR001 » et « LOB-EN001 » sont la même carte). */
function plainNumber(n: string): string {
  let x = n.toUpperCase().trim().replace(/(\d)\s+[A-Z]{1,4}$/, '$1').replace(/[\s\u2010-\u2015]/g, m => (m.trim() ? '-' : ''))
  const cut = x.match(/^([^/]+)\/[A-Z]*\d+$/)
  if (cut) x = cut[1]
  const ygo = x.match(/^([A-Z0-9]{2,5})-(?:EN|FR|DE|IT|SP|PT|JP|KR|AE|[EFGISP])(\d{3})$/)
  if (ygo) return `${ygo[1]}-${ygo[2]}`
  return x.replace(/^0+(?=\d)/, '')
}
/** Même numéro de carte, écrit ou non de la même façon (« 004/165 » = « 4 », « op05-119 » = « OP05-119 »). */
export const sameNumber = (a: string | undefined, b: string | undefined): boolean => !!a && !!b && plainNumber(a) === plainNumber(b)

/** L'extension écrite dans le numéro : « OP05-119 » → OP05, « UE27BT/UMA-1-001 » → UE27BT. null pour « 199/165 ». */
export function numberCode(n: string | undefined): string | null {
  const m = n?.toUpperCase().replace(/\s/g, '').match(/^([A-Z]{1,5}\d{0,3}[A-Z]{0,3})[-/](?=.*\d)/)
  return m && !/^[A-Z]+\d+\/[A-Z]+\d+$/.test(n!.toUpperCase().replace(/\s/g, '')) ? m[1] : null
}

/** À quel point deux noms se ressemblent, de 0 à 1 : une lettre mal lue ne doit pas faire perdre la carte. */
export function alike(a: string, b: string): number {
  const x = norm(a), y = norm(b)
  if (!x || !y) return 0
  if (x === y) return 1
  const row = Array.from({ length: y.length + 1 }, (_, i) => i)
  for (let i = 1; i <= x.length; i++) {
    let diag = row[0]; row[0] = i
    for (let j = 1; j <= y.length; j++) { const up = row[j]; row[j] = Math.min(up + 1, row[j - 1] + 1, diag + (x[i - 1] === y[j - 1] ? 0 : 1)); diag = up }
  }
  return 1 - row[y.length] / Math.max(x.length, y.length)
}

const sameSet = (read: ScanRead, c: Card) => {
  const want = [read.setName, read.setCode].filter(Boolean).map(v => norm(v!))
  const have = [c.setName, c.setId].filter(Boolean).map(v => norm(v!))
  return want.some(w => w && have.some(h => h && (h === w || h.includes(w) || w.includes(h))))
}

/** Le total imprimé après la barre (« 199/165 » : 165). Il dit de quelle extension vient la carte. */
export function printedTotal(n: string | undefined): number | null {
  const m = n?.replace(/\s/g, '').match(/^[^/]+\/(\d+)$/)
  return m ? Number(m[1]) : null
}

/** Classe les cartes trouvées ; `sure` seulement si une seule carte sort clairement en tête.
 *  `totals` : le nombre de cartes imprimé de chaque extension, quand on le connaît. */
export function rankCards(read: ScanRead, list: Card[], totals?: Map<string, number>): { sure: Card | null; top: Card[] } {
  const names = [read.name, read.nameEn].filter(Boolean).map(v => norm(v!))
  const total = printedTotal(read.number)
  const score = (c: Card) => {
    let s = 0
    if (sameNumber(read.number, c.number)) s += 4
    if (sameSet(read, c)) s += 2
    if (total && (totals?.get(c.setId) === total || printedTotal(c.number) === total)) s += 2
    const n = norm(c.name)
    if (names.includes(n)) s += 2
    else if (names.some(w => w && (n.includes(w) || w.includes(n) || alike(w, n) >= 0.7))) s += 1
    // Même numéro, plusieurs illustrations : « (Alternate Art) » est écrit dans le nom du catalogue
    if (read.special != null && read.special === /[([](?!\d+[)\]]|[A-Z0-9]+-\d+[)\]])/.test(c.name)) s += 1
    return s
  }
  const ranked = list.map(c => ({ c, s: score(c) })).sort((a, b) => b.s - a.s)
  const first = ranked[0]
  const sure = first && read.confidence >= 0.7 && sameNumber(read.number, first.c.number) && ranked[1]?.s !== first.s ? first.c : null
  return { sure, top: ranked.slice(0, 12).map(x => x.c) }
}

/** L'extension lue : par son code, puis par son nom (ou son nom anglais). Le nom le plus court gagne. */
export function findSet<T extends { id: string; name: string; code?: string }>(read: ScanRead, sets: T[], englishName?: string): T | null {
  if (read.setCode) {
    const hit = sets.find(s => s.code && s.code.toLowerCase() === read.setCode!.toLowerCase())
    if (hit) return hit
  }
  for (const want of [englishName, read.setNameEn, read.setName].filter(Boolean).map(v => norm(v!))) {
    if (!want) continue
    const fit = sets.filter(s => { const n = norm(s.name); return n === want || n.includes(want) || (n.length > 3 && want.includes(n)) })
    if (fit.length) return fit.sort((a, b) => a.name.length - b.name.length)[0]
  }
  return null
}

/** Les extensions où chercher la carte, la plus probable d'abord : le code écrit dans son numéro, le code lu, puis le nom.
 *  Les cartes d'événement de la même extension (« OP05_RE »…) viennent après. */
export function setsToTry<T extends { id: string; name: string; code?: string }>(read: ScanRead, sets: T[]): T[] {
  const bare = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')
  for (const code of [numberCode(read.number), read.setCode].filter(Boolean).map(v => bare(v!))) {
    if (code === 'P') { const promo = sets.filter(s => /promo/i.test(s.name)); if (promo.length) return promo.slice(0, 4); continue }
    const main = sets.filter(s => bare(s.code ?? '') === code || bare(s.name.split(':')[0]) === code)
    const near = sets.filter(s => !main.includes(s) && new RegExp(`^${code}[^A-Z0-9]`, 'i').test((s.code ?? '').replace(/^([A-Z]+)-(?=\d)/i, '$1')))
    if (main.length) return [...main, ...near].slice(0, 4)
  }
  const byName = findSet({ ...read, setCode: undefined }, sets)
  return byName ? [byName] : []
}

/** L'extension dont le nom ressemble le plus à ce qui est écrit sur l'emballage (majuscules, accents oubliés, une lettre mal lue). */
export function closestSet<T extends { name: string }>(name: string | undefined, sets: T[]): T | null {
  if (!name) return null
  let best: T | null = null, top = 0.72
  for (const s of sets) {
    const n = norm(s.name), w = norm(name)
    const v = n === w ? 2 : n.length > 5 && w.includes(n) ? 1.5 : alike(s.name, name)
    if (v > top) { top = v; best = s }
  }
  return best
}

/** Les produits d'une extension, ceux du type lu d'abord ; jamais de caisses ni de lots. */
export function rankSealed(read: ScanRead, items: TcgSealed[]): TcgSealed[] {
  const ok = items.filter(p => !/^code card/i.test(p.name) && !/\bcase\b|bundle of|\blot\b/i.test(p.name))
  const pack = bestPack(read, ok)?.item
  if (pack) return [pack, ...ok.filter(p => p !== pack && guessKind(p.name) === 'booster'), ...ok.filter(p => p !== pack && guessKind(p.name) !== 'booster')]
  if (!read.productType) return ok
  return [...ok.filter(p => guessKind(p.name) === read.productType), ...ok.filter(p => guessKind(p.name) !== read.productType)]
}

/** Réduit la photo (1 280 px au plus, 2 400 pour une page entière, JPEG 0,85) et la renvoie en base64 sans préfixe. */
export async function shrinkPhoto(file: Blob, max = 1024): Promise<string> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return c.toDataURL('image/jpeg', 0.85).split(',')[1]
}

/** Envoie la photo au serveur de scan, avec le jeton de la personne connectée. */
export async function scanPhoto(file: Blob, mode: AskMode, game?: string): Promise<ScanReply> {
  const { supabase } = await import('./supabase')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  if (!token) return { read: null, left: 0, error: 'login' }
  try {
    const image = await shrinkPhoto(file, mode === 'page' || mode === 'deals' ? 2400 : mode === 'slab' ? 1700 : mode === 'card' ? 1280 : 1100)
    const r = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ image, mode, game }) })
    const j = (await r.json().catch(() => null)) as ScanReply | null
    return j ?? { read: null, left: 0, error: 'source' }
  } catch {
    return { read: null, left: 0, error: 'source' }
  }
}

/** Pose une question à l'IA sur sa collection (un résumé en chiffres, jamais d'e-mail ni de nom). */
export async function askAdvice(question: string, facts: string): Promise<ScanReply> {
  const { supabase } = await import('./supabase')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  if (!token) return { read: null, left: 0, error: 'login' }
  try {
    const r = await fetch('/api/scan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ mode: 'advice', question, facts }) })
    return ((await r.json().catch(() => null)) as ScanReply | null) ?? { read: null, left: 0, error: 'source' }
  } catch { return { read: null, left: 0, error: 'source' } }
}

/** Compare chaque annonce lue au prix du marché, la meilleure affaire en premier. Un lot ou une carte gradée n'a pas de comparaison juste. */
export async function judgeDeals(ads: DealRead[]): Promise<Deal[]> {
  const { priceFor } = await import('./games')
  const { toEur } = await import('./store')
  const out: Deal[] = []
  let i = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < ads.length) {
      const ad = ads[i++]
      const f = ad.read && !ad.graded ? await identify(ad.read).catch(() => null) : null
      if (f?.kind === 'card') {
        const card = f.sure ?? f.top[0] ?? null
        const price = card ? await priceFor(card).catch(() => null) : null
        const market = toEur(price)
        out.push({ ad, card, market, price, sure: !!f.sure, ...judge(ad.price, market, !!f.sure) })
      } else if (f?.kind === 'sealed' && f.items[0] && f.read.productType) {
        const x = f.items[0], market = toEur(x.price)
        out.push({ ad, card: null, image: x.image, label: x.name, market, sure: true, ...judge(ad.price, market, true) })
      } else out.push({ ad, card: null, market: null, sure: false, verdict: 'inconnu', off: null })
    }
  }))
  return out.sort(byDeal)
}

export type Found =
  | { kind: 'card'; read: ScanRead; sure: Card | null; top: Card[] }
  | { kind: 'sealed'; read: ScanRead; game: string; set: SetInfo | null; items: TcgSealed[]
      /** Les noms à montrer (en français si l'appli l'est) : l'extension et chaque produit */
      setLabel: string; labels: Record<number, string> }

/** Cherche dans les catalogues la carte ou le produit que l'IA a lu. */
export async function identify(read: ScanRead): Promise<Found> {
  const [{ canSearch, searchCards, gameMeta }, tcg] = await Promise.all([import('./games'), import('./tcg')])
  const game = read.game === 'autre' && numberCode(read.number) == null ? 'pokemon' : read.game
  const cat = gameMeta(game)?.tcg

  if (read.kind === 'sealed') {
    if (!cat) return { kind: 'sealed', read, game, set: null, items: [], setLabel: read.setName ?? '', labels: {} }
    const { isFr } = await import('./frNames'), { namer } = await import('./sealedSearch')
    const [sets, names, englishName] = await Promise.all([
      tcg.tcgSets(cat).catch(() => [] as SetInfo[]), namer(game, isFr()),
      game === 'pokemon' ? englishSet(read.setName) : undefined,
    ])
    const set = findSet(read, sets.filter(s => !/^code card/i.test(s.name)), englishName) ?? closestSet(read.setNameEn, sets) ?? closestSet(read.setName, sets)
    const list = set ? await tcg.tcgSealed(cat, set.id).catch(() => [] as TcgSealed[]) : []
    const french = game === 'pokemon' && (read.lang ? read.lang === 'fr' : isFr()), ours = french ? frBlister(list) : null
    const items = rankSealed(read, ours ? [...list, ours] : list)
    return { kind: 'sealed', read, game, set, items, setLabel: set ? names.set(set.name) : read.setName ?? '', labels: set ? Object.fromEntries(items.map(x => [x.id, names.item(x, set).name])) : {} }
  }

  if (game === 'pokemon') {
    // Une carte japonaise n'a pas le même numéro qu'en français : on cherche dans le catalogue japonais d'abord
    if (read.lang === 'ja') { const jp = await inCatalogue(read, 'pokemonjp', gameMeta('pokemonjp')!.tcg!); if (jp.top.length) return { kind: 'card', read, ...jp } }
    return { kind: 'card', read, ...(await findPokemon(read)) }
  }
  if (canSearch(game)) {
    const num = read.number?.replace(/\s/g, '').split('/')[0].replace(/^0+(?=\d)/, ''), set = read.setCode?.replace(/[^A-Za-z0-9]/g, '')
    // Extension et numéro lus : la carte exacte, quelle que soit la langue du nom
    const exact = !num || !set ? null : game === 'magic' ? `set:${set} number:${num}` : game === 'lorcana' ? `set:${set} number:${num}` : null
    let list: Card[] = []
    for (const q of [...new Set([exact, read.nameEn, read.name].filter(Boolean) as string[])]) {
      const got = await searchCards(game, q, read.number).catch(() => [])
      // Un code mal lu donne une carte sans rapport : on ne s'y arrête que si le nom ressemble un peu
      const fits = q !== exact || got.some(c => ![read.name, read.nameEn].some(Boolean) || read.lang === 'fr' || [read.name, read.nameEn].some(n => n && (alike(n, c.name) > 0.4 || norm(c.name).includes(norm(n)))))
      if (!fits) continue
      list = [...list, ...got.filter(c => !list.some(x => x.key === c.key))]
      if (list.some(c => sameNumber(read.number, c.number))) break
    }
    return { kind: 'card', read, ...rankCards(read, list) }
  }
  if (cat) return { kind: 'card', read, ...(await inCatalogue(read, game, cat)) }
  // Jeu non reconnu, mais le numéro porte le code d'une extension (« FB09-025 ») : on regarde chez qui elle existe
  for (const g of ['onepiece', 'dbfw', 'gundam', 'digimon', 'unionarena']) {
    const n = gameMeta(g)!.tcg!, l = setsToTry({ ...read, setName: undefined }, await tcg.tcgSets(n).catch(() => [] as SetInfo[]))
    const hit = l.length ? await inCatalogue(read, g, n) : null
    if (hit?.top.length && [read.name, read.nameEn].some(x => x && norm(hit.top[0].name).includes(norm(x)))) return { kind: 'card', read, ...hit }
  }
  return { kind: 'card', read, sure: null, top: [] }
}

/** « ÉTINCELLES DÉFERLANTES » → « Surging Sparks » : le nom imprimé sur l'emballage français, même sans la bonne casse. */
async function englishSet(name?: string): Promise<string | undefined> {
  if (!name) return undefined
  const { listSets } = await import('./games')
  const fr = closestSet(name, await listSets('pokemon').catch(() => [] as SetInfo[]))
  return fr ? import('../components/Marks').then(m => m.englishPokemon(fr.name)).catch(() => undefined) : undefined
}

/** Tout ce que le scan ira chercher, chargé dès l'ouverture de la caméra : la réponse s'affiche alors sans attendre. */
export function warmScan(game = 'pokemon', sealed = false) {
  void import('./supabase').then(m => m.supabase.auth.getSession()).catch(() => {})
  void Promise.all([import('./games'), import('./tcg')]).then(([g, tcg]) => {
    const cat = g.gameMeta(game)?.tcg
    void g.listSets(game).catch(() => {})
    if (cat) void tcg.tcgSets(cat).catch(() => {})
    if (sealed && game === 'pokemon') { void englishSet('Étincelles Déferlantes'); void import('./sealedSearch').then(async m => m.namer(game, (await import('./frNames')).isFr())).catch(() => {}) }
  }).catch(() => {})
}

/** Les jeux rangés par extension (One Piece, Dragon Ball, Star Wars…) : on ouvre l'extension écrite sur la carte. */
async function inCatalogue(read: ScanRead, game: string, cat: number): Promise<{ sure: Card | null; top: Card[] }> {
  const { tcgSets, tcgSet, tcgNames } = await import('./tcg')
  const sets = await tcgSets(cat).catch(() => [] as SetInfo[])
  const load = async (l: SetInfo[]) => (await Promise.all(l.map(s => tcgSet(game, cat, s.id).then(d => d.cards).catch(() => [] as Card[])))).flat()
  // Un nom écrit seulement en japonais ne se compare pas au catalogue, qui est en anglais
  const names = ([read.name, read.nameEn].filter(Boolean) as string[]).filter(n => norm(n)), total = printedTotal(read.number)
  const named = (c: { name: string }) => names.some(n => alike(n, c.name.replace(/\s*[([].*$/, '')) >= 0.6 || norm(c.name).includes(norm(n)))
  const near = (c: Card) => sameNumber(read.number, c.number) || named(c)
  /** Le numéro et le nom vont ensemble (et le total imprimé, quand on l'a des deux côtés) */
  const good = (c: { number: string; name: string }) => sameNumber(read.number, c.number) && named(c) && (!total || !printedTotal(c.number) || printedTotal(c.number) === total)
  const want = setsToTry(read, sets)
  let list = (await load(want)).filter(near)
  if (read.number && names.length && !list.some(good)) {
    // Extension inconnue, ou carte absente de celle qu'on croyait : tout le jeu, les codes les plus proches du numéro puis les plus récentes
    const todo = byCode(read.number, sets.filter(s => !s.soon && !want.includes(s))), hits: SetInfo[] = [], end = Date.now() + 9000
    await Promise.all(Array.from({ length: 10 }, async () => {
      for (let s = todo.shift(); s && !hits.length && Date.now() < end; s = todo.shift()) if ((await tcgNames(cat, s.id).catch(() => [])).some(good)) hits.push(s)
    }))
    const found = (await load(hits)).filter(good)
    if (found.length) return rankCards(read, found)
  }
  // Rien d'exact : les dernières sorties, à vérifier
  const guess = !list.length
  if (guess) list = (await load(sets.filter(s => !s.soon && !want.includes(s) && !/event|promo|deck/i.test(s.name)).slice(0, 8))).filter(c => near(c) && (!read.number || sameNumber(read.number, c.number)))
  // Le bon numéro est là : pas la peine de proposer les autres
  if (list.some(c => sameNumber(read.number, c.number))) list = list.filter(c => sameNumber(read.number, c.number))
  const r = rankCards(read, list)
  return guess && (read.name || read.nameEn) ? { ...r, sure: null } : r
}

/** Les extensions dont le code ressemble au début du numéro d'abord (« HNT129 » : HNT) ; les autres gardent leur ordre. */
export function byCode<T extends { name: string; code?: string }>(number: string, sets: T[]): T[] {
  const bare = (v = '') => v.toUpperCase().replace(/[^A-Z0-9]/g, ''), n = bare(number)
  const start = (v: string) => { let i = 0; while (i < v.length && v[i] === n[i]) i++; return i > 1 ? i : 0 }
  const rank = new Map(sets.map(s => [s, /^[A-Z]/.test(n) ? Math.max(start(bare(s.code)), start(bare(s.name.split(':')[0]))) : 0]))
  return [...sets].sort((a, b) => rank.get(b)! - rank.get(a)!)
}

/** Pokémon : on cherche le nom avec le numéro (« Pikachu » seul donne plus de 200 cartes) ; nom mal lu : le numéro dans
 *  les extensions qui ont ce total (« 199/165 ») ou ce code ; le nom seul en dernier. */
async function findPokemon(read: ScanRead): Promise<{ sure: Card | null; top: Card[] }> {
  const { listSets, searchCards, pokeJson, loadSet, swapPage } = await import('./games')
  const names = [...new Set([read.name, read.nameEn].filter(Boolean) as string[])]
  const sets = await listSets('pokemon').catch(() => [] as SetInfo[])
  const byId = new Map(sets.map(s => [s.id, s]))
  const totals = new Map(sets.map(s => [s.id, s.total]))
  const num = read.number?.replace(/\s/g, '').split('/')[0], bare = num?.replace(/^0+(?=\d)/, ''), total = printedTotal(read.number)
  // Le bon nom (français ou anglais) : un même numéro existe dans des dizaines d'extensions
  const named = (c: Card, also: string[] = []) => {
    const want = [...names, ...also]
    return !want.length || [c.name, c.en].some(n => n && want.some(w => alike(w, n) >= 0.7 || norm(n).includes(norm(w))))
  }
  const page = async (id: string): Promise<Card[]> => (await loadSet('pokemon', id).catch(() => null))?.cards ?? []
  const once = (l: Card[]) => l.filter((c, i) => l.findIndex(x => x.key === c.key) === i)
  // Les cartes du jeu sur téléphone (Pokémon Pocket) n'existent pas en vrai. Une extension remplacée par sa page
  // TCGplayer (McDonald's, kits, promos Wizards…) : la même carte prise sur cette page, celle du catalogue
  const real = async (l: Card[]) => once((await Promise.all(l.map(async c => {
    const swap = swapPage(c.id.slice(0, c.id.lastIndexOf('-')))
    if (swap && byId.has(swap)) return (await page(swap)).filter(x => sameNumber(c.number, x.number) && named(x, [c.name]))
    return !byId.size || byId.has(c.setId) ? [{ ...c, setName: c.setName ?? byId.get(c.setId)?.name }] : []
  }))).flat())
  // Les collections prises chez TCGplayer : on n'ouvre leur page que si la carte y est
  const fromTcg = async (): Promise<Card[]> => {
    if (!num || !names.length) return []
    const { tcgSet } = await import('./tcg')
    const todo = sets.filter(s => s.id.startsWith('tcg-')).map(s => s.id), hits: string[] = []
    await Promise.all(Array.from({ length: 8 }, async () => {
      for (let id = todo.shift(); id; id = todo.shift()) {
        const d = await tcgSet('pokemon', 3, id.slice(4)).catch(() => null)
        if (d?.cards.some(c => sameNumber(num, c.number) && (named(c) || (!!total && printedTotal(c.number) === total)))) hits.push(id)
      }
    }))
    return (await Promise.all(hits.map(async id => (await page(id)).filter(c => sameNumber(num, c.number) && named(c))))).flat()
  }
  /** Le total imprimé (« 6/15 ») est-il celui de cette carte ? Sinon c'est sans doute une autre collection. */
  const rightTotal = (c: Card) => totals.get(c.setId) === total || printedTotal(c.number) === total
  if (num) {
    let list: Card[] = []
    for (const q of names) {
      list = once([...list, ...(await real(await searchCards('pokemon', q, num).catch(() => [] as Card[]))).filter(c => sameNumber(num, c.number))])
      if (list.length && (!total || list.some(rightTotal))) return rankCards(read, list, totals)
    }
    const byName = findSet(read, sets)
    const where = [...new Set([...(byName ? [byName] : []), ...(total ? sets.filter(s => s.total === total) : [])])].slice(0, 12)
    type D = { id: string; localId: string; name: string; image?: string; rarity?: string }
    const got = (await Promise.all(where.map(async s => {
      if (s.id.startsWith('tcg-')) return (await page(s.id)).filter(c => sameNumber(num, c.number))
      for (const n of [...new Set([num, bare!, bare!.padStart(3, '0'), bare!.padStart(2, '0')])]) {
        const d = await pokeJson<D>(`/cards/${encodeURIComponent(`${s.id}-${n}`)}`, 12).catch(() => null)
        if (d?.name) return [{ key: `pokemon:${d.id}`, game: 'pokemon', id: d.id, setId: s.id, setName: s.name, number: d.localId, name: d.name, rarity: d.rarity, image: d.image ? `${d.image}/low.webp` : frPhoto(d.id) ?? '' } as Card]
      }
      return []
    }))).flat()
    // Un nom a été lu : il doit ressembler, sinon c'est une autre carte qui porte le même numéro
    const fit = names.length ? got.filter(c => [c.name, c.en].some(x => x && names.some(n => alike(n, x) >= 0.55))) : got
    const all = once([...list, ...fit])
    if (fit.length && (!total || fit.some(rightTotal))) return rankCards(read, all, totals)
    const more = once([...all, ...await fromTcg()])
    if (more.length) return rankCards(read, more, totals)
  }
  for (const q of names) {
    const list = await real(await searchCards('pokemon', q).catch(() => [] as Card[]))
    if (list.length) return rankCards(read, list, totals)
  }
  return { sure: null, top: [] }
}

/** Une carte d'une page : sa place sur la photo, ce que l'IA a lu et les cartes du catalogue qui correspondent. */
export interface PageCard { box?: PageRead['box']; read: ScanRead | null; sure: Card | null; top: Card[] }

/** Cherche toutes les cartes d'une page en même temps. Une carte introuvable garde sa place, à compléter à la main. */
export async function identifyPage(cards: PageRead[]): Promise<PageCard[]> {
  return Promise.all(cards.map(async ({ read, box }) => {
    const f = read && await identify(read).catch(() => null)
    return { box, read, sure: f?.kind === 'card' ? f.sure : null, top: f?.kind === 'card' ? f.top : [] }
  }))
}
