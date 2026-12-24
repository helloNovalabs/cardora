import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt, type State } from '../lib/store'
import { pctTxt, positions, posUrl } from '../lib/portfolio'
import { gainOf, sellSignals, tagsOf } from '../lib/sellAlerts'
import { CardFace } from './CardFace'

const SEEN = 'cardora-hausse-vue'
const read = (): string[] => { try { const l = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
const write = (l: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify(l)) } catch { /* plein */ } }

/** Bandeau de l'accueil : « ta carte a pris de la valeur », ou elle a atteint son prix de vente. Mêmes règles que Investir et que l'e-mail du matin. */
export function RiseAlert({ s }: { s: State }) {
  const hits = useMemo(() => sellSignals(positions(s)).sort((a, b) => Number(b.target != null) - Number(a.target != null) || gainOf(b) - gainOf(a)), [s])
  const [seen, setSeen] = useState(read)
  const tags = tagsOf(hits), all = tags.join('|')
  // Une carte redescendue puis remontée mérite un nouveau bandeau
  useEffect(() => {
    const now = new Set(all.split('|')), keep = read().filter(x => now.has(x))
    if (keep.length !== read().length) write(keep)
  }, [all])
  if (!hits.length || tags.every(x => seen.includes(x))) return null

  const [x] = hits, one = hits.length === 1, name = x.p.name, price = fmt(x.p.unit)
  const title = !one ? tr(hits.some(h => h.target != null) ? '{n} cartes sont à regarder' : '{n} cartes ont pris de la valeur', { n: hits.length })
    : tr(x.target != null ? '{c} a atteint ton prix de vente' : '{c} a pris de la valeur', { c: name })
  const best = hits.reduce((m, h) => Math.max(m, h.hot ?? 0), 0)
  const text = !one ? (best > 0 ? tr('Jusqu’à {p} ce mois-ci', { p: pctTxt(best) }) : tr('Elles ont atteint ton prix de vente'))
    : x.target != null ? tr('{p} aujourd’hui, tu visais {t}', { p: price, t: fmt(x.target) }) : tr('{p} aujourd’hui, {g} ce mois-ci', { p: price, g: '+' + fmt(gainOf(x)) })
  return (
    <div className="wish-alert rise">
      <Link to={one ? posUrl(x.p) : '/investir'}>
        <span className="wa-pics">{hits.slice(0, 3).map(h => <span key={h.p.id}><CardFace card={h.p.card!} /></span>)}</span>
        <span className="wa-txt"><b>{title}</b><span className="tiny muted">{text}</span></span>
        {one && best > 0 && <strong className="num up">{pctTxt(best)}</strong>}
      </Link>
      <button type="button" className="news-x" aria-label={tr('Fermer')} onClick={() => { write(tags); setSeen(tags) }}>×</button>
    </div>
  )
}
