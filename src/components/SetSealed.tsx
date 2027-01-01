import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import type { SetData } from '../lib/games'
import { catOf } from '../lib/products'
import type { KindId } from '../lib/sealedSearch'
import { setShelf, unitUrl, type Unit } from '../lib/sealedUnits'
import { useCollection } from '../lib/store'
import type { GameId } from '../lib/types'
import { usePhone } from '../lib/usePhone'
import { ICheck, IRight } from './Icons'
import { PackArt } from './PackArt'
import '../product.css'

const KINDS: [KindId, string][] = [['coffret', 'Coffrets'], ['display', 'Displays'], ['booster', 'Boosters'], ['deck', 'Decks']]
const STEP = 60

/** Dans une collection : ses coffrets, displays, boosters et decks, un exemplaire de chaque (ni lots, ni cartons). Le prix est sur la fiche, pas ici. Une rangée à faire glisser, ou tout d'un coup. Toucher ouvre sa fiche. */
export function SetSealed({ game, data }: { game: GameId; data: SetData }) {
  const mine = new Set((useCollection().sealed ?? []).map(x => x.id))
  const [items, setItems] = useState<Unit[]>([])
  const [all, setAll] = useState(false)
  const [kind, setKind] = useState<KindId | 'all'>('all')
  const [n, setN] = useState(STEP)
  const id = data.set.id
  useEffect(() => {
    let live = true
    setItems([]); setAll(false); setKind('all'); setN(STEP)
    setShelf(game, data).then(l => { if (live) setItems(l) }).catch(() => { /* pas de réseau : la page garde ses cartes */ })
    return () => { live = false }
    // Une fois par extension : les noms français des cartes changent `data`, pas ses produits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, id])
  const phone = usePhone()
  if (!items.length) return null
  // Au téléphone, les cartes d'abord : une ligne avec trois photos, qui ouvre tous les produits
  if (phone && !all && items.length > 3 && !data.set.soon && data.cards.length > 0) return (
    <button type="button" className="sb-row" aria-expanded={false} onClick={() => setAll(true)}>
      <span className="sb-three" aria-hidden>{items.filter(i => i.x.image).slice(0, 3).map(i => <img key={i.x.id} src={i.x.image} alt="" loading="lazy" />)}</span>
      <b>{tr('Coffrets et boosters')}</b><span className="muted num">{items.length}</span><IRight />
    </button>
  )

  const kinds = KINDS.filter(([k]) => items.some(i => i.kind === k))
  const list = all && kind !== 'all' ? items.filter(i => i.kind === kind) : items
  const got = (i: Unit) => i.opts.some(o => mine.has(`tcg-${o.x.id}`))

  return (
    <section className="stack set-box" style={{ gap: 10 }}>
      <div className="sec-h">
        <h2>{tr('Coffrets et boosters')}</h2>
        {items.length > 3 && <button className="link small" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? tr('Réduire') : `${tr('Tout voir')} (${items.length})`}</button>}
      </div>
      {all && kinds.length > 1 && (
        <div className="chips" role="group" aria-label={tr('Type de produit')}>
          {([['all', 'Tout'], ...kinds] as [KindId | 'all', string][]).map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={kind === k} onClick={() => { setKind(k); setN(STEP) }}>{tr(l)}</button>)}
        </div>
      )}
      <div className={all ? 'sb-grid' : 'rail'}>
        {list.slice(0, n).map(i => (
          <Link key={i.x.id} to={unitUrl(game, id, i.x.id)} className="sb-c">
            <span className="sb-pic">{i.x.image ? <img src={i.x.image} className={i.x.image.includes('pokemon.com') && !i.solo ? 'wide' : undefined} alt="" loading="lazy" draggable={false} /> : <PackArt game={game} cat={catOf(i.x.name)} name={i.title} />}{got(i) && <em title={tr('Dans mon scellé')}><ICheck /></em>}</span>
            {i.badge && <span className="sb-l">{tr(i.badge)}</span>}
            <span className="sb-n" title={i.title}>{i.title}</span>
          </Link>
        ))}
      </div>
      {list.length > n && <button className="btn" style={{ justifySelf: 'center' }} onClick={() => setN(x => x + STEP)}>{tr('Voir plus')}</button>}
    </section>
  )
}
