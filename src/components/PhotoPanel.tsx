import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t as tr } from '../lib/i18n'
import { cropPhoto, drawn, hold, MAX_ZOOM, START, zoomAt, type View } from '../lib/crop'
import { MAX_BANNER, safePic } from '../lib/friendData'
import { saveBanner, savePerson } from '../lib/friends'
import { saveFace } from '../lib/sync'
import type { Owned } from '../lib/store'
import { CardFace } from './CardFace'

/** Ma photo de profil : une vraie photo à cadrer, ou une de mes cartes. */
export function PhotoPanel({ list, now, photo, done }: { list: Owned[]; now?: string; photo: string | null; done: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const [cards, setCards] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  // La photo choisie reste sur l'appareil : seul le petit rond cadré est envoyé
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])
  // Le panneau s'ouvre sous le haut de la page : on l'amène à l'écran
  const top = useRef<HTMLElement>(null)
  useEffect(() => { top.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [src])
  const run = async (f: () => Promise<string | null>) => { setBusy(true); setMsg(null); const e = await f(); setBusy(false); if (e) setMsg(e); else done() }
  const pic = list.filter(o => o.card.image)

  return (
    <section ref={top} className="box stack ph" style={{ gap: 14 }}>
      <div className="row between"><b>{src ? tr('Place ta photo dans le rond') : tr('Ma photo de profil')}</b><button className="link" onClick={done}>{tr('Fermer')}</button></div>
      <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setMsg(null); setCards(false); setSrc(URL.createObjectURL(f)) } }} />
      {src
        ? <Crop key={src} src={src} busy={busy} onOther={() => file.current?.click()} onBad={() => { setSrc(null); setMsg('Cette image ne s’ouvre pas. Essaie avec une photo JPG ou PNG.') }} onSave={p => run(() => savePerson({ photo: p }))} />
        : <>
          <div className="ph-acts">
            <button className="btn primary" disabled={busy} onClick={() => file.current?.click()}>{photo ? tr('Changer de photo') : tr('Mettre une photo')}</button>
            {pic.length > 0 && <button className="btn" aria-expanded={cards} disabled={busy} onClick={() => setCards(c => !c)}>{tr('Prendre une de mes cartes')}</button>}
            {photo && <button className="btn" disabled={busy} onClick={() => run(() => savePerson({ photo: '' }))}>{tr('Retirer ma photo')}</button>}
          </div>
          <p className="small muted">{tr('Ta photo est visible par toi, par tes amis et par les personnes à qui tu envoies une demande d’ami.')}</p>
          {cards && <div className="ec-grid">{pic.slice(0, 60).map(o => <button key={o.card.key} className={!photo && o.card.key === now ? 'on' : ''} aria-pressed={!photo && o.card.key === now} disabled={busy} onClick={() => run(async () => (await saveFace(o.card.key)) ?? (photo ? savePerson({ photo: '' }) : null))} aria-label={o.card.name}><span className="p"><CardFace card={o.card} /></span></button>)}</div>}
        </>}
      {msg && <p className="small" role="alert" style={{ color: 'var(--down)' }}>{tr(msg)}</p>}
    </section>
  )
}

/** Ma bannière, celle que voient mes amis : une photo de la galerie à cadrer, ou une de mes cartes. */
export function BannerPanel({ list, now, done }: { list: Owned[]; now: string | null; done: () => void }) {
  const [src, setSrc] = useState<string | null>(null), [cards, setCards] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null), top = useRef<HTMLElement>(null)
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])
  useEffect(() => { top.current?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [src])
  const save = async (v: string) => { setBusy(true); setMsg(null); const e = await saveBanner(v); setBusy(false); if (e) setMsg(e); else done() }
  // L'image de la carte en grand : la petite serait floue sur toute la largeur
  const pics = list.flatMap(o => { const u = safePic(o.card.image).replace(/\/low\.webp$/, '/high.webp'); return u ? [{ o, u }] : [] }).slice(0, 60)
  return (
    <section ref={top} className="box stack ph" style={{ gap: 14 }}>
      <div className="row between"><b>{src ? tr('Place ta photo dans le cadre') : tr('Ma bannière')}</b><button className="link" onClick={done}>{tr('Fermer')}</button></div>
      <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setMsg(null); setCards(false); setSrc(URL.createObjectURL(f)) } }} />
      {src
        ? <Crop key={src} src={src} busy={busy} side={1080} ratio={3} max={MAX_BANNER} onOther={() => file.current?.click()} onBad={() => { setSrc(null); setMsg('Cette image ne s’ouvre pas. Essaie avec une photo JPG ou PNG.') }} onSave={save} />
        : <>
          <div className="ph-acts">
            <button className="btn primary" disabled={busy} onClick={() => file.current?.click()}>{tr('Choisir dans ma galerie')}</button>
            {pics.length > 0 && <button className="btn" aria-expanded={cards} disabled={busy} onClick={() => setCards(c => !c)}>{tr('Prendre une de mes cartes')}</button>}
            {now && <button className="btn" disabled={busy} onClick={() => save('')}>{tr('Retirer ma bannière')}</button>}
          </div>
          <p className="small muted">{tr('Tes amis et les membres de tes groupes la voient en haut de ta page.')}</p>
          {cards && <div className="ec-grid">{pics.map(({ o, u }) => <button key={o.card.key} className={u === now ? 'on' : ''} aria-pressed={u === now} disabled={busy} onClick={() => save(u)} aria-label={o.card.name}><CardFace card={o.card} /></button>)}</div>}
        </>}
      {msg && <p className="small" role="alert" style={{ color: 'var(--down)' }}>{tr(msg)}</p>}
    </section>
  )
}

type Pt = { x: number; y: number }
/** Le cadrage : la photo se glisse au doigt ou à la souris, et se zoome avec deux doigts, la molette, le curseur ou le clavier. */
export function Crop({ src, busy, side, ratio = 1, max, square, onSave, onOther, onBad }: { src: string; busy: boolean; side?: number; ratio?: number; max?: number; square?: boolean; onSave: (photo: string) => void; onOther: () => void; onBad: () => void }) {
  const [v, setV] = useState<View>(START)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const img = useRef<HTMLImageElement>(null), box = useRef<HTMLDivElement>(null)
  const pts = useRef(new Map<number, Pt>())
  const w = size?.w ?? 1, h = (size?.h ?? 1) * ratio, d = drawn(w, h, v.z)
  /** Un point de l'écran, mesuré depuis le centre du cadre (1 = la largeur du cadre). */
  const at = (p: Pt): Pt => { const r = box.current!.getBoundingClientRect(); return { x: (p.x - r.left) / r.width - 0.5, y: (p.y - r.top) / r.height - 0.5 } }

  // La molette doit pouvoir bloquer le défilement de la page : React ne le permet pas directement
  useEffect(() => {
    const el = box.current
    if (!el || !size) return
    const on = (e: WheelEvent) => { e.preventDefault(); const p = at({ x: e.clientX, y: e.clientY }); setV(o => zoomAt(size.w, size.h * ratio, o, o.z * Math.exp(-e.deltaY * 0.002), p.x, p.y)) }
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  }, [size, ratio])

  const move = (e: React.PointerEvent) => {
    const old = pts.current.get(e.pointerId)
    if (!old) return
    const p = at({ x: e.clientX, y: e.clientY }), other = [...pts.current].find(([k]) => k !== e.pointerId)?.[1]
    pts.current.set(e.pointerId, p)
    if (!other) { setV(o => hold(w, h, { ...o, x: o.x + p.x - old.x, y: o.y + p.y - old.y })); return }
    const dist = (a: Pt) => Math.hypot(a.x - other.x, a.y - other.y) || 0.01, mid = (a: Pt) => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 })
    const m0 = mid(old), m1 = mid(p), k = dist(p) / dist(old)
    setV(o => zoomAt(w, h, { ...o, x: o.x + m1.x - m0.x, y: o.y + m1.y - m0.y }, o.z * k, m1.x, m1.y))
  }
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId) }
  const key = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (step) { e.preventDefault(); setV(o => hold(w, h, { ...o, x: o.x + step[0] * 0.03, y: o.y + step[1] * 0.03 })) }
  }
  const save = () => { const p = img.current && cropPhoto(img.current, v, side, ratio, max); if (p) onSave(p); else onBad() }

  return (
    <>
      <div ref={box} className={'ph-crop' + (ratio > 1 ? ' wide' : square ? ' sq' : '')} style={ratio > 1 ? { aspectRatio: ratio } : undefined} tabIndex={0} role="group" aria-label={tr('Glisse la photo pour la placer. Les flèches du clavier marchent aussi.')}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); if (pts.current.size < 2) pts.current.set(e.pointerId, at({ x: e.clientX, y: e.clientY })) }}
        onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        <img ref={img} src={src} alt="" draggable={false} style={{ width: d.w * 100 + '%', height: d.h * 100 + '%', left: (0.5 + v.x - d.w / 2) * 100 + '%', top: (0.5 + v.y - d.h / 2) * 100 + '%', opacity: size ? 1 : 0 } as CSSProperties}
          onLoad={e => { const i = e.currentTarget; if (i.naturalWidth) setSize({ w: i.naturalWidth, h: i.naturalHeight }); else onBad() }} onError={onBad} />
      </div>
      <label className="ph-zoom"><span>{tr('Zoom')}</span><input type="range" min={1} max={MAX_ZOOM} step={0.01} value={v.z} onChange={e => { const z = Number(e.target.value); setV(o => zoomAt(w, h, o, z)) }} /></label>
      <div className="ph-acts">
        <button type="button" className="btn primary" disabled={!size || busy} onClick={save}>{busy ? tr('Enregistrement…') : tr('Garder cette photo')}</button>
        <button type="button" className="btn" disabled={busy} onClick={onOther}>{tr('Choisir une autre photo')}</button>
      </div>
    </>
  )
}
