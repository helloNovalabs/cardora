import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { SEEN, UPDATES } from '../lib/news'

export default function News() {
  useEffect(() => { try { localStorage.setItem(SEEN, UPDATES[0].id) } catch { /* rien */ } }, [])
  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <h1>{tr('Nouveautés')}</h1>
      {UPDATES.map(u => (
        <article key={u.id} className="panel nw">
          <h2 className="nw-date">{tr(u.date)}</h2>
          <div className="nw-parts">
          {u.parts.map(p => (
            <section key={p.title} className="stack" style={{ gap: 8 }}>
              <h3>{tr(p.title)}</h3>
              <ul>
                {p.items.map(x => <li key={x}>{tr(x)}</li>)}
              </ul>
            </section>
          ))}
          </div>
        </article>
      ))}
      <Link to="/" className="link">{tr('Retour à ma collection')}</Link>
    </div>
  )
}
