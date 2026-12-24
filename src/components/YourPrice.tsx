import { useState } from 'react'
import { loc, t as tr } from '../lib/i18n'
import type { Cond } from '../lib/copies'
import { hasLangPrice, LANG_AT, PRICED_LANGS } from '../lib/langPrice'
import { copyValue, fmt, langFor } from '../lib/store'
import type { Card, Price } from '../lib/types'
import { CONDS } from './CopiesBox'
import { CARD_LANGS } from './Lang'

/** Le prix selon la langue et l'état : on choisit la langue et l'état, le prix suit. */
export function YourPrice({ card, price, v = 'normal', lang: mine, cond: worn }: { card: Card; price: Price; v?: string; lang?: string; cond?: Cond }) {
  const langs = hasLangPrice(card) ? CARD_LANGS.filter(l => PRICED_LANGS.includes(l.code) && (!card.langs?.length || card.langs.includes(l.code))) : []
  const first = mine ?? langFor(card)
  const [lang, setLang] = useState(langs.some(l => l.code === first) ? first : langs[0]?.code)
  const [cond, setCond] = useState<Cond>(worn ?? 'NM')
  const eur = copyValue(price, { v, lang, cond }, card)
  if (eur == null || price.thin) return null
  const title = langs.length > 1 ? tr('Selon la langue et l’état') : tr('Selon l’état')
  const at = new Date(LANG_AT + '-01T12:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' })
  return (
    <section className="yp" aria-label={title}>
      <div className="yp-top"><h2>{title}</h2><b className="num" aria-live="polite">≈ {fmt(eur)}</b></div>
      <div className="yp-row">
        {langs.length > 1 && <select className="field" value={lang} onChange={e => setLang(e.target.value)} aria-label={tr('Langue de la carte')}>
          {langs.map(l => <option key={l.code} value={l.code}>{tr(l.name)}</option>)}
        </select>}
        <select className="field" value={cond} onChange={e => setCond(e.target.value as Cond)} aria-label={tr('État')}>
          {CONDS.map(([k, name]) => <option key={k} value={k}>{tr(name)}</option>)}
        </select>
      </div>
      <p className="muted tiny">
        {tr('Estimation, d’après les écarts de prix habituels.')}
        {langs.length > 1 && price.lg && <> {tr('Écart entre les langues :')} <a className="link" href={`https://manakodex.com/fr/guides/barometre-prix-pokemon/${LANG_AT}`} target="_blank" rel="noreferrer">Manakodex</a>, {at}.</>}
      </p>
    </section>
  )
}
