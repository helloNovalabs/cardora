import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import '../fete.css'
import { markParty, party, partySeen } from '../lib/fete'
import { t as tr } from '../lib/i18n'

/** Le plein écran est-il ouvert ? Le bandeau attend sa fermeture : une seule scène 3D à la fois. */
let open = (() => { const y = party(); return y != null && !partySeen(y) })()
const subs = new Set<() => void>()
export const useOpen = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => open)
function close(year: number) { markParty(year); open = false; subs.forEach(f => f()) }

/** La scène 3D. Sans 3D sur l'appareil, l'année reste écrite en grand derrière. */
export function Stage({ year, cards }: { year: number; cards: number }) {
  const ref = useRef<HTMLCanvasElement>(null), [state, setState] = useState<'wait' | 'on' | 'flat'>('wait')
  useEffect(() => {
    let live = true, stop = () => {}
    import('../lib/fete3d').then(m => {
      if (!live || !ref.current) return
      stop = m.startFete(ref.current, year, { cards, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }).stop
      setState('on')
    }).catch(() => { if (live) setState('flat') })
    return () => { live = false; stop() }
  }, [year, cards])
  return <div className={'ny-stage ' + state} aria-hidden>{state === 'flat' && <b>{year}</b>}<canvas ref={ref} /></div>
}

/** Une fois par an, à l'ouverture : les vœux en plein écran. Sans react-router : l'écran d'entrée du téléphone s'en sert aussi. */
export function NewYearOpening({ go }: { go: (to: string) => void }) {
  const year = party(), on = useOpen(), first = useRef<HTMLButtonElement>(null)
  const show = on && year != null
  useEffect(() => {
    if (!show) return
    const was = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    first.current?.focus({ preventScroll: true })
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(year) }
    addEventListener('keydown', esc)
    return () => { document.documentElement.style.overflow = was; removeEventListener('keydown', esc) }
  }, [show, year])
  if (!show) return null
  return (
    <div className="ny-full" role="dialog" aria-modal="true" aria-labelledby="ny-t">
      <Stage year={year} cards={9} />
      <div className="ny-say">
        <h1 id="ny-t">{tr('Bonne année {y} !', { y: year })}</h1>
        <p>{tr('Plein de belles cartes, et celle que tu cherches depuis longtemps.')}</p>
        <div className="ny-go">
          <button ref={first} type="button" className="ny-btn" onClick={() => close(year)}>{tr('Entrer dans Cardora')}</button>
          <button type="button" className="ny-link" onClick={() => { close(year); go('/formules') }}>{tr('Voir l’offre du Nouvel An')}</button>
        </div>
      </div>
    </div>
  )
}
