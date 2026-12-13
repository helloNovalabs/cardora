import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { t as tr, loc } from '../lib/i18n'
import { GAMES } from '../lib/games'
import { cancelSale, fmt, saleGain, saleNet, sealedUnit, unitValue, useCollection } from '../lib/store'
import { useMarketIndex } from './Market'
import { CardFace } from './CardFace'
import { toast } from '../lib/toast'
import { GameMark } from './Logos'

const cardUrl = (c: { game: string; setId: string; id: string }) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
const signed = (n: number) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n))
const pctTxt = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 })} %`
const day = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' })

/** Ventes : ce qui a été encaissé et le bénéfice réel (frais déduits). */
export function Sales() {
  const s = useCollection()
  const sales = s.sales ?? []
  if (!sales.length) {
    return (
      <section className="stack">
        <div className="sec-h"><h2>{tr('Mes ventes')}</h2></div>
        <p className="muted small box">{tr('Tu as vendu une carte ? Ouvre-la, onglet « Ma carte », puis « J’ai vendu cette carte ». Cardora calcule ton bénéfice réel, frais déduits.')}</p>
      </section>
    )
  }
  const cashed = sales.reduce((n, x) => n + saleNet(x), 0)
  const known = sales.filter(x => saleGain(x) != null)
  const gain = known.reduce((n, x) => n + saleGain(x)!, 0)
  const cards = sales.reduce((n, x) => n + x.qty, 0)
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Mes ventes')}</h2><span className="muted small">{cards} {tr(cards > 1 ? 'cartes' : 'carte')}</span></div>
      <div className="sale-sum">
        <div><span>{tr('Encaissé')}</span><b className="num">{fmt(cashed)}</b></div>
        <div><span>{tr('Bénéfice réel')}</span><b className={'num ' + (gain >= 0 ? 'up' : 'down')}>{known.length ? signed(gain) : '—'}</b></div>
      </div>
      <div className="col-list">
        {sales.slice(0, 20).map(x => {
          const g = saleGain(x)
          return (
            <div key={x.id} className="col-row sale-row">
              <Link to={cardUrl(x.card)} className="col-pic"><CardFace card={x.card} /></Link>
              <Link to={cardUrl(x.card)} className="col-txt">
                <b className="ellipsis">{x.qty > 1 ? `${x.qty} × ` : ''}{x.card.name}</b>
                <small className="ellipsis">{tr('Vendue le {d}, {p} pour une', { d: day(x.at), p: fmt(x.price) })}</small>
              </Link>
              <span className="col-val">
                <b className="num">{fmt(saleNet(x))}</b>
                {g != null && <small className={g >= 0 ? 'up' : 'down'}>{signed(g)}</small>}
              </span>
              <button className="btn sm ghost" onClick={() => { if (confirm(tr('Annuler cette vente ? La carte revient dans ta collection.'))) { cancelSale(x.id); toast(tr('Vente annulée, la carte est revenue dans ta collection')) } }}>{tr('Annuler')}</button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Chaque jeu : ce qu'il vaut, ce qu'il a coûté, et combien il rapporte. */
export function ByGame() {
  const s = useCollection()
  const rows = useMemo(() => {
    const owned = Object.values(s.owned)
    const sealed = s.sealed ?? []
    return GAMES.map(g => {
      const mine = owned.filter(o => o.card.game === g.id)
      const box = sealed.filter(x => x.game === g.id)
      const value = mine.reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0) + box.reduce((n, x) => n + sealedUnit(x) * x.qty, 0)
      let paid = 0, worth = 0
      for (const o of mine) if (o.buy != null) { paid += o.buy * o.qty; worth += (unitValue(o) ?? 0) * o.qty }
      for (const x of box) if (x.buy != null) { paid += x.buy * x.qty; worth += sealedUnit(x) * x.qty }
      const n = mine.reduce((k, o) => k + o.qty, 0) + box.reduce((k, x) => k + x.qty, 0)
      return { g, value, n, gain: paid ? worth - paid : null, pct: paid ? ((worth - paid) / paid) * 100 : null }
    }).filter(r => r.n > 0).sort((a, b) => b.value - a.value)
  }, [s.owned, s.sealed])
  if (rows.length < 1) return null
  const total = rows.reduce((n, r) => n + r.value, 0) || 1
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Par jeu')}</h2></div>
      <div className="bygame">
        {rows.map(r => (
          <Link key={r.g.id} to={`/collection?jeu=${r.g.id}`} className="bygame-row">
            <span className="bg-name"><b className="ellipsis"><GameMark game={r.g.id} name={r.g.name} /></b><small>{r.n} {tr(r.n > 1 ? 'objets' : 'objet')}</small></span>
            <span className="bg-bar"><u style={{ width: (r.value / total) * 100 + '%', background: r.g.color }} /></span>
            <b className="num">{fmt(r.value)}</b>
            <span className={'bg-gain ' + (r.gain == null ? 'muted' : r.gain >= 0 ? 'up' : 'down')}>{r.pct == null ? '—' : pctTxt(r.pct)}</span>
          </Link>
        ))}
      </div>
      <p className="muted tiny">{tr('Le pourcentage compare la valeur du jour à ce que tu as payé, seulement pour les objets dont tu as noté le prix d’achat.')}</p>
    </section>
  )
}

/** Mes cartes Pokémon comparées au marché, sur 30 jours. */
export function VsMarket() {
  const s = useCollection()
  const idx = useMarketIndex()
  const mine = useMemo(() => {
    let w = 0, sum = 0
    for (const o of Object.values(s.owned)) {
      const p = o.price
      if (o.card.game !== 'pokemon' || o.grade?.value || p?.value == null || !p.avg30) continue
      const v = p.value * o.qty
      sum += ((p.value - p.avg30) / p.avg30) * 100 * v; w += v
    }
    return w ? sum / w : null
  }, [s.owned])
  if (mine == null || idx == null) return null
  const ahead = mine >= idx.avg30
  return (
    <section className="box vs">
      <div className="vs-col"><span>{tr('Tes cartes Pokémon')}</span><b className={'num ' + (mine >= 0 ? 'up' : 'down')}>{pctTxt(mine)}</b></div>
      <div className="vs-col"><span>{tr('Le marché')}</span><b className={'num ' + (idx.avg30 >= 0 ? 'up' : 'down')}>{pctTxt(idx.avg30)}</b></div>
      <p className="small">{ahead ? tr('Ta collection fait mieux que le marché ce mois-ci.') : tr('Ta collection fait moins bien que le marché ce mois-ci.')}</p>
      <p className="muted tiny">{tr('Prix du jour comparé à la moyenne sur 30 jours. Le marché : les cartes rares des dernières extensions.')}</p>
    </section>
  )
}
