import { t as tr, loc } from '../lib/i18n'
import { usePhone } from '../lib/usePhone'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fmt, useCollection, type Sealed, type SealedKind } from '../lib/store'
import { SealedArt, KINDS } from '../components/Sealed'
import { SealedSheet } from '../components/SealedSheet'
import { IPlus } from '../components/Icons'
import { positions, type Position } from '../lib/portfolio'
import { ObjTile, Origin, Pills, splitOf } from '../components/Money'

const MONTH = 30 * 864e5
/** Un prix noté à la main qui date de plus d'un mois (ou jamais noté) : à revoir. */
export const staleSealed = (x: Sealed) => !x.src && (x.valueAt == null || Date.now() - x.valueAt > MONTH)
const SORTS: [string, (a: Position, b: Position) => number][] = [
  ['Les plus chers', (a, b) => b.value - a.value],
  ['Le plus gagné (€)', (a, b) => (b.gain ?? -Infinity) - (a.gain ?? -Infinity)],
  ['Achat récent', (a, b) => b.bought - a.bought],
]

/** Où en est le prix : suivi tout seul, noté à la main, ou à revoir. */
const State = ({ x }: { x: Sealed }) => x.src ? <em className="ok">{tr('Prix suivi')}</em>
  : staleSealed(x) ? <em className="warn">{x.value == null ? tr('Sans prix du jour') : tr('Prix à revoir')}</em>
  : <em>{tr('Prix noté le {d}', { d: new Date(x.valueAt!).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }) })}</em>

/** Le scellé : boosters, displays, coffrets… ce qu'ils ont coûté et ce qu'ils valent. */
export default function SealedPage() {
  const s = useCollection()
  const sealed = s.sealed ?? []
  const [params, setParams] = useSearchParams()
  const phone = usePhone()
  const [edit, setEdit] = useState<Sealed | 'new' | null>(null)
  const [kind, setKind] = useState<SealedKind | 'revoir' | ''>('')
  const [sort, setSort] = useState(0)

  useEffect(() => {
    const id = params.get('voir')
    if (id === 'nouveau') setEdit('new')
    else if (id) { const x = sealed.find(y => y.id === id); if (x) setEdit(x) }
  }, [params.get('voir')])
  const close = () => { setEdit(null); if (params.get('voir')) { const p = new URLSearchParams(params); p.delete('voir'); setParams(p, { replace: true }) } }

  const all = useMemo(() => positions(s).filter(p => p.sealed), [s])
  const kinds = KINDS.filter(k => sealed.some(x => x.kind === k.id))
  const stale = sealed.filter(staleSealed).length
  const list = useMemo(() => all.filter(p => !kind || (kind === 'revoir' ? staleSealed(p.sealed!) : p.sealed!.kind === kind)).sort(SORTS[sort][1]), [all, kind, sort])
  const split = splitOf(all), n = all.reduce((k, p) => k + p.qty, 0)
  const sheet = edit && <SealedSheet item={edit === 'new' ? null : edit} onClose={close} />

  if (!sealed.length) return (
    <div className="iv">
      <section className="iv-panel iv-none">
        <span className="iv-shelf" aria-hidden><SealedArt kind="booster" color="#C8930E" label="" size={96} /><SealedArt kind="etb" color="#3B6FD4" label="" size={150} /><SealedArt kind="booster" color="#B23A48" label="" size={96} /></span>
        <h1>{tr('Range ici tes boosters, displays et coffrets')}</h1>
        <p>{(phone ? tr('Choisis le produit : son prix se met à jour tout seul chaque jour.') : tr('Choisis le produit dans le Marché : son prix se met à jour tout seul chaque jour.'))}</p>
        <div className="iv-acts"><Link to="/boutique" className="btn primary">{(phone ? tr('Choisir un produit') : tr('Choisir dans le Marché'))}</Link><button type="button" className="btn" onClick={() => setEdit('new')}>{tr('Ajouter à la main')}</button></div>
      </section>
      {sheet}
    </div>
  )

  return (
    <div className="iv">
      <Origin s={split} title={<h1><span>{tr(n > 1 ? '{n} objets scellés valent' : '{n} objet scellé vaut', { n })}</span> {fmt(split.value)}</h1>}
        action={<button type="button" className="btn primary" onClick={() => setEdit('new')}><IPlus />{tr('Ajouter')}</button>} />

      {stale > 0 && kind !== 'revoir' && (
        <div className="iv-warn"><p>{tr(stale > 1 ? '{n} objets ajoutés à la main n’ont pas de prix récent : leur valeur peut être fausse.' : '1 objet ajouté à la main n’a pas de prix récent : sa valeur peut être fausse.', { n: stale })}</p><button type="button" className="btn" onClick={() => setKind('revoir')}>{tr('Les revoir')}</button></div>
      )}

      <div className="iv-filters">
        <Pills label={tr('Filtrer')} value={kind} onChange={setKind} options={[['', tr('Tout'), sealed.length], ...(kinds.length > 1 ? kinds.map(k => [k.id, tr(k.short), sealed.filter(x => x.kind === k.id).length] as [SealedKind, string, number]) : []), ...(stale > 0 || kind === 'revoir' ? [['revoir', tr('Prix à revoir'), stale] as ['revoir', string, number]] : [])]} />
        <select className="field" value={sort} onChange={e => setSort(Number(e.target.value))} aria-label={tr('Trier')}>
          {SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}
        </select>
      </div>

      {list.length === 0 ? <p className="iv-panel iv-none">{tr('Tous les prix sont à jour.')}</p> : (
        <div className="iv-grid large">
          {list.map(p => <ObjTile key={p.id} p={p} onOpen={() => setEdit(p.sealed!)} state={<State x={p.sealed!} />} />)}
          {!kind && <div className="iv-add"><IPlus /><b>{tr('Un booster ou un coffret de plus ?')}</b><Link to="/boutique" className="btn primary">{(phone ? tr('Choisir un produit') : tr('Choisir dans le Marché'))}</Link><button type="button" className="btn" onClick={() => setEdit('new')}>{tr('Ajouter à la main')}</button></div>}
        </div>
      )}
      {sheet}
    </div>
  )
}
