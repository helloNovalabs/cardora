import type { ReactNode } from 'react'

/** Les drapeaux sont dessinés ici : les emojis drapeaux ne s'affichent pas sous Windows. Tous en 30 × 20. */
const bands = (...c: string[]) => c.map((f, i) => <rect key={i} x={i * 10} width="10" height="20" fill={f} />)
const star = (x: number, y: number, r: number, turn = 0) => {
  const p = Array.from({ length: 10 }, (_, i) => { const a = ((i * 36 - 90 + turn) * Math.PI) / 180, l = i % 2 ? r * 0.382 : r; return `${(x + l * Math.cos(a)).toFixed(2)},${(y + l * Math.sin(a)).toFixed(2)}` })
  return <polygon key={`${x}-${y}`} points={p.join(' ')} fill="#FFDE00" />
}
const FLAGS: Record<string, ReactNode> = {
  fr: bands('#0055A4', '#fff', '#EF4135'),
  it: bands('#009246', '#fff', '#CE2B37'),
  de: <><rect width="30" height="20" fill="#FFCE00" /><rect width="30" height="13.34" fill="#D00" /><rect width="30" height="6.67" fill="#111" /></>,
  es: <><rect width="30" height="20" fill="#AA151B" /><rect y="5" width="30" height="10" fill="#F1BF00" /><rect x="7" y="7.5" width="4" height="5" rx="1.2" fill="#AA151B" /></>,
  pt: <><rect width="30" height="20" fill="#DA291C" /><rect width="12" height="20" fill="#046A38" /><circle cx="12" cy="10" r="4.4" fill="#FFE900" /><path d="M9.8 7.6h4.4v3a2.2 2.2 0 0 1-4.4 0z" fill="#fff" stroke="#DA291C" strokeWidth="1" /></>,
  en: <><rect width="30" height="20" fill="#012169" /><path d="M0 0l30 20M30 0L0 20" stroke="#fff" strokeWidth="4" /><path d="M0 0l30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.6" /><path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6.6" /><path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="4" /></>,
  ja: <><rect width="30" height="20" fill="#fff" /><circle cx="15" cy="10" r="6" fill="#BC002D" /></>,
  zh: <><rect width="30" height="20" fill="#EE1C25" />{star(5, 5, 3)}{star(10, 2, 1, 23)}{star(12, 4, 1, 46)}{star(12, 7, 1, 70)}{star(10, 9, 1, 21)}</>,
}

export function Flag({ code }: { code: string }) {
  return FLAGS[code] ? <svg className="flag" viewBox="0 0 30 20" aria-hidden>{FLAGS[code]}</svg> : null
}
