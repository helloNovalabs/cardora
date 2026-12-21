import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { isFr } from '../lib/frNames'
import { gameName, PICK_GAMES, priceFor } from '../lib/games'
import { canFind, findCards } from '../lib/cardSearch'
import { fmt, getState, toEur, unitValue, useCollection, type Owned, type Sealed } from '../lib/store'
import { applyTrade, fairness, toBalance, toLink, total, unit, type Item } from '../lib/trade'
import { isSealed, packTrade, readTrade, shareUrl, type LinkItem } from '../lib/share'
import { openCard } from '../lib/openLink'
import type { Card, Price } from '../lib/types'
import { toast } from '../lib/toast'
import { CardFace } from '../components/CardFace'
import { GradeTag, SealedPic } from '../components/Marks'
import { IPlus, ISearch, IShare } from '../components/Icons'

const DRAFT = 'cardora-echange'
type Sides = { give: Item[]; get: Item[]; cash: number }
const EMPTY: Sides = { give: [], get: [], cash: 0 }
type Side = 'give' | 'get'

const fromOwned = (o: Owned): Item => ({ key: o.card.key, card: o.card, qty: 1, market: unitValue(o), price: o.price, tag: o.grade ? `${o.grade.by} ${o.grade.g}` : undefined })
const fromSealed = (x: Sealed): Item => ({ key: x.id, qty: 1, market: x.value ?? x.buy, sealed: { name: x.name, kind: x.kind, game: x.game, setName: x.setName, image: x.image } })
const nameOf = (x: Item) => x.card?.name ?? x.sealed?.name ?? ''
const toNum = (v: string) => { const n = parseFloat(v.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
const draft = (): Sides => { try { const d = JSON.parse(localStorage.getItem(DRAFT) ?? '') as Sides; return Array.isArray(d.give) && Array.isArray(d.get) ? d : EMPTY } catch { return EMPTY } }

/** Les cartes écrites dans un lien reçu : on relit chacune (nom, photo, prix du jour). */
async function open(l: LinkItem, i: number): Promise<Item | null> {
  if (isSealed(l)) return { key: `lien-${i}`, qty: l.qty, market: l.price ?? null, sealed: { name: l.name, kind: l.kind, game: l.game } }
  const got = await openCard(l)
  return got && { key: got.card.key, card: got.card, qty: l.qty, price: got.price, tag: l.tag, market: toEur(got.price), own: l.price ?? null }
}

function Pic({ x }: { x: Item }) {
  return x.card ? <CardFace card={x.card} /> : <SealedPic x={{ ...x.sealed!, id: x.key, qty: 1, buy: null, value: null, valueAt: null, addedAt: 0 }} size={60} />
}

/** La balance : les deux tas sont posés sur les plateaux, le plus lourd descend. */
function Scale({ s, tilt }: { s: Sides; tilt: number }) {
  const pan = (l: Item[], cash: number, side: Side) => (
    <div className={'ec-pan ' + side}>
      <span className="ec-ropes" aria-hidden />
      <div className="ec-pile">
        {l.slice(0, 5).map((x, i, all) => <span key={x.key} className={x.card ? 'c' : 'c box'} style={{ '--i': i - (all.length - 1) / 2 } as CSSProperties}><Pic x={x} /></span>)}
        {cash > 0 && <span className="ec-coin num">{fmt(cash)}</span>}
      </div>
      <span className="ec-tray" aria-hidden />
    </div>
  )
  return (
    <div className="ec-scale" style={{ '--tilt': `${tilt * 9}deg` } as CSSProperties} aria-hidden>
      <div className="ec-beam">{pan(s.give, Math.max(0, s.cash), 'give')}{pan(s.get, Math.max(0, -s.cash), 'get')}</div>
      <span className="ec-post" />
    </div>
  )
}

/** Choisir une carte : dans ma collection, mon scellé, mes envies, ou toutes les cartes d'un jeu. */
function Picker({ side, used, onPick, onClose }: { side: Side; used: Set<string>; onPick: (x: Item) => void; onClose: () => void }) {
  const col = useCollection()
  const mine = useMemo(() => Object.values(col.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)), [col.owned])
  const boxes = col.sealed ?? [], wishes = Object.values(col.wish ?? {})
  const tabs = (side === 'give' ? [['mine', 'Ma collection', mine.length], ['sealed', 'Mon scellé', boxes.length], ['all', 'Toutes les cartes', 1]] : [['wish', 'Mes envies', wishes.length], ['all', 'Toutes les cartes', 1]]) as [string, string, number][]
  const [tab, setTab] = useState(() => tabs.find(t => t[2] > 0)![0])
  const [q, setQ] = useState('')
  const [game, setGame] = useState(() => mine[0]?.card.game ?? 'pokemon')
  const [found, setFound] = useState<{ cards: Card[]; prices: Record<string, Price>; busy: boolean }>({ cards: [], prices: {}, busy: false })
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (matchMedia('(hover: hover)').matches) input.current?.focus() }, [])
  useEffect(() => {
    setFound({ cards: [], prices: {}, busy: false })
    if (tab !== 'all' || q.trim().length < 2) return
    const stop = new AbortController()
    const t = window.setTimeout(() => {
      setFound(f => ({ ...f, busy: true }))
      findCards(game, q, (cards, prices) => setFound(f => ({ cards: [...f.cards, ...cards], prices: { ...f.prices, ...prices }, busy: true })), stop.signal, isFr())
        .catch(() => {}).finally(() => { if (!stop.signal.aborted) setFound(f => ({ ...f, busy: false })) })
    }, 350)
    return () => { stop.abort(); window.clearTimeout(t) }
  }, [q, game, tab])
  const has = (n: string) => n.toLowerCase().includes(q.trim().toLowerCase())
  const list: Item[] = tab === 'mine' ? mine.filter(o => has(o.card.name)).slice(0, 40).map(fromOwned)
    : tab === 'sealed' ? boxes.filter(x => has(x.name)).map(fromSealed)
      : tab === 'wish' ? wishes.filter(w => has(w.card.name)).map(w => ({ key: w.card.key, card: w.card, qty: 1, market: toEur(w.price), price: w.price }))
        : found.cards.slice(0, 40).map(c => ({ key: c.key, card: c, qty: 1, market: toEur(found.prices[c.key]), price: found.prices[c.key] ?? null }))
  return (
    <div className="ec-pick">
      <div className="ec-pick-h">
        <div className="ec-tabs">{tabs.filter(t => t[2] > 0).map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(l)}</button>)}</div>
        <button className="link" onClick={onClose}>{tr('Fermer')}</button>
      </div>
      <div className="ec-find">
        {tab === 'all' && <select className="field sm" value={game} onChange={e => setGame(e.target.value)} aria-label={tr('Jeu')}>{PICK_GAMES.filter(g => canFind(g.id)).map(g => <option key={g.id} value={g.id}>{gameName(g.id)}</option>)}</select>}
        <div className="search grow"><ISearch /><input ref={input} className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Nom de la carte')} aria-label={tr('Nom de la carte')} /></div>
      </div>
      {list.length > 0
        ? <div className="ec-grid">{list.map(x => (
          <button key={x.key} className={used.has(x.key) ? 'on' : ''} onClick={() => onPick(x)} aria-label={tr('Ajouter {c}', { c: nameOf(x) })}>
            <span className={x.card ? 'p' : 'p box'}><Pic x={x} /></span>
            <span className="ellipsis">{nameOf(x)}</span><b className="num">{x.market != null ? fmt(x.market) : ''}</b>
          </button>))}</div>
        : <p className="muted small">{found.busy ? tr('Je cherche…') : tab === 'all' && q.trim().length < 2 ? tr('Écris au moins 2 lettres.') : tr('Aucune carte ne correspond.')}</p>}
    </div>
  )
}

function Row({ x, max, onChange, onDel }: { x: Item; max: number; onChange: (p: Partial<Item>) => void; onDel: () => void }) {
  const [v, setV] = useState<string | null>(null)
  const shown = unit(x)
  return (
    <li className="ec-row">
      <span className={x.card ? 'ec-th' : 'ec-th box'}><Pic x={x} /></span>
      <div className="ec-nm">
        {x.card ? <Link to={`/carte/${x.card.game}/${encodeURIComponent(x.card.setId)}/${encodeURIComponent(x.card.id)}`} className="ellipsis"><b>{x.card.name}</b></Link> : <b className="ellipsis">{x.sealed!.name}</b>}
        <small className="ellipsis">{x.card ? `${x.card.setName ?? x.card.setId}, n° ${x.card.number}` : x.sealed!.setName ?? gameName(x.sealed!.game)}</small>
        {x.tag && <GradeTag by={x.tag.split(' ')[0]} g={x.tag.split(' ').slice(1).join(' ')} size="xs" />}
      </div>
      <span className="ec-qty">
        <button onClick={() => (x.qty > 1 ? onChange({ qty: x.qty - 1 }) : onDel())} aria-label={x.qty > 1 ? tr('Un de moins') : tr('Retirer')}>−</button>
        <b className="num">{x.qty}</b>
        <button disabled={x.qty >= max} onClick={() => onChange({ qty: x.qty + 1 })} aria-label={tr('Un de plus')}>+</button>
      </span>
      <label className="ec-price">
        <input className="field num" inputMode="decimal" aria-label={tr('Prix de {c}', { c: nameOf(x) })} placeholder={tr('Prix ?')}
          value={v ?? (shown != null ? shown.toFixed(2).replace('.', ',') : '')} onFocus={e => e.target.select()}
          onChange={e => { setV(e.target.value); onChange({ own: toNum(e.target.value) }) }} onBlur={() => setV(null)} />
        <span>€</span>
        {x.own != null && x.market != null && Math.abs(x.own - x.market) >= 0.01 && <button className="link tiny" onClick={() => onChange({ own: null })}>{tr('marché {v}', { v: fmt(x.market) })}</button>}
      </label>
    </li>
  )
}

/** Échange : deux tas sur une balance, des prix qu'on peut corriger, de quoi équilibrer, et un lien à envoyer. */
export default function Exchange() {
  const col = useCollection()
  const { hash } = useLocation()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [s, setS] = useState<Sides>(() => (readTrade(hash) ? EMPTY : draft()))
  const [pick, setPick] = useState<Side | null>(null)
  const [got, setGot] = useState<'non' | 'charge' | 'lu' | 'mauvais'>('non')

  // Un lien reçu : l'échange s'ouvre déjà retourné (ce que l'autre donne, je le reçois)
  useEffect(() => {
    if (!hash) return
    const t = readTrade(hash)
    if (!t) { setGot('mauvais'); return }
    let live = true
    setGot('charge')
    const all = (l: LinkItem[]) => Promise.all(l.map(open)).then(r => r.filter((x): x is Item => !!x))
    Promise.all([all(t.give), all(t.get)]).then(([give, get]) => {
      if (!live) return
      setS({ give, get, cash: t.cash })
      setGot(give.length + get.length < t.give.length + t.get.length ? 'mauvais' : 'lu')
    })
    return () => { live = false }
  }, [hash])
  // Le brouillon reste sur l'appareil, sauf quand on regarde l'échange de quelqu'un d'autre
  useEffect(() => { if (!hash) try { localStorage.setItem(DRAFT, JSON.stringify(s)) } catch { /* rien */ } }, [s, hash])

  const change = (side: Side, f: (l: Item[]) => Item[]) => setS(x => ({ ...x, [side]: f(x[side]) }))
  const maxOf = (side: Side, x: Item) => (side === 'get' ? 99 : x.card ? col.owned[x.card.key]?.qty ?? 99 : col.sealed?.find(b => b.id === x.key)?.qty ?? 99)
  const add = (side: Side, x: Item) => {
    change(side, l => (l.some(y => y.key === x.key) ? l.map(y => (y.key === x.key ? { ...y, qty: Math.min(maxOf(side, y), y.qty + 1) } : y)) : l.length >= 30 ? l : [...l, x]))
    if (x.card && x.market == null) priceFor(x.card).then(p => { if (p) change(side, l => l.map(y => (y.key === x.key ? { ...y, price: p, market: toEur(p) } : y))) }).catch(() => {})
  }
  // Ouvert depuis la fiche d'une carte : elle est déjà posée
  useEffect(() => {
    const k = params.get('je')
    if (!k) return
    const o = getState().owned[k]
    if (o) change('give', l => (l.some(y => y.key === k) ? l : [...l, fromOwned(o)]))
    setParams({}, { replace: true })
  }, [])

  const f = fairness(s.give, s.get, s.cash)
  const used = new Set([...s.give, ...s.get].map(x => x.key))
  const ideas = f.diff > 0 ? toBalance(Object.values(col.owned), used, f.diff) : []
  const ready = s.give.length > 0 && s.get.length > 0
  const words = { vide: tr('Pose tes cartes des deux côtés'), inconnu: tr('Il manque un prix : écris-le pour avoir la réponse'), juste: tr('L’échange est juste'), presque: f.diff > 0 ? tr('Presque juste, {v} pour toi', { v: fmt(f.diff) }) : tr('Presque juste, {v} pour l’autre', { v: fmt(-f.diff) }), gagne: tr('Tu y gagnes {v}', { v: fmt(f.diff) }), perd: tr('Tu y perds {v}', { v: fmt(-f.diff) }) }[f.fair]

  const send = async () => {
    const url = `${location.origin}/echange${packTrade({ give: s.give.map(toLink), get: s.get.map(toLink), cash: s.cash })}`
    try { if (await shareUrl('Cardora', tr('Regarde cet échange de cartes'), url)) toast(tr('Lien copié. Colle-le dans un message.')) } catch { toast(tr('Impossible de copier le lien.'), { tone: 'down' }) }
  }
  const done = () => {
    if (!confirm(tr('Faire l’échange dans ta collection ? Ce que tu donnes en sort, ce que tu reçois y entre.'))) return
    const undo = applyTrade(s.give, s.get), kept = s
    setS(EMPTY)
    if (hash) nav('/echange', { replace: true })
    setGot('non')
    toast(tr('Échange rangé dans ta collection'), { action: { label: tr('Annuler'), run: () => { undo(); setS(kept) } } })
  }

  const sideBox = (side: Side) => {
    const l = s[side], money = side === 'give' ? Math.max(0, s.cash) : Math.max(0, -s.cash)
    return (
      <section className="ec-side">
        <div className="ec-side-h"><h2>{side === 'give' ? tr('Je donne') : tr('Je reçois')}</h2><b className="num">{fmt(total(l) + money)}</b></div>
        <ul>
          {l.map(x => <Row key={x.key} x={x} max={maxOf(side, x)} onChange={p => change(side, a => a.map(y => (y.key === x.key ? { ...y, ...p } : y)))} onDel={() => change(side, a => a.filter(y => y.key !== x.key))} />)}
          {money > 0 && <li className="ec-row cash"><span className="ec-nm"><b>{tr('Argent')}</b></span><b className="num">{fmt(money)}</b><button className="link" onClick={() => setS(x => ({ ...x, cash: 0 }))}>{tr('Retirer')}</button></li>}
        </ul>
        {pick === side
          ? <Picker side={side} used={used} onPick={x => add(side, x)} onClose={() => setPick(null)} />
          : <button className="ec-add" onClick={() => setPick(side)}><IPlus />{side === 'give' ? tr('Ajouter ce que je donne') : tr('Ajouter ce que je reçois')}</button>}
      </section>
    )
  }

  return (
    <div className="stack fade-in ec" style={{ gap: 18 }}>
      <header>
        <h1>{got === 'non' ? tr('Échange') : tr('On te propose un échange')}</h1>
        <p className="muted">{got === 'charge' ? tr('Je lis les cartes et leurs prix du jour…') : got === 'mauvais' ? tr('Ce lien est incomplet : certaines cartes n’ont pas pu être lues.') : got === 'lu' ? tr('Il est montré de ton côté. Change ce que tu veux, puis renvoie-le.') : tr('Pose les cartes de chacun : Cardora les pèse au prix du jour, en bon état.')}</p>
      </header>

      <section className="ec-top">
        <Scale s={s} tilt={f.tilt} />
        <p className={'ec-word ' + f.fair} role="status">{got === 'charge' ? tr('Je lis les cartes…') : words}</p>
        {ready && f.fair !== 'juste' && f.fair !== 'inconnu' && Math.abs(f.diff) >= 0.5 && (
          <div className="ec-fix">
            <button className="btn sm" onClick={() => setS(x => ({ ...x, cash: Math.round((x.cash + f.diff) * 100) / 100 }))}>
              {f.diff > 0 ? tr('J’ajoute {v}', { v: fmt(f.diff) }) : tr('Demander {v}', { v: fmt(-f.diff) })}
            </button>
            {ideas.length > 0 && <div className="ec-ideas"><span className="small">{tr('ou une de tes cartes :')}</span>{ideas.map(o => <button key={o.card.key} onClick={() => add('give', fromOwned(o))} aria-label={tr('Ajouter {c}', { c: o.card.name })}><span><CardFace card={o.card} /></span><b className="num">{fmt(unitValue(o))}</b></button>)}</div>}
          </div>
        )}
        {(s.give.length > 0 || s.get.length > 0) && (
          <div className="ec-act">
            <button className="btn primary" onClick={send}><IShare />{got === 'lu' ? tr('Renvoyer ma réponse') : tr('Envoyer l’échange')}</button>
            {ready && <button className="btn" onClick={done}>{tr('Échange fait')}</button>}
            <button className="link" onClick={() => { setS(EMPTY); setGot('non'); if (hash) nav('/echange', { replace: true }) }}>{tr('Tout effacer')}</button>
          </div>
        )}
      </section>

      <div className="ec-cols">{sideBox('give')}{sideBox('get')}</div>
      <p className="tiny muted">{tr('Une carte abîmée vaut moins : corrige son prix toi-même, touche simplement le chiffre. Le lien contient les cartes de l’échange, rien d’autre : ni ton nom, ni ta collection.')}</p>
    </div>
  )
}
