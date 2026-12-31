import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loc, t as tr } from '../lib/i18n'
import { frSets, isFr, setToFr } from '../lib/frNames'
import { cachedJson } from '../lib/cache'
import { fillPrices, listSets, loadSet, tcgdexAt } from '../lib/games'
import { inBox, isFrBlister } from '../lib/packs'
import { fmt, toEur, type Sealed } from '../lib/store'
import { pokeGroups } from '../lib/setSealed'
import { tcgSealed, tcgSealedPrice, tcgSets } from '../lib/tcg'
import type { Card, Price, SetInfo } from '../lib/types'
import { CardFace } from './CardFace'
import { buyLinks, frFirst } from './Lang'
import { SealedPic } from './Marks'
import { PriceHistory } from './PriceHistory'
import { PriceSource } from './PriceSource'
import { VendorButtons } from './Vendors'

type Hit = { c: Card; v: number }
type Top = { date?: string; list: Hit[] }
const hits = new Map<string, Promise<Top>>()
/** Les cartes les plus chères de l'extension. Dès qu'elle a des cartes au-delà de son numéro officiel (les plus recherchées), on ne regarde qu'elles : bien moins à télécharger. */
export const wanted = (cards: Card[], total: number) => { const l = cards.filter(c => total > 0 && Number(c.number) > total); return l.length >= 10 ? l : cards }
function topCards(set: SetInfo, game: Sealed['game']): Promise<Top> {
  const k = `${game}/${set.id}`
  if (!hits.has(k)) hits.set(k, (async () => {
    const d = await loadSet(game, set.id), list = wanted(d.cards, d.set.total), prices: Record<string, Price> = { ...d.prices }
    if (game === 'pokemon') await fillPrices(list, prices, () => {})
    return { date: d.set.date, list: list.flatMap(c => { const p = prices[c.key], v = p && !p.est && !p.thin ? toEur(p) : null; return v != null && c.image ? [{ c, v }] : [] }).sort((a, b) => b.v - a.v).slice(0, 3) }
  })().catch(() => { hits.delete(k); return { list: [] } }))
  return hits.get(k)!
}

/** L'extension du produit : son nom s'écrit parfois autrement (« SV: Prismatic Evolutions » chez TCGplayer, nom traduit en français). Deux candidates : aucune, plutôt que la mauvaise. */
export function findSet(list: SetInfo[], name: string | undefined, group?: string, toFr?: (n: string) => string): SetInfo | undefined {
  const exact = list.find(i => i.name === name) ?? list.find(i => !!group && i.id === group)
  if (exact || !name) return exact
  const bare = (n: string) => n.replace(/^[A-Z0-9]{2,6}: /, '').trim().toLowerCase(), want = bare(name)
  const near = list.filter(i => bare(i.name) === want || (!!toFr && bare(toFr(i.name)) === want))
  return near.length === 1 ? near[0] : undefined
}

/** Pokémon : l'extension qui correspond au groupe TCGplayer du produit, quelle que soit la langue des noms. */
async function pokeSetOf(list: SetInfo[], group: string) {
  const [groups, en] = await Promise.all([tcgSets(3), cachedJson<{ id: string; name: string }[]>(`${tcgdexAt('en')}/sets`, 168)])
  const names = new Map(en.map(e => [e.id, e.name])), hit = list.filter(s => pokeGroups(s.id, names.get(s.id), groups).includes(group))
  return hit.length === 1 ? hit[0] : undefined
}

/** Tout ce qu'on sait d'un produit fermé : son prix suivi, son extension, les cartes recherchées. `known` : l'extension, quand la page la connaît déjà. */
export function useSealed(x: Sealed, known?: SetInfo) {
  const [price, setPrice] = useState<Price | null>(null)
  const [set, setSet] = useState<SetInfo | null>(null)
  const [top, setTop] = useState<Hit[] | undefined>()
  const [en, setEn] = useState<string>()
  useEffect(() => {
    let live = true
    const [cat, group] = (x.src ?? '').split('/')
    if (x.src) {
      tcgSealedPrice(x.src).then(p => live && setPrice(p)).catch(() => {})
      tcgSealed(Number(cat), group).then(l => live && setEn(l.find(i => i.src === x.src)?.name)).catch(() => {})
    }
    if (known) {
      setSet(known)
      topCards(known, x.game).then(t => live && setTop(t.list))
      return () => { live = false }
    }
    listSets(x.game).then(async l => {
      const fr = isFr() && x.game !== 'pokemon' ? await frSets(x.game).catch(() => null) : null
      const s = findSet(l, x.setName, group, fr ? n => setToFr(n, fr) : undefined) ?? (x.game === 'pokemon' && group ? await pokeSetOf(l, group).catch(() => undefined) : undefined)
      if (!live) return
      setSet(s ?? null)
      const t: Top = s ? await topCards(s, x.game) : { list: [] }
      if (!live) return
      setTop(t.list)
      if (s && !s.date && t.date) setSet({ ...s, date: t.date })
    }).catch(() => live && setTop([]))
    return () => { live = false }
  }, [x.src, x.game, x.setName, known])
  return { price, set, top, en }
}

/** Sous le prix d'un produit scellé : d'où il vient, comment il bouge, ce qu'il y a dedans et où l'acheter. Rien n'est affiché sans vraie donnée. */
export function SealedInfo({ x, onClose, bare }: { x: Sealed; onClose: () => void; /** Sans le bouton « Où l'acheter » : les vendeurs sont déjà en dessous */ bare?: boolean }) {
  const { price, set, top, en } = useSealed(x)
  const ours = isFrBlister(x), inside = inBox(x.name)
  const day = set?.date ? new Date(set.date.slice(0, 10) + 'T12:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  const facts = ([
    [tr('Moyenne 7 jours'), price?.avg7 != null && !price.thin ? fmt(price.avg7, price.currency) : ''],
    [tr('Moyenne 30 jours'), price?.avg30 != null && !price.thin ? fmt(price.avg30, price.currency) : ''],
    [tr('Annonce la moins chère'), !ours && price?.low != null ? fmt(price.low, price.currency) : ''],
    [tr('Contenu'), ours ? tr('1 booster, sans carte promo') : inside === 1 ? tr('1 booster') : inside ? tr('{n} boosters', { n: inside }) : ''],
    [tr('Sortie'), day],
    [tr('Cartes de l’extension'), set?.total ? String(Math.max(set.total, set.last ?? 0)) : ''],
  ] as [string, string][]).filter(f => f[1])

  return (
    <div className="si">
      {price?.value != null && (ours ? <p className="muted tiny price-src">{tr('Blister français, sans carte promo. Estimé d’après le booster emballé en Europe.')}</p> : <PriceSource price={price} />)}
      {price?.thin && <p className="small unsure">{tr('Trop peu de ventes. La seule connue : {p}.', { p: fmt(price.value, price.currency) })}</p>}
      {price?.shaky && !price.thin && <p className="small unsure">{tr('Prix instable : les dernières ventes sont très différentes les unes des autres.')}</p>}
      {x.src && price && <div><PriceHistory cardKey={`sealed:${x.src}`} price={price} tracked sealed /></div>}
      {facts.length > 0 && <dl className="cp-facts">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>}
      <TopCards game={x.game} set={set} top={top} onClose={onClose} />
      {!bare && <VendorButtons title={x.name} sub={x.setName} pic={<SealedPic x={x} size={90} />} links={buyLinks(x.game, x.name, frFirst(x.game), '', x.src?.split('/')[2], { sealed: true, en: ours && en ? en.replace(/\s*(sleeved )?booster( pack)?$/i, ' blister') : en?.replace(/\s*\[.*?\]\s*/g, ' ').trim() })} />}
    </div>
  )
}

/** Les trois cartes les plus chères de l'extension, et le lien vers elle. */
export function TopCards({ game, set, top, onClose }: { game: Sealed['game']; set: SetInfo | null; top?: Hit[]; onClose?: () => void }) {
  if (!set || (top && !top.length)) return null
  return (
    <section className="si-top">
      <h3>{tr('Cartes recherchées de cette extension')}</h3>
      <ul className="fc-cards">
        {(top ?? [null, null, null]).map((h, i) => (
          <li key={h?.c.key ?? i}>{h ? (
            <Link to={`/carte/${h.c.game}/${encodeURIComponent(h.c.setId)}/${encodeURIComponent(h.c.id)}`} onClick={onClose}><CardFace card={h.c} /><b>{h.c.name}</b><span className="num">{fmt(h.v)}</span></Link>
          ) : <span className="skel si-sk" />}</li>
        ))}
      </ul>
      <Link className="fc-alt" to={`/jeux/${game}/${encodeURIComponent(set.id)}`} onClick={onClose}>{tr('Voir toute l’extension')}</Link>
    </section>
  )
}
