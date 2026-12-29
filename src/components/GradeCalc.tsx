import { useEffect, useState } from 'react'
import { CardFace } from './CardFace'
import { GradeTag } from './Marks'
import { Slab } from './Slab'
import { IGrade } from './Icons'
import { t as tr } from '../lib/i18n'
import type { GradedSales } from '../lib/graded'
import { CRITERIA, neededGrade, outcomes, probableGrade, type Checks, type Criterion, type Level } from '../lib/gradeCheck'
import { fmt, toEur, USD_TO_EUR } from '../lib/store'
import type { Card, Price } from '../lib/types'

// Coûts indicatifs tout compris (envoi + assurance), modifiables par l'utilisateur.
const GRADERS = [
  { id: 'pca', name: 'PCA', cost: 20, note: 'Français, envoi simple' },
  { id: 'collectaura', name: 'CollectAura', cost: 20, note: 'Français' },
  { id: 'psa', name: 'PSA', cost: 45, note: 'Américain, souvent via un intermédiaire' },
  { id: 'cgc', name: 'CGC', cost: 35, note: 'Américain' },
  { id: 'bgs', name: 'BGS', cost: 40, note: 'Américain (Beckett), notes détaillées par critère' },
  { id: 'sgc', name: 'SGC', cost: 30, note: 'Américain' },
]
const LOOK: Record<Criterion, [string, string]> = {
  centering: ['Centrage', 'Les marges gauche et droite, haut et bas, ont la même largeur.'],
  corners: ['Coins', 'Bien pointus, sans blanc ni pli, devant et derrière.'],
  edges: ['Bords', 'Regarde le dos : pas de petits points blancs.'],
  surface: ['Surface', 'Incline la carte sous une lampe : pas de rayure ni de trace.'],
}
const LEVELS: [Level, string][] = [[0, 'Parfait'], [1, 'Petit défaut'], [2, 'Visible'], [3, 'Abîmé']]
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n))}`
const tone = (n: number) => (n > 0 ? 'up' : 'down')

/** Faut-il la faire grader ? L'état de la carte donne la note probable, et la note probable donne le gain. */
export function GradeCalc({ card, price, graded }: { card: Card; price: Price | null; graded: GradedSales | null }) {
  const [checks, setChecks] = useState<Checks>({})
  const [gid, setGid] = useState(GRADERS[0].id)
  const [costs, setCosts] = useState<Record<string, string>>({})
  const [seen, setSeen] = useState('')
  useEffect(() => { setChecks({}); setSeen('') }, [card.key])
  const costOf = (id: string) => { const n = parseFloat((costs[id] ?? '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : GRADERS.find(x => x.id === id)!.cost }

  const g = GRADERS.find(x => x.id === gid)!
  const raw = toEur(price)
  const prob = probableGrade(checks)
  const left = CRITERIA.filter(k => checks[k] == null).length
  const note = prob?.likely ?? '10'
  const cost = costOf(gid)
  useEffect(() => { setSeen('') }, [gid, note])

  const typed = parseFloat(seen.replace(',', '.'))
  const all = raw == null ? [] : outcomes(raw, g.name, cost, graded, USD_TO_EUR)
    .map(o => (o.g === note && Number.isFinite(typed) && typed >= 0 ? { ...o, est: { ...o.est, eur: typed, from: 'sales' as const }, net: Math.round((typed - raw - cost) * 100) / 100 } : o))
  const mine = all.find(o => o.g === note)
  const need = neededGrade(all)
  const rows = raw == null ? [] : GRADERS.map(x => ({ x, o: outcomes(raw, x.name, costOf(x.id), graded, USD_TO_EUR, [note])[0] }))
  const best = Math.max(...rows.map(r => r.o?.net ?? -Infinity))
  const search = encodeURIComponent(`${card.name} ${card.number} ${g.name} ${note}`)
  const shown = all.filter(o => Number(o.g) >= Math.min(7, Number(note)))

  return (
    <section className="box stack" style={{ gap: 18 }}>
      <div className="row" style={{ gap: 10 }}><span className="lav"><IGrade /></span><h2>{tr('Faut-il la faire grader ?')}</h2></div>

      <div className="gk-top">
      <figure className="gk-see">
        <Slab key={gid} grade={{ by: g.name, g: note }} card={card} shine><CardFace card={card} /></Slab>
        <figcaption>{prob ? tr('À la note probable, chez {g}', { g: g.name }) : tr('Avec un 10 chez {g}', { g: g.name })}</figcaption>
      </figure>
      <div className="stack" style={{ gap: 10 }}>
        <h3 className="shop-h">{tr('L’état de ta carte')}</h3>
        {CRITERIA.map(k => (
          <div key={k} className="gk-row" role="group" aria-label={tr(LOOK[k][0])}>
            <span><b>{tr(LOOK[k][0])}</b><small>{tr(LOOK[k][1])}</small></span>
            <span className="gk-opts">{LEVELS.map(([v, l]) => <button key={v} type="button" className="chip-btn" aria-pressed={checks[k] === v} onClick={() => setChecks(c => ({ ...c, [k]: v }))}>{tr(l)}</button>)}</span>
          </div>
        ))}
        <div className="gk-note" aria-live="polite">
          {prob ? <><b className="num">{prob.likely === '5' ? tr('5 ou moins') : prob.likely}</b><span>{tr('Note probable')}<small>{prob.low === prob.high ? '' : tr('entre {a} et {b}, d’après ce que tu as vu', { a: prob.low, b: prob.high })}</small></span></>
            : <span>{tr(left > 1 ? 'Encore {n} points à regarder pour estimer la note.' : 'Encore 1 point à regarder pour estimer la note.', { n: left })}<small>{tr('En attendant, les calculs sont faits pour un 10.')}</small></span>}
        </div>
      </div>
      </div>

      {raw == null ? <p className="small muted">{tr('Sans prix brut fiable, on ne peut pas calculer si c’est rentable.')}</p> : <>
        <div className="gc-compare">
          <h3 className="shop-h">{tr('Ce qu’il te reste avec un {n}', { n: note })}</h3>
          {rows.map(({ x, o }) => (
            <button key={x.id} type="button" className={'gc-row' + (x.id === gid ? ' on' : '')} aria-pressed={x.id === gid} onClick={() => setGid(x.id)}>
              <GradeTag by={x.name} g={note} />
              <span className="gc-cost">{tr('coûte environ {p}', { p: fmt(costOf(x.id)) })}</span>
              <span className="gc-val num">{o ? <>{o.est.from !== 'sales' && '≈ '}{fmt(o.est.eur)}</> : '—'}</span>
              <span className="gc-net"><b className={o ? tone(o.net) : 'muted'}>{o ? signed(o.net) : '—'}</b>{o && o.net === best && o.net > 0 && <small>{tr('le mieux')}</small>}</span>
            </button>
          ))}
          <p className="muted tiny">{tr('Prix de vente moins le prix de ta carte ({v}) et la gradation. ≈ veut dire estimé, sinon ce sont de vraies ventes eBay.', { v: fmt(raw) })}</p>
        </div>

        <div className="stack" style={{ gap: 8 }}>
          <h3 className="shop-h">{tr('Avec {g}, selon la note', { g: g.name })}</h3>
          <div className="gk-grid">
            {shown.map(o => <div key={o.g} className={'gk-cell' + (prob && o.g === note ? ' on' : '')}><GradeTag by={g.name} g={o.g} /><span className="num">{o.est.from !== 'sales' && '≈ '}{fmt(o.est.eur)}</span><b className={'num ' + tone(o.net)}>{signed(o.net)}</b></div>)}
          </div>
        </div>

        {mine && (
          <div className={'verdict ' + (prob ? tone(mine.net) : need ? 'up' : 'down')}>
            <b className={prob ? tone(mine.net) : need ? 'up' : 'down'}>{!need ? tr('Garde-la comme elle est') : !prob ? tr('Il lui faut au moins {n}', { n: need }) : mine.net > 0 ? tr('Oui, ça vaut le coup') : tr('Trop risqué')}</b>
            {!need ? tr('Même avec un 10 chez {g}, tu perdrais de l’argent.', { g: g.name })
              : !prob ? tr('Chez {g}, tu perds de l’argent en dessous. Regarde son état au-dessus pour savoir si elle peut l’avoir.', { g: g.name })
              : mine.net > 0 ? tr('À la note probable, il te reste environ {v} chez {g}.', { v: fmt(mine.net), g: g.name })
              : tr('Il lui faudrait au moins {n} chez {g}, et elle aura plutôt {m}.', { n: need, g: g.name, m: note })}
          </div>
        )}
      </>}

      <div className="gk-fields">
        <label className="small muted">{tr('Coût chez {g}, tout compris (€)', { g: g.name })}<input className="field" inputMode="decimal" value={costs[gid] ?? String(g.cost)} onChange={e => setCosts(c => ({ ...c, [gid]: e.target.value }))} /><small>{tr(g.note)}</small></label>
        {raw != null && <label className="small muted">{tr('Prix vu en {g} {n} (€)', { g: g.name, n: note })}<input className="field" inputMode="decimal" placeholder={mine ? String(Math.round(mine.est.eur)) : '150'} value={seen} onChange={e => setSeen(e.target.value)} /><small>{tr('Remplace l’estimation dans le calcul.')}</small></label>}
      </div>
      <a className="btn sm" style={{ justifySelf: 'start', alignSelf: 'start' }} target="_blank" rel="noreferrer" href={`https://www.ebay.fr/sch/i.html?_nkw=${search}&LH_Sold=1&LH_Complete=1`}>{tr('Voir les ventes eBay en {g} {n}', { g: g.name, n: note })}</a>
      <p className="muted tiny">{tr('La note probable vient seulement de tes réponses : la société de gradation peut voir un défaut que tu n’as pas vu.')}</p>
    </section>
  )
}
