import { useEffect, useState } from 'react'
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
  const s = splitCode(name ?? set.name, set.code)
  return s.code ? <span className={'sl-code' + (s.code.length > 5 ? ' long' : '')} aria-hidden>{s.code}</span> : <span className={'sl-name' + (s.name.length > 26 ? ' long' : '')} aria-hidden>{s.name}</span>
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
