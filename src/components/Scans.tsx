import { useState } from 'react'
import { Link } from 'react-router-dom'
import { priceFor } from '../lib/games'
import { t as tr, tn } from '../lib/i18n'
import { addCard, addSealedItem, dropScans, editScan, fmt, toEur, toggleWish, getState, updatePrices, useCollection, type ScanLog, addGraded, type Grade } from '../lib/store'
import { toast } from '../lib/toast'
import type { Card, Price } from '../lib/types'
import { CardFace } from './CardFace'
import { ICheck } from './Icons'

/** Range une carte scannée tout de suite ; son prix arrive après s'il n'est pas encore là. */
export function keepCard(card: Card, price: Price | null | undefined, lang?: string, grade?: Grade | null, v?: string) {
  if (grade) { if (!addGraded(card, price ?? null, grade, { lang })) toast(tr('Tu l’as déjà avec une meilleure note : la fiche garde la meilleure.')) }
  else addCard(card, price ?? null, undefined, { scanned: true, lang, v })
  if (price === undefined) priceFor(card).then(p => { if (p) updatePrices({ [card.key]: p }) }).catch(() => {})
}
export function keepWish(card: Card, price: Price | null | undefined) { if (!getState().wish?.[card.key]) toggleWish(card, price ?? null) }

const keep = (x: ScanLog) => {
  if (x.card) { keepCard(x.card, x.price, x.lang, x.grade, x.v); editScan(x.id, { done: 'owned' }) }
  else if (x.item) { addSealedItem(x.item, x.price, 1, null); editScan(x.id, { done: 'sealed' }) }
}

/** Mes derniers scans : ce qui attend encore d'abord, puis ce qui est rangé, au même prix que dans la collection. */
export function Scans() {
  const col = useCollection(), all = col.scans ?? []
  const [more, setMore] = useState(false)
  if (!all.length) return null
  const wait = all.filter(x => !x.done), sorted = [...wait, ...all.filter(x => x.done)], shown = more ? sorted : sorted.slice(0, 5)
  return (
    <section className="msc" id="scans">
      <div className="gr-h"><h2>{tr('Mes scans')}</h2>{wait.length > 1 && <button type="button" className="btn sm" onClick={() => { wait.forEach(keep); toast(tr('{n} scans enregistrés', { n: wait.length })) }}>{tr('Tout enregistrer ({n})', { n: wait.length })}</button>}</div>
      <p className="muted small">{wait.length ? tn(wait.length, '{n} scan attend d’être enregistré.', '{n} scans attendent d’être enregistrés.') : tr('Tout est enregistré.')}</p>
      <ul className="msc-list">{shown.map(x => {
        const eur = toEur((x.card && col.owned[x.card.key]?.price) ?? x.price), name = x.card?.name ?? x.item!.name
        const to = x.card ? `/carte/${x.card.game}/${encodeURIComponent(x.card.setId)}/${encodeURIComponent(x.card.id)}` : '/investir/scelle'
        return (
          <li key={x.id}>
            <span className={'msc-pic' + (x.item ? ' box' : '')}>{x.card ? <CardFace card={x.card} /> : x.item?.image ? <img src={x.item.image} alt="" loading="lazy" /> : null}</span>
            <span className="msc-tx"><b>{name}</b><small>{(x.card ? [x.card.setName, x.card.number && `n° ${x.card.number}`] : [x.item?.setName]).filter(Boolean).join(', ')}</small>{eur != null && <small className="num">{fmt(eur)}</small>}</span>
            <span className="msc-act">
              {x.done ? <Link to={x.done === 'wish' ? '/envies' : to} className="msc-ok"><ICheck /><span>{x.done === 'owned' ? tr('Dans mes cartes') : x.done === 'wish' ? tr('Dans mes envies') : tr('Dans mon scellé')}</span></Link>
                : <button type="button" className="btn sm primary" onClick={() => { keep(x); toast(tr('{c} : enregistré', { c: name }), { img: x.card?.image ?? x.item?.image }) }}>{tr('Enregistrer')}</button>}
              <button type="button" className="msc-x" aria-label={tr('Enlever {c} de mes scans', { c: name })} onClick={() => dropScans([x.id])}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </span>
          </li>)
      })}</ul>
      {all.length > 5 && <button type="button" className="link" onClick={() => setMore(m => !m)}>{more ? tr('Voir moins') : tr('Voir mes {n} scans', { n: all.length })}</button>}
    </section>
  )
}
