import { useEffect, useState, type CSSProperties } from 'react'
import { copiesOf } from '../lib/copies'
import { reverseOf } from '../lib/reverse'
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

/** Foudre Noire et Flamme Blanche : le vrai motif de la feuille brillante, tiré des photos (scripts/motifs.py), pour les cartes dont personne n'a la photo. */
const MOTIF_SETS = /^sv10\.5[bw]$/, MOTIFS: Record<string, string> = { 'reverse-pokeball': 'pokeball', 'reverse-masterball': 'masterball' }
export const motifOf = (c: Pick<Card, 'game' | 'setId'>, v: string): string | undefined => (c.game === 'pokemon' && MOTIF_SETS.test(c.setId) ? MOTIFS[v] : undefined)

/** La photo d'une version : la vraie quand elle existe (motif Pokéball…), sinon la carte avec le reflet Reverse de son époque et de son type (`foil`). */
export function VersionPic({ card, v, pic, foil }: { card: Card; v: string; pic?: string; foil?: string }) {
  const [bad, setBad] = useState(false)
  if (pic && !bad) return <img src={pic} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} />
  const m = motifOf(card, v)
  if (m || !v.startsWith('reverse')) return <span className={'vp' + (m ? ' mot' : '')} style={m ? { '--mot': `url(/motifs/${m}.webp)` } as CSSProperties : undefined}><CardFace card={card} /></span>
  // Un motif à part (Copain Ball…) sans photo : le brillant seul, pas le dessin d'une autre Reverse
  const own = card.game === 'pokemon' && /^reverse(-energie)?$/.test(v), r = reverseOf(own ? card.setId : '', foil)
  return <span className={`vp rev ${r.look}`} style={{ '--clip': r.clip, '--mot': r.img ? `url(${r.img})` : 'none' } as CSSProperties}><CardFace card={card} />{r.logo && <img className="vp-logo" src={r.logo} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true }} />}</span>
}

/** Fiche d'une carte : toutes ses versions côte à côte. On touche une image pour la voir en grand, + pour l'ajouter. */
export function VersionStrip({ card, info, price, now, onPick }: { card: Card; info: MasterInfo; price: Price | null; now: string; onPick: (v: string, pic?: string) => void }) {
  const col = useCollection(), o = col.owned[card.key]
  const [pat, setPat] = useState<Patterns>(NO_PATTERNS)
  const special = info.versions.filter(v => v.startsWith('reverse-')), motif = special.length > 0
  const pics = special.map(v => pat.pics[patternKey(card, v)])
  useEffect(() => { if (!motif) return; let live = true; loadPatterns(card.setId).then(p => { if (live) setPat(p) }); return () => { live = false } }, [motif, card.setId])
  if (info.versions.length < 2) return null
  const us = special.filter(v => (info.prices[v] ?? pat.prices[patternKey(card, v)])?.currency === 'USD')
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
              <button type="button" className="cv-pic" aria-pressed={now === v} aria-label={tr('Voir la version {v}', { v: name })} onClick={() => onPick(v, pic)}><VersionPic card={card} v={v} pic={pic} foil={info.foil} /></button>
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
      {us.length > 0 && <p className="muted tiny">{tr('{v} : prix des États-Unis (TCGplayer), faute de prix européen fiable.', { v: us.map(v => tr(versionLabel(v))).join(', ') })}</p>}
      {pics.some(Boolean) && <p className="muted tiny">{tr('Les photos des Reverse à motif montrent la carte anglaise : Cardora n’a pas de photo de la française.')}</p>}
      {pics.some((x, i) => !x && motifOf(card, special[i])) && <p className="muted tiny">{tr('Sans photo de cette carte, Cardora pose le vrai motif sur l’image de la carte.')}</p>}
    </section>
  )
}
