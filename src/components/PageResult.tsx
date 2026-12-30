import { useEffect, useState } from 'react'
import { priceFor } from '../lib/games'
import { askCards } from '../lib/nameSearch'
import { t as tr } from '../lib/i18n'
import type { PageCard } from '../lib/identify'
import type { ScanRead } from '../lib/scanTypes'
import { editScan, fmt, logScans, restoreCards, toEur, useCollection } from '../lib/store'
import { toast } from '../lib/toast'
import type { Card, Price } from '../lib/types'
import { CardFace } from './CardFace'
import { ICheck } from './Icons'
import { langOf } from './Lang'
import { keepCard } from './Scans'

/** La langue lue sur la carte, si elle existe dans cette langue. */
export const langRead = (c: Card, read: ScanRead | null) => (langOf(read?.lang) && (!c.langs?.length || c.langs.includes(read!.lang!)) ? read!.lang : undefined)

/** Un morceau de la photo : la carte telle qu'elle est dans le classeur. */
function Crop({ shot, box }: { shot: string; box: NonNullable<PageCard['box']> }) {
  return <span className="pg-crop"><img src={shot} alt="" style={{ width: `${100 / box.w}%`, height: `${100 / box.h}%`, left: `${-100 * box.x / box.w}%`, top: `${-100 * box.y / box.h}%` }} /></span>
}

/** Le résultat d'une page de classeur : les cartes reconnues, à leur place. On corrige celles qui ne vont pas, puis on ajoute tout. */
export function PageResult({ cards, logs, shot, game, onKept, onNext }: { cards: PageCard[]; logs: (string | undefined)[]; shot: string; game: string; onKept: (n: number) => void; onNext: () => void }) {
  const col = useCollection()
  // Seules les cartes sûres sont cochées d'avance : une mauvaise carte dans la collection se voit trop tard
  const [rows, setRows] = useState<{ card: Card | null; on: boolean }[]>(() => cards.map(c => ({ card: c.sure ?? c.top[0] ?? null, on: !!c.sure })))
  const [open, setOpen] = useState<number | null>(null)
  const [prices, setPrices] = useState<Record<string, Price | null>>({})

  const keys = [...new Set(rows.flatMap(r => (r.card ? [r.card.key] : [])))].join('|')
  useEffect(() => {
    let alive = true
    for (const c of new Map(rows.flatMap(r => (r.card && !(r.card.key in prices) ? [[r.card.key, r.card] as const] : []))).values())
      priceFor(c).catch(() => null).then(p => { if (!alive) return; setPrices(x => ({ ...x, [c.key]: p ?? null })); rows.forEach((r, i) => { if (r.card?.key === c.key) editScan(logs[i], { price: p ?? null }) }) })
    return () => { alive = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys])

  const set = (i: number, r: { card?: Card | null; on: boolean }) => setRows(x => x.map((y, k) => (k === i ? { ...y, ...r } : y)))
  const picked = rows.flatMap((r, i) => (r.on && r.card ? [{ card: r.card, read: cards[i].read, log: logs[i] }] : []))
  const total = picked.reduce((n, x) => n + (toEur(prices[x.card.key]) ?? 0), 0)
  const check = rows.filter((r, i) => !r.on && !cards[i].sure).length

  const addAll = () => {
    const before = Object.fromEntries(picked.map(x => [x.card.key, col.owned[x.card.key]]))
    for (const x of picked) keepCard(x.card, prices[x.card.key], langRead(x.card, x.read))
    for (const x of picked) if (x.log) editScan(x.log, { card: x.card, price: prices[x.card.key], done: 'owned' })
    const made = logScans(picked.filter(x => !x.log).map(x => ({ card: x.card, price: prices[x.card.key], done: 'owned' as const })))
    const ids = [...made, ...picked.flatMap(x => (x.log ? [x.log] : []))]
    onKept(picked.length)
    navigator.vibrate?.(25)
    toast(picked.length > 1 ? tr('{n} cartes ajoutées', { n: picked.length }) : tr('{c} ajoutée', { c: picked[0].card.name }), { img: picked[0].card.image, action: { label: tr('Annuler'), run: () => { restoreCards(before); ids.forEach(id => editScan(id, { done: undefined })); onKept(-picked.length) } } })
    onNext()
  }

  if (open != null) {
    return <Fix item={cards[open]} current={rows[open].on ? rows[open].card : null} shot={shot} game={game} index={open}
      onPick={c => { set(open, { card: c, on: true }); setOpen(null) }}
      onSkip={() => { set(open, { on: false }); setOpen(null) }}
      onBack={() => setOpen(null)} />
  }

  return (
    <div className="scn-sheet pg">
      <div>
        <h2 className="scn-sealed-title">{cards.length > 1 ? tr('{n} cartes sur la page', { n: cards.length }) : tr('1 carte sur la page')}</h2>
        <p className="small muted" style={{ margin: '4px 0 0' }}>{check === 1 ? tr('Il en reste une à vérifier : touche-la pour choisir la bonne.') : check ? tr('Je ne suis pas sûr de {n} : touche-les pour choisir la bonne.', { n: check }) : tr('Touche une carte pour la corriger ou la laisser de côté.')}</p>
      </div>
      <ul className="pg-grid">
        {cards.map((c, i) => {
          const r = rows[i], eur = r.card ? toEur(prices[r.card.key]) : null
          const have = r.card ? col.owned[r.card.key]?.qty ?? 0 : 0
          const state = r.on ? 'on' : c.sure ? 'off' : 'ask'
          const label = r.on ? r.card!.name : state === 'off' ? tr('Laissée de côté') : r.card ? tr('À vérifier') : tr('Pas trouvée')
          return (
            <li key={i}>
              <button type="button" className={'pg-slot ' + state} onClick={() => setOpen(i)} aria-label={tr('Carte {n} : {t}', { n: i + 1, t: r.on || !r.card ? label : `${r.card.name}, ${label}` })}>
                <span className="pg-face">{!r.on && c.box ? <Crop shot={shot} box={c.box} /> : r.card ? <CardFace card={r.card} /> : <span className="noimg">{c.read?.name ?? '?'}</span>}</span>
                {r.on && <i className="pg-ok" aria-hidden><ICheck /></i>}
                <b>{label}</b>
                <small>{r.on ? [`n° ${r.card!.number}`, eur != null ? fmt(eur) : null].filter(Boolean).join(', ') : state === 'off' ? r.card!.name : r.card ? tr('Touche pour choisir') : tr('Touche pour chercher')}</small>
                {r.on && have > 0 && <small>{tr('Tu en as déjà {n}', { n: have })}</small>}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="pg-foot">
        <button type="button" className="btn primary" onClick={addAll} disabled={!picked.length}>
          {picked.length > 1 ? tr('Tout ajouter ({n} cartes)', { n: picked.length }) : picked.length ? tr('Ajouter 1 carte') : tr('Aucune carte choisie')}{total > 0 ? `, ${fmt(total)}` : ''}
        </button>
        <button type="button" className="btn" onClick={onNext}>{tr('Reprendre')}</button>
      </div>
    </div>
  )
}

/** Corriger une carte de la page : la photo à côté des cartes possibles, et une recherche par nom. */
function Fix({ item, current, shot, game, index, onPick, onSkip, onBack }: {
  item: PageCard; current: Card | null; shot: string; game: string; index: number; onPick: (c: Card) => void; onSkip: () => void; onBack: () => void
}) {
  const [q, setQ] = useState(item.top.length ? '' : item.read?.name ?? item.read?.nameEn ?? '')
  const [res, setRes] = useState<{ q: string; list: Card[] } | null>(null)
  const want = q.trim()
  useEffect(() => {
    if (want.length < 2) return
    let alive = true
    const t = window.setTimeout(() => { askCards(game, want).catch(() => [] as Card[]).then(list => { if (alive) setRes({ q: want, list }) }) }, 350)
    return () => { alive = false; window.clearTimeout(t) }
  }, [want, game])
  const searching = want.length >= 2
  const list = searching ? (res?.q === want ? res.list : null) : item.top

  return (
    <div className="scn-sheet pg">
      <div className="pg-fix-top">
        {item.box && <span className="pg-fix-pic"><Crop shot={shot} box={item.box} /></span>}
        <div>
          <h2 className="scn-sealed-title">{tr('Carte {n}', { n: index + 1 })}</h2>
          <p className="small muted" style={{ margin: '4px 0 0' }}>
            {item.read ? tr('J’ai lu : {t}', { t: [item.read.name ?? item.read.nameEn, item.read.number && `n° ${item.read.number}`].filter(Boolean).join(', ') }) : tr('Je n’ai pas réussi à lire cette carte.')}
          </p>
        </div>
      </div>
      <input className="field" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Chercher par nom')} aria-label={tr('Chercher par nom')} />
      {list === null ? <p className="small muted" style={{ margin: 0 }}>{tr('Je cherche…')}</p>
        : list.length === 0 ? <p className="small muted" style={{ margin: 0 }}>{searching ? tr('Aucune carte trouvée. Essaie un autre nom.') : tr('Tape le nom de la carte pour la trouver.')}</p> : (
          <div className="pg-choices">
            {list.map(c => (
              <button key={c.key} type="button" className={'pg-choice' + (c.key === current?.key ? ' on' : '')} onClick={() => onPick(c)}>
                <span className="pg-face"><CardFace card={c} /></span>
                <b>{c.name}</b>
                <small>{[c.setName ?? c.setId.toUpperCase(), c.number && `n° ${c.number}`].filter(Boolean).join(', ')}</small>
              </button>
            ))}
          </div>
        )}
      <div className="pg-foot">
        <button type="button" className="btn" onClick={onBack}>{tr('Retour')}</button>
        <button type="button" className="btn primary" onClick={onSkip}>{tr('Laisser de côté')}</button>
      </div>
    </div>
  )
}
