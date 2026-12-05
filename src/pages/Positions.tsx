import { t as tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Chg, Spark, posSpark } from '../components/Trade'
import { Link, useSearchParams } from 'react-router-dom'
import { GAMES } from '../lib/games'
import { dayInput, fmt, fromDayInput, getState, saveSealed, setBought, setBuy, useCollection } from '../lib/store'
import { pctTxt, positions, posUrl, signed, type Position } from '../lib/portfolio'
import { exportCsv } from '../components/InvestTools'
import { PosPic } from './Invest'
import { ISearch } from '../components/Icons'
import { toast } from '../lib/toast'
import { GradeTag, SetMark } from '../components/Marks'
import { GameMark } from '../components/Logos'

const VIEWS: [string, string, (p: Position) => boolean][] = [
  ['tout', 'Tout', () => true],
  ['cartes', 'Cartes brutes', p => p.kind === 'card'],
  ['gradees', 'Gradées', p => p.kind === 'graded'],
  ['scelle', 'Scellé', p => p.kind === 'sealed'],
  ['sans', 'Sans prix d’achat', p => p.cost == null],
  ['nondate', 'Sans date d’achat', p => !p.dated],
]
const SORTS: [string, (a: Position, b: Position) => number][] = [
  ['Valeur', (a, b) => b.value - a.value],
  ['Plus-value (€)', (a, b) => (b.gain ?? -Infinity) - (a.gain ?? -Infinity)],
  ['Plus-value (%)', (a, b) => (b.pct ?? -Infinity) - (a.pct ?? -Infinity)],
  ['Variation 30 jours', (a, b) => (b.ch30 ?? -Infinity) - (a.ch30 ?? -Infinity)],
  ['Achat récent', (a, b) => b.bought - a.bought],
  ['Achat ancien', (a, b) => a.bought - b.bought],
  ['Rendement par an', (a, b) => (b.annual ?? -Infinity) - (a.annual ?? -Infinity)],
  ['Nom', (a, b) => a.name.localeCompare(b.name)],
]
const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
const money = (n: number) => signed(n, fmt)

/** Le prix payé (pour un), modifiable directement dans le tableau. */
function BuyCell({ p }: { p: Position }) {
  const [v, setV] = useState(p.buy != null ? String(p.buy).replace('.', ',') : '')
  const commit = () => {
    const n = toNum(v)
    if (n === p.buy) return
    if (p.sealed) { const cur = (getState().sealed ?? []).find(x => x.id === p.id); if (cur) saveSealed({ ...cur, buy: n }) }
    else setBuy(p.id, n)
    toast(n == null ? tr('Prix d’achat retiré') : tr('Prix d’achat enregistré : {c}', { c: p.name }))
  }
  const setDay = (d: string) => {
    const at = d ? fromDayInput(d) : null
    if (p.sealed) { const cur = (getState().sealed ?? []).find(x => x.id === p.id); if (cur) saveSealed({ ...cur, boughtAt: at }) }
    else setBought(p.id, at)
    toast(tr('Date d’achat enregistrée : {c}', { c: p.name }))
  }
  return (
    <span className="ps-paid">
      <input className="ps-buy" inputMode="decimal" aria-label={tr('Prix payé pour un : {c}', { c: p.name })} placeholder={tr('Payé ?')} value={v} onChange={e => setV(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
      <input className={'ps-date' + (p.dated ? '' : ' guess')} type="date" max={dayInput(Date.now())} aria-label={tr('Date d’achat : {c}', { c: p.name })}
        title={p.dated ? undefined : tr('Date d’ajout dans Cardora. Change-la si tu l’as achetée un autre jour.')}
        value={dayInput(p.bought)} onChange={e => setDay(e.target.value)} />
    </span>
  )
}

export default function Positions() {
  const s = useCollection()
  const [params, setParams] = useSearchParams()
  const view = Math.max(0, VIEWS.findIndex(v => v[0] === params.get('voir')))
  const game = params.get('jeu') ?? ''
  const [sort, setSort] = useState(0)
  const [q, setQ] = useState('')
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }) }

  const all = useMemo(() => positions(s), [s])
  const total = all.reduce((n, p) => n + p.value, 0)
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return all.filter(VIEWS[view][2]).filter(p => !game || p.game === game).filter(p => !t || `${p.name} ${p.sub}`.toLowerCase().includes(t)).sort(SORTS[sort][1])
  }, [all, view, game, q, sort])
  const games = GAMES.filter(g => all.some(p => p.game === g.id))

  const v = list.reduce((n, p) => n + p.value, 0)
  const known = list.filter(p => p.cost != null)
  const cost = known.reduce((n, p) => n + (p.cost ?? 0), 0)
  const gain = known.reduce((n, p) => n + (p.gain ?? 0), 0)
  const items = list.reduce((n, p) => n + p.qty, 0)

  return (
    <div className="stack fade-in inv" style={{ gap: 18 }}>
      <div className="sec-h"><h1>{tr('Positions')}</h1><button className="link" onClick={() => exportCsv(s)}>{tr('Exporter (Excel)')}</button></div>

      <section className="ps-sum">
        <div><span>{tr('Valeur')}</span><b className="num">{fmt(v)}</b><small className="muted">{tr(items > 1 ? '{n} objets' : '{n} objet', { n: items })}</small></div>
        <div><span>{tr('Payé')}</span><b className="num">{cost ? fmt(cost) : '—'}</b><small className="muted">{tr('{n} sur {t} notés', { n: known.length, t: list.length })}</small></div>
        <div><span>{tr('Plus-value')}</span><b className={'num ' + (gain >= 0 ? 'up' : 'down')}>{cost ? money(gain) : '—'}</b><small className={gain >= 0 ? 'up' : 'down'}>{cost ? pctTxt((gain / cost) * 100) : ' '}</small></div>
        <div><span>{tr('Poids')}</span><b className="num">{total ? Math.round((v / total) * 100) : 0} %</b><small className="muted">{tr('du portefeuille')}</small></div>
      </section>

      <div className="ps-tools">
        <div className="search grow"><ISearch /><input className="field" placeholder={tr('Chercher')} aria-label={tr('Chercher')} value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="field sm" value={sort} onChange={e => setSort(Number(e.target.value))} aria-label={tr('Trier')}>
          {SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}
        </select>
      </div>
      <div className="chips wrap">
        {VIEWS.map(([k, l, f], i) => <button key={k} className="chip-btn" aria-pressed={view === i} onClick={() => set('voir', i ? k : '')}>{tr(l)} <small>{all.filter(f).length}</small></button>)}
      </div>
      {games.length > 1 && (
        <div className="chips wrap">
          <button className="chip-btn" aria-pressed={!game} onClick={() => set('jeu', '')}>{tr('Tous les jeux')}</button>
          {games.map(g => <button key={g.id} className="chip-btn" aria-pressed={game === g.id} onClick={() => set('jeu', g.id)}><GameMark game={g.id} name={g.name} /></button>)}
        </div>
      )}

      {list.length === 0 ? <p className="muted box small">{tr('Rien ici.')}</p> : (
        <div className="ps-table" role="table">
          <div className="ps-row head" role="row">
            <span>{tr('Objet')}</span><span>{tr('Qté')}</span><span>{tr('Payé (pour un), le')}</span><span>{tr('Prix du jour')}</span><span>{tr('Valeur')}</span><span>{tr('Plus-value')}</span><span>{tr('30 j')}</span><span>{tr('Poids')}</span>
          </div>
          {list.slice(0, 300).map(p => (
            <div key={p.id} className="ps-row" role="row">
              <Link to={posUrl(p)} className="ps-item">
                <span className="pf-pic"><PosPic p={p} /></span>
                <span className="pf-txt"><b className="ellipsis">{p.name}</b><small className="ellipsis muted set-line">{p.card && <SetMark game={p.card.game} setId={p.card.setId} name={p.card.setName} />}{p.owned?.grade && <GradeTag by={p.owned.grade.by} g={p.owned.grade.g} size="xs" />}{p.sub}</small></span>
              </Link>
              <span className="num ps-qty" data-l={tr('Qté')}>{p.qty}</span>
              <span data-l={tr('Payé')}><BuyCell key={p.id + (p.buy ?? '')} p={p} /></span>
              <span className="num ps-hide" data-l={tr('Prix')}>{fmt(p.unit)}</span>
              <span className="num ps-v" data-l={tr('Valeur')}>{fmt(p.value)}</span>
              <span className={'num ' + (p.gain == null ? 'muted' : p.gain >= 0 ? 'up' : 'down')} data-l={tr('Plus-value')}>{p.gain == null ? '—' : <>{money(p.gain)}<small>{pctTxt(p.pct)}</small>{p.annual != null && <small className="muted">{tr('{p} par an', { p: pctTxt(p.annual) })}</small>}</>}</span>
              <span className="num ps-hide ps-30" data-l="30 j"><Spark vals={posSpark(p)} w={52} h={22} /><Chg v={p.ch30} /></span>
              <span className="num muted ps-hide" data-l={tr('Poids')}>{total ? ((p.value / total) * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : 0} %</span>
            </div>
          ))}
        </div>
      )}
      {list.length > 300 && <p className="muted tiny">{tr('Les 300 premières lignes sont affichées. Cherche ou filtre pour voir les autres.')}</p>}
      <p className="muted tiny">{tr('Touche la case « Payé » pour noter ton prix d’achat, et la date en dessous pour le jour où tu l’as acheté (en gris tant que c’est la date d’ajout dans Cardora). Le rendement par an s’affiche après 3 mois. Le prix du jour d’une carte gradée est sa valeur gradée. 30 j : prix du jour comparé à la moyenne des 30 derniers jours.')}</p>
    </div>
  )
}
