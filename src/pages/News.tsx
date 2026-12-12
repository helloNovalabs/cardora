import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { SEEN, UPDATES } from '../lib/news'

export default function News() {
  useEffect(() => { try { localStorage.setItem(SEEN, UPDATES[0].id) } catch { /* rien */ } }, [])
  return (
    <div className="stack fade-in" style={{ gap: 22, maxWidth: 680 }}>
      <h1>{tr('Nouveautés')}</h1>
      {UPDATES.map(u => (
        <article key={u.id} className="panel stack" style={{ gap: 18 }}>
          <p className="small muted">{tr('Mise à jour du')} {tr(u.date)}</p>
          {u.parts.map((p, i) => (
            <section key={p.title} className="stack" style={{ gap: 8 }}>
              <h2 style={{ fontSize: 19 }}>{i + 1}. {tr(p.title)}</h2>
              <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
                {p.items.map(x => <li key={x}>{tr(x)}</li>)}
              </ul>
            </section>
          ))}
        </article>
      ))}
      <Link to="/" className="link">{tr('Retour à ma collection')}</Link>
    </div>
  )
}
