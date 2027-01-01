import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { isFr } from '../lib/frNames'
import { gameName, pickGames, priceFor } from '../lib/games'
import { canFind, findCards } from '../lib/cardSearch'
import { fmt, getState, toEur, unitValue, useCollection } from '../lib/store'
import { applyTrade, draftKey, fairness, fromFriend, fromOwned, fromSealed, hidePaid, toBalance, toLink, total, unit, type Item } from '../lib/trade'
import { isSealed, packTrade, readTrade, shareUrl, type LinkItem } from '../lib/share'
import { openCard } from '../lib/openLink'
import { answerTrade, friendCards, isDone, markDone, personOf, seeTrades, sendTrade, useFreshFriends, useFriends } from '../lib/friends'
import { arrange, tradeOf, type FriendCards } from '../lib/friendData'
import { Face } from '../components/Face'
import type { Card, Price } from '../lib/types'
import { toast } from '../lib/toast'
import { CardFace } from '../components/CardFace'
import { GradeTag, SealedPic } from '../components/Marks'
import { IPlus, ISearch, IShare } from '../components/Icons'

type Sides = { give: Item[]; get: Item[]; cash: number }
const EMPTY: Sides = { give: [], get: [], cash: 0 }
type Side = 'give' | 'get'

const nameOf = (x: Item) => x.card?.name ?? x.sealed?.name ?? ''
const toNum = (v: string) => { const n = parseFloat(v.replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
/** Un brouillon par ami, plus celui des échanges par lien. */
const draft = (key: string): Sides => { try { const d = JSON.parse(localStorage.getItem(key) ?? '') as Sides; return Array.isArray(d.give) && Array.isArray(d.get) ? { ...d, give: hidePaid(d.give, getState().sealed ?? []), get: hidePaid(d.get, getState().sealed ?? []) } : EMPTY } catch { return EMPTY } }

/** Les cartes écrites dans un lien reçu : on relit chacune (nom, photo, prix du jour). */
async function open(l: LinkItem, i: number): Promise<Item | null> {
  if (isSealed(l)) return { key: `lien-${i}`, qty: l.qty, market: l.price ?? null, sealed: { name: l.name, kind: l.kind, game: l.game } }
  const got = await openCard(l)
  return got && { key: got.card.key, card: got.card, qty: l.qty, price: got.price, tag: l.tag, market: toEur(got.price), own: l.price ?? null }
}

function Pic({ x }: { x: Item }) {
  return x.card ? <CardFace card={x.card} /> : <SealedPic x={{ ...x.sealed!, id: x.key, qty: 1, buy: null, value: null, valueAt: null, addedAt: 0 }} />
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
function Picker({ side, used, his, friend, onPick, onClose }: { side: Side; used: Set<string>; his: FriendCards | null; friend?: string; onPick: (x: Item) => void; onClose: () => void }) {
  const col = useCollection()
  const mine = useMemo(() => Object.values(col.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)), [col.owned])
  const boxes = col.sealed ?? [], wishes = Object.values(col.wish ?? {})
  const wanted = useMemo(() => (his ? arrange(his, mine, new Set()).give : []), [his, mine])
  const tabs = (side === 'give' ? [['wanted', 'Ce que {p} cherche', wanted.length], ['mine', 'Ma collection', mine.length], ['sealed', 'Mon scellé', boxes.length], ['all', 'Toutes les cartes', 1]] : [['his', 'Cartes de {p}', his?.cards.length ?? 0], ['wish', 'Mes envies', wishes.length], ['all', 'Toutes les cartes', 1]]) as [string, string, number][]
  const [tab, setTab] = useState(() => tabs.find(t => t[2] > 0 && t[0] !== 'wanted')![0])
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
  const list: Item[] = tab === 'wanted' ? wanted.filter(o => has(o.card.name)).map(fromOwned) : tab === 'his' ? (his?.cards ?? []).filter(x => has(x.card.name)).slice(0, 60).map(fromFriend) : tab === 'mine' ? mine.filter(o => has(o.card.name)).slice(0, 40).map(fromOwned)
    : tab === 'sealed' ? boxes.filter(x => has(x.name)).map(fromSealed)
      : tab === 'wish' ? wishes.filter(w => has(w.card.name)).map(w => ({ key: w.card.key, card: w.card, qty: 1, market: toEur(w.price), price: w.price }))
        : found.cards.slice(0, 40).map(c => ({ key: c.key, card: c, qty: 1, market: toEur(found.prices[c.key]), price: found.prices[c.key] ?? null }))
  return (
    <div className="ec-pick">
      <div className="ec-pick-h">
        <div className="ec-tabs">{tabs.filter(t => t[2] > 0).map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={tab === k} onClick={() => setTab(k)}>{tr(l, { p: friend ?? '' })}</button>)}</div>
        <button className="link" onClick={onClose}>{tr('Fermer')}</button>
      </div>
      <div className="ec-find">
        {tab === 'all' && <select className="field sm" value={game} onChange={e => setGame(e.target.value)} aria-label={tr('Jeu')}>{pickGames().filter(g => canFind(g.id)).map(g => <option key={g.id} value={g.id}>{gameName(g.id)}</option>)}</select>}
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
        <small className="ellipsis">{x.card ? [x.card.setName ?? x.card.setId, x.card.number && `n° ${x.card.number}`].filter(Boolean).join(', ') : x.sealed!.setName ?? gameName(x.sealed!.game)}</small>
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

/** Une somme d'argent posée d'un côté, écrite à la main. */
function Money({ v, fresh, onChange, onLeave, onDel }: { v: number; fresh: boolean; onChange: (n: number) => void; onLeave: () => void; onDel: () => void }) {
  const [txt, setTxt] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (fresh) input.current?.focus() }, [fresh])
  return (
    <li className="ec-row cash">
      <span className="ec-nm"><b>{tr('Argent')}</b><button className="link tiny" onClick={onDel}>{tr('Retirer')}</button></span>
      <label className="ec-price">
        <input ref={input} className="field num" inputMode="decimal" aria-label={tr('Somme d’argent')} placeholder="0,00" value={txt ?? (v > 0 ? v.toFixed(2).replace('.', ',') : '')}
          onFocus={e => e.target.select()} onChange={e => { setTxt(e.target.value); onChange(Math.min(1e6, Math.round((toNum(e.target.value) ?? 0) * 100) / 100)) }} onBlur={() => { setTxt(null); onLeave() }} />
        <span>€</span>
      </label>
    </li>
  )
}

const packed = (s: Sides) => packTrade({ give: s.give.map(toLink), get: s.get.map(toLink), cash: s.cash })

/** Échange : deux tas sur une balance, des prix qu'on peut corriger, de quoi équilibrer, et un lien à envoyer. */
export default function Exchange() {
  const col = useCollection()
  const { hash, state } = useLocation()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  // Avec un ami : ?ami=<id>, et ?recu=<id de l'échange> pour ouvrir celui qu'on s'est envoyé
  const circle = useFriends(), ami = params.get('ami'), recu = params.get('recu')
  const friend = personOf(circle, ami), trade = friend && circle.trades.find(t => t.id === recu && t.who === friend.id)
  const key = draftKey(ami), link = hash || trade?.link
  const [his, setHis] = useState<FriendCards | null>(null)
  const [orig, setOrig] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [, redraw] = useState(0)
  useFreshFriends()
  const [s, setS] = useState<Sides>(() => (readTrade(hash) || recu ? EMPTY : draft(key)))
  const [pick, setPick] = useState<Side | null>(null)
  const [coin, setCoin] = useState<Side | null>(null)
  const [got, setGot] = useState<'non' | 'charge' | 'lu' | 'mauvais'>('non')

  useEffect(() => {
    if (!friend) return
    let live = true
    friendCards(friend.id).then(r => {
      if (!live || typeof r === 'string') return
      setHis(r)
      // Ouvert depuis un groupe : la carte que je veux est déjà posée
      const want = params.get('prend'), one = want && r.cards.find(c => c.card.key === want)
      if (want) { if (one) change('get', l => (l.some(y => y.key === want) ? l : [...l, fromFriend(one)])); setParams({ ami: friend.id }, { replace: true }) }
      // Ouvert depuis une extension de cet ami : les cartes choisies là-bas, des deux côtés
      const put = (state as { poser?: { give?: string[]; get?: string[] } } | null)?.poser
      if (put) {
        const own = getState().owned
        const sides = { give: (put.give ?? []).flatMap(k => (own[k] ? [fromOwned(own[k])] : [])), get: (put.get ?? []).flatMap(k => r.cards.find(c => c.card.key === k) ?? []).map(fromFriend) }
        setS({ ...sides, cash: 0 })
        for (const side of ['give', 'get'] as const) sides[side].forEach(x => seekPrice(side, x))
        nav(`/echange?ami=${friend.id}`, { replace: true, state: null })
      }
      // « Poser ces cartes sur la balance » : ce que chacun veut chez l'autre
      if (params.has('arranger')) {
        const c = getState(), d = arrange(r, Object.values(c.owned), new Set(Object.keys(c.wish ?? {})))
        setS({ give: d.give.slice(0, 30).map(fromOwned), get: d.get.slice(0, 30).map(fromFriend), cash: 0 })
        setParams({ ami: friend.id }, { replace: true })
      }
    })
    return () => { live = false }
  }, [friend?.id])
  useEffect(() => { if (trade?.mine) seeTrades() }, [trade?.id, trade?.status])

  // Un lien reçu : l'échange s'ouvre déjà retourné (ce que l'autre donne, je le reçois)
  useEffect(() => {
    if (!link) return
    const t = hash ? readTrade(hash) : tradeOf(trade!)
    if (!t) { setGot('mauvais'); return }
    let live = true
    setGot('charge')
    const all = (l: LinkItem[]) => Promise.all(l.map(open)).then(r => r.filter((x): x is Item => !!x))
    Promise.all([all(t.give), all(t.get)]).then(([give, get]) => {
      if (!live) return
      setS({ give, get, cash: t.cash })
      setOrig(packed({ give, get, cash: t.cash }))
      setGot(give.length + get.length < t.give.length + t.get.length ? 'mauvais' : 'lu')
    })
    return () => { live = false }
  }, [link])
  // Le brouillon reste sur l'appareil, sauf quand on regarde l'échange de quelqu'un d'autre
  useEffect(() => { if (!hash && !recu) try { localStorage.setItem(key, JSON.stringify(s)) } catch { /* rien */ } }, [s, hash, recu, key])

  const change = (side: Side, f: (l: Item[]) => Item[]) => setS(x => ({ ...x, [side]: f(x[side]) }))
  const maxOf = (side: Side, x: Item) => (side === 'get' ? his?.cards.find(c => c.card.key === x.key)?.qty ?? 99 : x.card ? col.owned[x.card.key]?.qty ?? 99 : col.sealed?.find(b => b.id === x.key)?.qty ?? 99)
  /** Une carte sans prix connu : on va le chercher. */
  const seekPrice = (side: Side, x: Item) => {
    if (x.card && x.market == null && !x.tag) priceFor(x.card).then(p => { if (p) change(side, l => l.map(y => (y.key === x.key ? { ...y, price: p, market: toEur(p) } : y))) }).catch(() => {})
  }
  const add = (side: Side, x: Item) => {
    change(side, l => (l.some(y => y.key === x.key) ? l.map(y => (y.key === x.key ? { ...y, qty: Math.min(maxOf(side, y), y.qty + 1) } : y)) : l.length >= 30 ? l : [...l, x]))
    seekPrice(side, x)
  }
  // Ouvert depuis la fiche d'une carte : elle est déjà posée
  useEffect(() => {
    const k = params.get('je')
    if (!k) return
    const o = getState().owned[k]
    if (o) change('give', l => (l.some(y => y.key === k) ? l : [...l, fromOwned(o)]))
    setParams(ami ? { ami } : {}, { replace: true })
  }, [])

  const f = fairness(s.give, s.get, s.cash)
  const used = new Set([...s.give, ...s.get].map(x => x.key))
  const ideas = f.diff > 0 ? toBalance(Object.values(col.owned), used, f.diff) : []
  // Une carte contre de l'argent, c'est aussi un échange complet
  const ready = s.give.length + s.get.length > 0 && (s.give.length > 0 || s.cash > 0) && (s.get.length > 0 || s.cash < 0)
  const words = { vide: tr('Pose tes cartes des deux côtés'), inconnu: tr('Il manque un prix : écris-le pour avoir la réponse'), juste: tr('L’échange est juste'), presque: f.diff > 0 ? tr('Presque juste, {v} pour toi', { v: fmt(f.diff) }) : tr('Presque juste, {v} pour l’autre', { v: fmt(-f.diff) }), gagne: tr('Tu y gagnes {v}', { v: fmt(f.diff) }), perd: tr('Tu y perds {v}', { v: fmt(-f.diff) }) }[f.fair]

  const send = async () => {
    const url = `${location.origin}/echange${packed(s)}`
    try { if (await shareUrl('Cardora', tr('Regarde cet échange de cartes'), url)) toast(tr('Lien copié. Colle-le dans un message.')) } catch { toast(tr('Impossible de copier le lien.'), { tone: 'down' }) }
  }
  const say = (e: string | null, ok: string) => toast(e ? tr(e) : ok, e ? { tone: 'down' } : {})
  const sendTo = async () => {
    setBusy(true)
    const e = await sendTrade(friend!.id, packed(s))
    setBusy(false)
    say(e, tr('Échange envoyé à {p}', { p: friend!.pseudo }))
    if (!e) { try { localStorage.removeItem(key) } catch { /* rien */ } nav('/amis') }
  }
  const answer = async (yes: boolean) => {
    setBusy(true)
    const e = await answerTrade(trade!.id, yes)
    setBusy(false)
    say(e, yes ? tr('C’est accepté. Quand vous aurez échangé vos cartes, touche « Échange fait ».') : trade!.mine ? tr('Proposition retirée') : tr('Échange refusé'))
    if (!e && !yes) nav('/amis')
  }
  const back = () => { setGot('non'); setOrig(null); if (link) nav(ami ? `/echange?ami=${ami}` : '/echange', { replace: true }) }
  const done = () => {
    if (!confirm(tr('Faire l’échange dans ta collection ? Ce que tu donnes en sort, ce que tu reçois y entre.'))) return
    const undo = applyTrade(s.give, s.get), kept = s
    if (trade) { markDone(trade.id, true); redraw(n => n + 1) } else { setS(EMPTY); back() }
    toast(tr('Échange rangé dans ta collection'), { action: { label: tr('Annuler'), run: () => { undo(); if (trade) { markDone(trade.id, false); redraw(n => n + 1) } else setS(kept) } } })
  }

  const sideBox = (side: Side) => {
    const l = s[side], money = side === 'give' ? Math.max(0, s.cash) : Math.max(0, -s.cash)
    return (
      <section className="ec-side">
        <div className="ec-side-h"><h2>{side === 'give' ? tr('Je donne') : tr('Je reçois')}</h2><b className="num">{fmt(total(l) + money)}</b></div>
        <ul>
          {l.map(x => <Row key={x.key} x={x} max={maxOf(side, x)} onChange={p => change(side, a => a.map(y => (y.key === x.key ? { ...y, ...p } : y)))} onDel={() => change(side, a => a.filter(y => y.key !== x.key))} />)}
          {(money > 0 || coin === side) && <Money v={money} fresh={coin === side} onChange={n => setS(x => ({ ...x, cash: n ? (side === 'give' ? n : -n) : 0 }))} onLeave={() => setCoin(null)}
            onDel={() => { setCoin(null); if (money > 0) setS(x => ({ ...x, cash: 0 })) }} />}
        </ul>
        {pick === side
          ? <Picker key={his ? 'ami' : 'moi'} side={side} used={used} his={friend ? his : null} friend={friend?.pseudo} onPick={x => add(side, x)} onClose={() => setPick(null)} />
          : <button className="ec-add" onClick={() => setPick(side)}><IPlus />{side === 'give' ? tr('Ajouter ce que je donne') : tr('Ajouter ce que je reçois')}</button>}
        {money === 0 && coin !== side && <button className="ec-add money" onClick={() => setCoin(side)}><IPlus />{tr('Ajouter de l’argent')}</button>}
      </section>
    )
  }

  // Un échange modifié n'est plus celui que l'autre a proposé : on peut le renvoyer, plus l'accepter
  const changed = orig != null && packed(s) !== orig
  const p = friend?.pseudo ?? ''
  const title = trade ? (trade.mine ? tr('Ton échange avec {p}', { p }) : tr('{p} te propose un échange', { p })) : friend ? tr('Échange avec {p}', { p }) : got === 'non' ? tr('Échange') : tr('On te propose un échange')
  const note = changed ? tr('Tu as changé l’échange : envoie ta version à {p}.', { p })
    : trade?.status === 'yes' ? tr('Vous êtes d’accord. Une fois les cartes échangées, touche « Échange fait » pour les ranger.')
      : trade?.status === 'no' ? (trade.mine ? tr('{p} a refusé. Change les cartes pour proposer autre chose.', { p }) : tr('Tu as refusé. Change les cartes pour proposer autre chose.'))
        : trade?.mine ? tr('{p} n’a pas encore répondu.', { p }) : tr('Il est montré de ton côté. Accepte, refuse, ou change les cartes pour répondre.')
  if (ami && !friend) return <div className="stack fade-in ec"><h1>{tr('Échange')}</h1><p className="muted">{circle.status === 'load' ? tr('Chargement…') : tr('Vous n’êtes pas amis, ou plus.')}</p>{circle.status !== 'load' && <div><Link to="/amis" className="btn">{tr('Mes amis')}</Link></div>}</div>
  if (recu && !trade && circle.status === 'ok') return <div className="stack fade-in ec"><h1>{tr('Échange')}</h1><p className="muted">{tr('Cet échange a été retiré ou remplacé par un autre.')}</p><div><Link to="/amis" className="btn">{tr('Mes amis')}</Link></div></div>

  return (
    <div className="stack fade-in ec" style={{ gap: 18 }}>
      <header>
        {friend && <Link to={`/amis/${friend.id}`} className="ec-who"><Face photo={friend.photo} name={friend.pseudo} size={44} /><b>{friend.pseudo}</b></Link>}
        <h1>{title}</h1>
        <p className="muted">{trade && got === 'lu' ? note : got === 'charge' ? tr('Je lis les cartes et leurs prix du jour…') : got === 'mauvais' ? tr('Ce lien est incomplet : certaines cartes n’ont pas pu être lues.') : got === 'lu' ? tr('Il est montré de ton côté. Change ce que tu veux, puis renvoie-le.') : tr('Pose les cartes de chacun : Cardora les pèse au prix du jour, en bon état.')}</p>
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
        {(s.give.length > 0 || s.get.length > 0) && got !== 'charge' && (
          <div className="ec-act">
            {trade && !changed
              ? trade.status === 'new'
                ? trade.mine
                  ? <button className="btn" disabled={busy} onClick={() => answer(false)}>{tr('Retirer ma proposition')}</button>
                  : <>{got === 'lu' && <button className="btn primary" disabled={busy} onClick={() => answer(true)}>{tr('Accepter')}</button>}<button className="btn" disabled={busy} onClick={() => answer(false)}>{tr('Refuser')}</button></>
                : trade.status === 'yes' && got === 'lu' && (isDone(trade.id) ? <span className="small muted">{tr('Déjà rangé dans ta collection')}</span> : <button className="btn primary" onClick={done}>{tr('Échange fait')}</button>)
              : friend
                ? <><button className="btn primary" disabled={busy} onClick={sendTo}>{trade && !trade.mine ? tr('Répondre avec cet échange') : tr('Envoyer à {p}', { p: friend.pseudo })}</button><button className="link" onClick={send}>{tr('Envoyer plutôt par lien')}</button></>
                : <button className="btn primary" onClick={send}><IShare />{got === 'lu' ? tr('Renvoyer ma réponse') : tr('Envoyer l’échange')}</button>}
            {ready && !friend && <button className="btn" onClick={done}>{tr('Échange fait')}</button>}
            {!trade && <button className="link" onClick={() => { setS(EMPTY); back() }}>{tr('Tout effacer')}</button>}
          </div>
        )}
      </section>

      <div className="ec-cols">{sideBox('give')}{sideBox('get')}</div>
      <p className="tiny muted">{friend ? tr('Une carte abîmée vaut moins : corrige son prix toi-même, touche simplement le chiffre.') : tr('Une carte abîmée vaut moins : corrige son prix toi-même, touche simplement le chiffre. Le lien contient les cartes de l’échange, rien d’autre : ni ton nom, ni ta collection.')}</p>
    </div>
  )
}
