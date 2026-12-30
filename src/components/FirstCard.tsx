import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { priceFor } from '../lib/games'
import { fmt, toEur } from '../lib/store'
import type { Card } from '../lib/types'
import { IScan } from './Icons'

/** Trois vraies cartes de la collection 151, pour l'exemple. Leur prix est toujours celui du jour, jamais écrit ici. */
const CARDS: Card[] = [['199', 'Dracaufeu-ex'], ['200', 'Tortank-ex'], ['198', 'Florizarre-ex']].map(([n, name]) => ({
  key: `pokemon:sv03.5-${n}`, game: 'pokemon', id: `sv03.5-${n}`, setId: 'sv03.5', setName: '151', number: n, name, image: `https://assets.tcgdex.net/fr/sv/sv03.5/${n}/high.webp`,
}))
const HAVE = 42, TOTAL = 207

/** Un écran encore vide : un grand bouton pour scanner, puis un exemple de ce qu'on verra ici. */
export function FirstCard({ show }: { show: 'binder' | 'cards' | 'money' }) {
  return (
    <div className="fc">
      <div className="fc-go">
        <Link to="/ajouter?scan=1" className="ad-main">
          <span className="ad-tx"><IScan /><b>{tr('Scanner ma première carte')}</b></span>
          <span className="ad-card" aria-hidden><img src={CARDS[0].image} alt="" /></span>
        </Link>
        <Link to="/ajouter" className="fc-alt">{tr('Ajouter sans scanner')}</Link>
      </div>
      <section className="fc-ex" aria-label={tr('Exemple')}>
        <h2>{tr('Exemple')}</h2>
        {show === 'binder' ? <Binder /> : <Priced total={show === 'money'} />}
      </section>
    </div>
  )
}

function Binder() {
  return (
    <div className="bs">
      <span className="bdr" aria-hidden><img src={CARDS[0].image} alt="" /></span>
      <span className="bs-t">
        <span className="bs-l"><b>151</b></span>
        <small className="num">{HAVE} / {TOTAL}</small>
        <span className="bs-bar" aria-hidden><i style={{ width: (HAVE / TOTAL) * 100 + '%' }} /></span>
      </span>
    </div>
  )
}

function Priced({ total }: { total: boolean }) {
  // undefined : on cherche encore ; null : pas de prix, on n'affiche rien
  const [prices, setPrices] = useState<(number | null)[] | undefined>()
  useEffect(() => {
    let live = true
    Promise.all(CARDS.map(c => priceFor(c).then(p => (p ? toEur(p) : null)).catch(() => null))).then(l => { if (live) setPrices(l) })
    return () => { live = false }
  }, [])
  const all = prices?.every(p => p != null) ? prices.reduce<number>((n, p) => n + (p ?? 0), 0) : null
  return (
    <>
      {total && (prices === undefined || all != null) && <p className="fc-sum num">{all != null ? fmt(all) : '\u00a0'}</p>}
      <ul className="fc-cards">
        {CARDS.map((c, i) => (
          <li key={c.key}>
            <img src={c.image} alt="" />
            <b>{c.name}</b>
            <span className="num">{prices?.[i] != null ? fmt(prices[i]) : '\u00a0'}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
