import { canFr, cardsToFr, isFr } from './frNames'
import { loadCard } from './games'
import type { LinkCard } from './share'

/** Une carte écrite dans un lien : son nom, sa photo et son prix du jour, en français quand il existe. null si elle est introuvable. */
export async function openCard(l: LinkCard) {
  const got = await loadCard(l.game, l.set, l.id).catch(() => null)
  if (!got || !isFr() || !canFr(got.card)) return got
  const [fr] = await cardsToFr([got.card]).catch(() => [])
  return { ...got, card: fr ?? got.card }
}
