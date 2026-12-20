import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import { pctTxt, signed, type Position } from '../lib/portfolio'
import { bestWorst, groupReturns, portfolio30, sellAll, type Group } from '../lib/investPlus'
import type { GameId } from '../lib/types'
import { useMarketIndex } from './Market'
import { GameMark } from './Logos'
import { SetMark } from './Marks'
import { FEES } from './SellSheet'
import { sellSignals, HOT_PCT } from '../lib/sellAlerts'
import { posUrl } from '../lib/portfolio'
import { EmailAlerts } from './InvestTools'
import { PosPic } from '../pages/Invest'

const money = (n: number) => signed(n, fmt)
const cls = (n: number | null) => (n == null ? 'muted' : n >= 0 ? 'up' : 'down')

function GroupName({ g, by }: { g: Group; by: 'game' | 'set' }) {
  if (by === 'game') return <GameMark game={g.game} name={g.label} />
  if (g.setId?.startsWith('scelle:')) return <><GameMark game={g.game} size="xs" /><span className="ellipsis">{g.label}</span></>
  return <><SetMark game={g.game as GameId} setId={g.setId!} name={g.label} /><span className="ellipsis">{g.label}</span></>
}

const groupUrl = (g: Group, by: 'game' | 'set') =>
  by === 'game' || g.setId?.startsWith('scelle:') ? `/investir/positions?jeu=${g.game}` : `/jeux/${g.game}/${encodeURIComponent(g.setId!)}`

/** Rendement par jeu ou par extension : valeur, part du portefeuille, gain sur ce qui a été payé. */
export function Returns({ pos }: { pos: Position[] }) {
  const [by, setBy] = useState<'game' | 'set'>('game')
  const [all, setAll] = useState(false)
  const rows = useMemo(() => groupReturns(pos, by), [pos, by])
  if (!rows.length) return null
  const total = rows.reduce((n, r) => n + r.value, 0) || 1
  const shown = all ? rows : rows.slice(0, 8)
  return (
    <section className="stack">
      <div className="sec-h">
        <h2>{tr('Rendement')}</h2>
        <div className="chips">
          <button className="chip-btn" aria-pressed={by === 'game'} onClick={() => { setBy('game'); setAll(false) }}>{tr('Par jeu')}</button>
          <button className="chip-btn" aria-pressed={by === 'set'} onClick={() => { setBy('set'); setAll(false) }}>{tr('Par extension')}</button>
        </div>
      </div>
      <div className="bygame">
        {shown.map(r => (
          <Link key={r.key} to={groupUrl(r, by)} className="bygame-row">
            <span className="bg-name"><b className="bg-label"><GroupName g={r} by={by} /></b><small>{r.n} {tr(r.n > 1 ? 'objets' : 'objet')}</small></span>
            <span className="bg-bar"><u style={{ width: (r.value / total) * 100 + '%' }} /></span>
            <b className="num">{fmt(r.value)}</b>
            <span className={'bg-gain ' + cls(r.pct)} title={r.gain != null ? money(r.gain) : undefined}>{pctTxt(r.pct)}</span>
          </Link>
        ))}
      </div>
      {rows.length > 8 && <button className="btn sm ghost" style={{ justifySelf: 'start' }} onClick={() => setAll(a => !a)}>{all ? tr('Moins') : tr('Voir les {n}', { n: rows.length })}</button>}
      <p className="muted tiny">{tr('Le pourcentage compare la valeur du jour à ce que tu as payé, seulement pour les objets dont tu as noté le prix d’achat.')}</p>
    </section>
  )
}

/** Les extensions qui rapportent le plus, et celles qui coûtent le plus. */
export function BestWorstSets({ pos }: { pos: Position[] }) {
  const { best, worst } = useMemo(() => bestWorst(groupReturns(pos, 'set')), [pos])
  if (!best.length && !worst.length) return null
  const list = (l: Group[], empty: string) => l.length ? l.map(g => (
    <Link key={g.key} to={groupUrl(g, 'set')} className="bw-row">
      <span className="bg-name"><b className="bg-label"><GroupName g={g} by="set" /></b></span>
      <span className="bw-right"><b className={'num ' + cls(g.pct)}>{pctTxt(g.pct)}</b><small className="muted">{money(g.gain!)}</small></span>
    </Link>
  )) : <p className="muted small">{tr(empty)}</p>
  return (
    <div className="pf-two">
      <section className="stack">
        <div className="sec-h"><h2>{tr('Meilleures extensions')}</h2></div>
        <div className="box tr-list">{list(best, 'Aucune extension en gain pour l’instant.')}</div>
      </section>
      <section className="stack">
        <div className="sec-h"><h2>{tr('Pires extensions')}</h2></div>
        <div className="box tr-list">{list(worst, 'Aucune extension en perte.')}</div>
      </section>
    </div>
  )
}

/** Mon portefeuille face au marché, sur 30 jours. */
export function PortfolioVsMarket({ pos }: { pos: Position[] }) {
  const idx = useMarketIndex()
  const mine = useMemo(() => portfolio30(pos), [pos])
  if (mine.ch30 == null || idx == null) return null
  const gap = mine.ch30 - idx.avg30
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Mon portefeuille face au marché')}</h2><span className="muted small">{tr('30 jours')}</span></div>
      <div className="box vs">
        <div className="vs-col"><span>{tr('Mon portefeuille')}</span><b className={'num ' + cls(mine.ch30)}>{pctTxt(mine.ch30)}</b></div>
        <div className="vs-col"><span>{tr('Le marché')}</span><b className={'num ' + cls(idx.avg30)}>{pctTxt(idx.avg30)}</b></div>
        <p className="small">
          {Math.abs(gap) < 0.5
            ? tr('Ton portefeuille suit le marché ce mois-ci.')
            : gap > 0
              ? tr('Ton portefeuille fait mieux que le marché ce mois-ci, de {p} points.', { p: Math.abs(gap).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) })
              : tr('Ton portefeuille fait moins bien que le marché ce mois-ci, de {p} points.', { p: Math.abs(gap).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) })}
        </p>
        <p className="muted tiny">
          {tr('Prix du jour comparé à la moyenne sur 30 jours. Le marché : les cartes rares des dernières extensions Pokémon.')}
          {mine.share < 95 && <> {tr('Calculé sur {p} % de ton portefeuille (le reste n’a pas encore assez de relevés).', { p: Math.round(mine.share) })}</>}
        </p>
      </div>
    </section>
  )
}

const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0 }

/** « Si je vends tout aujourd'hui » : ce que je toucherais vraiment, frais du site et envoi déduits. */
export function SellAll({ pos }: { pos: Position[] }) {
  const [fee, setFee] = useState(1)
  const [ship, setShip] = useState('')
  const r = useMemo(() => sellAll(pos, FEES[fee][1], toNum(ship)), [pos, fee, ship])
  if (r.gross <= 0) return null
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Si je vends tout aujourd’hui')}</h2></div>
      <div className="box stack" style={{ gap: 14 }}>
        <div className="stack" style={{ gap: 8 }}>
          <span className="kicker">{tr('Où')}</span>
          <div className="chips wrap">
            {FEES.map(([l, f], i) => <button key={l} className="chip-btn" aria-pressed={fee === i} onClick={() => setFee(i)}>{tr(l)}{f ? ` (${f} %)` : ''}</button>)}
          </div>
        </div>
        <label className="stack" style={{ gap: 8, maxWidth: 260 }}>
          <span className="kicker">{tr('Envoi par objet, en euros')}</span>
          <input className="field" inputMode="decimal" value={ship} onChange={e => setShip(e.target.value)} placeholder={tr('Par ex. 1,50')} />
        </label>
        <div className="sell-sum">
          <div><span>{tr('Au prix du jour')}</span><b className="num">{fmt(r.gross)}</b></div>
          {r.fees > 0 && <div><span>{tr('Frais du site')}</span><b className="num">−{fmt(r.fees)}</b></div>}
          {r.ship > 0 && <div><span>{tr('Envoi ({n} objets)', { n: r.items })}</span><b className="num">−{fmt(r.ship)}</b></div>}
          <div><span>{tr('Tu touches')}</span><b className="num">{fmt(r.net)}</b></div>
          {r.gain != null && <div><span>{tr('Bénéfice sur ce que tu as payé')}</span><b className={'num ' + cls(r.gain)}>{money(r.gain)}</b></div>}
        </div>
        <p className="muted tiny">
          {tr('Estimation : en vrai, on vend souvent un peu sous le prix du jour.')}
          {r.noBuy > 0 && <> {tr(r.noBuy > 1 ? '{n} objets sans prix d’achat ne comptent pas dans le bénéfice.' : '{n} objet sans prix d’achat ne compte pas dans le bénéfice.', { n: r.noBuy })}</>}
          {r.noPrice > 0 && <> {tr(r.noPrice > 1 ? '{n} objets n’ont pas de prix du jour.' : '{n} objet n’a pas de prix du jour.', { n: r.noPrice })}</>}
        </p>
      </div>
    </section>
  )
}

/** « Bon moment pour vendre ? » : prix visé atteint, ou carte qui flambe sur 30 jours. */
export function SellNow({ pos, quiet = false }: { pos: Position[]; quiet?: boolean }) {
  const list = useMemo(() => sellSignals(pos), [pos])
  if (quiet && !list.length) return null
  const hasTarget = pos.some(p => p.owned?.sell != null)
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Bon moment pour vendre ?')}</h2>{list.length > 0 && <span className="muted small">{list.length}</span>}</div>
      <div className="box stack" style={{ gap: 12 }}>
        {list.length ? (
          <div className="tr-list">
            {list.slice(0, 8).map(({ p, target, hot }) => (
              <Link key={p.id} to={posUrl(p)} className="sn-row">
                <span className="sn-pic"><PosPic p={p} /></span>
                <span className="sn-txt">
                  <b className="ellipsis">{p.qty > 1 ? `${p.qty} × ` : ''}{p.name}</b>
                  <small className="muted">
                    {target != null && tr('Ton prix est atteint (tu visais {t})', { t: fmt(target) })}
                    {target != null && hot != null && ', '}
                    {hot != null && tr('{p} sur 30 jours', { p: pctTxt(hot) })}
                  </small>
                </span>
                <span className="sn-right"><b className="num">{fmt(p.unit!)}</b>{p.gain != null && <small className={cls(p.gain)}>{money(p.gain)}</small>}</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted small">{hasTarget ? tr('Aucune carte n’a atteint ton prix de vente, et aucune ne flambe en ce moment.') : tr('Aucune carte ne flambe en ce moment. Pour être prévenu à ton prix, ouvre une carte, onglet « Ma carte », et note « Je la vendrais à ».')}</p>
        )}
        <p className="muted tiny">{tr('Une carte flambe quand elle vaut au moins {p} % de plus que sa moyenne sur 30 jours. Ce n’est pas un conseil de vente : c’est à toi de voir.', { p: HOT_PCT })}</p>
        <EmailAlerts />
      </div>
    </section>
  )
}
