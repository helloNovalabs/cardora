import { t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { gameColor, gameName } from '../lib/games'
import { GameMark } from '../components/Logos'
import { fmt, sealedUnit, useCollection, type Sealed, type SealedKind } from '../lib/store'
import { SealedArt, kindLabel, KINDS } from '../components/Sealed'
import { SealedSheet } from '../components/SealedSheet'
import { IPlus } from '../components/Icons'
import { pctTxt, signed } from '../lib/portfolio'
import { SealedPic } from '../components/Marks'

const money = (n: number) => signed(n, fmt)

/** Le scellé : boosters, displays, coffrets… ce qu'ils ont coûté et ce qu'ils valent. */
export default function SealedPage() {
  const s = useCollection()
  const sealed = s.sealed ?? []
  const [params, setParams] = useSearchParams()
  const [edit, setEdit] = useState<Sealed | 'new' | null>(null)
  const [kind, setKind] = useState<SealedKind | ''>('')

  useEffect(() => {
    const id = params.get('voir')
    if (id === 'nouveau') setEdit('new')
    else if (id) { const x = sealed.find(y => y.id === id); if (x) setEdit(x) }
  }, [params.get('voir')])
  const close = () => { setEdit(null); if (params.get('voir')) { const p = new URLSearchParams(params); p.delete('voir'); setParams(p, { replace: true }) } }

  const kinds = KINDS.filter(k => sealed.some(x => x.kind === k.id))
  const list = useMemo(() => sealed.filter(x => !kind || x.kind === kind).sort((a, b) => sealedUnit(b) * b.qty - sealedUnit(a) * a.qty), [sealed, kind])
  const n = sealed.reduce((k, x) => k + x.qty, 0)
  const value = sealed.reduce((k, x) => k + sealedUnit(x) * x.qty, 0)
  const paidL = sealed.filter(x => x.buy != null)
  const paid = paidL.reduce((k, x) => k + (x.buy ?? 0) * x.qty, 0)
  const gain = paidL.reduce((k, x) => k + (sealedUnit(x) - (x.buy ?? 0)) * x.qty, 0)
  const stale = sealed.filter(x => !x.src && (x.valueAt == null || Date.now() - x.valueAt > 30 * 864e5)).length

  return (
    <div className="stack fade-in inv" style={{ gap: 20 }}>
      <div className="sec-h"><h1>{tr('Scellé')}</h1><button className="btn sm primary" onClick={() => setEdit('new')}><IPlus />{tr('Ajouter')}</button></div>

      <section className="ps-sum">
        <div><span>{tr('Valeur')}</span><b className="num">{fmt(value)}</b><small className="muted">{tr(n > 1 ? '{n} objets' : '{n} objet', { n })}</small></div>
        <div><span>{tr('Payé')}</span><b className="num">{paid ? fmt(paid) : '—'}</b><small className="muted">{tr('{n} sur {t} notés', { n: paidL.length, t: sealed.length })}</small></div>
        <div><span>{tr('Plus-value')}</span><b className={'num ' + (gain >= 0 ? 'up' : 'down')}>{paid ? money(gain) : '—'}</b><small className={gain >= 0 ? 'up' : 'down'}>{paid ? pctTxt((gain / paid) * 100) : ' '}</small></div>
        <div><span>{tr('Prix à revoir')}</span><b className="num">{stale}</b><small className="muted">{tr('pas mis à jour depuis 30 jours')}</small></div>
      </section>

      {kinds.length > 1 && (
        <div className="chips wrap">
          <button className="chip-btn" aria-pressed={!kind} onClick={() => setKind('')}>{tr('Tout')}</button>
          {kinds.map(k => <button key={k.id} className="chip-btn" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{tr(k.short)}</button>)}
        </div>
      )}

      <div className="grid-sealed">
        {list.map(x => {
          const unit = sealedUnit(x)
          const g = x.buy != null ? (unit - x.buy) * x.qty : null
          const old = !x.src && x.valueAt != null && Date.now() - x.valueAt > 30 * 864e5
          return (
            <button key={x.id} className="sealed-tile" style={{ '--gc': gameColor(x.game) } as CSSProperties} onClick={() => setEdit(x)}>
              <div className="stage"><SealedPic x={x} size={118} label={x.setName ?? gameName(x.game)} /></div>
              {x.qty > 1 && <span className="qty">×{x.qty}</span>}
              <span className="nm">{x.setName || <GameMark game={x.game} />}</span>
              <span className="muted tiny">{tr(kindLabel(x.kind))}{x.src ? `, ${tr('prix suivi')}` : ''}</span>
              <span className="row between" style={{ marginTop: 4 }}>
                <b className="num">{fmt(unit * x.qty)}</b>
                {g != null && Math.round(g) !== 0 && <span className={'tiny ' + (g > 0 ? 'up' : 'down')}>{money(g)}</span>}
              </span>
              {x.value == null && <span className="tiny muted">{tr('Prix d’achat (pas de prix du jour)')}</span>}
              {old && <span className="tiny warn">{tr('Prix à revérifier')}</span>}
            </button>
          )
        })}
        {sealed.length > 0 && <button className="sealed-tile add" onClick={() => setEdit('new')}>
          <div className="stage ghosts">
            <SealedArt kind="booster" color="#8A8A90" label="?" size={70} />
            <SealedArt kind="etb" color="#5A5A60" label="?" size={84} />
          </div>
          <span className="nm"><IPlus />{tr('Ajouter un objet scellé')}</span>
        </button>}
      </div>
      {!sealed.length && (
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
      )}
      <p className="muted tiny">{tr('Les produits ajoutés depuis le')} <Link to="/boutique" className="link">{tr('Marché')}</Link> {tr('suivent leur prix TCGplayer tout seuls. Les autres : mets le prix à jour de temps en temps.')}</p>

      {edit && <SealedSheet item={edit === 'new' ? null : edit} onClose={close} />}
    </div>
  )
}
