import { useEffect, useRef, useState } from 'react'
import { fmt } from '../lib/store'

const reduce = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Montant qui défile jusqu'à sa valeur (une fois, puis suit les changements en douceur). */
export function CountUp({ value, currency = 'EUR', className }: { value: number; currency?: 'EUR' | 'USD'; className?: string }) {
  const [shown, setShown] = useState(value)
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
