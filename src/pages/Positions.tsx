import { t as tr, loc } from '../lib/i18n'
import { useMemo, useState, type CSSProperties } from 'react'
import { Chg, Spark, posSpark } from '../components/Trade'
import { Link, useSearchParams } from 'react-router-dom'
import { GAMES } from '../lib/games'
import { dayInput, fmt, fromDayInput, getState, saveSealed, setBought, setBuy, useCollection } from '../lib/store'
import { pctTxt, positions, posUrl, signed, type Position } from '../lib/portfolio'
import { exportCsv } from '../components/InvestTools'
import { PosPic } from './Invest'
import { ISearch } from '../components/Icons'
import { toast } from '../lib/toast'
import { GradeTag } from '../components/Marks'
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

/** Le prix payé (pour un) et le jour d'achat, modifiables directement dans la ligne. */
function BuyEdit({ p, auto, onSaved, onClose }: { p: Position; auto?: boolean; onSaved: () => void; onClose?: () => void }) {
  const [v, setV] = useState(p.buy != null ? String(p.buy).replace('.', ',') : '')
  const commit = () => {
    const n = toNum(v)
    if (n === p.buy) return
    onSaved()
    if (p.sealed) { const cur = (getState().sealed ?? []).find(x => x.id === p.id); if (cur) saveSealed({ ...cur, buy: n }) }
    else setBuy(p.id, n)
    toast(n == null ? tr('Prix d’achat retiré') : tr('Prix d’achat enregistré : {c}', { c: p.name }))
  }
  const setDay = (d: string) => {
    onSaved()
    const at = d ? fromDayInput(d) : null
    if (p.sealed) { const cur = (getState().sealed ?? []).find(x => x.id === p.id); if (cur) saveSealed({ ...cur, boughtAt: at }) }
    else setBought(p.id, at)
    toast(tr('Date d’achat enregistrée : {c}', { c: p.name }))
  }
  return (
    <form className="po-edit" onSubmit={e => { e.preventDefault(); commit(); onClose?.() }}>
      <label><span>{tr(p.qty > 1 ? 'Payé pour un' : 'Payé')}</span>
        <span className="po-eur"><input inputMode="decimal" autoFocus={auto} aria-label={tr('Prix payé pour un : {c}', { c: p.name })} placeholder="0" value={v} onChange={e => setV(e.target.value)} onBlur={commit} /> €</span></label>
      <label><span>{tr('Acheté le')}</span>
        <input className={p.dated ? '' : 'guess'} type="date" max={dayInput(Date.now())} aria-label={tr('Date d’achat : {c}', { c: p.name })}
          title={p.dated ? undefined : tr('Date d’ajout dans Cardora. Change-la si tu l’as achetée un autre jour.')}
          value={dayInput(p.bought)} onChange={e => setDay(e.target.value)} /></label>
      {onClose && <button className="btn sm primary">{tr('Terminé')}</button>}
    </form>
  )
}

const day = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' })

function Row({ p, total, fill, open, setOpen, onSaved }: { p: Position; total: number; fill: boolean; open: boolean; setOpen: (b: boolean) => void; onSaved: () => void }) {
  const share = total ? (p.value / total) * 100 : 0
  const editing = open || fill
  return (
    <li className={'po-row' + (editing ? ' open' : '')}>
      <Link to={posUrl(p)} className="po-item">
        <span className="po-pic"><PosPic p={p} /></span>
        <span className="po-txt">
          <b>{p.name}</b>
          <small>{p.owned?.grade && <GradeTag by={p.owned.grade.by} g={p.owned.grade.g} size="xs" />}<span className="ellipsis">{p.sub}</span></small>
        </span>
      </Link>
      <span className="po-30">{p.ch30 != null && <><Spark vals={posSpark(p)} w={58} h={24} /><Chg v={p.ch30} /></>}</span>
      {editing
        ? <BuyEdit p={p} auto={open} onSaved={onSaved} onClose={fill ? undefined : () => setOpen(false)} />
        : <button type="button" className={'po-paid' + (p.buy == null ? ' none' : '')} onClick={() => setOpen(true)} aria-label={p.buy == null ? tr('Noter le prix payé : {c}', { c: p.name }) : tr('Changer le prix payé : {c}', { c: p.name })}>
            {p.buy == null ? <b>{tr('Noter le prix payé')}</b> : <><b className="num">{tr('Payé {p}', { p: fmt(p.cost) })}</b><small>{tr(p.dated ? 'le {d}' : 'ajout le {d}', { d: day(p.bought) })}</small></>}
          </button>}
      <span className="po-val"><b className="num">{fmt(p.value)}</b><small>{p.qty > 1 ? `${p.qty} × ${fmt(p.unit)}` : tr('{n} % du total', { n: share.toLocaleString(loc(), { maximumFractionDigits: 1 }) })}</small></span>
      <span className={'po-gain ' + (p.gain == null ? '' : p.gain >= 0 ? 'up' : 'down')}>
        {p.gain != null && <><b className="num">{money(p.gain)}</b><small title={p.annual != null ? tr('{p} par an', { p: pctTxt(p.annual) }) : undefined}>{pctTxt(p.pct)}</small></>}
      </span>
    </li>
  )
}

const PAGE = 30

export default function Positions() {
  const s = useCollection()
  const [params, setParams] = useSearchParams()
  const view = Math.max(0, VIEWS.findIndex(v => v[0] === params.get('voir')))
  const game = params.get('jeu') ?? ''
  const [sort, setSort] = useState(0)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)
  /** Les lignes qu'on vient de remplir restent en place jusqu'au prochain changement de filtre : on a le temps de noter aussi la date. */
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setKept(new Set()); setOpen(null); setShown(PAGE); setParams(p, { replace: true })
  }
  const fill = VIEWS[view][0] === 'sans' || VIEWS[view][0] === 'nondate'

  const all = useMemo(() => positions(s), [s])
  const total = all.reduce((n, p) => n + p.value, 0)
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return all.filter(p => VIEWS[view][2](p) || kept.has(p.id)).filter(p => !game || p.game === game).filter(p => !t || `${p.name} ${p.sub}`.toLowerCase().includes(t)).sort(SORTS[sort][1])
  }, [all, view, game, q, sort, kept])
  const games = GAMES.filter(g => all.some(p => p.game === g.id))

  const v = list.reduce((n, p) => n + p.value, 0)
  const known = list.filter(p => p.cost != null)
  const cost = known.reduce((n, p) => n + (p.cost ?? 0), 0)
  const worth = known.reduce((n, p) => n + p.value, 0)
  const gain = worth - cost
  const items = list.reduce((n, p) => n + p.qty, 0)
  const top = Math.max(cost, worth, 1)
  const missing = list.length - known.length
  const part = total ? Math.round((v / total) * 100) : 0

  if (!all.length) return (
    <div className="stack fade-in inv" style={{ gap: 18 }}>
      <h1>{tr('Positions')}</h1>
      <section className="po-empty">
        <p>{tr('Ajoute une carte ou un objet scellé : il apparaît ici avec sa valeur du jour et ce que tu as gagné dessus.')}</p>
        <Link to="/ajouter" className="btn primary">{tr('Ajouter une carte')}</Link>
      </section>
    </div>
  )

  return (
    <div className="stack fade-in inv" style={{ gap: 18 }}>
      <div className="sec-h"><h1>{tr('Positions')}</h1><button className="link" onClick={() => exportCsv(s)}>{tr('Exporter (Excel)')}</button></div>

      <section className="po-sum">
        <div className="po-total">
          <span>{tr('Valeur du jour')}</span>
          <b className="num">{fmt(v)}</b>
          <small>{tr(items > 1 ? '{n} objets' : '{n} objet', { n: items })}{part < 100 && <>, {tr('{n} % du portefeuille', { n: part })}</>}</small>
        </div>
        <div className="po-vs">
          {cost > 0 ? <>
            <p className={gain >= 0 ? 'up' : 'down'}><b className="num">{money(gain)}</b> <span>{pctTxt((gain / cost) * 100)}</span></p>
            <div className="po-bar"><span>{tr('Payé')}</span><i style={{ '--w': `${(cost / top) * 100}%` } as CSSProperties} /><b className="num">{fmt(cost)}</b></div>
            <div className="po-bar now"><span>{tr('Aujourd’hui')}</span><i style={{ '--w': `${(worth / top) * 100}%` } as CSSProperties} /><b className="num">{fmt(worth)}</b></div>
          </> : <p className="po-tip">{tr('Note ce que tu as payé : Cardora calcule ce que tu as gagné ou perdu sur chaque carte.')}</p>}
        </div>
        {missing > 0 && !fill && (
          <div className="po-miss">
            <p>{tr(missing > 1 ? '{n} lignes sans prix d’achat ne comptent pas dans le gain.' : '1 ligne sans prix d’achat ne compte pas dans le gain.', { n: missing })}</p>
            <button className="btn sm" onClick={() => set('voir', 'sans')}>{tr('Les remplir')}</button>
          </div>
        )}
      </section>

      <div className="po-tools">
        <div className="search grow"><ISearch /><input className="field" placeholder={tr('Carte ou extension')} aria-label={tr('Chercher')} value={q} onChange={e => { setQ(e.target.value); setShown(PAGE) }} /></div>
        <select className="field sm" value={sort} onChange={e => { setSort(Number(e.target.value)); setShown(PAGE) }} aria-label={tr('Trier')}>
          {SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}
        </select>
      </div>
      <div className="po-filters">
        <div className="po-scroll">
          {VIEWS.map(([k, l, f], i) => { const n = all.filter(f).length; return (n > 0 || view === i) && <button key={k} className="chip-btn" aria-pressed={view === i} onClick={() => set('voir', i ? k : '')}>{tr(l)} <small>{n}</small></button> })}
        </div>
        {games.length > 1 && (
          <div className="po-scroll">
            {games.map(g => <button key={g.id} className="chip-btn" aria-pressed={game === g.id} aria-label={g.name} onClick={() => set('jeu', game === g.id ? '' : g.id)}><GameMark game={g.id} name={g.name} /></button>)}
            {game && <button className="link" onClick={() => set('jeu', '')}>{tr('Tous les jeux')}</button>}
          </div>
        )}
      </div>

      {list.length === 0 ? <p className="muted box small">{tr(fill ? 'Tout est noté, il ne manque rien.' : 'Aucun résultat avec ces filtres.')}</p> : (
        <ul className="po-list">
          {list.slice(0, shown).map(p => (
            <Row key={p.id} p={p} total={total} fill={fill} open={open === p.id} setOpen={b => setOpen(b ? p.id : null)} onSaved={() => { if (fill) setKept(k => new Set(k).add(p.id)) }} />
          ))}
        </ul>
      )}
      {list.length > shown && <button className="btn po-more" onClick={() => setShown(n => n + PAGE)}>{tr('Voir la suite ({n})', { n: list.length - shown })}</button>}
      <p className="muted tiny">{tr('La pastille de couleur compare le prix du jour à la moyenne des 30 derniers jours. Une carte gradée compte pour sa valeur gradée.')}</p>
    </div>
  )
}
