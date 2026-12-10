import { logoError } from '../lib/logo'
import { useEffect, useRef, useState } from 'react'
import { pokeJson, tcgdexAt } from '../lib/games'
import { cachedJson } from '../lib/cache'
import type { SetInfo } from '../lib/types'

/** Une carte de l'éventail. Les numéros sont écrits « 007 » ou « 7 » selon l'époque : on essaie les deux. */
function FanCard({ base, n, onFail }: { base: string; n: number; onFail: () => void }) {
  const nums = [String(n).padStart(3, '0'), String(n)].filter((x, i, l) => l.indexOf(x) === i)
  // Puis la version anglaise, pour les extensions sans photos en français
  const bases = [base, base.replace(/assets\.tcgdex\.net\/[a-z-]+\//, 'assets.tcgdex.net/en/')].filter((x, i, l) => l.indexOf(x) === i)
  const forms = bases.flatMap(b => nums.map(x => `${b}/${x}/low.webp`))
  const [i, setI] = useState(0)
  return <img src={forms[i]} alt="" loading="lazy" onError={() => { if (i + 1 < forms.length) setI(i + 1); else onFail() }} />
}

/** La tuile d'une extension Pokémon : trois de ses cartes (les plus rares) et son logo.
 *  Les adresses sont déduites du logo : aucun appel en plus, donc c'est immédiat. */
export function PokeFan({ set, fallback }: { set: SetInfo; fallback: React.ReactNode }) {
  const [bad, setBad] = useState(false)
  const base = set.art ?? set.logo?.replace(/\/logo\.webp$/, '')
  const last = set.last ?? set.total
  if (set.id.startsWith('tcg-')) return <>{fallback}</>
  if (bad || !base || last < 3) return <FromCards set={set} fallback={fallback} />
  // Parmi les cartes secrètes quand il y en a assez : des illustrations différentes, pas trois cartes dorées
  const extra = last - set.total
  // Sans cartes secrètes, les dernières sont souvent des Énergies : on prend les premières (les holos des anciennes séries)
  const nums = extra >= 6 ? [0.3, 0.55, 0.8].map(p => set.total + Math.ceil(extra * p)) : [2, 3, 1]
  return (
    <span className="pf">
      {nums.map(n => <FanCard key={n} base={base} n={n} onFail={() => setBad(true)} />)}
      {set.logo && <img className="pf-logo" src={set.logo} alt="" loading="lazy" onError={e => logoError(e)} />}
    </span>
  )
}

/** Quand les adresses devinées ne marchent pas (coffrets, kits, McDonald's…) : on demande la liste des cartes
 *  quand la tuile arrive à l'écran, et on montre trois cartes qui ont une image. */
function FromCards({ set, fallback }: { set: SetInfo; fallback: React.ReactNode }) {
  const [pics, setPics] = useState<string[] | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!ref.current) return
    let live = true
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      pokeJson<{ cards: { image?: string }[] }>(`/sets/${encodeURIComponent(set.id)}`, 168)
        .then(async d => d.cards.some(c => c.image) ? d : cachedJson<{ cards: { image?: string }[] }>(`${tcgdexAt('en')}/sets/${encodeURIComponent(set.id)}`, 168))
        .then(d => {
          const withImg = d.cards.filter(c => c.image)
          const pick = withImg.slice(0, 3)
          if (live) setPics(pick.map(c => `${c.image}/low.webp`))
        })
        .catch(() => live && setPics([]))
    }, { rootMargin: '200px' })
    io.observe(ref.current)
    return () => { live = false; io.disconnect() }
  }, [set.id])
  if (pics && pics.length > 0) return (
    <span className="pf">
      {pics.map(u => <img key={u} src={u} alt="" loading="lazy" />)}
      {set.logo && <img className="pf-logo" src={set.logo} alt="" loading="lazy" onError={e => logoError(e)} />}
    </span>
  )
  return <span ref={ref} style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%' }}>{fallback}</span>
}
