import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { gameColor } from '../lib/games'
import { setArt, setArtNow } from '../lib/setArt'
import { logoError } from '../lib/logo'
import { splitCode } from '../lib/setMark'
import { frSets, isFr, setToFr } from '../lib/frNames'
import type { GameId, SetInfo } from '../lib/types'

/** Ce qui identifie une extension d'un coup d'œil : son vrai logo ; sinon une marque avec ce qui la distingue ; sinon son code
 *  (ou son nom) sur l'illustration de l'extension ; sans illustration, sur une plaque à la couleur du jeu. Jamais une carte, jamais le même logo sur toutes les tuiles. */
export function SetLogo({ game, set, name }: { game: GameId; set: SetInfo; name?: string }) {
  const [bad, setBad] = useState<string | null>(null)
  // Sans logo : l'illustration de l'extension, cherchée quand la tuile approche de l'écran
  const bare = !(set.logo && bad !== set.logo) && !(set.badge && bad !== set.badge.img)
  const [art, setArtUrl] = useState(() => (bare ? setArtNow(game, set) : null)), ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!bare || art || !ref.current) return
    let live = true
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); setArt(game, set).then(a => { if (live) setArtUrl(a) }) } }, { rootMargin: '300px' })
    io.observe(ref.current)
    return () => { live = false; io.disconnect() }
  }, [bare, game, set.id])
  if (set.logo && bad !== set.logo) return <img className={game === 'magic' ? 'inv-dark sl-sym' : undefined} src={set.logo} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={e => logoError(e, () => setBad(set.logo!))} />
  if (set.badge && bad !== set.badge.img) return <span className="sl-badge"><img src={set.badge.img} alt="" loading="lazy" draggable={false} onError={() => setBad(set.badge!.img)} />{set.badge.text && <b>{set.badge.text}</b>}</span>
  // Pas de logo : une plaque à la couleur du jeu, le code en grand ; sans code, le nom et l'année (deux séries promo peuvent porter le même nom)
  const s = splitCode(name ?? set.name, set.code)
  const big = s.code ?? s.name
  const year = set.date?.slice(0, 4)
  const cls = 'sl-plate' + (s.code ? (s.code.length > 5 ? ' long' : '') : ' is-name' + (s.name.length > 26 ? ' long' : ''))
  return (
    <span ref={ref} className={cls + (art ? art.whole ? ' art whole' : art.card ? ` art card a-${game}` : ' art' : '')} style={{ '--gc': gameColor(game) } as CSSProperties} aria-hidden>
      {art && <img src={art.src} alt="" loading="lazy" decoding="async" draggable={false} referrerPolicy="no-referrer" onError={() => setArtUrl(null)} />}
      <b>{big}</b>
      {!s.code && year && /^\d{4}$/.test(year) && <small>{year}</small>}
    </span>
  )
}

/** Le nom à afficher sous le logo, sans son code quand il est déjà écrit en grand. */
export function setLabel(set: SetInfo, fr: (n: string) => string) { return fr(set.logo ? set.name : splitCode(set.name, set.code).name) }

/** Les noms français des extensions d'un jeu (Pokémon les a déjà dans la langue choisie). */
export function useSetNames(game: GameId): (n: string) => string {
  const [m, setM] = useState<Map<string, string> | null>(null)
  const on = isFr() && !['pokemon', 'pokemonjp', 'pokemonzh'].includes(game)
  useEffect(() => {
    if (!on) return
    let live = true
    setM(null)
    frSets(game).catch(() => new Map<string, string>()).then(x => { if (live) setM(x) })
    return () => { live = false }
  }, [game, on])
  return n => (on ? setToFr(n, m ?? new Map()) : n)
}
