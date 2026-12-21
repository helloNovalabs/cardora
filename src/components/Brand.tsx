import { useEffect, useRef, useState } from 'react'
import { fmt } from '../lib/store'

/** Logo Cardora : deux cartes en éventail, d'une seule couleur (celle du texte). */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo">
      <rect x="4.5" y="6" width="14" height="20" rx="3" transform="rotate(-14 11.5 16)" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="12" y="5" width="14" height="20" rx="3" transform="rotate(9 19 15)" fill="currentColor" />
      <path d="M19.4 10.6c.4 2.6 1.2 3.4 3.8 3.8-2.6.4-3.4 1.2-3.8 3.8-.4-2.6-1.2-3.4-3.8-3.8 2.6-.4 3.4-1.2 3.8-3.8Z" fill="rgb(var(--paper))" transform="rotate(9 19 15)" />
    </svg>
  )
}

export function Brand() {
  return <span className="brand"><Logo />Cardora</span>
}

const reduce = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Montant qui défile jusqu'à sa valeur (une fois, puis suit les changements en douceur). */
export function CountUp({ value, currency = 'EUR', className }: { value: number; currency?: 'EUR' | 'USD'; className?: string }) {
  const [shown, setShown] = useState(reduce() ? value : 0)
  const from = useRef(shown)
  useEffect(() => {
    if (reduce()) { setShown(value); return }
    const start = performance.now(), a = from.current, d = 900
    let raf = 0
    const tick = (t: number) => {
      // Le temps de la première image peut être juste avant « start » : sans le plancher à 0, le chiffre passait sous zéro
      const k = Math.max(0, Math.min(1, (t - start) / d)), e = 1 - Math.pow(1 - k, 3)
      const v = a + (value - a) * e
      setShown(v); from.current = v
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className={className}>{fmt(shown, currency)}</span>
}
