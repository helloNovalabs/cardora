import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import { pctTxt, posUrl, type Position } from '../lib/portfolio'
import { groupReturns, sellAll, type Group } from '../lib/investPlus'
import { gameColor } from '../lib/games'
import type { GameId } from '../lib/types'
import { GameLogo } from './Logos'
import { SetMark } from './Marks'
import { FEES } from './SellSheet'
import { sellSignals, HOT_PCT } from '../lib/sellAlerts'
import { EmailAlerts } from './InvestTools'
import { Pill, Pills, PosPic, money, tone } from './Money'

const isBox = (g: Group) => g.setId?.startsWith('scelle:')
/** Une extension où il n'y a que du scellé : la photo du produit (le logo du jeu se répéterait à chaque ligne). */
const boxOf = (pos: Position[], g: Group) => pos.find(p => p.sealed && p.game === g.game && 'scelle:' + (p.sealed.setName || p.sealed.name) === g.setId)!
const groupUrl = (g: Group, by: 'game' | 'set') =>
  by === 'game' || isBox(g) ? `/investir/positions?jeu=${g.game}` : `/jeux/${g.game}/${encodeURIComponent(g.setId!)}`

/** Par jeu (une tuile à la couleur du jeu) ou par extension (des barres) : la valeur, la part, ce que ça rapporte. */
export function Groups({ pos }: { pos: Position[] }) {
  // Un seul jeu : « Pokémon, 100 % » n'apprend rien, on montre les extensions
  const one = new Set(pos.filter(p => p.value > 0).map(p => p.game)).size < 2
  const [pick, setBy] = useState<'game' | 'set'>('game'), by = one ? 'set' : pick
  const [all, setAll] = useState(false)
  const rows = useMemo(() => groupReturns(pos, by).filter(r => r.value > 0), [pos, by])
  if (!rows.length || (one && rows.length < 2)) return null
  const total = rows.reduce((n, r) => n + r.value, 0) || 1, max = rows[0].value
  const share = (r: Group) => { const p = (r.value / total) * 100; return p < 1 ? tr('moins de 1 %') : `${Math.round(p)} %` }
  return (
    <section className="iv-sec">
      <header><h2>{tr(one ? 'Ce que rapporte chaque extension' : 'Ce que rapporte chaque jeu')}</h2>
        {!one && <Pills label={tr('Regrouper')} value={by} onChange={v => { setBy(v); setAll(false) }} options={[['game', tr('Par jeu')], ['set', tr('Par extension')]]} />}</header>
      {by === 'game' ? (
        <div className={'iv-games n' + Math.min(4, rows.length)}>
          {rows.slice(0, all ? undefined : 8).map(r => (
            <Link key={r.key} to={groupUrl(r, by)} className="iv-game" style={{ '--gc': gameColor(r.game), '--w': `${(r.value / total) * 100}%` } as CSSProperties}>
              <span className="iv-game-logo"><GameLogo game={r.game} name={r.label} /></span>
              <span className="iv-game-bar"><i /></span>
              <span className="iv-game-val"><b>{fmt(r.value)}</b><Pill v={r.pct} /></span>
              <small>{share(r)}, {r.n} {tr(r.n > 1 ? 'objets' : 'objet')}</small>
            </Link>
          ))}
        </div>
      ) : (
        <div className="iv-panel iv-sets">
          {rows.slice(0, all ? undefined : 8).map(r => (
            <Link key={r.key} to={groupUrl(r, by)} style={{ '--gc': gameColor(r.game), '--w': `${(r.value / max) * 100}%` } as CSSProperties}>
              <span className="iv-set-logo">{isBox(r) ? <PosPic p={boxOf(pos, r)} /> : <SetMark game={r.game as GameId} setId={r.setId!} name={r.label} big />}</span>
              <span className="iv-set-name"><b>{r.label}</b><span><i /></span></span>
              <span className="iv-set-val"><b>{fmt(r.value)}</b><Pill v={r.pct} /></span>
            </Link>
          ))}
        </div>
      )}
      {rows.length > 8 && <button type="button" className="btn" onClick={() => setAll(a => !a)}>{all ? tr('Moins') : tr('Voir les {n}', { n: rows.length })}</button>}
    </section>
  )
}

const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : 0 }

/** « Si je vends tout » : ce que je toucherais, frais du site et envoi déduits. */
export function SellAll({ pos }: { pos: Position[] }) {
  const [fee, setFee] = useState('1')
  const [ship, setShip] = useState('')
  const r = useMemo(() => sellAll(pos, FEES[Number(fee)][1], toNum(ship)), [pos, fee, ship])
  if (r.gross <= 0) return null
  const w = (n: number) => ({ '--w': `${(Math.max(0, n) / r.gross) * 100}%` }) as CSSProperties
  return (
    <section className="iv-panel iv-all">
      <div className="iv-all-ask">
        <h2>{tr('Et si tu vendais tout ?')}</h2>
        <Pills label={tr('Où')} value={fee} onChange={setFee} options={FEES.map(([l, f], i) => [String(i), tr(l) + (f ? ` (${f} %)` : '')])} />
        <label className="iv-ship"><span>{tr('Envoi par objet')}</span><span className="iv-eur"><input className="field" inputMode="decimal" value={ship} onChange={e => setShip(e.target.value)} placeholder="0" /><i>€</i></span></label>
      </div>
      <div className="iv-all-get">
        <span>{tr('Tu touches')}</span>
        <b className="iv-big">{fmt(r.net)}</b>
        <div className="iv-stack" aria-hidden><i className="won" style={w(r.net)} />{r.fees > 0 && <i className="lost" style={w(r.fees)} />}{r.ship > 0 && <i className="ship" style={w(r.ship)} />}</div>
        <p>{r.fees > 0 && <>{tr('Frais du site')} <b>−{fmt(r.fees)}</b> </>}{r.ship > 0 && <>{tr('Envoi ({n} objets)', { n: r.items })} <b>−{fmt(r.ship)}</b> </>}{r.gain != null && <>{tr('Bénéfice sur ce que tu as payé')} <b className={tone(r.gain)}>{money(r.gain)}</b></>}</p>
        <small>{tr('Estimation : en vrai, on vend souvent un peu sous le prix du jour.')}</small>
      </div>
    </section>
  )
}

/** « Bon moment pour vendre ? » : prix visé atteint, ou carte qui flambe sur 30 jours. */
export function SellNow({ pos }: { pos: Position[] }) {
  const list = useMemo(() => sellSignals(pos), [pos])
  if (!list.length) return null
  return (
    <section className="iv-sec">
      <header><div><h2>{tr('Bon moment pour vendre ?')}</h2><p>{tr('Ton prix est atteint, ou la carte vaut au moins {p} % de plus que sa moyenne du mois. À toi de voir.', { p: HOT_PCT })}</p></div></header>
      <div className="iv-now">
        {list.slice(0, 6).map(({ p, target, hot }) => (
          <Link key={p.id} to={posUrl(p)} className={target != null ? 'hit' : ''}>
            <span className={'iv-now-pic' + (p.card ? '' : ' iv-prod')}><PosPic p={p} /></span>
            <span><b>{p.name}</b><strong>{fmt(p.unit!)}</strong>
              <small>{target != null ? tr('tu visais {t}', { t: fmt(target) }) : tr('{p} ce mois-ci', { p: pctTxt(hot) })}{p.gain != null && <>, <em className={tone(p.gain)}>{money(p.gain)}</em></>}</small></span>
          </Link>
        ))}
      </div>
      <EmailAlerts />
    </section>
  )
}
