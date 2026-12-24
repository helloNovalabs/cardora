import { useEffect, useMemo, useState } from 'react'
import { useAlertRoom, useRights } from '../lib/plus'
import { Locked } from './Locked'
import { Link, useNavigate } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { priceFor } from '../lib/games'
import { defaultLang, fmt, getState, setEmailAlerts, setWishPrice, setWishTarget, toEur, toggleWish, unitValue, useCollection, wishHits, type State, livePrice } from '../lib/store'
import { useAccount } from '../lib/sync'
import type { Card, Price } from '../lib/types'
import { CardFace } from './CardFace'
import { toast } from '../lib/toast'
import { copiesOf } from '../lib/copies'
import { versionLabel } from '../lib/versions'

const url = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null }

/** Le cœur sur la fiche d'une carte, et le prix auquel on veut l'acheter. */
/** `compact` : le cœur seul (téléphone). */
export function WishBox({ card, price, compact }: { card: Card; price: Price | null; compact?: boolean }) {
  const col = useCollection()
  const w = col.wish?.[card.key]
  const [v, setV] = useState(w?.target != null ? String(w.target) : ''), room = useAlertRoom(), { alerts } = useRights()
  return (
    <div className={'wish-box' + (compact ? ' heart' : '')}>
      <button className={'wish-btn' + (w ? ' on' : '')} aria-pressed={!!w} aria-label={compact ? tr('Je la veux') : undefined} onClick={() => { toggleWish(card, price); toast(w ? tr('Retirée de tes envies') : tr('Ajoutée à tes envies'), { img: card.image }) }}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><path d="M12 20.5S3.5 15.4 3.5 9A4.7 4.7 0 0 1 12 6.4 4.7 4.7 0 0 1 20.5 9c0 6.4-8.5 11.5-8.5 11.5Z" /></svg>
        {!compact && (w ? tr('Dans mes envies') : tr('Je la veux'))}
      </button>
      {w && w.target == null && !room ? <Locked tier={alerts ? 'ultra' : 'plus'}>{alerts ? tr('Tu suis déjà {n} prix, le maximum de ta formule.', { n: alerts }) : tr('Être prévenu quand elle atteint ton prix est dans Plus.')}</Locked> : w && <label className="wish-target">{tr('Mon prix cible')}<input className="field" inputMode="decimal" placeholder="€" value={v} onChange={e => { setV(e.target.value); setWishTarget(card.key, toNum(e.target.value)) }} /></label>}
    </div>
  )
}

/** Les cartes voulues, et celles qui sont passées sous le prix cible. */
export function WishList() {
  const col = useCollection()
  const list = Object.values(col.wish ?? {}).sort((a, b) => b.addedAt - a.addedAt)
  useEffect(() => {
    for (const w of Object.values(getState().wish ?? {})) priceFor(w.card).then(p => { if (p) setWishPrice(w.card.key, p) }).catch(() => {})
  }, [])
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Mes envies')}</h2>{list.length > 0 && <span className="muted small">{list.length}</span>}</div>
      {list.length > 0 && <EmailAlerts />}
      {list.length === 0 ? <p className="muted small box">{tr('Touche « Je la veux » sur une carte et fixe ton prix cible : Cardora te montre ici quand elle passe en dessous.')}</p> : (
        <div className="rail">
          {list.map(w => {
            const p = livePrice(w.price), hit = w.target != null && p != null && p <= w.target
            return (
              <Link key={w.card.key} to={url(w.card)} className={'mini' + (hit ? ' wish-hit' : '')}>
                <div className="pic"><CardFace card={w.card} /></div>
                <span className="nm ellipsis">{w.card.name}</span>
                <span className="price-pill">{fmt(p)}</span>
                {hit ? <span className="tiny up">{tr('Prix atteint')}</span> : w.target != null ? <span className="tiny muted">{tr('Cible {v}', { v: fmt(w.target) })}</span> : null}
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}

const cell = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"` }
/** Télécharge toute la collection dans un fichier pour Excel ou Numbers. */
export function exportCsv(s: State) {
  const rows: unknown[][] = [['Type', 'Jeu', 'Nom', 'Extension', 'Numéro', 'Version', 'Langue', 'État', 'Quantité', 'Gradation', 'Prix payé (€)', 'Valeur (€)', 'Date d’achat']]
  const day = (t?: number | null) => (t ? new Date(t).toLocaleDateString('fr-FR') : '')
  // Une ligne par exemplaire différent (version, langue, état), pour que la langue et la version de chacun soient justes
  for (const o of Object.values(s.owned)) for (const c of copiesOf(o, defaultLang(o.card.game)))
    rows.push(['Carte', o.card.game, o.card.name, o.card.setName ?? o.card.setId, o.card.number, versionLabel(c.v), c.lang, c.cond ?? '', c.qty, o.grade ? `${o.grade.by} ${o.grade.g}` : '', o.buy ?? '', unitValue(o) ?? '', day(o.boughtAt)])
  for (const x of s.sealed ?? []) rows.push(['Scellé', x.game, x.name, x.setName ?? '', '', '', '', '', x.qty, '', x.buy ?? '', x.value ?? '', day(x.boughtAt)])
  const blob = new Blob(['﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'cardora-collection.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export function useRepartition(s: State) {
  return useMemo(() => {
    const m = new Map<string, number>()
    for (const o of Object.values(s.owned)) { const k = o.card.setName ?? o.card.setId; m.set(k, (m.get(k) ?? 0) + (unitValue(o) ?? 0) * o.qty) }
    const all = [...m.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    const total = all.reduce((n, [, v]) => n + v, 0)
    return all.slice(0, 5).map(([name, v]) => ({ name, v, pct: total ? (v / total) * 100 : 0 }))
  }, [s.owned])
}

/** « Me prévenir par e-mail » : il faut un compte (pour avoir l'adresse). Coupé tant que la personne ne l'a pas activé. */
export function EmailAlerts() {
  const col = useCollection()
  const acc = useAccount()
  const on = !!col.alerts?.email
  if (!acc.email) return <p className="tiny muted">{tr('Pour recevoir un e-mail quand une carte atteint ton prix,')} <Link to="/compte" className="link">{tr('connecte-toi')}</Link>.</p>
  return (
    <label className="alert-toggle">
      <input type="checkbox" checked={on} onChange={e => setEmailAlerts(e.target.checked)} />
      <span>
        <b className="small">{tr('Me prévenir par e-mail')}</b>
        <span className="tiny muted">{on ? tr('Un e-mail à {e} quand une envie passe sous ton prix cible, ou qu’une de tes cartes atteint ton prix de vente ou flambe (vérifié chaque matin).', { e: acc.email }) : tr('Un e-mail quand une envie passe sous ton prix cible, ou qu’une de tes cartes est bonne à vendre. Tu peux couper quand tu veux.')}</span>
      </span>
    </label>
  )
}

/** Bandeau de l'accueil : les envies qui ont atteint leur prix cible (prix revérifiés une fois par visite). */
export function WishAlert() {
  const col = useCollection()
  useEffect(() => {
    if (sessionStorage.getItem('cardora-wish-check')) return
    sessionStorage.setItem('cardora-wish-check', '1')
    for (const w of Object.values(getState().wish ?? {})) if (w.target != null) priceFor(w.card).then(p => { if (p) setWishPrice(w.card.key, p) }).catch(() => {})
  }, [])
  const hits = wishHits(col)
  if (!hits.length) return null
  return (
    <Link to="/envies" className="wish-alert">
      <span className="wa-pics">{hits.slice(0, 3).map(w => <span key={w.card.key}><CardFace card={w.card} /></span>)}</span>
      <span className="wa-txt">
        <b>{hits.length === 1 ? tr('{c} est à ton prix', { c: hits[0].card.name }) : tr('{n} cartes de tes envies sont à ton prix', { n: hits.length })}</b>
        <span className="tiny muted">{hits.length === 1 ? tr('{p} aujourd’hui, ta cible : {t}', { p: fmt(toEur(hits[0].price)), t: fmt(hits[0].target) }) : tr('Va voir tes envies.')}</span>
      </span>
    </Link>
  )
}

/** Exporter vers Excel, si la formule le permet. Sinon, la page des formules. */
export function useExport(s: State) { const { csv } = useRights(), go = useNavigate(); return () => (csv ? exportCsv(s) : go('/formules')) }
