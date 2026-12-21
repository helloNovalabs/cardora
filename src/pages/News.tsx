import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CardFace } from '../components/CardFace'
import { boxPic, boxSoon, frBoxes, type FrBox } from '../lib/frBoxes'
import { t as tr } from '../lib/i18n'
import { SEEN, UPDATES } from '../lib/news'
import { unitValue, useCollection } from '../lib/store'

/** Nouveautés : ce qui change se voit d'abord en images (tes cartes, les vrais coffrets), le détail se déplie en dessous. */
export default function News() {
  const s = useCollection()
  const [boxes, setBoxes] = useState<FrBox[]>([])
  useEffect(() => { try { localStorage.setItem(SEEN, UPDATES[0].id) } catch { /* rien */ } }, [])
  useEffect(() => { let live = true; frBoxes().then(l => { if (live) setBoxes(l.filter(b => !boxSoon(b.d))) }).catch(() => {}); return () => { live = false } }, [])
  const best = Object.values(s.owned).filter(o => o.card.image).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0))
  const wish = Object.values(s.wish ?? {}).filter(w => w.card.image).slice(0, 4)
  const box = boxes.find(b => /dresseur d.élite/i.test(b.n)) ?? boxes[0]
  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <h1>{tr('Nouveautés')}</h1>
      <div className="nn">
        <Link to="/boutique" className="nn-c">
          <div className="nn-t"><h2>{tr('Les coffrets Pokémon vendus en France')}</h2><p>{tr('131 produits avec leur emballage français, leur date de sortie et les sites où les acheter.')}</p><span className="btn sm">{tr('Voir les coffrets')}</span></div>
          <div className="nn-p">{box && <img className="bx" src={boxPic(box)} alt={box.n} />}</div>
        </Link>
        <Link to="/boutique" className="nn-c">
          {wish.length > 1 && <div className="nn-p" aria-hidden>{wish.map(w => <span className="c" key={w.card.key}><CardFace card={w.card} /></span>)}</div>}
          <div className="nn-t"><h2>{tr('Repère les bonnes affaires')}</h2><p>{tr('Donne une capture d’écran d’annonces : l’IA compare chaque prix au marché et te range la liste.')}</p><span className="btn sm">{tr('Essayer')}</span></div>
        </Link>
        <Link to="/classeurs" className="nn-c">
          {best.length > 1 && <div className="nn-p" aria-hidden>{best.slice(0, 4).map(o => <span className="c" key={o.card.key}><CardFace card={o.card} /></span>)}</div>}
          <div className="nn-t"><h2>{tr('Un plan pour finir tes classeurs')}</h2><p>{tr('Choisis un budget : Cardora te montre quelles cartes acheter pour avancer le plus.')}</p><span className="btn sm">{tr('Voir mon plan')}</span></div>
        </Link>
      </div>
      <div>
        {UPDATES.map((u, i) => (
          <details key={u.id} className="nn-more" open={i === 0}>
            <summary>{tr(u.date)}</summary>
            <div className="nw-parts">
              {u.parts.map(p => <section key={p.title} className="stack" style={{ gap: 8 }}><h3>{tr(p.title)}</h3><ul>{p.items.map(x => <li key={x}>{tr(x)}</li>)}</ul></section>)}
            </div>
          </details>
        ))}
      </div>
      <Link to="/" className="link">{tr('Retour à ma collection')}</Link>
    </div>
  )
}
