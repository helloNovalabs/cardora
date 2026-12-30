import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { getAppLang, t as tr } from '../lib/i18n'
import { isFr } from '../lib/frNames'
import type { SetData } from '../lib/games'
import { kindOf, namer, type Item, type KindId } from '../lib/sealedSearch'
import { setSealed, type Boxed } from '../lib/setSealed'
import { fmt, guessKind, saveSealed, toEur, useCollection, type Sealed } from '../lib/store'
import { toast } from '../lib/toast'
import type { GameId } from '../lib/types'
import { usePhone } from '../lib/usePhone'
import { ICheck, IRight } from './Icons'
import { buyLinks, frFirst } from './Lang'
import { SealedInfo } from './SealedInfo'
import { VendorSheet } from './Vendors'

const KINDS: [KindId, string][] = [['coffret', 'Coffrets'], ['display', 'Displays'], ['booster', 'Boosters'], ['deck', 'Decks']]
const STEP = 60
type Tile = Item & Pick<Boxed, 'badge' | 'solo'>
/** « 2017-09-15 » : septembre 2017. */
const month = (d: string) => (d.length < 7 ? d : new Date(d.slice(0, 7) + '-15').toLocaleDateString(getAppLang(), { month: 'long', year: 'numeric' }))

/** Dans une collection : tous ses coffrets, displays, boosters et decks. Une rangée à faire glisser, ou tout d'un coup. */
export function SetSealed({ game, data }: { game: GameId; data: SetData }) {
  const mine = new Set((useCollection().sealed ?? []).map(x => x.id))
  const [items, setItems] = useState<Tile[]>([])
  const [all, setAll] = useState(false)
  const [kind, setKind] = useState<KindId | 'all'>('all')
  const [n, setN] = useState(STEP)
  const [open, setOpen] = useState<Tile | null>(null)
  const id = data.set.id
  useEffect(() => {
    let live = true
    setItems([]); setAll(false); setKind('all'); setN(STEP); setOpen(null)
    Promise.all([setSealed(game, data), namer(game, isFr())]).then(([l, nm]) => {
      if (live) setItems(l.map(({ x, set, own, badge, solo }) => {
        // Un coffret sorti dans une seule langue : son vrai nom, sans traduction
        if (solo) return { x, set, setName: '', name: own!, q: own!, kind: kindOf(own!), badge, solo }
        const i = nm.item(x, set)
        return { ...i, badge, name: isFr() && own ? own : i.name }
      }))
    }).catch(() => { /* pas de réseau : la page garde ses cartes */ })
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
  const asSealed = ({ x, name, setName, solo }: Tile): Sealed => {
    const v = toEur(x.price)
    return { id: `tcg-${x.id}`, game, kind: guessKind(x.name), name, setName: setName || data.set.name, logo: data.set.logo, qty: 1, buy: null, value: v != null ? Math.round(v * 100) / 100 : null, valueAt: v != null ? Date.now() : null, addedAt: Date.now(), image: x.image || undefined, src: solo ? undefined : x.src }
  }
  const add = (i: Tile) => { saveSealed(asSealed(i)); toast(tr('Ajouté à ton scellé'), { img: i.x.image || undefined }) }
  const pic = (i: Tile) => (i.x.image ? <img src={i.x.image} className={i.x.image.includes('pokemon.com') && !i.solo ? 'wide' : undefined} alt="" loading="lazy" draggable={false} /> : <span className="muted tiny">{tr('Pas de photo')}</span>)
  const soloLine = ({ solo, badge }: Tile) => [badge && tr(badge), solo?.date && tr('sorti en {d}', { d: month(solo.date) }), solo?.shop && tr('vendu chez {m}', { m: solo.shop }), solo?.card && tr('photo : la carte promo du coffret')].filter(Boolean).join(', ')
  const has = open && mine.has(`tcg-${open.x.id}`)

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
        {list.slice(0, n).map(i => {
          const v = toEur(i.x.price)
          return (
            <button key={i.x.id} type="button" className="sb-c" aria-haspopup="dialog" onClick={() => setOpen(i)}>
              <span className="sb-pic">{pic(i)}{mine.has(`tcg-${i.x.id}`) && <em title={tr('Dans mon scellé')}><ICheck /></em>}</span>
              {i.badge && <span className="sb-l">{tr(i.badge)}</span>}
              <span className="sb-n" title={i.name}>{i.name}</span>
              <span className="sb-p num">{v != null ? fmt(v) : <small>{tr(data.set.soon ? 'Pas encore de prix' : 'Pas de prix')}</small>}</span>
            </button>
          )
        })}
      </div>
      {list.length > n && <button className="btn" style={{ justifySelf: 'center' }} onClick={() => setN(x => x + STEP)}>{tr('Voir plus')}</button>}
      {open && createPortal(
        <VendorSheet title={open.name} sub={open.solo ? soloLine(open) : open.badge ? `${open.setName}, ${tr(open.badge)}` : open.setName} pic={pic(open)} onClose={() => setOpen(null)}
          price={toEur(open.x.price) != null && tr(open.x.price?.currency === 'EUR' ? '{v}, prix du marché' : '{v}, prix constaté aux États-Unis', { v: fmt(toEur(open.x.price)!) })}
          links={buyLinks(game, open.q, frFirst(game), '', open.solo ? undefined : open.x.id, { sealed: true, en: open.x.name.replace(/\s*\[.*?\]\s*/g, ' ').trim() })}
          action={<button className={'btn' + (has ? '' : ' primary')} disabled={!!has} onClick={() => add(open)}>{has ? tr('Dans mon scellé') : tr('Je l’ai')}</button>}
          more={<SealedInfo x={asSealed(open)} onClose={() => setOpen(null)} bare />} />, document.body)}
    </section>
  )
}
