import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, type Owned } from '../lib/store'
import { binderMoney } from '../lib/binderInvest'
import { pctTxt } from '../lib/portfolio'
import type { Card } from '../lib/types'
import { CardFace } from './CardFace'

/** Dans un classeur : ce que valent mes cartes, ce que je les ai payées, ce que je gagne, et celles qui montent. */
export function BinderMoney({ mine, url }: { mine: Owned[]; url: (c: Card) => string }) {
  const m = binderMoney(mine)
  if (!mine.length || m.value <= 0) return null
  const withBuy = mine.length - m.noBuy
  const forN = tr(withBuy > 1 ? 'pour {n} cartes' : 'pour {n} carte', { n: withBuy })
  const sign = (n: number) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n))
  return (
    <section className="panel bm">
      <span className="kicker">{tr('Mon investissement dans ce classeur')}</span>
      <div className="bm-figs">
        <div><small>{tr('Valeur')}</small><b className="num">{fmt(m.value)}</b></div>
        <div><small>{tr('Payé')}</small><b className="num">{m.paid > 0 ? fmt(m.paid) : '—'}</b>{m.paid > 0 && m.noBuy > 0 && <small>{forN}</small>}</div>
        <div>
          <small>{tr('Gain')}</small>
          {m.gain != null
            ? <b className={'num ' + (m.gain >= 0 ? 'up' : 'down')}>{sign(m.gain)} <em>{pctTxt(m.pct)}</em></b>
            : <b className="num">—</b>}
          {m.gain != null && m.noBuy > 0 && <small>{forN}</small>}
        </div>
      </div>
      {m.noBuy > 0 && (
        <p className="muted small">
          {tr(m.noBuy > 1 ? '{n} cartes sans prix d’achat : leur gain n’est pas compté.' : '{n} carte sans prix d’achat : son gain n’est pas compté.', { n: m.noBuy })}{' '}
          <Link to="/investir/positions" className="link">{tr('Noter mes prix d’achat')}</Link>
        </p>
      )}
      {m.risers.length > 0 && (
        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
          <h3>{tr('Mes cartes qui montent le plus')} <small className="muted">{tr('sur 30 jours')}</small></h3>
          <div className="rail">
            {m.risers.map(({ o, ch }) => (
              <Link key={o.card.key} to={url(o.card)} className="mini" style={{ width: 104 }}>
                <div className="pic"><CardFace card={o.card} /></div>
                <span className="nm ellipsis" style={{ fontSize: 12 }}>{o.card.name}</span>
                <span className="price-pill bm-up">{pctTxt(ch)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
