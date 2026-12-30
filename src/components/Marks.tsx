import { useEffect, useState } from 'react'
import { frPicOf } from '../lib/frBoxes'
import { isFr } from '../lib/frNames'
import { gameColor, gameMeta, listSets, tcgdexAt } from '../lib/games'
import { cachedJson } from '../lib/cache'
import { tcgCover, tcgSealed, tcgSets } from '../lib/tcg'
import { guessKind, type Sealed } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { groupFor } from './SetCover'
import { SealedArt } from './Sealed'
import { BlisterFr } from './BlisterFr'
import { isFrBlister } from '../lib/packs'

/* ---------- Logo des extensions ---------- */

type Art = { logo?: string; icon?: string; pic?: string }
const lists = new Map<GameId, Promise<SetInfo[]>>()
const setsOf = (g: GameId) => {
  if (!lists.has(g)) lists.set(g, listSets(g).catch(() => []))
  return lists.get(g)!
}
const arts = new Map<string, Promise<Art>>()
const known = new Map<string, Art>()

/** Ce qu'on a pour montrer une extension : son logo (Pokémon), son symbole (Pokémon, Magic) ou la photo de son booster. */
function artOf(game: GameId, setId: string, name?: string): Promise<Art> {
  const k = `${game}/${setId}`
  if (!arts.has(k)) arts.set(k, (async () => {
    const all = await setsOf(game)
    const s = all.find(x => x.id === setId) ?? (name ? all.find(x => x.name === name) : undefined)
    let a: Art = {}
    if (game === 'pokemon') a = { logo: s?.logo, icon: s?.symbol }
    else if (game === 'magic') a = { icon: s?.logo }
    else if (s?.logo) a = { pic: s.logo }
    if (!a.logo && !a.icon && !a.pic && s) {
      const cat = gameMeta(game)?.tcg
      const g = cat ? await groupFor(game, s).catch(() => null) : null
      const url = g && cat ? await tcgCover(cat, g).catch(() => '') : ''
      if (url) a = { pic: url }
    }
    known.set(k, a)
    return a
  })())
  return arts.get(k)!
}

function useSetArt(game: GameId, setId: string, name?: string) {
  const k = `${game}/${setId}`
  const [a, setA] = useState<Art | undefined>(() => known.get(k))
  useEffect(() => {
    let live = true
    setA(known.get(k))
    artOf(game, setId, name).then(x => live && setA(x))
    return () => { live = false }
  }, [k])
  return a
}

/** Le logo d'une extension à côté de son nom. `big` : grand logo (page d'une carte), sinon petite pastille (listes). */
export function SetMark({ game, setId, name, big = false }: { game: GameId; setId: string; name?: string; big?: boolean }) {
  const a = useSetArt(game, setId, name)
  const [bad, setBad] = useState<string | null>(null)
  const pick = big ? (a?.logo ?? a?.pic ?? a?.icon) : (a?.icon ?? a?.logo ?? a?.pic)
  const kind = pick === a?.icon ? 'icon' : pick === a?.logo ? 'logo' : 'pic'
  if (!pick || bad === pick) return <i className={'set-dot' + (big ? ' big' : '')} style={{ background: gameColor(game) }} aria-hidden />
  return (
    <span className={`set-mark ${kind}${big ? ' big' : ''}${game === 'magic' ? ' inv-dark' : ''}`} aria-hidden>
      <img src={pick} alt="" loading="lazy" onError={() => setBad(pick)} />
    </span>
  )
}

/* ---------- Sociétés de gradation ---------- */

const GRADE_CO: Record<string, string> = { PSA: 'psa', CGC: 'cgc', BGS: 'bgs', SGC: 'sgc', PCA: 'pca', CollectAura: 'collectaura', TAG: 'tag', ACE: 'ace' }
const SHORT: Record<string, string> = { CollectAura: 'CA' }

/** Une gradation dessinée comme l'étiquette de son boîtier, aux couleurs de la société : « PSA | 10 ». */
export function GradeTag({ by, g, size = 'sm', className = '' }: { by: string; g?: string; size?: 'xs' | 'sm' | 'md'; className?: string }) {
  const co = GRADE_CO[by] ?? 'other'
  return (
    <span className={`gtag ${co} ${size} ${className}`} title={g ? `${by} ${g}` : by}>
      <b>{size === 'xs' ? SHORT[by] ?? by : by}</b>{g && <span>{g}</span>}
    </span>
  )
}

/* ---------- Photo des produits scellés ---------- */

const PICS_KEY = 'cardora-sealed-pics'
let pics: Record<string, string> | null = null
const picWait = new Map<string, Promise<string>>()
export const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
const readPics = () => { if (!pics) try { pics = JSON.parse(localStorage.getItem(PICS_KEY) ?? '{}') } catch { pics = {} } return pics! }

/** Nom anglais d'une extension Pokémon (TCGplayer est en anglais). */
export async function englishPokemon(name: string): Promise<string> {
  const fr = await setsOf('pokemon')
  const id = fr.find(x => x.name === name)?.id
  if (!id) return name
  const en = await cachedJson<{ id: string; name: string }[]>(`${tcgdexAt('en')}/sets`, 168)
  return en.find(x => x.id === id)?.name ?? name
}

/** Trouve la photo TCGplayer d'un produit scellé (même extension, même type), gardée sur l'appareil. */
function findPic(x: Sealed): Promise<string> {
  const cat = gameMeta(x.game)?.tcg
  const k = `${x.game}/${x.setName}/${x.kind}`
  const have = readPics()[k]
  if (have !== undefined) return Promise.resolve(have)
  if (!cat || !x.setName) return Promise.resolve('')
  if (!picWait.has(k)) picWait.set(k, (async () => {
    const name = x.game === 'pokemon' ? await englishPokemon(x.setName!) : x.setName!
    const want = norm(name)
    const groups = await tcgSets(cat)
    const g = groups.find(s => norm(s.name) === want)
      ?? groups.filter(s => want.length > 2 && norm(s.name).endsWith(want)).sort((a, b) => a.name.length - b.name.length)[0]
    let url = ''
    if (g) {
      const items = (await tcgSealed(cat, g.id).catch(() => undefined)) ?? []
      const fit = items.filter(p => p.image && guessKind(p.name) === x.kind && !/\bcase\b/i.test(p.name))
      url = (fit.find(p => !/bundle|blister|sleeved|\d+\s*(pack|x)/i.test(p.name)) ?? fit[0])?.image ?? ''
    }
    readPics()[k] = url
    try { localStorage.setItem(PICS_KEY, JSON.stringify(pics)) } catch { /* plein */ }
    return url
  })().catch(() => ''))
  return picWait.get(k)!
}

/** L'image d'un objet scellé : sa photo, sinon celle trouvée chez TCGplayer, sinon le dessin aux couleurs du jeu. */
export function SealedPic({ x, size = 44, label }: { x: Sealed; size?: number; label?: string }) {
  const [auto, setAuto] = useState<string | undefined>(() => (x.image ? undefined : readPics()[`${x.game}/${x.setName}/${x.kind}`]))
  const [bad, setBad] = useState(false)
  useEffect(() => {
    if (x.image) return
    let live = true
    findPic(x).then(u => live && setAuto(u))
    return () => { live = false }
  }, [x.image, x.game, x.setName, x.kind])
  // En français : l'emballage français officiel, quand il existe pour ce produit précis
  const [fr, setFr] = useState({ of: '', pic: '' })
  useEffect(() => {
    if (!isFr() || !x.src?.startsWith('3/')) return
    let live = true
    const of = x.src
    frPicOf(of).then(pic => { if (live && pic) setFr({ of, pic }) }).catch(() => {})
    return () => { live = false }
  }, [x.src])
  if (fr.pic && fr.of === x.src) return <img className="sealed-photo fr" src={fr.pic} alt="" loading="lazy" onError={() => setFr({ of: '', pic: '' })} />
  if (!bad && isFrBlister(x)) return <BlisterFr image={x.image!} setName={x.setName} onError={() => setBad(true)} />
  const src = x.image || auto
  if (src && !bad) return <img className={'sealed-photo' + (src.includes('pokemon.com') ? ' fr' : '')} src={src} alt="" loading="lazy" onError={() => setBad(true)} />
  return <SealedArt kind={x.kind} color={gameColor(x.game)} logo={x.logo} label={label ?? ''} size={size} invert={x.game === 'magic'} />
}
