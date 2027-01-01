import { usePhone } from '../lib/usePhone'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { IPlus } from '../components/Icons'
import { SealedPic } from '../components/Marks'
import { Pills } from '../components/Money'
import { KINDS, SealedArt } from '../components/Sealed'
import { SealedSheet } from '../components/SealedSheet'
import { t as tr } from '../lib/i18n'
import { fmt, sealedUnit, useCollection, type Sealed, type SealedKind } from '../lib/store'

/** Dans « Ma collection » : les coffrets, displays et boosters de la personne, en photos. Les gains et les achats restent dans Investissement. */
export default function MySealed() {
  const sealed = useCollection().sealed
  const phone = usePhone()
  const [edit, setEdit] = useState<Sealed | 'new' | null>(null)
  const [kind, setKind] = useState<SealedKind | ''>('')
  const mine = useMemo(() => [...(sealed ?? [])].sort((a, b) => sealedUnit(b) * b.qty - sealedUnit(a) * a.qty), [sealed])
  const kinds = KINDS.filter(k => mine.some(x => x.kind === k.id))
  // Le dernier objet d'un type vient d'être retiré : on revient à tout
  const on = kinds.some(k => k.id === kind) ? kind : ''
  const list = on ? mine.filter(x => x.kind === on) : mine
  const n = list.reduce((k, x) => k + x.qty, 0), v = list.reduce((k, x) => k + sealedUnit(x) * x.qty, 0)
  const sheet = edit && <SealedSheet item={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />

  if (!mine.length) return (
    <div className="iv fade-in">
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
    <div className="stack fade-in col" style={{ gap: 16 }}>
      <div className="row between" style={{ gap: 12 }}>
        <h1>{tr('Mon scellé')}</h1>
        <button type="button" className="btn primary" onClick={() => setEdit('new')}><IPlus />{tr('Ajouter')}</button>
      </div>
      <p className="col-sum"><b>{tr(n > 1 ? '{n} objets' : '{n} objet', { n })}</b><b className="num">{fmt(v)}</b></p>
      {kinds.length > 1 && <Pills label={tr('Filtrer')} value={on} onChange={setKind} options={[['', tr('Tout'), mine.length], ...kinds.map(k => [k.id, tr(k.short), mine.filter(x => x.kind === k.id).length] as [SealedKind, string, number])]} />}
      <div className="sb-grid my-sealed">
        {list.map(x => (
          <button key={x.id} type="button" className="sb-c" aria-haspopup="dialog" onClick={() => setEdit(x)}>
            <span className="sb-pic"><SealedPic x={x} size={110} />{x.qty > 1 && <i className="col-qty">×{x.qty}</i>}</span>
            <span className="sb-n" title={x.name}>{x.name}</span>
            {x.setName && <small className="muted ellipsis">{x.setName}</small>}
            <span className="sb-p num">{x.value != null ? fmt(x.value) : <small>{x.buy != null ? tr('Payé {p}', { p: fmt(x.buy) }) : tr('Pas de prix')}</small>}</span>
          </button>
        ))}
      </div>
      {sheet}
    </div>
  )
}
