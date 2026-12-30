import { t as tr, tn } from '../lib/i18n'
import { useAlertRoom } from '../lib/plus'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { priceFor } from '../lib/games'
import { fmt, getState, setBudget, setWishPrice, setWishTarget, toEur, toggleWish, useCollection, type Wish, counted, livePrice } from '../lib/store'
import { planBudget } from '../lib/budget'
import { CardFace } from '../components/CardFace'
import { EmailAlerts } from '../components/InvestTools'
import { toast } from '../lib/toast'
import { SetMark } from '../components/Marks'
import { useSetName } from '../lib/setNames'
import { MarketTop } from '../components/Market'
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
const gap = (w: Wish) => { const p = livePrice(w.price); return w.target != null && p != null ? ((p - w.target) / w.target) * 100 : Infinity }

function Target({ w }: { w: Wish }) {
  const room = useAlertRoom()
  const [v, setV] = useState(w.target != null ? String(w.target).replace('.', ',') : '')
  if (w.target == null && !room) return <Link to="/formules" className="link small">{tr('Voir les formules')}</Link>
  return <input className="field" inputMode="decimal" placeholder="—" aria-label={tr('Prix cible pour {c}', { c: w.card.name })} value={v} onChange={e => { setV(e.target.value); setWishTarget(w.card.key, toNum(e.target.value)) }} />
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
  const cost = all.reduce((n, w) => n + (counted(w.price) ?? 0), 0)
  const budget = s.budget ?? null
  const plan = useMemo(() => planBudget(all, budget), [all, budget])
  const inBudget = useMemo(() => new Set(plan.inside.map(w => w.card.key)), [plan])
  const atTarget = all.reduce((n, w) => n + (w.target ?? counted(w.price) ?? 0), 0)

  const card = (w: Wish) => {
    const p = toEur(w.price), g = gap(w), hit = g <= 0
    // La barre se remplit quand le prix se rapproche de la cible
    const near = w.target != null && p ? Math.min(100, (w.target / p) * 100) : null
    const name = setName(w.card) ?? w.card.setId
    return (
      <article key={w.card.key} className={'wi' + (hit ? ' hit' : '')}>
        <Link to={url(w)} className="wi-pic" aria-label={w.card.name}><CardFace card={w.card} />{hit && <span className="wi-flag">{tr('À ton prix')}</span>}</Link>
        <button className="wi-x" aria-label={tr('Retirer {c} de mes envies', { c: w.card.name })} onClick={() => { toggleWish(w.card, w.price); toast(tr('Retirée de tes envies'), { action: { label: tr('Annuler'), run: () => toggleWish(w.card, w.price) } }) }}>×</button>
        <Link to={url(w)} className="wi-txt"><b className="ellipsis">{w.card.name}</b><small className="ellipsis muted set-line"><SetMark game={w.card.game} setId={w.card.setId} name={setName(w.card)} />{name}</small></Link>
        <div className="wi-price"><b className="num">{fmt(p)}</b>{Number.isFinite(g) && !hit && <small className="muted">{tr('encore {p} %', { p: Math.round(g) })}</small>}</div>
        <span className="bar"><span style={{ width: (near ?? 0) + '%' }} /></span>
        <label className="wi-target"><span>{tr('Ma cible')}</span><Target w={w} /><span>€</span></label>
        <BoughtButton card={w.card} price={w.price} />
      </article>
    )
  }

  return (
    <div className="stack fade-in wl" style={{ gap: 20 }}>
      <div className="sec-h"><h1>{tr('Mes envies')}</h1><Link to="/ajouter?nom=1" className="link">{tr('Chercher une carte')}</Link></div>
      {all.length === 0 ? (
        <>
        <div className="box stack" style={{ gap: 10, justifyItems: 'start' }}>
          <b>{tr('Aucune envie pour l’instant')}</b>
          <p className="muted small">{tr('Sur la fiche d’une carte, touche « Je la veux » et fixe ton prix cible. Cardora vérifie son prix chaque matin et te montre ici quand elle passe en dessous.')}</p>
          <Link to="/ajouter?nom=1" className="btn primary">{tr('Chercher une carte')}</Link>
        </div>
        <MarketTop />
        </>
      ) : (
        <>
          <section className="cs-sum">
            <div className="cs-total">
              <span>{tr('Tout acheter aujourd’hui')}</span>
              <b className="num">{fmt(cost)}</b>
              <small>{cost > atTarget ? tr('{v} aux prix que tu vises, {e} d’économie', { v: fmt(atTarget), e: fmt(cost - atTarget) }) : tr(all.length > 1 ? '{n} cartes voulues' : '{n} carte voulue', { n: all.length })}</small>
            </div>
            <div className="cs-prog">
              <ul className="cs-facts">
                <li><b className="num">{all.length}</b><span>{tr(all.length > 1 ? 'cartes voulues' : 'carte voulue')}</span></li>
                <li><b className={'num' + (hits.length ? ' up' : '')}>{hits.length}</b><span>{tr('à ton prix')}</span></li>
                <li><b className="num">{all.filter(w => w.target != null).length}</b><span>{tr('avec une cible')}</span></li>
              </ul>
            </div>
          </section>
          <EmailAlerts />
          <div className="po-filters">
            <div className="po-scroll">
              {([['all', 'Toutes', all.length], ['hit', 'À mon prix', hits.length], ['target', 'Avec une cible', all.filter(w => w.target != null).length]] as const).map(([k, l, c]) => (k === 'all' || c > 0 || f === k) && (
                <button key={k} className="chip-btn" aria-pressed={f === k} onClick={() => setF(k)}>{tr(l)} <small>{c}</small></button>
              ))}
            </div>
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
          <div className="wi-grid">
            {(budget ? list.filter(w => inBudget.has(w.card.key)) : list).map(card)}
          </div>
          {budget && list.some(w => !inBudget.has(w.card.key)) ? (
            <>
              <h3 className="small kicker">{tr('Plus tard')}</h3>
              <div className="wi-grid later">{list.filter(w => !inBudget.has(w.card.key)).map(card)}</div>
            </>
          ) : null}
        </>
      )}
    </div>
  )
}
