import { useEffect, useState } from 'react'
import { copiesOf } from '../lib/copies'
import { listSets } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { copyToRemove, heldBySlot, patternKey, patternPics, patternPrices, type MasterInfo } from '../lib/master'
import { addCard, defaultLang, fmt, removeCard, toEur, useCollection } from '../lib/store'
import { tcgSet } from '../lib/tcg'
import type { Card, Price } from '../lib/types'
import { versionLabel } from '../lib/versions'
import { CardFace } from './CardFace'
import { ICheck, IPlus } from './Icons'
import { groupFor } from './SetCover'

/* Une carte Pokémon existe souvent en plusieurs versions : Normale, Reverse, Reverse Pokéball, Reverse Masterball…
   Ici : la photo de chacune, et la rangée des versions sur la fiche d'une carte. */

export interface Patterns { prices: Record<string, Price>; pics: Record<string, string> }
export const NO_PATTERNS: Patterns = { prices: {}, pics: {} }
const wait = new Map<string, Promise<Patterns>>()
/** Les Reverse à motif d'une extension, avec leur photo et leur prix (TCGplayer), cherchés une seule fois. */
export function loadPatterns(setId: string): Promise<Patterns> {
  if (!wait.has(setId)) wait.set(setId, (async () => {
    const info = (await listSets('pokemon')).find(x => x.id === setId)
    const g = info && await groupFor('pokemon', info)
    if (!g) return NO_PATTERNS
    const r = await tcgSet('pokemon', 3, g)
    return { prices: patternPrices(r.cards, r.prices), pics: patternPics(r.cards) }
  })().catch(() => { wait.delete(setId); return NO_PATTERNS }))
  return wait.get(setId)!
}

/** La photo d'une version : la vraie quand elle existe (motif Pokéball…), sinon la carte avec son reflet Reverse. */
export function VersionPic({ card, v, pic }: { card: Card; v: string; pic?: string }) {
  const [bad, setBad] = useState(false)
  if (pic && !bad) return <img src={pic} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} />
  return <span className={'vp' + (v.startsWith('reverse') ? ' rev' : '')}><CardFace card={card} /></span>
}

/** Fiche d'une carte : toutes ses versions côte à côte. On touche une image pour la voir en grand, + pour l'ajouter. */
export function VersionStrip({ card, info, price, now, onPick }: { card: Card; info: MasterInfo; price: Price | null; now: string; onPick: (v: string, pic?: string) => void }) {
  const col = useCollection(), o = col.owned[card.key]
  const [pat, setPat] = useState<Patterns>(NO_PATTERNS)
  const motif = info.versions.some(v => v.startsWith('reverse-'))
  useEffect(() => { if (!motif) return; let live = true; loadPatterns(card.setId).then(p => { if (live) setPat(p) }); return () => { live = false } }, [motif, card.setId])
  if (info.versions.length < 2) return null
  const held = o ? heldBySlot(copiesOf(o, defaultLang(card.game)), info.versions) : {}
  return (
    <section className="cv">
      <h2>{tr('Les {n} versions de cette carte', { n: info.versions.length })}</h2>
      <ul className="cv-list">
        {info.versions.map(v => {
          const pic = pat.pics[patternKey(card, v)], p = toEur(info.prices[v] ?? pat.prices[patternKey(card, v)])
          const n = (held[v] ?? []).reduce((k, x) => k + x.qty, 0), name = tr(versionLabel(v))
          return (
            <li key={v} className={n ? 'have' : ''}>
              <button type="button" className="cv-pic" aria-pressed={now === v} aria-label={tr('Voir la version {v}', { v: name })} onClick={() => onPick(v, pic)}><VersionPic card={card} v={v} pic={pic} /></button>
              <b>{name}</b>
              <span className="cv-p">{p != null ? fmt(p) : tr('Pas de prix')}</span>
              <span className="cv-q">
                {n > 0 && <button type="button" onClick={() => { const c = copyToRemove(held[v]); if (c) removeCard(card.key, { v: c.v, lang: c.lang, cond: c.cond }) }} aria-label={tr('Un de moins') + ' : ' + name}>−</button>}
                {n > 0 && <i>{n > 1 ? n : <ICheck />}</i>}
                <button type="button" onClick={() => addCard(card, price, undefined, { v })} aria-label={tr('Ajouter un exemplaire') + ' : ' + name}><IPlus /></button>
              </span>
            </li>
          )
        })}
      </ul>
      {Object.keys(pat.pics).length > 0 && motif && <p className="muted tiny">{tr('Les photos des Reverse à motif montrent la carte anglaise : Cardora n’a pas de photo de la française.')}</p>}
    </section>
  )
}
