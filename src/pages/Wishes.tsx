import { t as tr, tn } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { priceFor } from '../lib/games'
import { fmt, getState, setBudget, setWishPrice, setWishTarget, toEur, toggleWish, useCollection, type Wish } from '../lib/store'
import { planBudget } from '../lib/budget'
import { CardFace } from '../components/CardFace'
import { EmailAlerts } from '../components/InvestTools'
import { Seg } from '../components/Visuals'
import { toast } from '../lib/toast'
import { SetMark } from '../components/Marks'
import { useSetName } from '../lib/setNames'
import { BoughtButton } from '../components/PurchaseSheet'

const url = (w: Wish) => `/carte/${w.card.game}/${encodeURIComponent(w.card.setId)}/${encodeURIComponent(w.card.id)}`
const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null }
const SORTS: [string, (a: Wish, b: Wish) => number][] = [
  ['Ajoutées récemment', (a, b) => b.addedAt - a.addedAt],
  ['Les plus proches de ma cible', (a, b) => gap(a) - gap(b)],
  ['Les moins chères', (a, b) => (toEur(a.price) ?? Infinity) - (toEur(b.price) ?? Infinity)],
  ['Les plus chères', (a, b) => (toEur(b.price) ?? -1) - (toEur(a.price) ?? -1)],
]
/** Écart entre le prix du jour et la cible, en % (négatif = sous la cible). */
const gap = (w: Wish) => { const p = toEur(w.price); return w.target != null && p != null ? ((p - w.target) / w.target) * 100 : Infinity }

function Target({ w }: { w: Wish }) {
  const [v, setV] = useState(w.target != null ? String(w.target).replace('.', ',') : '')
  return <input className="ps-buy" inputMode="decimal" placeholder={tr('Ma cible')} aria-label={tr('Prix cible pour {c}', { c: w.card.name })} value={v} onChange={e => { setV(e.target.value); setWishTarget(w.card.key, toNum(e.target.value)) }} />
}

/** Mon budget pour la liste « À acheter » : vide = pas de budget. */
function Budget({ value }: { value: number | null }) {
  const [v, setV] = useState(value != null ? String(value).replace('.', ',') : '')
  return (
    <label className="wl-budget">
      <span>{tr('Mon budget')}</span>
      <input className="field" inputMode="decimal" placeholder={tr('Aucun')} value={v} aria-label={tr('Mon budget en euros')} onChange={e => { setV(e.target.value); setBudget(toNum(e.target.value)) }} />
      <span>€</span>
    </label>
  )
}

/** Mes envies : les cartes que je veux, leur prix du jour et le prix auquel je veux les acheter. */
export default function Wishes() {
  const s = useCollection()
  const all = Object.values(s.wish ?? {})
  const [f, setF] = useState<'all' | 'hit' | 'target'>('all')
  const [sort, setSort] = useState(0)
  useEffect(() => { for (const w of Object.values(getState().wish ?? {})) priceFor(w.card).then(p => { if (p) setWishPrice(w.card.key, p) }).catch(() => {}) }, [])

  const hits = all.filter(w => gap(w) <= 0)
  const setName = useSetName(all.map(w => w.card))
  const list = useMemo(() => all.filter(w => f === 'all' || (f === 'hit' ? gap(w) <= 0 : w.target != null)).sort(SORTS[sort][1]), [all, f, sort])
  const cost = all.reduce((n, w) => n + (toEur(w.price) ?? 0), 0)
  const budget = s.budget ?? null
  const plan = useMemo(() => planBudget(all, budget), [all, budget])
  const inBudget = useMemo(() => new Set(plan.inside.map(w => w.card.key)), [plan])
  const atTarget = all.reduce((n, w) => n + (w.target ?? toEur(w.price) ?? 0), 0)

  const card = (w: Wish) => {
                const p = toEur(w.price), g = gap(w), hit = g <= 0
                return (
                  <div key={w.card.key} className={'wl-card' + (hit ? ' hit' : '')}>
                    <Link to={url(w)} className="wl-pic"><CardFace card={w.card} /></Link>
                    <Link to={url(w)} className="wl-txt"><b className="ellipsis">{w.card.name}</b><small className="ellipsis muted set-line"><SetMark game={w.card.game} setId={w.card.setId} name={setName(w.card)} />{setName(w.card) ?? w.card.setId}</small></Link>
                    <div className="wl-price">
                      <b className="num">{fmt(p)}</b>
                      {hit ? <small className="up">{tr('Prix atteint')}</small> : Number.isFinite(g) ? <small className="muted">{tr('encore {p} %', { p: Math.round(g) })}</small> : <small className="muted">{tr('prix du jour')}</small>}
                    </div>
                    <div className="wl-act">
                      <Target w={w} />
                      <BoughtButton card={w.card} price={w.price} />
                      <button className="btn sm ghost" onClick={() => { toggleWish(w.card, w.price); toast(tr('Retirée de tes envies'), { action: { label: tr('Annuler'), run: () => toggleWish(w.card, w.price) } }) }}>{tr('Retirer')}</button>
                    </div>
                  </div>
                )
  }

  return (
    <div className="stack fade-in" style={{ gap: 20 }}>
      <div className="sec-h"><h1>{tr('Mes envies')}</h1><Link to="/ajouter" className="link">{tr('Chercher une carte')}</Link></div>
      {all.length === 0 ? (
        <div className="box stack" style={{ gap: 8 }}>
          <b>{tr('Aucune envie pour l’instant')}</b>
          <p className="muted small">{tr('Sur la fiche d’une carte, touche « Je la veux » et fixe ton prix cible. Cardora vérifie son prix chaque matin et te montre ici quand elle passe en dessous.')}</p>
        </div>
      ) : (
        <>
          <section className="ps-sum">
            <div><span>{tr('Cartes voulues')}</span><b className="num">{all.length}</b></div>
            <div><span>{tr('À ton prix')}</span><b className={'num ' + (hits.length ? 'up' : '')}>{hits.length}</b></div>
            <div><span>{tr('Tout acheter aujourd’hui')}</span><b className="num">{fmt(cost)}</b></div>
            <div><span>{tr('Aux prix que tu vises')}</span><b className="num">{fmt(atTarget)}</b><small className="muted">{cost > atTarget ? tr('{v} d’économie', { v: fmt(cost - atTarget) }) : ' '}</small></div>
          </section>
          <EmailAlerts />
          <div className="row between wrap" style={{ gap: 10 }}>
            <Seg value={f} onChange={setF} options={[['all', tr('Toutes')], ['hit', tr('À mon prix')], ['target', tr('Avec une cible')]]} />
            <select className="field sm" value={sort} onChange={e => setSort(Number(e.target.value))} aria-label={tr('Trier')}>{SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}</select>
          </div>
          <section className="wl-plan">
            <div className="row between wrap" style={{ gap: 12, alignItems: 'center' }}>
              <h2 style={{ fontSize: 20 }}>{tr('À acheter')}</h2>
              <Budget value={budget} />
            </div>
            {budget ? (
              <p className="small">{tr('{n} dans ton budget pour {t}', { n: tn(plan.inside.length, '{n} carte', '{n} cartes'), t: fmt(plan.total) })}{', '}<b className={plan.left! >= 0 ? 'up' : 'down'}>{tr('il te reste {v}', { v: fmt(plan.left) })}</b></p>
            ) : (
              <p className="muted small">{tr('Note un budget : Cardora range d’abord les cartes à ton prix, puis les moins chères, jusqu’à ton budget.')}</p>
            )}
          </section>
          {budget ? <h3 className="small kicker">{tr('Dans mon budget')}</h3> : null}
          <div className="wl-grid">
            {(budget ? list.filter(w => inBudget.has(w.card.key)) : list).map(card)}
          </div>
          {budget && list.some(w => !inBudget.has(w.card.key)) ? (
            <>
              <h3 className="small kicker">{tr('Plus tard')}</h3>
              <div className="wl-grid later">{list.filter(w => !inBudget.has(w.card.key)).map(card)}</div>
            </>
          ) : null}
        </>
      )}
    </div>
  )
}
