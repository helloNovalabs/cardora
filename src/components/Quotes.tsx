import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { courseOf, loadCourses, moveOf, rowsOf, type Course, type Per } from '../lib/courses'
import { pctTxt, posUrl, type Position } from '../lib/portfolio'
import { fmt, useCollection, type Wish, livePrice } from '../lib/store'
import { CardFace } from './CardFace'
import { GradeTag } from './Marks'
import { Badge, Pills, PosPic, money, tone } from './Money'

/* Investir en mode bourse : la cote de mes cartes et celles que je surveille. Styles dans src/money.css. */

/** La petite courbe d'une ligne, verte si la carte monte sur la période, rouge si elle baisse. */
export function Spark({ pts, dir }: { pts: Course | null; dir: number | null }) {
  if (!pts || pts.length < 2) return null
  const lo = Math.min(...pts), hi = Math.max(...pts), flat = (hi - lo) / hi < .01, W = 100, H = 34
  const xy = pts.map((v, i) => `${((i * W) / (pts.length - 1)).toFixed(1)},${(flat ? H / 2 : 3 + (1 - (v - lo) / (hi - lo)) * (H - 6)).toFixed(1)}`)
  return (
    <span className={'iv-spark ' + (dir == null || Math.abs(dir) < .05 ? '' : tone(dir))} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"><path d={`M${xy.join('L')}L${W},${H}L0,${H}Z`} className="f" /><path d={`M${xy.join('L')}`} className="l" vectorEffect="non-scaling-stroke" /></svg>
    </span>
  )
}

type Sort = 'valeur' | 'hausse' | 'baisse'
const PAGE = 8
/** Un classement en % ne vaut rien sur des cartes à quelques centimes. */
const MIN = 2

/** La cote de mes cartes : une ligne par objet, avec sa courbe, sa valeur et sa variation. */
export function Quotes({ pos }: { pos: Position[] }) {
  const [sort, setSort] = useState<Sort>('valeur'), [per, setPer] = useState<Per>('30'), [eur, setEur] = useState(false), [shown, setShown] = useState(PAGE)
  const [, seen] = useState(0)
  const list = useMemo(() => {
    const l = pos.filter(p => p.value > 0).map(p => ({ p, m: moveOf(p, per) }))
    if (sort === 'valeur') return l.sort((a, b) => b.p.value - a.p.value)
    const d = sort === 'hausse' ? 1 : -1, k = eur ? 'eur' : 'pct'
    return l.filter(x => x.m && x.m.pct * d >= .05 && x.p.value >= MIN).sort((a, b) => (b.m![k] - a.m![k]) * d)
  }, [pos, sort, per, eur])
  const page = list.slice(0, shown), ids = page.map(x => x.p.id).join()
  useEffect(() => { let live = true; loadCourses(page.map(x => x.p)).then(() => { if (live) seen(n => n + 1) }).catch(() => {}); return () => { live = false } }, [ids])
  if (!pos.some(p => p.value > 0)) return null
  const put = <T,>(f: (v: T) => void) => (v: T) => { f(v); setShown(PAGE) }
  return (
    <section className="iv-sec iv-cote">
      <header><h2>{tr('La cote de tes cartes')}</h2>
        <Pills label={tr('Variation')} value={per} onChange={put(setPer)} options={[['7', tr('7 jours')], ['30', tr('30 jours')], ['achat', tr('Depuis l’achat')]]} /></header>
      <div className="iv-sorts" role="group" aria-label={tr('Trier')}>
        {([['valeur', 'Valeur'], ['hausse', 'En hausse'], ['baisse', 'En baisse']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => put(setSort)(k)}>{tr(l)}</button>)}
        <button type="button" className="unit" onClick={() => setEur(e => !e)} aria-label={eur ? tr('Montrer les variations en %') : tr('Montrer les variations en euros')}><span className={eur ? '' : 'on'}>%</span><span className={eur ? 'on' : ''}>€</span></button>
      </div>
      {page.length ? <ul className="iv-quotes">{page.map(({ p, m }) => (
        <li key={p.id}><Link to={posUrl(p)}>
          <span className={'iv-q-pic' + (p.card ? '' : ' iv-prod')}><PosPic p={p} /></span>
          <span className="iv-q-name"><b>{p.name}</b><small>{p.owned?.grade && <GradeTag by={p.owned.grade.by} g={p.owned.grade.g} size="xs" />}<span>{p.qty > 1 ? `${p.qty} × ${fmt(p.unit)}` : p.sub}</span></small></span>
          <Spark pts={courseOf(p, rowsOf(p))} dir={m?.pct ?? null} />
          <span className="iv-q-val"><b>{fmt(p.value)}</b>{m && <Badge v={m.pct}>{eur ? money(m.eur) : pctTxt(m.pct)}</Badge>}</span>
        </Link></li>))}</ul>
        : <p className="iv-none-q">{tr(sort === 'hausse' ? 'Aucune hausse sur cette période.' : 'Aucune baisse sur cette période.')}</p>}
      {list.length > shown && <div className="iv-acts"><button type="button" className="btn" onClick={() => setShown(n => n + 12)}>{tr('Voir la suite ({n})', { n: list.length - shown })}</button></div>}
      <p className="iv-foot">{tr(per === 'achat' ? 'Par rapport à ce que tu as payé.' : per === '7' ? 'Prix du jour comparé à la moyenne des 7 derniers jours. Prix relevés une fois par jour.' : 'Prix du jour comparé à la moyenne des 30 derniers jours. Prix relevés une fois par jour.')}</p>
    </section>
  )
}

/** Mes envies avec un prix visé : à quel point on s'en approche. Les plus proches d'abord. */
export function Watch() {
  const wish = useCollection().wish
  const list = useMemo(() => Object.values(wish ?? {}).flatMap(w => { const p = livePrice(w.price); return p != null && p > 0 ? [{ w, p, gap: w.target ? (p - w.target) / w.target : null }] : [] })
    .sort((a, b) => (a.gap ?? 1e9) - (b.gap ?? 1e9) || b.p - a.p).slice(0, 5), [wish])
  const line = ({ w, p, gap }: { w: Wish; p: number; gap: number | null }) => {
    const hit = gap != null && gap <= 0
    return (
      <li key={w.card.key} className={hit ? 'hit' : ''}><Link to={`/carte/${w.card.game}/${encodeURIComponent(w.card.setId)}/${encodeURIComponent(w.card.id)}`}>
        <span className="iv-q-pic"><CardFace card={w.card} /></span>
        <span className="iv-q-name"><b>{w.card.name}</b><small><span>{gap == null ? w.card.setName ?? '' : tr('Tu vises {p}', { p: fmt(w.target) })}</span></small>
          {gap != null && <span className="iv-gap"><i style={{ '--w': `${Math.max(6, Math.min(1, 1 / (1 + gap)) * 100)}%` } as CSSProperties} /></span>}</span>
        <span className="iv-q-val"><b>{fmt(p)}</b>{hit ? <small className="ok">{tr('Prix atteint')}</small> : gap != null && <small>{tr('encore {p}', { p: pctTxt((w.target! / p - 1) * 100) })}</small>}</span>
      </Link></li>)
  }
  return (
    <section className="iv-panel iv-watch">
      <header><h2>{tr('À surveiller')}</h2>{list.length > 0 && <Link to="/envies" className="link">{tr('Tout voir')}</Link>}</header>
      {list.length ? <ul className="iv-quotes">{list.map(line)}</ul>
        : <><p>{tr('Mets une carte dans tes envies avec le prix que tu vises : tu la suis ici.')}</p><Link to="/jeux" className="btn">{tr('Choisir une carte')}</Link></>}
    </section>
  )
}
