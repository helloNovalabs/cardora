import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { frOnly } from '../lib/frOnly'
import { friendValue, type FriendCards, type Person } from '../lib/friendData'
import { fillPrices, loadSet } from '../lib/games'
import { t as tr, tn } from '../lib/i18n'
import { masterStats, type MasterInfo } from '../lib/master'
import { getPokeLang } from '../lib/pokeLang'
import { byProgress, friendSets, pctOf, splitKey, swapSet } from '../lib/progress'
import { learnTotal, useSetBook } from '../lib/setTotals'
import { defaultLang, fmt, getState, unitValue, useCollection, type Owned } from '../lib/store'
import type { Card, Price } from '../lib/types'
import { versionLabel } from '../lib/versions'
import { CardFace } from './CardFace'
import { ICheck } from './Icons'
import { setLabel, SetLogo } from './SetLogo'
import { Sheet } from './Sheet'

const FIRST = 6, MANY = 18

/** Une barre et son pourcentage, pour une personne. */
function Line({ who, have, total, me }: { who: string; have: number; total: number; me?: boolean }) {
  const p = pctOf(have, total)
  return (
    <span className={'pg-l' + (me ? ' pg-me' : '')}>
      <span className="ellipsis">{who}</span>
      <span className="bs-bar" aria-hidden><i style={{ width: p + '%' }} hidden={!have} /></span>
      <small className="num">{total ? have : ''}</small>
      <b className="num">{total ? `${p} %` : have}</b>
    </span>
  )
}

/** Ses extensions, les plus avancées en haut, avec où j'en suis juste dessous. Toucher ouvre le détail. */
export function FriendSets({ f, his }: { f: Person; his: FriendCards }) {
  const col = useCollection()
  const [params, setParams] = useSearchParams()
  const [all, setAll] = useState(false)
  const mine = useMemo(() => Object.values(col.owned), [col.owned])
  const sets = useMemo(() => friendSets(his.cards, mine).sort((a, b) => b.his - a.his), [his, mine])
  const book = useSetBook(sets.map(s => s.game), useMemo(() => sets.slice(0, 40).map(s => s.key), [sets]))
  const open = params.get('ext')
  const close = () => setParams(p => { p.delete('ext'); return p }, { replace: true })
  const label = (key: string, name = '') => { const s = book.set(key, name); return setLabel(s, n => n) || s.name }
  if (!sets.length) return null
  const rows = byProgress(sets, book.total)
  const at = open ? sets.find(s => s.key === open) ?? { key: open, ...splitKey(open), name: '', his: 0, mine: 0 } : null
  return (
    <section className="pg-sets">
      <h2>{tr('Ses extensions')}</h2>
      {!book.ready ? <div className="skel" style={{ height: 240 }} role="status" aria-label={tr('Chargement…')} /> : <div className="bs-list">
        {(all ? rows : rows.slice(0, FIRST)).map(r => {
          const total = book.total(r.key), name = label(r.key, r.name)
          return (
            <button key={r.key} type="button" className="bs pg" onClick={() => setParams(p => { p.set('ext', r.key); return p })}
              aria-label={total ? tr('{s} : {p} a {a} cartes sur {t}, toi {b}', { s: name, p: f.pseudo, a: r.his, b: r.mine, t: total }) : name}>
              <span className="pg-logo"><span className="bdr-logo"><SetLogo game={r.game} set={book.set(r.key, r.name)} /></span></span>
              <span className="bs-t">
                <span className="bs-l"><b>{name}</b><small className="num">{total > 0 && tn(total, '{n} carte', '{n} cartes')}</small></span>
                <Line who={f.pseudo} have={r.his} total={total} />
                <Line who={tr('Toi')} have={r.mine} total={total} me />
              </span>
            </button>
          )
        })}
      </div>}
      {book.ready && !all && rows.length > FIRST && <button type="button" className="btn" onClick={() => setAll(true)}>{tr('Voir ses {n} extensions', { n: rows.length })}</button>}
      {at && <Detail key={at.key} f={f} his={his} mine={mine} id={at.key} name={label(at.key, at.name)} onClose={close} />}
    </section>
  )
}

/** Les versions de l'extension, pour le master set. Pokémon : une fiche par carte, d'où l'attente ; les autres jeux les donnent avec la liste. */
function useVersions(key: string, on: boolean) {
  const [s, setS] = useState<{ cards: Card[] | null; infos: Record<string, MasterInfo>; seen: number; busy: boolean; bad?: boolean }>({ cards: null, infos: {}, seen: 0, busy: true })
  useEffect(() => {
    let live = true
    const { game, setId } = splitKey(key)
    loadSet(game, setId).then(async all => {
      const d = game === 'pokemon' && getPokeLang() === 'fr' ? frOnly(all, c => !!getState().owned[c.key]) : all
      learnTotal(key, d.cards.length)
      const byCard = on && game === 'pokemon' && !d.set.id.startsWith('tcg-')
      if (live) setS({ cards: d.cards, infos: d.infos ?? {}, seen: 0, busy: byCard })
      if (!byCard) return
      const vers: Record<string, MasterInfo> = {}, prices: Record<string, Price> = {}
      await fillPrices(d.cards, prices, () => { if (live) setS(x => ({ ...x, seen: Object.keys(vers).length })) }, vers)
      if (live) setS(x => ({ ...x, infos: vers, busy: false, bad: Object.keys(vers).length < d.cards.length * .95 }))
    }).catch(() => { if (live) setS(x => ({ ...x, busy: false, bad: true })) })
    return () => { live = false }
  }, [key, on])
  return s
}

function Tile({ card, qty, sub, on, tap }: { card: Card; qty: number; sub: string; on: boolean; tap: () => void }) {
  return (
    <button type="button" className={'af-c pg-c' + (on ? ' on' : '')} aria-pressed={on} onClick={tap}>
      <span className="p"><CardFace card={card} />{qty > 1 && <i className="num">×{qty}</i>}{on && <em><ICheck /></em>}</span>
      <b className="ellipsis">{card.name}</b><small className="num">{sub}</small>
    </button>
  )
}

/** Une extension chez nous deux : les cartes, les versions, ce que chacun peut apporter à l'autre, et l'échange à préparer. */
function Detail({ f, his, mine, id, name, onClose }: { f: Person; his: FriendCards; mine: Owned[]; id: string; name: string; onClose: () => void }) {
  const nav = useNavigate(), p = f.pseudo, { game } = splitKey(id)
  const s = useMemo(() => swapSet(id, his.cards, mine, x => ('addedAt' in x ? unitValue(x) : friendValue(x)) ?? 0), [id, his, mine])
  const v = useVersions(id, his.versions === true)
  // Les doubles sont déjà choisis : autant d'un côté que de l'autre, six au plus
  const [pick, setPick] = useState(() => {
    const d = (l: { card: Card; qty: number }[]) => l.filter(x => x.qty > 1).map(x => x.card.key), a = d(s.get), b = d(s.give), n = Math.min(6, a.length, b.length)
    return { get: new Set(a.slice(0, n)), give: new Set(b.slice(0, n)) }
  })
  const [max, setMax] = useState({ get: MANY, give: MANY })
  const tap = (side: 'get' | 'give', k: string) => setPick(x => { const l = new Set(x[side]); if (!l.delete(k) && l.size < 30) l.add(k); return { ...x, [side]: l } })
  const total = v.cards?.length ?? 0
  const ms = useMemo(() => {
    if (!his.versions || v.busy || v.bad || !v.cards?.length || !Object.keys(v.infos).length) return null
    const lang = defaultLang(game), none = () => null
    const own = Object.fromEntries(his.cards.map(x => [x.card.key, { ...x, addedAt: 0 } as unknown as Owned]))
    return { his: masterStats(v.cards, v.infos, own, lang, none), me: masterStats(v.cards, v.infos, getState().owned, lang, none) }
  }, [v, his, game, mine])
  const several = ms && ms.me.per.length > 1 ? ms : null
  // Le même compte que sur la ligne : les cartes de l'extension
  const inList = (l: { card: Card }[]) => { if (!v.cards) return l.length; const k = new Set(v.cards.map(c => c.key)); return l.filter(x => k.has(x.card.key)).length }
  const n = pick.get.size + pick.give.size
  const side = (k: 'get' | 'give', title: string, none: string) => {
    const list = s[k] as { card: Card; qty: number }[]
    return (
      <section>
        <h3>{list.length ? title : none}</h3>
        {list.length > 0 && <div className="pg-grid">{list.slice(0, max[k]).map(x => {
          const val = k === 'give' ? unitValue(x as Owned) : friendValue(x as FriendCards['cards'][number])
          return <Tile key={x.card.key} card={x.card} qty={x.qty} sub={val != null ? fmt(val) : x.card.number ? `n° ${x.card.number}` : ''} on={pick[k].has(x.card.key)} tap={() => tap(k, x.card.key)} />
        })}</div>}
        {list.length > max[k] && <button type="button" className="link" onClick={() => setMax(m => ({ ...m, [k]: m[k] + 60 }))}>{tr('Voir les {n} cartes', { n: list.length })}</button>}
      </section>
    )
  }
  return (
    <Sheet title={name} onClose={onClose} foot={(s.get.length > 0 || s.give.length > 0) && (
      <button type="button" className="btn primary" disabled={!n} onClick={() => nav(`/echange?ami=${f.id}`, { state: { poser: { give: [...pick.give], get: [...pick.get] } } })}>
        {n ? tr('Préparer l’échange : tes {a} contre ses {b}', { a: pick.give.size, b: pick.get.size }) : tr('Choisis des cartes à échanger')}
      </button>)}>
      <section className="pg-two">
        <div><h3>{tr('Les cartes')}{total > 0 && <small className="num">{total}</small>}</h3><Line who={p} have={inList(s.his)} total={total} /><Line who={tr('Toi')} have={inList(s.mine)} total={total} me /></div>
        {his.versions && v.busy && <div><h3>{tr('Le master set')}</h3><p className="muted" role="status">{v.cards ? tr('Je compte les versions, {a} sur {b}', { a: v.seen, b: total }) : tr('Chargement…')}</p></div>}
        {several && <div><h3>{tr('Le master set')}<small className="num">{several.me.all.total}</small></h3><Line who={p} have={several.his.all.have} total={several.his.all.total} /><Line who={tr('Toi')} have={several.me.all.have} total={several.me.all.total} me /></div>}
      </section>
      {several && <table className="pg-ver">
        <thead><tr><th>{tr('Version')}</th><th className="ellipsis">{p}</th><th>{tr('Toi')}</th></tr></thead>
        <tbody>{several.me.per.map(([k, t]) => { const h = several.his.per.find(x => x[0] === k)?.[1]; return <tr key={k}><th>{tr(versionLabel(k))}</th><td className="num">{h?.have ?? 0} / {t.total}</td><td className="num">{t.have} / {t.total}</td></tr> })}</tbody>
      </table>}
      {(s.get.length > 0 || s.give.length > 0) && <p className="muted">{pick.get.size ? tr('Des doubles sont déjà choisis. Touche une carte pour l’ajouter ou l’enlever.') : tr('Touche les cartes que vous pourriez vous échanger.')}</p>}
      {side('get', tn(s.get.length, '{p} a {n} carte qui te manque', '{p} a {n} cartes qui te manquent', { p }), tr('{p} n’a aucune carte qui te manque ici', { p }))}
      {side('give', tn(s.give.length, 'Tu as {n} carte qui lui manque', 'Tu as {n} cartes qui lui manquent'), tr('Tu n’as aucune carte qui lui manque ici'))}
    </Sheet>
  )
}
