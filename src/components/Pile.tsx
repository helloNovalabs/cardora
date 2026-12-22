import { useEffect, useState } from 'react'
import { t as tr, tn } from '../lib/i18n'
import { openCard } from '../lib/openLink'
import { isSealed, type LinkCard, type LinkItem } from '../lib/share'
import type { Card } from '../lib/types'
import { CardFace } from './CardFace'

/** Les cartes d'un côté d'un échange : au plus trois, lues une par une. `say` écrit combien il y en a. */
export function Pile({ items, say }: { items: LinkItem[]; say?: boolean }) {
  const [cards, setCards] = useState<Card[]>([])
  const first = items.filter((x): x is LinkCard => !isSealed(x)).slice(0, 3)
  useEffect(() => {
    let live = true
    Promise.all(first.map(openCard)).then(r => { if (live) setCards(r.flatMap(x => (x ? [x.card] : []))) }).catch(() => {})
    return () => { live = false }
  }, [])
  const n = items.reduce((a, x) => a + x.qty, 0)
  return <span className="gr-pile"><span>{first.map((l, i) => { const c = cards.find(c => c.id === l.id); return <i key={i} title={c?.name}>{c && <CardFace card={c} />}</i> })}</span>{say && <small>{n > 0 ? tn(n, 'Donne {n} carte', 'Donne {n} cartes') : tr('Ne donne rien')}</small>}</span>
}
