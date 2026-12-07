import type { SyntheticEvent } from 'react'

/** Logo d'extension introuvable : on essaie une fois la version anglaise (Pokémon), puis on prévient l'appelant. */
export function logoError(e: SyntheticEvent<HTMLImageElement>, giveUp?: () => void) {
  const img = e.currentTarget
  const en = img.src.replace('assets.tcgdex.net/fr/', 'assets.tcgdex.net/en/')
  if (en !== img.src && !img.dataset.tried) { img.dataset.tried = '1'; img.src = en; return }
  if (giveUp) giveUp(); else img.style.visibility = 'hidden'
}
