/**
 * Toutes les cartes de l'appli penchent en 3D et brillent sous la souris ou le doigt.
 * Un seul écouteur pour toute la page : on n'a rien à ajouter dans chaque écran.
 */
const SEL = '.mini .pic, .slot, .hm-show a, .game-tile, .vt-game, .hm-binder .peek > span, .wl-card .pic, .prod-pic'
const SKIP = '.holo'

let cur: HTMLElement | null = null

function reset(el: HTMLElement) {
  el.classList.remove('tilting')
  el.style.removeProperty('--tx'); el.style.removeProperty('--ty')
}

function at(el: HTMLElement, x: number, y: number) {
  const r = el.getBoundingClientRect()
  const px = Math.max(0, Math.min(1, (x - r.left) / r.width))
  const py = Math.max(0, Math.min(1, (y - r.top) / r.height))
  const big = el.matches('.game-tile, .vt-game') ? .5 : 1
  el.style.setProperty('--tx', ((px - .5) * 18 * big).toFixed(2) + 'deg')
  el.style.setProperty('--ty', ((.5 - py) * 16 * big).toFixed(2) + 'deg')
  el.style.setProperty('--gx', (px * 100).toFixed(1) + '%')
  el.style.setProperty('--gy', (py * 100).toFixed(1) + '%')
  el.classList.add('tilting')
}

export function startTilt() {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const onMove = (e: PointerEvent) => {
    const t = (e.target as Element | null)?.closest?.(SEL) as HTMLElement | null
    const el = t && !t.matches(SKIP) ? t : null
    if (cur && cur !== el) reset(cur)
    cur = el
    if (!el) return
    // Au doigt, seulement pendant l'appui (pour ne pas gêner le défilement)
    if (e.pointerType !== 'mouse' && e.buttons === 0 && e.type === 'pointermove') return
    at(el, e.clientX, e.clientY)
  }
  const end = () => { if (cur) { reset(cur); cur = null } }
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerdown', onMove, { passive: true })
  window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') end() }, { passive: true })
  window.addEventListener('pointercancel', end, { passive: true })
  window.addEventListener('scroll', () => { if (cur && !matchMedia('(hover: hover)').matches) end() }, { passive: true })
  document.addEventListener('pointerleave', end)
}
