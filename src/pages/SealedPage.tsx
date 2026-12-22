import { t as tr, loc } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { gameName } from '../lib/games'
import { fmt, sealedUnit, useCollection, type Sealed, type SealedKind } from '../lib/store'
import { SealedArt, KINDS } from '../components/Sealed'
import { SealedSheet } from '../components/SealedSheet'
import { IPlus } from '../components/Icons'
import { pctTxt, signed } from '../lib/portfolio'
import { SealedPic } from '../components/Marks'
import { Chg } from '../components/Trade'

const money = (n: number) => signed(n, fmt)
const MONTH = 30 * 864e5
/** Un prix noté à la main qui date de plus d'un mois (ou jamais noté) : à revoir. */
export const staleSealed = (x: Sealed) => !x.src && (x.valueAt == null || Date.now() - x.valueAt > MONTH)
const ch30 = (x: Sealed) => (x.src && x.value != null && x.avg30 ? ((x.value - x.avg30) / x.avg30) * 100 : null)
const SORTS: [string, (a: Sealed, b: Sealed) => number][] = [
  ['Valeur', (a, b) => sealedUnit(b) * b.qty - sealedUnit(a) * a.qty],
  ['Plus-value', (a, b) => (b.buy == null ? -Infinity : (sealedUnit(b) - b.buy) * b.qty) - (a.buy == null ? -Infinity : (sealedUnit(a) - a.buy) * a.qty)],
  ['Achat récent', (a, b) => (b.boughtAt ?? b.addedAt) - (a.boughtAt ?? a.addedAt)],
]

function Tile({ x, onOpen }: { x: Sealed; onOpen: () => void }) {
  const unit = sealedUnit(x)
  const g = x.buy != null ? (unit - x.buy) * x.qty : null
  const kind = KINDS.find(k => k.id === x.kind)?.short ?? x.kind
  return (
    <button type="button" className="sk-tile" onClick={onOpen} aria-label={`${x.setName || gameName(x.game)}, ${tr(kind)}, ${fmt(unit * x.qty)}`}>
      <span className="sk-pic"><SealedPic x={x} size={120} label={x.setName ?? gameName(x.game)} />{x.qty > 1 && <i>×{x.qty}</i>}</span>
      <span className="sk-name"><b>{x.setName || gameName(x.game)}</b><small>{tr(kind)}{x.qty > 1 && <>, {tr('{p} pièce', { p: fmt(unit) })}</>}</small></span>
      <span className="sk-price">
        <b className="num">{fmt(unit * x.qty)}</b>
        {g != null && Math.abs(g) >= 0.5 && <small className={g >= 0 ? 'up' : 'down'}>{money(g)}</small>}
      </span>
      <span className="sk-state">
        {x.src ? <>{ch30(x) != null ? <Chg v={ch30(x)} /> : null}<em>{tr('Prix suivi')}</em></>
          : staleSealed(x) ? <em className="warn">{x.value == null ? tr('Sans prix du jour') : tr('Prix à revoir')}</em>
          : <em>{tr('Prix noté le {d}', { d: new Date(x.valueAt!).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) })}</em>}
      </span>
    </button>
  )
}

/** Le scellé : boosters, displays, coffrets… ce qu'ils ont coûté et ce qu'ils valent. */
export default function SealedPage() {
  const s = useCollection()
  const sealed = s.sealed ?? []
  const [params, setParams] = useSearchParams()
  const [edit, setEdit] = useState<Sealed | 'new' | null>(null)
  const [kind, setKind] = useState<SealedKind | 'revoir' | ''>('')
  const [sort, setSort] = useState(0)

  useEffect(() => {
    const id = params.get('voir')
    if (id === 'nouveau') setEdit('new')
    else if (id) { const x = sealed.find(y => y.id === id); if (x) setEdit(x) }
  }, [params.get('voir')])
  const close = () => { setEdit(null); if (params.get('voir')) { const p = new URLSearchParams(params); p.delete('voir'); setParams(p, { replace: true }) } }

  const kinds = KINDS.filter(k => sealed.some(x => x.kind === k.id))
  const stale = sealed.filter(staleSealed)
  const list = useMemo(() => sealed.filter(x => !kind || (kind === 'revoir' ? staleSealed(x) : x.kind === kind)).sort(SORTS[sort][1]), [sealed, kind, sort])
  const n = sealed.reduce((k, x) => k + x.qty, 0)
  const value = sealed.reduce((k, x) => k + sealedUnit(x) * x.qty, 0)
  const known = sealed.filter(x => x.buy != null)
  const paid = known.reduce((k, x) => k + (x.buy ?? 0) * x.qty, 0)
  const worth = known.reduce((k, x) => k + sealedUnit(x) * x.qty, 0)
  const gain = worth - paid
  const top = Math.max(paid, worth, 1)
  const tracked = sealed.filter(x => x.src).length

  if (!sealed.length) return (
    <div className="stack fade-in inv" style={{ gap: 20 }}>
      <h1>{tr('Scellé')}</h1>
      <section className="sl-empty">
        <span className="sl-shelf" aria-hidden>
          <SealedArt kind="booster" color="#C8930E" label="" size={96} /><SealedArt kind="etb" color="#3B6FD4" label="" size={150} /><SealedArt kind="booster" color="#B23A48" label="" size={96} />
        </span>
        <div>
          <h2>{tr('Range ici tes boosters, displays et coffrets')}</h2>
          <p>{tr('Choisis le produit dans le Marché : son prix se met à jour tout seul chaque jour.')}</p>
          <span className="row wrap" style={{ gap: 10 }}><Link to="/boutique" className="btn primary">{tr('Choisir dans le Marché')}</Link><button className="btn" onClick={() => setEdit('new')}>{tr('Ajouter à la main')}</button></span>
        </div>
      </section>
      {edit && <SealedSheet item={edit === 'new' ? null : edit} onClose={close} />}
    </div>
  )

  return (
    <div className="stack fade-in inv" style={{ gap: 18 }}>
      <div className="sec-h"><h1>{tr('Scellé')}</h1><button className="btn sm primary" onClick={() => setEdit('new')}><IPlus />{tr('Ajouter')}</button></div>

      <section className="po-sum">
        <div className="po-total">
          <span>{tr('Valeur du jour')}</span>
          <b className="num">{fmt(value)}</b>
          <small>{tr(n > 1 ? '{n} objets' : '{n} objet', { n })}, {tr(tracked > 1 ? '{n} suivis tout seuls' : '{n} suivi tout seul', { n: tracked })}</small>
        </div>
        <div className="po-vs">
          {paid > 0 ? <>
            <p className={gain >= 0 ? 'up' : 'down'}><b className="num">{money(gain)}</b> <span>{pctTxt((gain / paid) * 100)}</span></p>
            <div className="po-bar"><span>{tr('Payé')}</span><i style={{ '--w': `${(paid / top) * 100}%` } as CSSProperties} /><b className="num">{fmt(paid)}</b></div>
            <div className="po-bar now"><span>{tr('Aujourd’hui')}</span><i style={{ '--w': `${(worth / top) * 100}%` } as CSSProperties} /><b className="num">{fmt(worth)}</b></div>
          </> : <p className="po-tip">{tr('Note ce que tu as payé : Cardora calcule ce que tu as gagné ou perdu sur chaque objet.')}</p>}
        </div>
        {stale.length > 0 && kind !== 'revoir' && (
          <div className="po-miss">
            <p>{tr(stale.length > 1 ? '{n} objets ajoutés à la main n’ont pas de prix récent : leur valeur peut être fausse.' : '1 objet ajouté à la main n’a pas de prix récent : sa valeur peut être fausse.', { n: stale.length })}</p>
            <button className="btn sm" onClick={() => setKind('revoir')}>{tr('Les revoir')}</button>
          </div>
        )}
      </section>

      <div className="po-filters">
        <div className="po-scroll">
          <button className="chip-btn" aria-pressed={!kind} onClick={() => setKind('')}>{tr('Tout')} <small>{sealed.length}</small></button>
          {kinds.length > 1 && kinds.map(k => <button key={k.id} className="chip-btn" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{tr(k.short)} <small>{sealed.filter(x => x.kind === k.id).length}</small></button>)}
          {(stale.length > 0 || kind === 'revoir') && <button className="chip-btn" aria-pressed={kind === 'revoir'} onClick={() => setKind('revoir')}>{tr('Prix à revoir')} <small>{stale.length}</small></button>}
        </div>
        <select className="field sm" value={sort} onChange={e => setSort(Number(e.target.value))} aria-label={tr('Trier')}>
          {SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}
        </select>
      </div>

      {list.length === 0 ? <p className="muted small box">{tr('Tous les prix sont à jour.')}</p> : (
        <div className="sk-grid">
          {list.map(x => <Tile key={x.id} x={x} onOpen={() => setEdit(x)} />)}
          {!kind && (
            <div className="sk-add">
              <b>{tr('Un booster, un display ou un coffret de plus ?').replace(' ?', '\u00a0?')}</b>
              <Link to="/boutique" className="btn sm primary">{tr('Choisir dans le Marché')}</Link>
              <button className="btn sm" onClick={() => setEdit('new')}>{tr('Ajouter à la main')}</button>
            </div>
          )}
        </div>
      )}
      <p className="muted tiny">{tr('Les produits choisis dans le Marché suivent leur prix TCGplayer tout seuls, chaque jour. Les autres gardent le prix que tu as noté : mets-le à jour de temps en temps.')}</p>

      {edit && <SealedSheet item={edit === 'new' ? null : edit} onClose={close} />}
    </div>
  )
}
