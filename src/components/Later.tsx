import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Un bloc du bas de page : il ne charge ses données que lorsqu'on s'en approche. */
export function Later({ children, h = 420 }: { children: ReactNode; h?: number }) {
  const at = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!at.current) return
    const o = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { setOn(true); o.disconnect() } }, { rootMargin: '500px' })
    o.observe(at.current)
    return () => o.disconnect()
  }, [])
  return on ? <>{children}</> : <div ref={at} style={{ minHeight: h }} aria-hidden />
}
