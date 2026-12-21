import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { openCard } from '../lib/openLink'
import { fmt, toEur, unitValue, useCollection, type Owned } from '../lib/store'
import { packShow, readShow, shareUrl } from '../lib/share'
import { showImage } from '../lib/showImage'
import { useAccount } from '../lib/sync'
import type { Card } from '../lib/types'
import { toast } from '../lib/toast'
import { Ambient } from '../components/Ambient'
import { CardFace } from '../components/CardFace'
import { GradeTag } from '../components/Marks'
import { IShare } from '../components/Icons'

type Shown = { card: Card; v: number | null; tag?: string }
const KEY = 'cardora-vitrine'
type Saved = { title?: string; prices?: boolean; keys?: string[] }
const saved = (): Saved => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Saved } catch { return {} } }

/** La vitrine elle-même : une grande carte qui penche sous le doigt, les autres à côté, on touche pour changer. */
function Wall({ title, list, prices }: { title: string; list: Shown[]; prices: boolean }) {
  const [at, setAt] = useState(0)
  const x = list[Math.min(at, list.length - 1)]
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (d) setAt(i => (Math.min(i, list.length - 1) + d + list.length) % list.length)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [list.length])
  if (!x) return null
  return (
    <section className="vi-wall">
      <Ambient cards={[x.card]} />
      <h2 className="vi-title">{title}</h2>
      <div className="vi-stage">
        <Link key={x.card.key} className="mini vi-big" to={`/carte/${x.card.game}/${encodeURIComponent(x.card.setId)}/${encodeURIComponent(x.card.id)}`} aria-label={x.card.name}>
          <div className="pic"><CardFace card={x.card} big />{x.tag && <GradeTag by={x.tag.split(' ')[0]} g={x.tag.split(' ').slice(1).join(' ')} className="on-card" />}</div>
        </Link>
        <p className="vi-cap"><b>{x.card.name}</b><small>{x.card.setName ?? x.card.setId}, n° {x.card.number}</small>{prices && x.v != null && <strong className="num">{fmt(x.v)}</strong>}</p>
      </div>
      <div className="vi-grid">
        {list.map((y, i) => <button key={y.card.key} className={i === at ? 'on' : ''} aria-pressed={i === at} aria-label={y.card.name} onClick={() => setAt(i)}><CardFace card={y.card} /></button>)}
      </div>
    </section>
  )
}

/** Ce que voit la personne qui reçoit le lien : la vitrine, et de quoi commencer la sienne. */
function Visit({ hash }: { hash: string }) {
  const show = useMemo(() => readShow(hash), [hash])
  const [list, setList] = useState<Shown[] | null>(null)
  useEffect(() => {
    if (!show) return
    let live = true
    setList(null)
    Promise.all(show.cards.map(c => openCard(c).then(r => r && { card: r.card, v: c.price ?? toEur(r.price), tag: c.tag })))
      .then(r => { if (live) setList(r.filter((x): x is NonNullable<typeof x> => !!x)) })
    return () => { live = false }
  }, [show])
  if (!show || list?.length === 0) return <div className="stack"><h1>{tr('Cette vitrine ne s’ouvre pas')}</h1><p className="muted">{tr('Le lien est incomplet. Demande à la personne de te le renvoyer en entier.')}</p><Link to="/" className="btn">{tr('Aller à l’accueil')}</Link></div>
  if (!list) return <div className="skel" style={{ height: 620, borderRadius: 32 }} />
  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <Wall title={show.title || tr('Mes plus belles cartes')} list={list} prices={show.prices} />
      <div className="vi-join"><p>{tr('Tu collectionnes aussi ? Range tes cartes et vois ce qu’elles valent.')}</p><Link to="/" className="btn primary">{tr('Faire ma vitrine')}</Link></div>
    </div>
  )
}

export default function Vitrine() {
  const { hash } = useLocation()
  return hash.startsWith('#v=') ? <Visit hash={hash} /> : <Mine />
}

function Mine() {
  const col = useCollection()
  const pseudo = useAccount().profile.pseudo
  const [cfg, setCfg] = useState<Saved>(saved)
  const [edit, setEdit] = useState(false)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cfg)) } catch { /* rien */ } }, [cfg])
  const owned = useMemo(() => Object.values(col.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)), [col.owned])
  const chosen = cfg.keys?.map(k => col.owned[k]).filter((o): o is Owned => !!o)
  const list = (chosen?.length ? chosen : owned.slice(0, 9))
  const keys = list.map(o => o.card.key)
  const title = cfg.title?.trim() || (pseudo ? tr('La vitrine de {p}', { p: pseudo }) : tr('Mes plus belles cartes'))
  const prices = !!cfg.prices
  const tag = (o: Owned) => (o.grade ? `${o.grade.by} ${o.grade.g}` : undefined)

  if (!owned.length) return <div className="stack"><h1>{tr('Ma vitrine')}</h1><p className="muted">{tr('Ajoute des cartes : les plus belles se placeront ici toutes seules.')}</p><Link to="/ajouter" className="btn primary">{tr('Ajouter une carte')}</Link></div>

  const toggle = (k: string) => {
    if (keys.includes(k)) { if (keys.length > 1) setCfg(c => ({ ...c, keys: keys.filter(x => x !== k) })); return }
    if (keys.length >= 9) { toast(tr('9 cartes au plus : retires-en une d’abord.')); return }
    setCfg(c => ({ ...c, keys: [...keys, k] }))
  }
  const link = async () => {
    const h = packShow({ title, prices, cards: list.map(o => ({ game: o.card.game, set: o.card.setId, id: o.card.id, qty: 1, tag: tag(o), price: prices && o.grade?.value ? o.grade.value : undefined })) })
    try { if (await shareUrl(title, title, `${location.origin}/vitrine${h}`)) toast(tr('Lien copié. Colle-le dans un message.')) } catch { toast(tr('Impossible de copier le lien.'), { tone: 'down' }) }
  }
  const image = async () => {
    setBusy(true)
    try {
      const b = await showImage({ title, cards: list.map(o => o.card), prices: list.map(o => (prices ? fmt(unitValue(o)) : null)) })
      const f = new File([b], 'vitrine-cardora.jpg', { type: 'image/jpeg' })
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch(() => {})
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
    } catch { toast(tr('L’image n’a pas pu être faite. Réessaie dans un instant.'), { tone: 'down' }) }
    setBusy(false)
  }
  const t = q.trim().toLowerCase()

  return (
    <div className="stack fade-in" style={{ gap: 18 }}>
      <header><h1>{tr('Ma vitrine')}</h1><p className="muted">{tr('Une page à envoyer à qui tu veux. Elle s’ouvre sans compte et ne montre que ces cartes.')}</p></header>
      <div className="vi-tools">
        <label className="grow"><span className="small">{tr('Titre')}</span><input className="field" maxLength={40} value={cfg.title ?? ''} placeholder={title} onChange={e => setCfg(c => ({ ...c, title: e.target.value }))} /></label>
        <label className="vi-check"><input type="checkbox" checked={prices} onChange={e => setCfg(c => ({ ...c, prices: e.target.checked }))} />{tr('Montrer les prix')}</label>
        <button className="btn" aria-expanded={edit} onClick={() => setEdit(e => !e)}>{edit ? tr('Terminé') : tr('Choisir les cartes')}</button>
      </div>
      {edit && (
        <section className="box stack" style={{ gap: 12 }}>
          <div className="row between wrap" style={{ gap: 10 }}><b>{tr('{n} cartes sur 9', { n: keys.length })}</b>{cfg.keys && <button className="link" onClick={() => setCfg(c => ({ ...c, keys: undefined }))}>{tr('Remettre les plus chères')}</button>}</div>
          <input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Chercher dans ma collection')} aria-label={tr('Chercher dans ma collection')} />
          <div className="ec-grid">{owned.filter(o => !t || o.card.name.toLowerCase().includes(t)).slice(0, 60).map(o => <button key={o.card.key} className={keys.includes(o.card.key) ? 'on' : ''} aria-pressed={keys.includes(o.card.key)} onClick={() => toggle(o.card.key)}><span className="p"><CardFace card={o.card} /></span><span className="ellipsis">{o.card.name}</span></button>)}</div>
        </section>
      )}
      <Wall title={title} list={list.map(o => ({ card: o.card, v: unitValue(o), tag: tag(o) }))} prices={prices} />
      <div className="vi-send">
        <button className="btn primary" onClick={link}><IShare />{tr('Envoyer le lien')}</button>
        <button className="btn" onClick={image} disabled={busy}>{busy ? tr('Je prépare l’image…') : tr('Garder en image')}</button>
      </div>
    </div>
  )
}
