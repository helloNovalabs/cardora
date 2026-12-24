import { useState } from 'react'
import { copiesOf, type Cond, type Copy } from '../lib/copies'
import { t as tr } from '../lib/i18n'
import { addCard, copyValue, fmt, defaultLang, langFor, removeCard, type Owned } from '../lib/store'
import type { Card, Price } from '../lib/types'
import { slotOf } from '../lib/master'
import { versionLabel } from '../lib/versions'
import { LangPicker, LangTag, langOf } from './Lang'
import { IScan } from './Icons'

/** Les états d'une carte, du meilleur au moins bon. */
export const CONDS: [Cond, string][] = [['NM', 'Neuf'], ['EX', 'Excellent'], ['GD', 'Bon'], ['LP', 'Légèrement joué'], ['PL', 'Joué'], ['PO', 'Abîmé']]
const condName = (c?: Cond) => CONDS.find(x => x[0] === c)?.[1]
const MAIN_LANGS = ['fr', 'en', 'ja']

/** Onglet « Ma carte » : chaque exemplaire (version, langue, état) avec + et −, et l'ajout d'un exemplaire précis. */
export function CopiesBox({ card, o, price, versions }: { card: Card; o: Owned; price: Price | null; versions: string[] }) {
  const list = copiesOf(o, defaultLang(card.game))
  const [open, setOpen] = useState(false)
  const [v, setV] = useState(versions[0] ?? 'normal')
  // Carte sortie seulement dans certaines langues : on ne propose que celles-là
  const only = card.langs ?? o.card.langs
  const [lang, setLang] = useState(only && !only.includes(o.lang ?? '') ? only[0] : o.lang ?? langFor(card))
  const [cond, setCond] = useState<Cond | undefined>(undefined)
  const which = (c: Copy) => ({ v: c.v, lang: c.lang, cond: c.cond })

  return (
    <section className="box stack copies" style={{ gap: 12 }}>
      <h2 style={{ fontSize: 20 }}>{tr('Mes exemplaires')}</h2>
      <ul className="copies-list">
        {list.map(c => (
          <li key={`${c.v}|${c.lang}|${c.cond ?? ''}`}>
            <span className="copies-what">
              <b>{tr(versionLabel(versions.length === 1 && slotOf(c.v, versions) ? 'solo' : c.v))}</b>
              <LangTag code={c.lang} small />
              {c.cond && <span className="muted small">{tr(condName(c.cond) ?? c.cond)}</span>}
              {(c.scanned ?? 0) > 0 && <span className="scan-badge" title={tr('Ajoutée en scannant la carte')}><IScan /><span>{c.scanned! < c.qty ? tr('{n} scannée(s)', { n: c.scanned! }) : tr('Scannée')}</span></span>}
            </span>
            {copyValue(price, c, card) != null && <b className="num copies-eur">{fmt(copyValue(price, c, card))}</b>}
            <span className="qty-mini">
              <button className="btn sm" onClick={() => { if (o.qty > 1 || confirm(tr('Retirer cette carte de ta collection ?'))) removeCard(card.key, which(c)) }} aria-label={tr('Un de moins')}>−</button>
              <b>{c.qty}</b>
              <button className="btn sm" onClick={() => addCard(card, price, undefined, which(c))} aria-label={tr('Un de plus')}>+</button>
            </span>
          </li>
        ))}
      </ul>
      {list.some(c => c.cond && c.cond !== 'NM') && <p className="muted tiny">{tr('Le prix d’une carte abîmée est une estimation, d’après son état.')}</p>}

      {!open ? (
        <button className="btn" onClick={() => setOpen(true)}>{tr('Ajouter un exemplaire')}</button>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {versions.length > 1 && <><span className="kicker">{tr('Version')}</span>
          <div className="chips wrap" role="group" aria-label={tr('Version')}>
            {versions.map(x => <button key={x} className="chip-btn" aria-pressed={v === x} onClick={() => setV(x)}>{tr(versionLabel(x))}</button>)}
          </div></>}
          <span className="kicker">{tr('Langue')}</span>
          <div className="chips wrap" role="group" aria-label={tr('Langue')}>
            {(only ?? MAIN_LANGS).map(l => <button key={l} className="chip-btn" aria-pressed={lang === l} onClick={() => setLang(l)}><LangTag code={l} /></button>)}
            {only ? <span className="muted small">{tr('Cette carte n’est sortie qu’en {l}', { l: only.map(l => tr(langOf(l)?.name ?? l).toLowerCase()).join(', ') })}</span>
              : <LangPicker value={MAIN_LANGS.includes(lang) ? undefined : lang} onChange={l => l && setLang(l)} label="Autre langue" />}
          </div>
          <span className="kicker">{tr('État (facultatif)')}</span>
          <div className="chips wrap" role="group" aria-label={tr('État')}>
            {CONDS.map(([k, name]) => <button key={k} className="chip-btn" aria-pressed={cond === k} onClick={() => setCond(cond === k ? undefined : k)}>{tr(name)}</button>)}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary" onClick={() => { addCard(card, price, undefined, { v, lang, cond }); setOpen(false) }}>{tr('Ajouter')}</button>
            <button className="btn ghost" onClick={() => setOpen(false)}>{tr('Fermer')}</button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Petites étiquettes des versions autres que Normale (liste de cartes) ; `slot` = une seule marque « R » pour le classeur. */
export function VersionTags({ o, slot }: { o?: Owned | null; slot?: boolean }) {
  if (!o?.copies) return null
  const vs = [...new Set(o.copies.filter(c => c.v !== 'normal' && !(slot && c.v === 'holo')).map(c => c.v))]
  if (vs.length === 0) return null
  if (slot) return <span className="ver-tag slot-ver" title={vs.map(v => tr(versionLabel(v))).join(', ')}>{vs.some(v => v.startsWith('reverse')) ? 'R' : '+'}</span>
  return <>{vs.map(v => <span key={v} className="ver-tag">{tr(versionLabel(v))}</span>)}</>
}
