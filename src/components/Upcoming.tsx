import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import type { SharedSet } from '../lib/chat'
import { gameColor, gameMeta, loadSet, pickGames, pokeTcgGroups } from '../lib/games'
import { dayMonth, getAppLang, monthName, t as tr, tn } from '../lib/i18n'
import { cardsToFr, frSets, hasFr, isFr, markFr, setToFr } from '../lib/frNames'
import { splitCode } from '../lib/setMark'
import { toggleWish, useCollection } from '../lib/store'
import { tcgCover, tcgCoverCached, tcgSet, tcgSets } from '../lib/tcg'
import { toast } from '../lib/toast'
import type { Card, GameId, Price } from '../lib/types'
import { NEW_GAMES, NOISE, SET_PICS, pickUpcoming, type Upcoming as U } from '../lib/upcoming'
import { calendarFile, toggleWaiting, useWaiting } from '../lib/waiting'
import { CardFace } from './CardFace'
import { IBell, ICal, ICheck, IChevron, IHeart, ISend } from './Icons'
import { GameLogo } from './Logos'
import { ShareTo } from './ShareTo'
import { Sheet } from './Sheet'

/** Les jeux dont on suit les sorties (TCGplayer annonce les extensions quelques mois avant). */
const FOLLOW = ['pokemon', 'onepiece', 'magic', 'yugioh', 'lorcana', 'riftbound', 'dbfw', 'swu', 'gundam', 'digimon', 'fab', 'unionarena', 'naruto']
const when = (d: string) => (d.length === 7 ? `${monthName(Number(d.slice(5, 7)))} ${d.slice(0, 4)}` : `${dayMonth(d)}${getAppLang() === 'en' ? ',' : ''} ${d.slice(0, 4)}`)
const left = (d: string) => new Date((d.length === 7 ? d + '-01' : d) + 'T00:00:00').getTime() - Date.now()
const days = (d: string) => Math.ceil(left(d) / 864e5)
export const upId = (u: U) => `${u.game}.${u.id ?? u.date}`
/** La page de l'extension dans le catalogue, si elle y est déjà. */
function href(u: U) {
  if (u.newGame) return `/jeux/${u.game}`
  if (u.game === 'pokemon') return pokeTcgGroups().has(u.id ?? '') ? `/jeux/pokemon/tcg-${u.id}` : '/jeux/pokemon'
  if (['magic', 'yugioh', 'lorcana'].includes(u.game)) return `/jeux/${u.game}`
  return `/jeux/${u.game}/${u.id}`
}
const big = (src: string) => src.replace(/_(200w|400w)\.jpg$/, '_in_1000x1000.jpg')

let memo: { lang: string; list: Promise<U[]> } | null = null
async function fetchUpcoming() {
  const today = new Date().toISOString().slice(0, 10)
  const byGame = await Promise.all(FOLLOW.filter(g => !isFr() || (g !== 'fab' && pickGames().some(x => x.id === g))).map(g => tcgSets(gameMeta(g)!.tcg!).then(async sets => ({ game: g, sets: isFr() && g === 'onepiece' ? (await markFr(g, sets)).filter(s => s.region === 'fr') : sets })).catch(() => ({ game: g, sets: [] }))))
  const l = pickUpcoming(byGame, isFr() ? [] : NEW_GAMES, today).slice(0, 40).sort((a, b) => a.date.localeCompare(b.date))
  if (!isFr()) return l
  // Le nom français de l'extension quand il est déjà annoncé
  const none = new Map<string, string>()
  const games = [...new Set(l.filter(u => !u.newGame).map(u => u.game as GameId))]
  const by = new Map(await Promise.all(games.map(async g => [g as string, await frSets(g).catch(() => none)] as const)))
  return l.map(u => { const m = by.get(u.game); if (!m || u.newGame) return u; const n = setToFr(u.name, m); const code = u.name.match(/^[A-Z]{2,4}\d+: /)?.[0] ?? ''; return { ...u, name: n.startsWith(code) ? n : code + n } })
}
export function useUpcoming() {
  const [list, setList] = useState<U[] | null>(null)
  useEffect(() => {
    let live = true
    const lang = getAppLang()
    if (memo?.lang !== lang) memo = { lang, list: fetchUpcoming() }
    memo.list.then(l => { if (!l.length) memo = null; if (live) setList(l) }).catch(() => { memo = null; if (live) setList([]) })
    return () => { live = false }
  }, [])
  return list
}

/** Ce qu'on sait déjà de l'extension : ses produits en photo et ses cartes révélées. */
interface Peek { shots: { src: string; name: string; wide?: boolean }[]; cards: Card[]; prices: Record<string, Price>; total: number }
const RANK = [/booster (display|box)/i, /booster pack/i, /elite trainer|collector/i, /bundle|starter|deck/i, /collection|gift|premium/i]
const peeks = new Map<string, Promise<Peek>>()
function peek(u: U): Promise<Peek> {
  const k = upId(u), cat = gameMeta(u.game)?.tcg
  if (!cat || !u.id) return Promise.resolve({ shots: [], cards: [], prices: {}, total: 0 })
  if (!peeks.has(k)) peeks.set(k, (async () => {
    const own = u.game === 'pokemon' && pokeTcgGroups().has(u.id!)
    const [d, mine] = await Promise.all([tcgSet(u.game, cat, u.id!), own ? loadSet('pokemon', 'tcg-' + u.id).catch(() => null) : null])
    const at = (n: string) => { const i = RANK.findIndex(r => r.test(n)); return i < 0 ? 9 : i }
    const shots = d.sealed.filter(s => s.image && !/case|lot of|\[set of|code card/i.test(s.name)).sort((a, b) => at(a.name) - at(b.name)).slice(0, 6).map((s): Peek['shots'][number] => ({ src: s.image, name: s.name }))
    const official = SET_PICS[`${cat}/${u.id}`]
    if (!shots.length && official) shots.push({ ...official, name: u.name })
    if (!mine && isFr() && (u.game === 'pokemon' || hasFr(u.game as GameId))) d.cards = await cardsToFr(d.cards).catch(() => d.cards)
    const from = mine ?? d, prices = (mine?.prices ?? d.prices) as Record<string, Price>
    const seen = new Set<string>()
    const cards = from.cards.filter(c => c.image && !/code card/i.test(c.name)).sort((a, b) => (prices[b.key]?.value ?? 0) - (prices[a.key]?.value ?? 0)).filter(c => !seen.has(c.image) && !!seen.add(c.image))
    return { shots, cards: cards.slice(0, 30), prices, total: cards.length }
  })().catch(() => { peeks.delete(k); return { shots: [], cards: [], prices: {}, total: 0 } }))
  return peeks.get(k)!
}
function usePeek(u: U) {
  const [p, setP] = useState<Peek | null>(null)
  useEffect(() => { let live = true; setP(null); peek(u).then(x => { if (live) setP(x) }); return () => { live = false } }, [u.game, u.id])
  return p
}

const Name = ({ u }: { u: U }) => { const s = splitCode(u.name); return <>{s.code && <i className="up-code">{s.code}</i>}{s.name}</> }

/** De vraies cartes du jeu (les plus belles de sa dernière extension sortie), pour habiller le fond. */
const walls = new Map<string, Promise<string[]>>()
function wall(game: string): Promise<string[]> {
  const cat = gameMeta(game)?.tcg
  if (!cat) return Promise.resolve([])
  if (!walls.has(game)) walls.set(game, (async () => {
    const today = new Date().toISOString().slice(0, 10)
    const sets = (await tcgSets(cat)).filter(s => s.date && s.date <= today && !NOISE.test(s.name)).slice(0, 4)
    for (const s of sets) {
      const d = await tcgSet(game, cat, s.id)
      const pics = [...new Set(d.cards.filter(c => c.image).sort((a, b) => (d.prices[b.key]?.value ?? 0) - (d.prices[a.key]?.value ?? 0)).map(c => c.image.replace('_400w', '_200w')))]
      if (pics.length >= 10) return pics.slice(0, 10)
    }
    return []
  })().catch(() => { walls.delete(game); return [] }))
  return walls.get(game)!
}
/** Tant que l'éditeur n'a rien montré : le logo du jeu devant, de vraies cartes du jeu très pâles derrière, comme à l'ouverture de l'appli. */
function Pale({ u }: { u: U }) {
  const [pics, setPics] = useState<string[]>([])
  useEffect(() => { let live = true; wall(u.game).then(p => { if (live) setPics(p) }); return () => { live = false } }, [u.game])
  return (
    <span className="pale" aria-hidden>
      {pics.length > 0 && <span>{[0, 1, 2, 3, 4].map(i => <i key={i}>{pics.slice(i * 2, i * 2 + 2).map(src => <img key={src} src={src} alt="" loading="lazy" draggable={false} onError={e => { e.currentTarget.style.visibility = 'hidden' }} />)}</i>)}</span>}
      <GameLogo game={u.game} />
    </span>)
}

/** Le compte à rebours, qui avance tout seul. */
function Count({ date }: { date: string }) {
  const [, tick] = useState(0)
  useEffect(() => { const id = window.setInterval(() => tick(x => x + 1), 1000); return () => window.clearInterval(id) }, [])
  const s = Math.max(0, Math.floor(left(date) / 1000)), d = Math.floor(s / 86400)
  const parts: [number, string][] = [[d, d > 1 ? 'jours' : 'jour'], [Math.floor(s / 3600) % 24, 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']]
  return <div className="ur-count" role="timer" aria-label={tn(d, '{n} jour à attendre', '{n} jours à attendre')}>{parts.map(([n, l]) => <span key={l} aria-hidden><b className="num">{l === 'jours' || l === 'jour' ? n : String(n).padStart(2, '0')}</b><small>{tr(l)}</small></span>)}</div>
}

/** L'extension choisie, en grand : ses photos, son compte à rebours, et tout ce qu'on peut en faire. */
function Stage({ u }: { u: U }) {
  const p = usePeek(u), waiting = useWaiting(), wish = useCollection().wish ?? {}
  const [shot, setShot] = useState(0), [bad, setBad] = useState<string[]>([])
  const [share, setShare] = useState(false), [zoom, setZoom] = useState<Card | null>(null), [send, setSend] = useState<Card | null>(null)
  const id = upId(u), on = waiting.includes(id), full = u.date.length > 7
  const shots = (p?.shots ?? []).filter(s => !bad.includes(s.src)), now = shots[Math.min(shot, shots.length - 1)], fan = !now && p ? p.cards.slice(0, 3) : []
  const set: SharedSet = { game: u.game, id: u.id ?? u.date, name: u.name.slice(0, 120), date: u.date, pic: p?.shots[0]?.src ?? '' }
  const agenda = () => {
    const url = URL.createObjectURL(new Blob([calendarFile(`${splitCode(u.name).name} (${gameMeta(u.game)?.name ?? ''})`, u.date, tr('Sortie suivie dans Cardora'))], { type: 'text/calendar' }))
    const a = document.createElement('a'); a.href = url; a.download = 'sortie.ics'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  }
  const zoomUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
  const inApp = !['magic', 'yugioh', 'lorcana'].includes(u.game) && !(u.game === 'pokemon' && !pokeTcgGroups().has(u.id ?? ''))
  return (
    <article className="ur" style={{ '--gc': gameColor(u.game) } as CSSProperties}>
      <div className={'ur-top' + (p && !now && !fan.length ? ' no-pic' : now?.wide ? ' is-wide' : '')}>
        <div className="ur-art">
          {!p && <span className="ur-wait" role="status" aria-label={tr('Chargement…')} />}
          {now && <img key={now.src} className={'ur-shot' + (now.wide ? ' wide' : '')} src={big(now.src)} alt={now.name} draggable={false} onError={() => setBad(b => [...b, now.src])} />}
          {fan.length > 0 && <span className="ur-fan">{fan.map(c => <span key={c.key} className="cframe"><CardFace card={{ ...c, image: big(c.image) }} /></span>)}</span>}
          {p && !now && !fan.length && <Pale u={u} />}
          {shots.length > 1 && <div className="ur-thumbs" role="group" aria-label={tr('Les produits')}>{shots.map((s, i) => <button key={s.src} type="button" aria-pressed={s === now} aria-label={s.name} onClick={() => setShot(i)}><img src={s.src} alt="" loading="lazy" /></button>)}</div>}
        </div>
        <div className="ur-tx">
          <GameLogo game={u.game} />
          <h3><Name u={u} /></h3>
          <p className="ur-date">{u.newGame ? tr('Nouveau jeu, prévu en {d}', { d: when(u.date) }) : full ? tr('Sort le {d}', { d: when(u.date) }) : when(u.date)}</p>
          {full && <Count date={u.date} />}
          <div className="ur-acts">
            <button type="button" className={'btn' + (on ? ' on' : ' primary')} aria-pressed={on} onClick={() => { toggleWaiting(id); if (!on) toast(tr('Rangée en premier dans tes sorties')) }}>{on ? <ICheck /> : <IBell />}{on ? tr('Tu l’attends') : tr('Je l’attends')}</button>
            <button type="button" className="btn" onClick={() => setShare(true)}><ISend />{tr('En parler')}</button>
            {full && <button type="button" className="btn" onClick={agenda}><ICal />{tr('Mettre dans mon agenda')}</button>}
          </div>
          {u.id && <div className="ur-links"><Link to={`/boutique/rayons?jeu=${u.game}&ext=${u.id}`} className="link">{tr('Voir les précommandes')}</Link>{inApp && <Link to={href(u)} className="link">{tr('Ouvrir l’extension')}</Link>}</div>}
        </div>
      </div>
      {p && p.cards.length > 0 && <div className="ur-cards">
        <h4>{tn(p.total, '{n} carte déjà révélée', '{n} cartes déjà révélées')}</h4>
        <div>{p.cards.map(c => <button key={c.key} type="button" onClick={() => setZoom(c)} aria-label={c.name}><span className="cframe"><CardFace card={c} /></span></button>)}</div>
      </div>}
      {share && <ShareTo set={set} onClose={() => setShare(false)} />}
      {send && <ShareTo card={send} onClose={() => setSend(null)} />}
      {zoom && <Sheet title={zoom.name} onClose={() => setZoom(null)}>
        <div className="ur-zoom"><span className="cframe"><CardFace card={{ ...zoom, image: big(zoom.image) }} /></span>
          <div className="ur-acts">{inApp && <button type="button" className={'btn' + (wish[zoom.key] ? ' on' : ' primary')} aria-pressed={!!wish[zoom.key]} onClick={() => toggleWish(zoom, p?.prices[zoom.key] ?? null)}>{wish[zoom.key] ? <ICheck /> : <IHeart />}{wish[zoom.key] ? tr('Dans tes envies') : tr('Je la veux')}</button>}<button type="button" className="btn" onClick={() => { setSend(zoom); setZoom(null) }}><ISend />{tr('Envoyer à un ami')}</button>{inApp && <Link to={zoomUrl(zoom)} className="btn">{tr('Voir sa page')}</Link>}</div></div>
      </Sheet>}
    </article>
  )
}

/** Une petite image nette : le produit, sinon une carte révélée, sinon le logo du jeu. */
function Pic({ u }: { u: U }) {
  const cat = gameMeta(u.game)?.tcg, own = SET_PICS[`${cat}/${u.id}`]
  const [src, setSrc] = useState(() => (cat && u.id ? tcgCoverCached(cat, u.id) ?? '' : '')), [bad, setBad] = useState(false)
  useEffect(() => { if (!cat || !u.id || src) return; let live = true; tcgCover(cat, u.id).then(x => { if (live) setSrc(x) }).catch(() => {}); return () => { live = false } }, [cat, u.id, src])
  const pic = src || own?.src
  return pic && !bad ? <img className={!src && own?.wide ? 'wide' : undefined} src={pic.replace('_200w', '_400w')} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} /> : <Pale u={u} />
}
export function Later({ u, on, onPick }: { u: U; on: boolean; onPick: () => void }) {
  const n = days(u.date), mine = useWaiting().includes(upId(u))
  return (
    <button type="button" className={'ut' + (on ? ' on' : '')} aria-pressed={on} onClick={onPick} style={{ '--gc': gameColor(u.game) } as CSSProperties}>
      <span className="ut-pic"><Pic u={u} />{mine && <i aria-label={tr('Tu l’attends')}><IBell /></i>}</span>
      <span className="ut-tx"><b><Name u={u} /></b><small>{when(u.date)}</small>{u.date.length > 7 && <em>{n > 1 ? tr('dans {n} jours', { n }) : tr('demain')}</em>}{u.newGame && <em>{tr('Nouveau jeu')}</em>}</span>
    </button>
  )
}
export function GameChips({ list, game, set }: { list: U[]; game: string | null; set: (g: string | null) => void }) {
  const games = [...new Set(list.map(u => u.game))]
  return games.length < 2 ? null : (
    <div className="up-games" role="group" aria-label={tr('Jeu')}>
      <button type="button" className="chip-btn" aria-pressed={!game} onClick={() => set(null)}>{tr('Tout')}</button>
      {games.map(g => <button key={g} type="button" className={g === game ? 'on' : ''} aria-pressed={g === game} aria-label={gameMeta(g)?.name} onClick={() => set(g === game ? null : g)}><GameLogo game={g} /></button>)}
    </div>)
}

/** Les prochaines sorties : on touche une extension pour la voir en grand. `full` : la page, rangée par mois. */
export function Upcoming({ full = false, start = null }: { full?: boolean; start?: string | null }) {
  const list = useUpcoming(), waiting = useWaiting()
  const [game, setGame] = useState<string | null>(null), [pick, setPick] = useState<string | null>(start), [mine, setMine] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const only = useMemo(() => (list ?? []).filter(u => (!game || u.game === game) && (!mine || waiting.includes(upId(u)))), [list, game, mine, waiting])
  // Celles que j'attends d'abord (sur l'accueil), sinon la plus proche
  const rail = full ? only : [...only.filter(u => waiting.includes(upId(u))), ...only.filter(u => !waiting.includes(upId(u)))].slice(0, 14)
  if (list && !list.length) return null
  const now = only.find(u => upId(u) === pick) ?? rail.find(u => u.date.length > 7) ?? rail[0]
  const go = (u: U) => { setPick(upId(u)); const r = top.current?.getBoundingClientRect(); if (r && (r.top < 0 || r.top > innerHeight * .6)) top.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
  const months = [...new Set(only.map(u => u.date.slice(0, 7)))]
  return (
    <section className="stack up-sec" style={{ gap: 14 }}>
      {!full && <div className="sec-h"><h2>{tr('Les prochaines sorties')}</h2><Link to="/sorties" className="link">{tr('Tout le calendrier')}<IChevron /></Link></div>}
      {list && <div className="ur-bar"><GameChips list={list} game={game} set={setGame} />{full && waiting.length > 0 && <button type="button" className="chip-btn" aria-pressed={mine} onClick={() => setMine(m => !m)}>{tr('Celles que j’attends')}</button>}</div>}
      <div ref={top} className="ur-anchor" />
      {!list ? <div className="skel" style={{ height: 420, borderRadius: 26 }} role="status" aria-label={tr('Chargement…')} /> : now ? <Stage key={upId(now)} u={now} /> : <p className="muted">{tr('Aucune sortie ici pour l’instant.')}</p>}
      {!full && rail.length > 1 && <div className="ut-row">{rail.map(u => <Later key={upId(u)} u={u} on={u === now} onPick={() => go(u)} />)}</div>}
      {full && months.map(m => <section key={m} className="ut-month"><h2>{when(m)}</h2><div className="ut-grid">{only.filter(u => u.date.startsWith(m)).map(u => <Later key={upId(u)} u={u} on={u === now} onPick={() => go(u)} />)}</div></section>)}
    </section>
  )
}
