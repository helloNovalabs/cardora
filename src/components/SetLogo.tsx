import { useEffect, useState, type CSSProperties } from 'react'
import { gameColor } from '../lib/games'
import { logoError } from '../lib/logo'
import { splitCode } from '../lib/setMark'
import { frSets, isFr, setToFr } from '../lib/frNames'
import type { GameId, SetInfo } from '../lib/types'

/** Ce qui identifie une extension d'un coup d'œil : son vrai logo ; sinon une marque avec ce qui la distingue ; sinon son code
 *  (ou son nom) écrit en grand. Jamais une carte, jamais un booster, jamais le même logo sur toutes les tuiles. */
export function SetLogo({ game, set, name }: { game: GameId; set: SetInfo; name?: string }) {
  const [bad, setBad] = useState<string | null>(null)
  if (set.logo && bad !== set.logo) return <img className={game === 'magic' ? 'inv-dark sl-sym' : undefined} src={set.logo} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={e => logoError(e, () => setBad(set.logo!))} />
  if (set.badge && bad !== set.badge.img) return <span className="sl-badge"><img src={set.badge.img} alt="" loading="lazy" draggable={false} onError={() => setBad(set.badge!.img)} />{set.badge.text && <b>{set.badge.text}</b>}</span>
  // Pas de logo : une plaque à la couleur du jeu, le code en grand ; sans code, le nom et l'année (deux séries promo peuvent porter le même nom)
  const s = splitCode(name ?? set.name, set.code)
  const big = s.code ?? s.name
  const year = set.date?.slice(0, 4)
  const cls = 'sl-plate' + (s.code ? (s.code.length > 5 ? ' long' : '') : ' is-name' + (s.name.length > 26 ? ' long' : ''))
  return (
    <span className={cls} style={{ '--gc': gameColor(game) } as CSSProperties} aria-hidden>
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
