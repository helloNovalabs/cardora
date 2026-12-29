import { useRights } from '../lib/plus'
import { useEffect, useMemo, useState } from 'react'
import { VersionTags } from '../components/CopiesBox'
import { ScanBadge } from '../components/ScanBadge'
import { Link, useSearchParams } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { GAMES, gameName } from '../lib/games'
import { fmt, gradedQty, noted, setQty, unitValue, useCollection, type Owned } from '../lib/store'
import { onRefresh, pricesAt, refreshPrices } from '../lib/refresh'
import { CardFace } from '../components/CardFace'
import { SellSheet } from '../components/SellSheet'
import { Slab } from '../components/Slab'
import { Sheet } from '../components/Sheet'
import { usePhone } from '../lib/usePhone'
import { ISearch } from '../components/Icons'
import { GradeTag, SetMark } from '../components/Marks'
import { RarityMark } from '../components/Rarity'
import { GameMark } from '../components/Logos'

const cardUrl = (c: { game: string; setId: string; id: string }) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
const signed = (n: number) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n))

const FILTERS: [string, (o: Owned) => boolean][] = [
  ['Toutes', () => true],
  ['Doubles', o => o.qty > 1],
  ['Gradées', o => !!o.grade],
  ['Avec prix payé', o => o.buy != null],
  ['Sans prix', o => unitValue(o) == null],
]
const gainOf = (o: Owned) => (o.buy != null && unitValue(o) != null ? ((unitValue(o) ?? 0) - o.buy) * o.qty : null)
const SORTS: [string, (a: Owned, b: Owned) => number][] = [
  ['Les plus chères', (a, b) => (unitValue(b) ?? -1) - (unitValue(a) ?? -1)],
  ['Ajoutées récemment', (a, b) => b.addedAt - a.addedAt],
  ['Plus-value', (a, b) => (gainOf(b) ?? -Infinity) - (gainOf(a) ?? -Infinity)],
  ['Nom', (a, b) => a.card.name.localeCompare(b.card.name)],
  ['Extension', (a, b) => (a.card.setName ?? a.card.setId).localeCompare(b.card.setName ?? b.card.setId) || a.card.number.localeCompare(b.card.number, 'en', { numeric: true })],
]

const GRADED = FILTERS.findIndex(x => x[0] === 'Gradées')
/** Ce que la même carte vaut sans son boîtier. */
const bare = (o: Owned) => unitValue({ ...o, grade: undefined })
/** La carte telle qu'elle est rangée : dans son boîtier si elle est gradée. */
const Piece = ({ o }: { o: Owned }) => (o.grade ? <Slab grade={o.grade} card={o.card} mini><CardFace card={o.card} /></Slab> : <CardFace card={o.card} />)

const BY_SET = SORTS.findIndex(x => x[0] === 'Extension')

const ago = (t: number) => {
  if (!t) return tr('jamais')
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 2) return tr('à l’instant')
  if (m < 60) return tr('il y a {n} min', { n: m })
  const h = Math.round(m / 60)
  return h < 24 ? tr('il y a {n} h', { n: h }) : tr('il y a {n} j', { n: Math.round(h / 24) })
}

export default function Collection() {
  const s = useCollection(), { profit } = useRights()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const game = params.get('jeu') ?? ''
  const filter = Math.max(0, FILTERS.findIndex(f => f[0] === params.get('voir')))
  const [sort, setSort] = useState(0)
  const [list, setList] = useState(() => localStorage.getItem('cardora-col-view') === 'list')
  const [prog, setProg] = useState<[number, number] | null>(null)
  const [copied, setCopied] = useState(false)
  const [sell, setSell] = useState<Owned | null>(null)
  // Au téléphone, les cartes d'abord : le tri, les filtres et les prix sont rangés derrière « Filtrer »
  const phone = usePhone(), [tune, setTune] = useState(false)
  const set = (k: string, v: string) => { const p = new URLSearchParams(params); if (v) p.set(k, v); else p.delete(k); setParams(p, { replace: true }) }

  useEffect(() => onRefresh((d, t) => setProg(d < 0 ? null : [d, t])), [])
  useEffect(() => { refreshPrices() }, [])
  useEffect(() => { localStorage.setItem('cardora-col-view', list ? 'list' : 'grid') }, [list])

  const owned = Object.values(s.owned)
  const games = GAMES.filter(g => owned.some(o => o.card.game === g.id))
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return owned
      .filter(o => (!game || o.card.game === game) && FILTERS[filter][1](o))
      .filter(o => !t || o.card.name.toLowerCase().includes(t) || (o.card.setName ?? '').toLowerCase().includes(t) || o.card.number.toLowerCase() === t)
      .sort(SORTS[sort][1])
  }, [owned, q, game, filter, sort])

  const n = shown.reduce((x, o) => x + o.qty, 0)
  const v = shown.reduce((x, o) => x + (unitValue(o) ?? 0) * o.qty, 0)
  const dbl = owned.filter(o => o.qty > 1)
  const withBuy = shown.filter(o => o.buy != null && unitValue(o) != null)
  const gain = withBuy.length ? withBuy.reduce((x, o) => x + (gainOf(o) ?? 0), 0) : null

  const copyDoubles = () => {
    const txt = dbl.sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0))
      .map(o => `${o.qty - 1} × ${o.card.name} (${o.card.setName ?? o.card.setId}, n° ${o.card.number})${unitValue(o) != null ? `, ${fmt(unitValue(o))}` : ''}`).join('\n')
    navigator.clipboard?.writeText(`${tr('Mes doubles sur Cardora')} :\n${txt}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  if (!owned.length) {
    return (
      <div className="stack fade-in" style={{ gap: 16 }}>
        <h1>{tr('Toutes mes cartes')}</h1>
        <p className="muted">{tr('Tu n’as pas encore de carte.')} <Link className="link" to="/ajouter">{tr('Ajouter une carte')}</Link></p>
      </div>
    )
  }

  const tile = (o: Owned) => {
    const g = profit ? gainOf(o) : null
    return (

      <Link key={o.card.key} to={cardUrl(o.card)} className="mini col-card">
        <div className={'pic' + (o.grade ? ' in-slab' : '')}>
          <Piece o={o} />
          {o.qty > 1 && <span className="col-qty">×{o.qty}</span>}
          <ScanBadge o={o} small className="on-pic" />
        </div>
        <span className="nm">{o.card.rarity && <RarityMark r={o.card.rarity} />}<span className="ellipsis">{o.card.name}</span></span>
        <span className="col-sub">
          <b className="num">{fmt(unitValue(o))}</b>
          {noted(o) && o.grade?.value == null && <small className="muted">{tr('ton prix')}</small>}
          {g != null && Math.round(g) !== 0 && <small className={g > 0 ? 'up' : 'down'}>{signed(g)}</small>}
        </span>
        {filter === GRADED && bare(o) != null && <span className="col-bare">{tr('{p} sans gradation', { p: fmt(bare(o)) })}</span>}
      </Link>
    )
  }

  // Rangée par extension : chaque extension a son titre, son nombre de cartes et sa valeur
  const groups: { key: string; cards: Owned[] }[] = []
  if (sort === BY_SET) for (const o of shown) {
    const key = o.card.game + ':' + o.card.setId
    const g = groups.find(x => x.key === key)
    if (g) g.cards.push(o); else groups.push({ key, cards: [o] })
  }

  const views = (
    <div className="seg col-view" role="group" aria-label={tr('Affichage')}>
      <button className={list ? '' : 'on'} aria-pressed={!list} onClick={() => setList(false)}>{tr('Cartes')}</button>
      <button className={list ? 'on' : ''} aria-pressed={list} onClick={() => setList(true)}>{tr('Liste')}</button>
    </div>
  )
  const kinds = FILTERS.map(([l, f], i) => {
    const c = owned.filter(f).length
    if (i && !c && filter !== i) return null
    return <button key={l} className="chip-btn" aria-pressed={filter === i} onClick={() => set('voir', i ? l : '')}>{tr(l)} <small>{c}</small></button>
  })
  const byGame = games.map(g => <button key={g.id} className="chip-btn" aria-pressed={game === g.id} aria-label={g.name} onClick={() => set('jeu', game === g.id ? '' : g.id)}><GameMark game={g.id} name={g.name} /></button>)
  const fresh = (
    <div className="cs-next">
      {prog
        ? <p><span className="spin" aria-hidden />{tr('Mise à jour des prix')} {prog[1] ? `${prog[0]} / ${prog[1]}` : ''}</p>
        : <p>{tr('Prix mis à jour')} {ago(pricesAt())}</p>}
      {!prog && <button className="btn sm ghost" onClick={() => refreshPrices(true)}>{tr('Mettre à jour')}</button>}
    </div>
  )
  // En tête : les trois plus belles, dans leur boîtier si elles en ont un
  const best = [...shown].filter(o => unitValue(o) != null).sort(SORTS[0][1]).slice(0, 3)
  const inSlab = shown.filter(o => o.grade), slabs = inSlab.reduce((x, o) => x + gradedQty(o), 0), tens = inSlab.reduce((x, o) => x + (parseFloat(o.grade!.g) >= 10 ? gradedQty(o) : 0), 0)
  const many = tr(n > 1 ? '{n} cartes' : '{n} carte', { n }), on = (filter ? 1 : 0) + (game ? 1 : 0)

  return (
    <div className="stack fade-in col" style={{ gap: phone ? 14 : 18 }}>
      <section className={'clh' + (best.length ? '' : ' alone')}>
        <div className="clh-txt">
          <h1>{tr(filter === GRADED ? 'Mes cartes gradées' : 'Toutes mes cartes')}</h1>
          <b className={'clh-v num' + (v >= 100_000 ? ' long' : '')}>{fmt(v)}</b>
          <p>
            <span>{many}</span>
            {filter === GRADED
              ? tens > 0 && <span>{tr(tens > 1 ? 'dont {n} notées 10' : 'dont {n} notée 10', { n: tens })}</span>
              : slabs > 0 && <button type="button" className="link" onClick={() => set('voir', 'Gradées')}>{tr(slabs > 1 ? 'dont {n} gradées' : 'dont {n} gradée', { n: slabs })}</button>}
          </p>
          {gain != null && Math.abs(gain) >= 0.5 && <p><em className={gain > 0 ? 'up' : 'down'}>{signed(gain)}</em> {tr('sur ce que tu as payé')}</p>}
          {!phone && fresh}
        </div>
        {best.length > 0 && <div className={'clh-fan n' + best.length}>{best.map(o => <Link key={o.card.key} to={cardUrl(o.card)} aria-label={o.card.name} className={o.grade ? 'in-slab' : ''}><Piece o={o} /></Link>)}</div>}
      </section>

      {phone && <>
        <div className="col-top">
          <div className="search grow"><ISearch /><input className="field" placeholder={tr('Chercher')} value={q} onChange={e => setQ(e.target.value)} aria-label={tr('Chercher dans ma collection')} /></div>
          <button type="button" className="btn" aria-haspopup="dialog" onClick={() => setTune(true)}>{tr('Filtrer')}{on > 0 && <b className="new-n num">{on}</b>}</button>
        </div>
      </>}
      {tune && (
        <Sheet title={tr('Filtrer')} onClose={() => setTune(false)} foot={<button type="button" className="btn primary" onClick={() => setTune(false)}>{tr('Voir mes cartes')} ({n})</button>}>
          {games.length > 1 && <div><h3>{tr('Jeu')}</h3><div className="col-tune logos">{byGame}</div></div>}
          <div><h3>{tr('Mes cartes')}</h3><div className="col-tune">{kinds}</div></div>
          <div><h3>{tr('Trier')}</h3><div className="col-tune">{SORTS.map(([l], i) => <button key={l} className="chip-btn" aria-pressed={sort === i} onClick={() => setSort(i)}>{tr(l)}</button>)}</div></div>
          <div><h3>{tr('Affichage')}</h3>{views}</div>
          {fresh}
        </Sheet>
      )}

      {!phone && <>
      <div className="po-tools">
        <div className="search grow"><ISearch /><input className="field" placeholder={tr('Chercher dans ma collection')} value={q} onChange={e => setQ(e.target.value)} aria-label={tr('Chercher dans ma collection')} /></div>
        <select className="field sm" value={sort} onChange={e => setSort(Number(e.target.value))} aria-label={tr('Trier')}>
          {SORTS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}
        </select>
        {views}
      </div>

      <div className="po-filters">
        <div className="po-scroll">
          {kinds}
        </div>
        {games.length > 1 && (
          <div className="po-scroll">
            {byGame}
            {game && <button className="link" onClick={() => set('jeu', '')}>{tr('Tous les jeux')}</button>}
          </div>
        )}
      </div></>}

      {filter === 1 && dbl.length > 0 && (
        <div className="box row between wrap" style={{ gap: 10 }}>
          <span className="small">{tr('Tes doubles, à échanger ou à vendre. Copie la liste pour l’envoyer à un ami.')}</span>
          <button className="btn sm primary" onClick={copyDoubles}>{copied ? tr('Liste copiée') : tr('Copier ma liste de doubles')}</button>
        </div>
      )}

      {shown.length === 0 ? <p className="muted small">{tr('Aucune carte ne correspond.')}</p>
        : list ? (
          <div className="col-list">
            {shown.map(o => {
              const g = profit ? gainOf(o) : null
              return (
                <div key={o.card.key} className="col-row">
                  <Link to={cardUrl(o.card)} className="col-pic"><CardFace card={o.card} /></Link>
                  <Link to={cardUrl(o.card)} className="col-txt">
                    <b className="ellipsis">{o.card.name}</b>
                    <small className="ellipsis set-line"><SetMark game={o.card.game} setId={o.card.setId} name={o.card.setName} />{o.grade && <GradeTag by={o.grade.by} g={o.grade.g} size="xs" />}<ScanBadge o={o} small /><VersionTags o={o} />{o.card.setName ?? gameName(o.card.game)}, n° {o.card.number}</small>
                  </Link>
                  <span className="col-val">
                    <b className="num">{fmt(unitValue(o))}</b>
                    {g != null && Math.round(g) !== 0 && <small className={g > 0 ? 'up' : 'down'}>{signed(g)}</small>}
                  </span>
                  <button className="btn sm ghost col-sell" onClick={() => setSell(o)}>{tr('Vendue')}</button>
                  <span className="qty-mini">
                    <button className="btn sm" onClick={() => { if (o.qty > 1 || confirm(tr('Retirer cette carte de ta collection ?'))) setQty(o.card.key, o.qty - 1) }} aria-label={tr('Un de moins')}>−</button>
                    <b>{o.qty}</b>
                    <button className="btn sm" onClick={() => setQty(o.card.key, o.qty + 1)} aria-label={tr('Un de plus')}>+</button>
                  </span>
                </div>
              )
            })}
          </div>
        ) : sort === BY_SET ? (
          groups.map(g => (
            <section key={g.key} className="stack" style={{ gap: 12 }}>
              <div className="col-set">
                <Link to={`/jeux/${g.cards[0].card.game}/${encodeURIComponent(g.cards[0].card.setId)}`}><SetMark game={g.cards[0].card.game} setId={g.cards[0].card.setId} name={g.cards[0].card.setName} /><h2>{g.cards[0].card.setName ?? g.cards[0].card.setId}</h2></Link>
                <span className="muted small">{g.cards.length} {tr(g.cards.length > 1 ? 'cartes' : 'carte')}</span>
                <b className="num">{fmt(g.cards.reduce((x, o) => x + (unitValue(o) ?? 0) * o.qty, 0))}</b>
              </div>
              <div className="col-grid">{g.cards.map(tile)}</div>
            </section>
          ))
        ) : <div className={'col-grid' + (filter === GRADED ? ' slabs' : '')}>{shown.map(tile)}</div>}
      {sell && <SellSheet o={sell} onClose={() => setSell(null)} />}
    </div>
  )
}
