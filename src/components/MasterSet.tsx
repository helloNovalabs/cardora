import { memo, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { plain } from '../lib/cardSearch'
import { copiesOf } from '../lib/copies'
import { t as tr } from '../lib/i18n'
import { copyToRemove, familyOf, heldBySlot, infoOf, patternKey, SOLO, type MasterInfo, type masterStats } from '../lib/master'
import { addCard, defaultLang, fmt, removeCard, restoreCard, toEur, useCollection, type Followed } from '../lib/store'
import { toast } from '../lib/toast'
import type { Card } from '../lib/types'
import { versionLabel } from '../lib/versions'
import { CardFace } from './CardFace'
import { ICards, ICheck, IList, IPlus, ISearch } from './Icons'
import { RarityMark, rarityName, rarityRank, VersionMark } from './Rarity'
import { VersionPic } from './Versions'
import { Seg } from './Visuals'

type Show = 'all' | 'todo' | 'done'
type Order = 'num' | 'down' | 'up' | 'name'
const VIEW = 'cardora-master-view'
const wantsList = () => { try { return localStorage.getItem(VIEW) === 'list' } catch { return false } }

/** Le master set d'une extension Pokémon : une image par version (Normale, Reverse, Reverse Pokéball…), ou une liste avec une ligne par version. */
export function MasterSet({ pics, cards, infos, stats, loading, set, url }: {
  pics: Record<string, string>; cards: Card[]; infos: Record<string, MasterInfo>; stats: ReturnType<typeof masterStats>; loading: boolean; set?: Followed; url: (c: Card) => string
}) {
  const col = useCollection()
  const [show, setShow] = useState<Show>('all')
  const [only, setOnly] = useState('')
  const [rar, setRar] = useState('')
  const [q, setQ] = useState('')
  const [order, setOrder] = useState<Order>('num')
  const [list, setList] = useState(wantsList)
  /** Sur téléphone, les versions, les raretés et le tri sont rangés derrière « Filtrer » : les cartes se voient tout de suite */
  const [tune, setTune] = useState(false), tuned = [only, rar, order !== 'num'].filter(Boolean).length
  const { per, rar: byRar, full } = stats
  // Une extension sans Reverse ni 1re édition (30e Anniversaire) : pas de versions à distinguer, seulement des raretés
  const families = per.length > 1 ? per : []
  const rarities = useMemo(() => Object.keys(byRar).filter(Boolean).sort((a, b) => rarityRank(a) - rarityRank(b) || a.localeCompare(b)), [byRar])

  const heldOf = (c: Card) => (col.owned[c.key] ? heldBySlot(copiesOf(col.owned[c.key], defaultLang(c.game)), infoOf(infos, c.key).versions) : {})
  const nameOf = (c: Card, v: string) => (infoOf(infos, c.key).versions.length > 1 ? `${c.name}, ${tr(versionLabel(v))}` : c.name)
  const add = (c: Card, v: string) => {
    addCard(c, infos[c.key]?.prices[infos[c.key].versions[0]] ?? null, set, { v })
    if (navigator.vibrate) navigator.vibrate(12)
  }
  const tap = (c: Card, v: string) => {
    const o = col.owned[c.key]
    const copy = copyToRemove(heldOf(c)[v] ?? [])
    if (!o || !copy) return add(c, v)
    removeCard(c.key, { v: copy.v, lang: copy.lang, cond: copy.cond })
    toast(tr('{n} : un exemplaire de moins', { n: nameOf(c, v) }), { action: { label: tr('Annuler'), run: () => restoreCard(o) } })
  }
  // Toujours la même fonction pour les tuiles : elles ne se redessinent que si leur carte change
  const last = useRef(tap); last.current = tap
  const [tapNow] = useState(() => (c: Card, v: string) => last.current(c, v))
  const pickView = (l: boolean) => { setList(l); try { localStorage.setItem(VIEW, l ? 'list' : 'wall') } catch { /* rien */ } }

  const shown = (c: Card) => { const i = infoOf(infos, c.key); return i.versions.filter(v => !only || familyOf(i, v) === only) }
  const words = plain(q)
  const rows = cards.filter(c => {
    const vs = shown(c)
    if (!vs.length || (rar && c.rarity !== rar)) return false
    if (words && !plain(`${c.name} ${c.number}`).includes(words)) return false
    if (show === 'all') return true
    const held = heldOf(c)
    const done = vs.every(v => held[v])
    return show === 'done' ? done : !done
  })
  // Trier par prix : la version la plus chère de la carte parmi celles affichées
  if (order === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  else if (order !== 'num') {
    const top = new Map(rows.map(c => [c.key, Math.max(-1, ...shown(c).map(v => toEur(infoOf(infos, c.key).prices[v]) ?? -1))]))
    rows.sort((a, b) => { const x = top.get(a.key)!, y = top.get(b.key)!; return Number(x < 0) - Number(y < 0) || (order === 'down' ? y - x : x - y) })
  }
  const filtered = !!(only || rar || words || show !== 'all')

  return (
    <div className={'ms' + (tune ? ' tune' : '')}>
      <div className="ms-tools">
      {families.length > 0 && (
        <div className="ms-vers" role="group" aria-label={tr('Voir une seule version')}>
          {families.map(([v, t]) => (
            <button key={v} className="ms-ver" aria-pressed={only === v} onClick={() => setOnly(only === v ? '' : v)}>
              <VersionMark v={v} />
              <span className="ms-ver-n"><b>{tr(versionLabel(v))}</b><span className="num">{t.have} / {t.total}</span></span>
              <span className="bar"><span style={{ width: `${(t.have / t.total) * 100}%` }} /></span>
              <small className="muted">
                {t.have === t.total ? tr('Complet') : t.unknown === t.total - t.have ? (loading ? tr('Prix en cours') : tr('Pas de prix')) : tr('Reste {p}', { p: fmt(t.cost) })}
              </small>
            </button>
          ))}
        </div>
      )}

      {rarities.length > 1 && (
        <div className="ms-rars" role="group" aria-label={tr('Filtrer par rareté')}>
          {rarities.map(r => (
            <button key={r} className="ms-rar" aria-pressed={rar === r} onClick={() => setRar(rar === r ? '' : r)}>
              <RarityMark r={r} /><span>{rarityName(r)}</span><small className="num">{byRar[r].have}/{byRar[r].total}</small>
            </button>
          ))}
        </div>
      )}

      </div>
      <div className="ms-bar">
        <Seg value={show} onChange={setShow} options={[['all', tr('Toutes')], ['todo', tr('À compléter')], ['done', tr('Complètes')]]} />
        <label className="ms-find"><ISearch /><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Nom ou numéro')} aria-label={tr('Chercher dans l’extension')} /></label>
        <button type="button" className={'btn ms-tune' + (tuned ? ' on' : '')} aria-expanded={tune} onClick={() => setTune(t => !t)}>{tr('Filtrer')}{tuned > 0 && <b className="num">{tuned}</b>}</button>
        <select className="field ms-sort" value={order} onChange={e => setOrder(e.target.value as Order)} aria-label={tr('Trier les cartes')}>
          <option value="num">{tr('Par numéro')}</option><option value="down">{tr('Les plus chères')}</option><option value="up">{tr('Les moins chères')}</option><option value="name">{tr('Par nom')}</option>
        </select>
        <span className="ms-view" role="group" aria-label={tr('Affichage')}>
          <button aria-pressed={!list} onClick={() => pickView(false)} aria-label={tr('En cartes')} title={tr('En cartes')}><ICards /></button>
          <button aria-pressed={list} onClick={() => pickView(true)} aria-label={tr('En liste')} title={tr('En liste')}><IList /></button>
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="muted small empty">{tr("Aucune carte ici pour l'instant.")} {filtered && <button className="link" onClick={() => { setOnly(''); setRar(''); setQ(''); setShow('all') }}>{tr('Tout afficher')}</button>}</p>
      ) : (
        <ul className={list ? 'ms-cards list' : 'ms-cards one'}>
          {!list && rows.flatMap(c => {
            const info = infoOf(infos, c.key), held = heldOf(c)
            return shown(c).filter(v => show === 'all' || (show === 'done') === !!held[v]).map(v => {
              const n = (held[v] ?? []).reduce((k, x) => k + x.qty, 0), p = toEur(info.prices[v]), solo = info.versions.length === 1
              return <Tile key={c.key + v} card={c} v={v} n={n} p={p} solo={solo} waiting={!infos[c.key] && loading} pic={pics[patternKey(c, v)] ?? info.pics?.[v]} foil={v.startsWith('reverse') ? info.foil : undefined} own={info.foils?.[v]} href={url(c) + (solo ? '' : `?v=${v}`)} tap={tapNow} />
            })
          })}
          {list && rows.map(c => {
            const info = infoOf(infos, c.key)
            const held = heldOf(c)
            const solo = info.versions.length === 1
            return (
              <li key={c.key} className={full.has(c.key) ? 'full' : ''}>
                <Link to={url(c)} className="ms-pic" tabIndex={-1} aria-hidden><CardFace card={c} /></Link>
                <div className="ms-body">
                  <Link to={url(c)} className="ms-name"><b>{c.name}</b></Link>
                  <span className="ms-meta"><span className="num">{c.number}</span>{c.rarity && <><RarityMark r={c.rarity} /><span className="ms-rn">{rarityName(c.rarity)}</span></>}</span>
                  <div className="ms-rows">
                    {!infos[c.key] && loading ? <span className="skel" style={{ height: 42 }} /> : shown(c).map(v => {
                      const n = (held[v] ?? []).reduce((k, x) => k + x.qty, 0)
                      const p = toEur(info.prices[v])
                      return (
                        <div key={v} className={'ms-row' + (n ? ' on' : '')}>
                          <button className="ms-tick" role="checkbox" aria-checked={n > 0} aria-label={nameOf(c, v)} onClick={() => tap(c, v)}>
                            {n > 0 ? <i className="ms-ok">{n > 1 ? `×${n}` : <ICheck />}</i> : solo ? <i className="ms-ok off" /> : <VersionMark v={v} />}
                            <span className="ms-vl">{!solo && <span>{tr(versionLabel(v))}</span>}<b className="num">{p != null ? fmt(p) : <em>{tr('Pas de prix')}</em>}</b></span>
                          </button>
                          <button className="ms-add" onClick={() => add(c, v)} aria-label={tr('Ajouter un exemplaire') + ' : ' + nameOf(c, v)}><IPlus /></button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="muted tiny">{families.some(([v]) => v !== SOLO) ? tr('Les versions qu’on trouve dans les boosters. Les promos (tampon de magasin, Cosmos, cartes géantes) ne comptent pas. Prix Cardmarket, sinon TCGplayer converti depuis le dollar.') : tr('Dans cette extension, chaque carte n’existe qu’en une seule version : il n’y a pas de Reverse. Prix Cardmarket, sinon TCGplayer converti depuis le dollar.')}</p>
    </div>
  )
}

type TileProps = { card: Card; v: string; n: number; p: number | null; solo: boolean; waiting: boolean; pic?: string; foil?: string; own?: string; href: string; tap: (c: Card, v: string) => void }
const sameCard = (a: Card, b: Card) => a === b || (a.key === b.key && a.name === b.name && a.image === b.image && a.rarity === b.rarity && a.number === b.number)

/** Une version d'une carte. Gardée telle quelle tant que rien ne change pour elle : pendant que les prix arrivent,
 *  toute la grille (près de 400 tuiles) se redessinait à chaque fois et bloquait la page. */
const Tile = memo(function Tile({ card: c, v, n, p, solo, waiting, pic, foil, own, href, tap }: TileProps) {
  return (
    <li className={n ? 'have' : ''}>
      <Link to={href} className="ms-pic" tabIndex={-1} aria-hidden><VersionPic card={c} v={v} pic={pic} foil={foil} own={own} /></Link>
      <Link to={href} className="ms-name"><b>{c.name}</b></Link>
      <span className="ms-meta"><span className="num">{c.number}</span>{!solo ? <span className="ms-rn">{tr(versionLabel(v))}</span> : c.rarity && <><RarityMark r={c.rarity} /><span className="ms-rn">{rarityName(c.rarity)}</span></>}</span>
      <span className="ms-buy">
        <b className="num">{p != null ? fmt(p) : <em>{waiting ? tr('Prix…') : tr('Pas de prix')}</em>}</b>
        <button className="ms-tick" role="checkbox" aria-checked={n > 0} aria-label={solo ? c.name : `${c.name}, ${tr(versionLabel(v))}`} onClick={() => tap(c, v)}>{n > 1 ? `×${n}` : n ? <ICheck /> : <IPlus />}</button>
      </span>
    </li>
  )
}, (a, b) => sameCard(a.card, b.card) && a.v === b.v && a.n === b.n && a.p === b.p && a.solo === b.solo && a.waiting === b.waiting && a.pic === b.pic && a.foil === b.foil && a.own === b.own && a.href === b.href && a.tap === b.tap)
