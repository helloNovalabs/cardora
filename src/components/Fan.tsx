import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { change30 } from '../lib/binderInvest'
import { fmt, unitValue, type Owned } from '../lib/store'
import { CardFace } from './CardFace'
import { GradeTag } from './Marks'

/** Tes plus belles cartes en main, comme un vrai éventail : la souris ou le doigt glisse dessus, la carte choisie se lève et dit son prix. */
export function Fan({ top, at, onPick }: { top: Owned[]; at: number; onPick: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const changed = useRef(false)
  const [touch, setTouch] = useState(false)
  const n = top.length
  const mid = (n - 1) / 2
  const o = top[Math.min(at, n - 1)]
  const pick = (e: PointerEvent) => {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    // La main occupe le milieu de la boîte : chaque carte a sa bande
    const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
    if (i !== at) { changed.current = true; onPick(i) }
  }
  if (!o) return null
  const ch = o.grade?.value ? null : change30(o.price)
  const url = (x: Owned) => `/carte/${x.card.game}/${encodeURIComponent(x.card.setId)}/${encodeURIComponent(x.card.id)}`
  return (
    <div className="hand-box">
      <div className="hand" ref={box} style={{ '--n': n } as CSSProperties} onPointerMove={pick} onPointerDown={e => { changed.current = false; setTouch(e.pointerType !== 'mouse'); pick(e) }}>
        {top.map((x, i) => (
          <Link key={x.card.key} to={url(x)} className={'hand-c' + (i === at ? ' on' : '')} style={{ '--i': i - mid, '--off': Math.abs(i - mid), zIndex: 20 - Math.abs(i - at) } as CSSProperties}
            aria-label={`${x.card.name}, ${fmt(unitValue(x))}`} draggable={false} onFocus={() => onPick(i)}
            // Au doigt : le premier appui lève la carte, le second l'ouvre
            onClick={e => { if (touch && changed.current) e.preventDefault() }}>
            <CardFace card={x.card} />
            {x.grade && <GradeTag by={x.grade.by} g={x.grade.g} size="xs" className="on-card" />}
          </Link>
        ))}
      </div>
      <div className="hand-t" key={o.card.key}>
        <span><b>{o.card.name}</b><small>{o.card.setName ?? o.card.setId.toUpperCase()}</small></span>
        <span className="hand-p"><strong className="num">{fmt(unitValue(o))}</strong>{ch != null && Math.abs(ch) >= 1 && <em className={ch > 0 ? 'up' : 'down'}>{ch > 0 ? '+' : '−'}{Math.abs(Math.round(ch))} % <small>{tr('sur 30 jours')}</small></em>}</span>
      </div>
    </div>
  )
}
