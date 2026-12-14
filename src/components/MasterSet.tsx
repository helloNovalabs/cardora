import { useState } from 'react'
import { Link } from 'react-router-dom'
import { copiesOf } from '../lib/copies'
import { t as tr } from '../lib/i18n'
import { copyToRemove, heldBySlot, infoOf, type MasterInfo, type masterStats } from '../lib/master'
import { addCard, defaultLang, fmt, removeCard, restoreCard, toEur, useCollection, type Followed } from '../lib/store'
import { toast } from '../lib/toast'
import type { Card } from '../lib/types'
import { versionLabel } from '../lib/versions'
import { CountUp } from './Brand'
import { CardFace } from './CardFace'
import { ICheck } from './Icons'
import { Seg } from './Visuals'

type Show = 'all' | 'todo' | 'done'

/** Le master set d'une extension Pokémon : chaque carte avec une case par version, le compte et le prix pour finir. */
export function MasterSet({ cards, infos, stats, loading, set, url }: {
  cards: Card[]; infos: Record<string, MasterInfo>; stats: ReturnType<typeof masterStats>; loading: boolean; set?: Followed; url: (c: Card) => string
}) {
  const col = useCollection()
  const [show, setShow] = useState<Show>('all')
  const [only, setOnly] = useState('')
  const { all, per, full } = stats
  const left = all.total - all.have
  const known = cards.filter(c => infos[c.key]).length

  const heldOf = (c: Card) => (col.owned[c.key] ? heldBySlot(copiesOf(col.owned[c.key], defaultLang(c.game)), infoOf(infos, c.key).versions) : {})
  const tap = (c: Card, v: string) => {
    const o = col.owned[c.key]
    const copy = copyToRemove(heldOf(c)[v] ?? [])
    const name = `${c.name}, ${tr(versionLabel(v))}`
    if (!o || !copy) {
      addCard(c, infos[c.key]?.prices[infos[c.key].versions[0]] ?? null, set, { v })
      if (navigator.vibrate) navigator.vibrate(12)
      return
    }
    removeCard(c.key, { v: copy.v, lang: copy.lang, cond: copy.cond })
    toast(tr('{n} : un exemplaire de moins', { n: name }), { action: { label: tr('Annuler'), run: () => restoreCard(o) } })
  }

  const rows = cards.filter(c => {
    const info = infoOf(infos, c.key)
    if (only && !info.versions.includes(only)) return false
    if (show === 'all') return true
    const done = only ? !!heldOf(c)[only] : full.has(c.key)
    return show === 'done' ? done : !done
  })

  return (
    <>
      <section className="panel finish">
        <div>
          <span className="kicker">{tr('Combien pour finir le master set ?')}</span>
          {left === 0 ? <h2 style={{ fontSize: 28, marginTop: 8 }}>{tr('Master set complet.')}</h2> : (
            <>
              <CountUp value={all.cost} className="num foil-text big" />
              <p className="muted small">
                {tr('Il te manque {n} versions sur {t}.', { n: left, t: all.total })}
                {all.unknown > 0 && !loading ? ' ' + tr('{n} sans prix connu, non comptées.', { n: all.unknown }) : ''}
              </p>
            </>
          )}
          {all.value > 0 && <p className="small" style={{ marginTop: 8 }}>{tr('Ce que tu as déjà vaut')} <b className="up">{fmt(all.value)}</b>.</p>}
          {loading && (
            <div style={{ marginTop: 10 }}>
              <div className="bar" style={{ height: 4 }}><span style={{ width: `${(known / Math.max(1, cards.length)) * 100}%` }} /></div>
              <p className="tiny muted" style={{ marginTop: 5 }}>{tr('Je cherche les versions et leurs prix, {a} cartes sur {b}', { a: known, b: cards.length })}</p>
            </div>
          )}
          <p className="muted tiny" style={{ marginTop: 10 }}>{tr('Les versions qu’on trouve dans les boosters. Les promos (tampon de magasin, Cosmos, cartes géantes) ne comptent pas. Prix Cardmarket, sinon TCGplayer converti depuis le dollar.')}</p>
        </div>
        <div className="ms-vers" role="group" aria-label={tr('Voir une seule version')}>
          {per.map(([v, t]) => (
            <button key={v} className="ms-ver" aria-pressed={only === v} onClick={() => setOnly(only === v ? '' : v)}>
              <span className="ms-ver-n"><b>{tr(versionLabel(v))}</b><span className="num">{t.have} / {t.total}</span></span>
              <span className="bar"><span style={{ width: `${(t.have / t.total) * 100}%` }} /></span>
              <small className="muted">
                {t.have === t.total ? tr('Complet') : t.unknown === t.total - t.have ? (loading ? tr('Prix en cours') : tr('Pas de prix')) : tr('Reste {p}', { p: fmt(t.cost) })}
                {t.value > 0 ? ', ' + tr('tu as {v}', { v: fmt(t.value) }) : ''}
              </small>
            </button>
          ))}
        </div>
      </section>

      <div className="toolbar">
        <Seg value={show} onChange={setShow} options={[['all', tr('Toutes')], ['todo', tr('À compléter')], ['done', tr('Complètes')]]} />
        {only && <button className="btn sm" onClick={() => setOnly('')}>{tr('Voir toutes les versions')}</button>}
      </div>
      <p className="muted small" style={{ marginTop: -8 }}>{tr('Touche une version pour la cocher, retouche-la pour la retirer.')}</p>

      {rows.length === 0 ? <p className="muted small empty">{tr("Aucune carte ici pour l'instant.")}</p> : (
        <ul className="ms-list">
          {rows.map(c => {
            const info = infoOf(infos, c.key)
            const held = heldOf(c)
            return (
              <li key={c.key} className={full.has(c.key) ? 'full' : ''}>
                <Link to={url(c)} className="ms-pic" tabIndex={-1} aria-hidden><CardFace card={c} /></Link>
                <div className="ms-body">
                  <Link to={url(c)} className="ms-name"><span className="muted num">{c.number}</span> <b>{c.name}</b></Link>
                  <div className="ms-boxes">
                    {!infos[c.key] && loading ? <span className="skel" style={{ height: 40, width: 150 }} /> : info.versions.filter(v => !only || v === only).map(v => {
                      const n = (held[v] ?? []).reduce((k, x) => k + x.qty, 0)
                      const p = toEur(info.prices[v])
                      return (
                        <button key={v} className="ms-box" role="checkbox" aria-checked={n > 0} aria-label={`${c.name}, ${tr(versionLabel(v))}`} onClick={() => tap(c, v)}>
                          <i aria-hidden>{n > 0 && <ICheck />}</i>
                          <span>{tr(versionLabel(v))}{n > 1 ? ` ×${n}` : ''}</span>
                          {p != null && <small className="num">{fmt(p)}</small>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
