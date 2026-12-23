import { t as tr, loc } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { GAMES } from '../lib/games'
import { fmt, useCollection } from '../lib/store'
import { pctTxt, positions, posUrl, type Position } from '../lib/portfolio'
import { SaleList } from '../components/SaleList'
import { useRights } from '../lib/plus'
import { useExport } from '../components/InvestTools'
import { BuyEdit, BuySheet, ObjTile, Origin, Pill, Pills, PosPic, money, splitOf } from '../components/Money'
import { ICards, IList, ISearch } from '../components/Icons'
import { GradeTag } from '../components/Marks'
import { GameMark } from '../components/Logos'

const VIEWS: [string, string, (p: Position) => boolean][] = [
  ['tout', 'Tout', () => true],
  ['cartes', 'Cartes', p => p.kind === 'card'],
  ['gradees', 'Gradées', p => p.kind === 'graded'],
  ['scelle', 'Scellé', p => p.kind === 'sealed'],
  ['sans', 'Sans prix payé', p => p.cost == null],
  ['nondate', 'Sans date d’achat', p => !p.dated],
]
const last = (n: number | null) => n ?? -Infinity
const SORTS: [string, (a: Position, b: Position) => number][] = [
  ['Les plus chères', (a, b) => b.value - a.value],
  ['Le plus gagné (€)', (a, b) => last(b.gain) - last(a.gain)],
  ['Le plus gagné (%)', (a, b) => last(b.pct) - last(a.pct)],
  ['En hausse ce mois-ci', (a, b) => last(b.ch30) - last(a.ch30)],
  ['Achat récent', (a, b) => b.bought - a.bought],
  ['Achat ancien', (a, b) => a.bought - b.bought],
  ['Rendement par an', (a, b) => last(b.annual) - last(a.annual)],
  ['Nom', (a, b) => a.name.localeCompare(b.name)],
]
const day = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' })
const LOOK = 'cardora-objets-vue', PAGE = 30

function Row({ p, fill, onEdit, onSaved }: { p: Position; fill: boolean; onEdit: () => void; onSaved: () => void }) {
  const { profit } = useRights()
  return (
    <li className={'iv-row' + (fill ? ' fill' : '')}>
      <Link to={posUrl(p)} className="iv-row-main">
        <span className={'iv-row-pic' + (p.card ? '' : ' iv-prod')}><PosPic p={p} /></span>
        <span className="iv-row-name"><b>{p.qty > 1 ? `${p.qty} × ` : ''}{p.name}</b><small>{p.owned?.grade && <GradeTag by={p.owned.grade.by} g={p.owned.grade.g} size="xs" />}<span>{p.sub}</span></small></span>
      </Link>
      {fill ? <BuyEdit p={p} onSaved={onSaved} /> : (
        <button type="button" className={'iv-row-paid' + (p.buy == null ? ' none' : '')} onClick={onEdit} aria-label={tr(p.buy == null ? 'Noter le prix payé : {c}' : 'Changer le prix payé : {c}', { c: p.name })}>
          {p.buy == null ? tr('Noter le prix payé') : <><b>{tr('Payé {p}', { p: fmt(p.cost) })}</b><small>{tr(p.dated ? 'le {d}' : 'ajout le {d}', { d: day(p.bought) })}</small></>}
        </button>
      )}
      <span className="iv-row-val"><b>{fmt(p.value)}</b>{p.gain != null && profit && <Pill v={p.gain}>{money(p.gain)}{p.pct != null && <small>{pctTxt(p.pct)}</small>}</Pill>}</span>
    </li>
  )
}

export default function Positions() {
  const s = useCollection(), exp = useExport(s), { profit } = useRights(), go = useNavigate(), [sale, setSale] = useState(false)
  const [params, setParams] = useSearchParams()
  const view = Math.max(0, VIEWS.findIndex(v => v[0] === params.get('voir')))
  const game = params.get('jeu') ?? ''
  const [sort, setSort] = useState(0)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<string | null>(null)
  const [look, setLook] = useState<'images' | 'liste'>(() => (localStorage.getItem(LOOK) === 'liste' ? 'liste' : 'images'))
  const [shown, setShown] = useState(PAGE)
  /** Les lignes qu'on vient de remplir restent en place jusqu'au prochain changement de filtre : on a le temps de noter aussi la date. */
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set())
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setKept(new Set()); setShown(PAGE); setParams(p, { replace: true })
  }
  const fill = VIEWS[view][0] === 'sans' || VIEWS[view][0] === 'nondate'

  const all = useMemo(() => positions(s), [s])
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return all.filter(p => VIEWS[view][2](p) || kept.has(p.id)).filter(p => !game || p.game === game).filter(p => !t || `${p.name} ${p.sub}`.toLowerCase().includes(t)).sort(SORTS[sort][1])
  }, [all, view, game, q, sort, kept])
  const games = GAMES.filter(g => all.some(p => p.game === g.id))
  const split = splitOf(list), items = list.reduce((n, p) => n + p.qty, 0)
  const editing = edit ? all.find(p => p.id === edit) : null

  if (!all.length) return (
    <div className="iv">
      <section className="iv-panel iv-none">
        <h1>{tr('Mes objets')}</h1>
        <p>{tr('Ajoute une carte ou un objet scellé : il apparaît ici avec sa valeur du jour et ce que tu as gagné dessus.')}</p>
        <Link to="/ajouter" className="btn primary">{tr('Ajouter une carte')}</Link>
      </section>
    </div>
  )

  return (
    <div className="iv">
      {list.length > 0 && !fill && (
        <Origin s={split} title={<h1><span>{tr(items > 1 ? '{n} objets valent' : '{n} objet vaut', { n: items })}</span> {fmt(split.value)}</h1>}
          action={<div className="row wrap" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => (profit ? setSale(true) : go('/formules'))}>{tr('Liste de vente')}</button><button type="button" className="btn sm" onClick={exp}>{tr('Exporter (Excel)')}</button></div>} onFill={() => set('voir', 'sans')} />
      )}
      {fill && (
        <section className="iv-panel iv-fill">
          <div><h1>{tr(VIEWS[view][0] === 'sans' ? 'Combien as-tu payé ?' : 'Quand l’as-tu acheté ?')}</h1><p>{tr('Remplis ce que tu sais, c’est enregistré tout de suite. Tu peux t’arrêter quand tu veux.')}</p></div>
          <button type="button" className="btn primary" onClick={() => set('voir', '')}>{tr('J’ai fini')}</button>
        </section>
      )}

      <div className="iv-tools">
        <div className="search"><ISearch /><input className="field" placeholder={tr('Carte ou extension')} aria-label={tr('Chercher')} value={q} onChange={e => { setQ(e.target.value); setShown(PAGE) }} /></div>
        <select className="field" value={sort} onChange={e => { setSort(Number(e.target.value)); setShown(PAGE) }} aria-label={tr('Trier')}>
          {SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}
        </select>
        {!fill && <Pills label={tr('Affichage')} value={look} onChange={v => { setLook(v); try { localStorage.setItem(LOOK, v) } catch { /* plein */ } }} options={[['images', <><ICards /><span>{tr('Images')}</span></>], ['liste', <><IList /><span>{tr('Liste')}</span></>]]} />}
      </div>
      <div className="iv-filters">
        <Pills label={tr('Filtrer')} value={VIEWS[view][0]} onChange={k => set('voir', k === 'tout' ? '' : k)} options={VIEWS.map(([k, l, f]) => [k, tr(l), all.filter(f).length] as [string, string, number]).filter((o, i) => o[2] > 0 || i === view)} />
        {games.length > 1 && (
          <div className="iv-gamepick" role="group" aria-label={tr('Jeu')}>
            {games.map(g => <button key={g.id} type="button" aria-pressed={game === g.id} aria-label={g.name} onClick={() => set('jeu', game === g.id ? '' : g.id)}><GameMark game={g.id} name={g.name} /></button>)}
          </div>
        )}
      </div>

      {list.length === 0 ? <p className="iv-panel iv-none">{tr(fill ? 'Tout est noté, il ne manque rien.' : 'Aucun résultat avec ces filtres.')}</p>
        : look === 'images' && !fill ? <div className="iv-grid">{list.slice(0, shown).map(p => <ObjTile key={p.id} p={p} onEdit={() => setEdit(p.id)} />)}</div>
        : <ul className="iv-panel iv-rows">{list.slice(0, shown).map(p => <Row key={p.id} p={p} fill={fill} onEdit={() => setEdit(p.id)} onSaved={() => setKept(k => new Set(k).add(p.id))} />)}</ul>}
      {list.length > shown && <button type="button" className="btn iv-more" onClick={() => setShown(n => n + PAGE)}>{tr('Voir la suite ({n})', { n: list.length - shown })}</button>}
      {sale && <SaleList onClose={() => setSale(false)} />}
      {editing && <BuySheet p={editing} onClose={() => setEdit(null)} />}
    </div>
  )
}
