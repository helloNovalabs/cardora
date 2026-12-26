import { usePhone } from '../lib/usePhone'
import { subLabel, subOf } from '../lib/subSeries'
import { getPokeLang } from '../lib/pokeLang'
import { loadPatterns, NO_PATTERNS, type Patterns } from '../components/Versions'
import { t as tr, tn } from '../lib/i18n'
import { VersionTags } from '../components/CopiesBox'
import { ScanBadge } from '../components/ScanBadge'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fillPrices, gameColor, loadSet, type SetData } from '../lib/games'
import { masterStats, withPatternPrices, type MasterInfo, withoutDear } from '../lib/master'
import { MasterSet } from '../components/MasterSet'
import { priceText } from '../components/PriceSource'
import { addCard, fmt, follow, getState, refreshFollowed, removeCard, saveSealed, toEur, unfollow, updatePrices, useCollection, ownedInSet, guessKind, defaultLang, counted } from '../lib/store'
import { CardFace } from '../components/CardFace'
import { LangTag } from '../components/Lang'
import { isSport } from '../lib/sport'
import type { TcgSealed } from '../lib/tcg'
import type { Card, GameId, Price } from '../lib/types'
import { IBack, ICheck, ILeft, IRight } from '../components/Icons'
import { Confetti, Seg } from '../components/Visuals'
import { CountUp } from '../components/CountUp'
import { GradeTag } from '../components/Marks'
import { GameMark } from '../components/Logos'
import { SetLogo, useSetNames } from '../components/SetLogo'
import { hasFr, isFr, rarityLabel, onlyFr, setCardsToFr, usOnly } from '../lib/frNames'
import { namer, type Namer } from '../lib/sealedSearch'
import { BinderMoney } from '../components/BinderMoney'
import { SubSets } from '../components/SubSets'
import { change30 } from '../lib/binderInvest'
import { pctTxt } from '../lib/portfolio'
import { isSecret } from '../lib/secret'
import { frOnly } from '../lib/frOnly'

type Filter = 'all' | 'have' | 'miss' | 'secret'
type View = 'pages' | 'all'
type Order = 'num' | 'down' | 'up' | 'name'
const ORDERS: [Order, string][] = [['num', 'N°'], ['down', 'Prix ↓'], ['up', 'Prix ↑'], ['name', 'Nom']]

const PER_PAGE = 9
/** Le choix « Une de chaque » / « Master set » est gardé d'une extension à l'autre. */
const MASTER = 'cardora-master'
const wantsMaster = () => { try { return localStorage.getItem(MASTER) !== '0' } catch { return true } }
/** « Classeur » (9 par page) ou « Tout voir » (toutes les cartes d'un coup), gardé d'une extension à l'autre. */
const VIEW = 'cardora-set-view'
const savedView = (): View => { try { return localStorage.getItem(VIEW) === 'all' ? 'all' : 'pages' } catch { return 'pages' } }


export default function SetPage() {
  const { game, setId = '' } = useParams() as { game: GameId; setId: string }
  const nav = useNavigate()
  const col = useCollection()
  const ownedNow = useRef(col.owned)
  ownedNow.current = col.owned
  const [data, setData] = useState<SetData | null>(null)
  const [err, setErr] = useState(false)
  const [prices, setPrices] = useState<Record<string, Price>>({})
  const [loadingPrices, setLoadingPrices] = useState(false)
  const [check, setCheck] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(0)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [popped, setPopped] = useState('')
  const [party, setParty] = useState(false)
  const [tries, setTry] = useState(0)
  const [slow, setSlow] = useState(false)
  const [tip, setTip] = useState(false)
  const [order, setOrder] = useState<Order>('num')
  const phone = usePhone()
  const [rar, setRar] = useState('')
  const [view, setView] = useState<View>(savedView)
  const pickView = (v: View) => { setView(v); setPage(0); try { localStorage.setItem(VIEW, v) } catch { /* rien */ } }
  const [added, setAdded] = useState<Record<number, boolean>>({})
  const touchX = useRef(0)
  const [master, setMaster] = useState(wantsMaster)
  const [infos, setInfos] = useState<Record<string, MasterInfo>>({})
  const [patterns, setPatterns] = useState<Patterns>(NO_PATTERNS)

  const fr = useSetNames(game)
  const [named, setNamed] = useState<Namer | null>(null)
  useEffect(() => { let live = true; setNamed(null); namer(game, isFr()).then(n => { if (live) setNamed(n) }).catch(() => {}); return () => { live = false } }, [game])
  useEffect(() => {
    let alive = true
    setData(null); setErr(false); setInfos({}); setPatterns(NO_PATTERNS); setPage(0); setRar(''); setOrder('num')
    // Magic en français : les cartes françaises d'abord, pour ne pas montrer l'anglais une seconde (3 secondes au plus)
    const frCards = (l: Card[]) => setCardsToFr(game, setId, l).then(cards => (game === 'magic' ? onlyFr(cards, c => !!ownedNow.current[c.key]) : cards))
    const ready = isFr() && game === 'magic' ? loadSet(game, setId).then(async all => {
      const late = new Promise<null>(ok => window.setTimeout(() => ok(null), 3000))
      const cards = await Promise.race([frCards(all.cards).catch(() => null), late])
      return cards ? { ...all, cards } : all
    }) : loadSet(game, setId)
    ready.then(all => {
      if (!alive) return
      const d = game === 'pokemon' && getPokeLang() === 'fr' ? frOnly(all, c => !!ownedNow.current[c.key]) : all
      setData(d); setPrices(d.prices); updatePrices(d.prices)
      refreshFollowed({ game, setId: d.set.id, name: getState().followed.find(f => f.game === game && f.setId === d.set.id)?.name ?? d.set.name, total: d.cards.length, logo: d.set.logo })
      // Magic et Lorcana : les noms et les photos en français arrivent juste après (mêmes cartes, mêmes prix)
      if (isFr() && hasFr(game)) frCards(d.cards).then(cards => { if (alive) setData(x => (x ? { ...x, cards } : x)) }).catch(() => { /* on garde l'anglais */ })
      if (game === 'pokemon') {
        setLoadingPrices(true)
        const acc: Record<string, Price> = { ...d.prices }
        const vers: Record<string, MasterInfo> = {}
        fillPrices([...d.cards, ...(d.otherLang?.cards ?? [])], acc, p => { if (alive) { setPrices(p); setInfos({ ...vers }); updatePrices(p) } }, vers).finally(() => alive && setLoadingPrices(false))
      }
    }).catch(() => alive && setErr(true))
    setSlow(false)
    const wait = window.setTimeout(() => setSlow(true), 6000)
    return () => { alive = false; window.clearTimeout(wait) }
  }, [game, setId, tries])

  // Master set : seulement les extensions Pokémon dont on connaît les versions (pas les kits et promos TCGplayer)
  const canMaster = game === 'pokemon' && !!data && !data.set.id.startsWith('tcg-') && data.cards.length > 0
  const inMaster = canMaster && master
  // Les Reverse Pokéball, Masterball… ont leur prix à part chez TCGplayer : cherché une fois, si l'extension en a
  const hasPatterns = inMaster && Object.values(infos).some(i => i.versions.some(v => v.startsWith('reverse-')))
  useEffect(() => {
    if (!hasPatterns || !data) return
    let alive = true
    loadPatterns(data.set.id).then(p => { if (alive) setPatterns(p) })
    return () => { alive = false }
  }, [hasPatterns, data])
  const full = useMemo(() => (data ? withPatternPrices(data.cards, infos, patterns.prices) : infos), [data, infos, patterns])
  // TCGdex ne donne la rareté que dans la fiche de chaque carte : elle arrive avec les prix
  const cards = useMemo(() => (data?.cards ?? []).map(c => (c.rarity || !infos[c.key]?.rarity ? c : { ...c, rarity: infos[c.key].rarity })), [data, infos])
  const ms = useMemo(() => (inMaster ? masterStats(cards, full, col.owned, defaultLang(game), toEur) : null), [inMaster, cards, full, col.owned, game])
  const pickMaster = (on: boolean) => { setMaster(on); try { localStorage.setItem(MASTER, on ? '1' : '0') } catch { /* rien */ } }

  const followedInfo = data && { game, setId: data.set.id, name: fr(data.set.name), total: data.cards.length, logo: data.set.logo }
  const isFollowed = col.followed.some(f => f.game === game && f.setId === (data?.set.id ?? setId))
  const has = (c: Card) => col.owned[c.key]?.qty ?? 0

  const stats = useMemo(() => {
    if (!data) return null
    const missing = data.cards.filter(c => !col.owned[c.key])
    let cost = 0, unknown = 0
    const left: number[] = []
    for (const c of missing) {
      const v = counted(prices[c.key])
      if (v == null) unknown++
      else { cost += v; left.push(v) }
    }
    const priced = missing.filter(c => counted(prices[c.key]) != null).sort((a, b) => toEur(prices[a.key])! - toEur(prices[b.key])!)
    const haveCount = data.cards.length - missing.length
    const value = data.cards.reduce((n, c) => n + (counted(prices[c.key]) ?? 0) * (col.owned[c.key]?.qty ?? 0), 0)
    return { missing, cost, left, unknown, cheapest: priced.slice(0, 8), dearest: priced.slice(-6).reverse(), haveCount, value }
  }, [data, prices, col.owned])

  if (err) return <div className="stack"><button className="back" onClick={() => nav(-1)}><IBack />{tr('Retour')}</button><p className="down">{tr('Impossible de charger cette extension. Réessaie dans un instant.')}</p><button className="btn" style={{ justifySelf: 'start' }} onClick={() => setTry(n => n + 1)}>{tr('Réessayer')}</button></div>
  if (!data || !stats) return (
    <div className="stack" style={{ gap: 16 }}>
      {slow && <p className="muted small" role="status">{tr('Ça prend un peu plus de temps que d’habitude. Reste ici, les cartes arrivent.')}</p>}
      <div className="skel" style={{ height: 60 }} /><div className="skel" style={{ height: 220 }} /><div className="skel" style={{ height: 420 }} />
    </div>
  )

  const rarities = [...new Set(cards.map(c => c.rarity).filter(Boolean) as string[])]
  const pv = (c: Card) => toEur(prices[c.key])
  // Le nombre officiel n'est connu que quand l'extension a plus de cartes que lui (Pokémon : 165 + 42 secrètes)
  const official = data.set.total && data.set.total < cards.length ? data.set.total : 0
  // Secrètes : après le dernier numéro officiel, ou marquées d'une seule lettre (les trois Mew RVB). Les séries spéciales se comptent à part.
  const secretCard = (c: Card) => official > 0 && !subOf(c.id) && (isSecret(c.number, official) || /^[A-Z]$/.test(c.number))
  const secrets = cards.filter(secretCard).length
  const subs = new Map<string, number>()
  for (const c of cards) { const s = game === 'pokemon' ? subOf(c.id) : undefined; if (s) subs.set(subLabel(s), (subs.get(subLabel(s)) ?? 0) + 1) }
  const extras = [...subs.values()].reduce((a, b) => a + b, 0)
  // Ne s'écrit que si le compte tombe juste
  const parts = official && official + secrets + extras === cards.length ? [tr('{n} officielles', { n: official }), ...(secrets ? [tr('{n} secrètes', { n: secrets })] : []), ...[...subs].map(([l, n]) => `${n} ${tr(l)}`)] : []
  const list = cards
    .filter(c => (filter === 'have' ? has(c) : filter === 'miss' ? !has(c) : filter === 'secret' ? secretCard(c) : true))
    .filter(c => !rar || c.rarity === rar)
  if (order === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  else if (order !== 'num') list.sort((a, b) => (pv(a) == null ? 1 : 0) - (pv(b) == null ? 1 : 0) || (order === 'down' ? (pv(b) ?? 0) - (pv(a) ?? 0) : (pv(a) ?? 0) - (pv(b) ?? 0)))
  const step = isDesk() ? 2 : 1
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const p = Math.min(page, pages - 1)
  const pageCards = (i: number) => list.slice(i * PER_PAGE, (i + 1) * PER_PAGE)
  // Jamais 100 % tant qu'il en manque une
  const pct = ms ? (ms.all.total ? Math.floor((ms.all.have / ms.all.total) * 100) : 0) : data.cards.length ? Math.round((stats.haveCount / data.cards.length) * 100) : 0
  const usN = Object.values(prices).filter(x => x.currency === 'USD').length, usd = usN > Object.keys(prices).length / 2
  const sport = isSport(game)
  const sealedList = (data.sealed ?? []) as TcgSealed[]
  // Les chiffres du haut : versions en master set (cartes quand chacune n'en a qu'une), cartes sinon
  const asVersions = !!ms && ms.all.total > cards.length
  const have = ms ? ms.all.have : stats.haveCount, goal = ms ? ms.all.total : cards.length
  const cost = ms ? ms.all.cost : stats.cost, value = ms ? ms.all.value : stats.value, unknown = ms ? ms.all.unknown : stats.unknown
  const cheaper = loadingPrices ? null : withoutDear(ms ? ms.left : stats.left)
  const priced = !sport && game !== 'pokemonzh' && cards.length > 0
  const sportPriced = sport && cards.some(c => prices[c.key])
  const pricedCount = data.cards.filter(c => prices[c.key]).length
  const cardUrl = (c: Card) => `/carte/${game}/${encodeURIComponent(data.set.id)}/${encodeURIComponent(c.id)}`

  const tap = (c: Card) => {
    if (check) {
      if (has(c)) removeCard(c.key)
      else {
        addCard(c, prices[c.key] ?? null, followedInfo ?? undefined)
        setPopped(c.key)
        if (navigator.vibrate) navigator.vibrate(12)
        if (stats.missing.length === 1) { setParty(true); window.setTimeout(() => setParty(false), 3200) }
      }
    } else nav(cardUrl(c))
  }
  const go = (to: number, d: 'next' | 'prev') => { if (to < 0 || to > pages - 1 || to === p) return; setDir(d); setPage(to) }
  const next = () => go(Math.min(pages - 1, p + step), 'next')
  const prev = () => go(Math.max(0, p - step), 'prev')

  const slot = (c: Card) => {
    const q = has(c)
    const pr = prices[c.key]
    // Flèche hausse / baisse sur 30 jours, seulement pour mes cartes
    const ch = q > 0 && !col.owned[c.key]?.grade?.value ? change30(pr?.avg30 ? pr : col.owned[c.key]?.price) : null
    return (
      <button key={c.key} className={'slot ' + (q ? 'have' : 'miss') + (popped === c.key && q ? ' pop' : '')} onClick={() => tap(c)} aria-label={`${c.name}${c.number ? ` n° ${c.number}` : ''}${q ? tr(', dans ta collection') : tr(', manquante')}`}>
        <CardFace card={c} />
        {q > 0 && col.owned[c.key]?.lang && col.owned[c.key].lang !== defaultLang(game) && <span className="slot-lang"><LangTag code={col.owned[c.key].lang} small /></span>}
        {col.owned[c.key]?.grade && <GradeTag by={col.owned[c.key].grade!.by} g={col.owned[c.key].grade!.g} size="xs" className="on-card" />}
        <span className="ok"><ICheck /></span>
        {q > 0 && <ScanBadge o={col.owned[c.key]} small />}
        {q > 0 && <VersionTags o={col.owned[c.key]} slot />}
        {q > 1 && <span className="qty">×{q}</span>}
        {(!sport || pr?.value != null) && <span className="tag" title={ch != null ? tr('{p} sur 30 jours', { p: pctTxt(ch) }) : undefined}>{pr?.value != null ? priceText(pr) : c.number ? `n° ${c.number}` : '–'}{ch != null && Math.abs(ch) >= 2 && <i className={'tag-ch ' + (ch > 0 ? 'up' : 'down')} aria-label={tr('{p} sur 30 jours', { p: pctTxt(ch) })}>{ch > 0 ? '▲' : '▼'}</i>}</span>}
      </button>
    )
  }

  const checker = (
    <button className={'btn sm check-btn' + (check ? ' on' : '')} onClick={() => setCheck(v => !v)}>
      {check ? <><ICheck />{tr('Terminé')}</> : tr('Cocher mes cartes')}
    </button>
  )
  const rail = (cards: Card[], kind: 'cheap' | 'hot') => (
    <div className="rail">
      {cards.map(c => (
        <Link key={c.key} to={cardUrl(c)} className="mini" style={{ width: 104 }}>
          <div className="pic"><CardFace card={c} /></div>
          <span className="nm ellipsis" style={{ fontSize: 12 }}>{c.name}</span>
          <span className={'price-pill ' + kind}>{priceText(prices[c.key])}</span>
        </Link>
      ))}
    </div>
  )

  return (
    <div className="stack" style={{ gap: 20, '--gc': gameColor(game) } as CSSProperties}>
      <button className="back" onClick={() => nav(`/jeux/${game}`)}><IBack /><GameMark game={game} size="sm" /></button>

      <section className="panel set-hero">
        {!sport && <span className="sh-logo"><SetLogo game={game} set={data.set} /></span>}
        <div className="sh-main">
          <h1>{fr(data.set.name)}</h1>
          <p className="sh-count"><b className="num">{have}</b> {tr(asVersions ? 'sur {n} versions' : goal > 1 ? 'sur {n} cartes' : 'sur {n} carte', { n: goal })}<span className="num">{pct} %</span></p>
          <span className="bar"><span style={{ width: `${pct}%` }} /></span>
          {parts.length > 1 && !asVersions && <p className="sh-sec">{parts.join(', ')}</p>}
          <div className="sh-act">
            {followedInfo && (
              <button className={'btn sm' + (isFollowed ? '' : ' primary')} aria-pressed={isFollowed} onClick={() => (isFollowed ? unfollow(game, data.set.id) : follow(followedInfo))}>
                {isFollowed ? <><ICheck />{tr('Dans mes classeurs')}</> : tr('Suivre ce classeur')}
              </button>
            )}
            {canMaster && <Seg value={master ? 'master' : 'one'} onChange={v => pickMaster(v === 'master')} options={[['master', tr('Toutes les versions')], ['one', tr('Une de chaque')]]} />}
          </div>
        </div>
        {priced && (
          <dl className="sh-money">
            <div>
              <dt>{tr('Pour finir')}{!ms && <button className="help" onClick={() => setTip(t => !t)} aria-label={tr("Comment c'est calculé ?")} aria-expanded={tip}>?</button>}</dt>
              <dd className="num">{have === goal ? tr('Complet') : cost === 0 && unknown > 0 ? '–' : <CountUp value={cost} className="num" />}</dd>
              {cheaper && <dd className="sh-less">{tr(cheaper.n > 1 ? '{p} sans les {n} plus chères' : '{p} sans la plus chère', { p: fmt(cheaper.rest), n: cheaper.n })}</dd>}
            </div>
            <div><dt>{tr('Ce que tu as')}</dt><dd className="num sub">{value > 0 ? fmt(value) : '0 €'}</dd></div>
          </dl>
        )}
        {priced && (tip || loadingPrices || unknown > 0) && (
          <div className="sh-foot">
            {tip && !ms && <p className="tip">{tr("On additionne le prix du marché de chaque carte qui te manque (une seule de chaque). C'est une estimation : en achetant malin (lots, échanges), tu peux payer moins.")}</p>}
            {loadingPrices ? <p className="tiny muted">{tr('Je récupère les prix, {a} sur {b}', { a: pricedCount, b: data.cards.length })}</p>
              : unknown > 0 && <p className="tiny muted">{tr(unknown > 1 ? '{n} sans vente connue, non comptées.' : '{n} sans vente connue, non comptée.', { n: unknown })}</p>}
          </div>
        )}
      </section>

      {game === 'pokemon' && getPokeLang() !== 'en' && (data.set.lang === 'en' || data.set.id.startsWith('tcg-')) && (data.enPics == null || data.enPics >= data.cards.length) && (
        <p className="lang-note small"><span className="lang-tag">EN</span>{tr('Les cartes de cette extension sont en anglais : c’est la seule version que Cardora a avec photos et prix.')}</p>
      )}
      {game === 'pokemon' && getPokeLang() !== 'en' && !!data.enPics && (data.set.id.startsWith('tcg-') ? data.enPics < data.cards.length : data.set.lang !== 'en') && (
        <p className="lang-note small"><span className="lang-tag">EN</span>{data.enPics >= data.cards.length
          ? tr('Pas encore de photos françaises pour cette extension : les cartes sont montrées avec leur photo anglaise.')
          : tr(data.enPics > 1 ? '{n} cartes n’ont pas encore de photo française : elles sont montrées avec leur photo anglaise.' : '{n} carte n’a pas encore de photo française : elle est montrée avec sa photo anglaise.', { n: data.enPics })}</p>
      )}
      {!!data.twinPics && <p className="lang-note small">{sport
        ? tn(data.twinPics, '{n} carte n’a pas encore sa photo : tu vois le même joueur sur une autre carte.', '{n} cartes n’ont pas encore leur photo : tu vois le même joueur sur une autre carte.')
        : tn(data.twinPics, '{n} carte n’a pas sa propre photo : tu vois la même carte dans une autre édition.', '{n} cartes n’ont pas leur propre photo : tu vois la même carte dans une autre édition.')}</p>}
      <SubSets game={game} setId={data.set.id} />

      {party && <Confetti />}
      {ms && <MasterSet key={data.set.id} pics={patterns.pics} cards={cards} infos={full} stats={ms} loading={loadingPrices} set={followedInfo ?? undefined} url={cardUrl} />}
      {!ms && <>
      {data.cards.length === 0 ? (
        <section className="panel"><p className="small">{tr(sealedList.length > 0 && !data.set.soon && !(Date.parse(data.set.date ?? '') > Date.now() - 90 * 864e5) ? 'Cette extension n’a pas de liste de cartes. Ses boîtes et ses boosters sont plus bas.' : 'La liste des cartes de cette extension n’est pas encore publiée. Elle apparaîtra ici dès qu’elle le sera.')}</p></section>
      ) : sport ? (
        <section className="panel">
          <span className="kicker">{tr('Les prix')}</span>
          <p className="small" style={{ marginTop: 8 }}>
            {sportPriced ? tr('Prix neufs, à l’unité, chez Panini. Les cartes rares ou d’occasion peuvent valoir autre chose : le lien montre les ventes eBay.')
              : tr("Pour cette collection, il n'existe pas encore de prix fiable. Ouvre une carte pour noter ce que tu l'as payée ou ce qu'elle vaut, avec un lien vers les ventes eBay pour t'aider.")}
          </p>
          <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <a className="btn sm" href={`https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent(data.set.name)}&LH_Sold=1&LH_Complete=1`} target="_blank" rel="noreferrer">{tr('Ventes eBay de cette collection')}</a>
            {(game === 'f1' || data.set.region === 'us') && <a className="btn sm" href={`https://www.sportscardspro.com/search-products?q=${encodeURIComponent(data.set.name)}&type=prices`} target="_blank" rel="noreferrer">{tr('Prix sur SportsCardsPro')}</a>}
          </div>
          <p className="credit" style={{ marginTop: 10 }}>{tr('Photos des vignettes :')} <a href="https://www.laststicker.com/" target="_blank" rel="noreferrer">laststicker.com</a>. {tr('Quand une photo manque, tu vois le même joueur sur une autre carte, ou la boîte de la collection.')}</p>
        </section>
      ) : null}

      {/* La barre reste collée en haut seulement le temps des cartes */}
      {(data.cards.length > 0 || data.otherLang) && <div className="stack" style={{ gap: 14, minWidth: 0 }}>
      <div className="toolbar">
        <Seg value={filter} onChange={v => { setFilter(v); setPage(0) }} options={[['all', tr('Toutes')], ['have', tr("J'ai {n}", { n: stats.haveCount })], ['miss', tr('Manquantes {n}', { n: stats.missing.length })], ...(secrets > 0 ? [['secret', tr('Secrètes {n}', { n: secrets })] as [Filter, string]] : [])]} />
        {!phone && checker}
      </div>
      <div className="chips set-sort" role="group" aria-label={tr('Trier les cartes')}>
        {phone ? (
          <select className="field chip-select" value={order} onChange={e => { setOrder(e.target.value as Order); setPage(0) }} aria-label={tr('Trier les cartes')}>
            {ORDERS.filter(([o]) => !sport || sportPriced || o === 'num' || o === 'name').map(([o, l]) => <option key={o} value={o}>{o === 'num' ? tr('Par numéro') : tr(l)}</option>)}
          </select>
        ) : ORDERS.filter(([o]) => !sport || sportPriced || o === 'num' || o === 'name').map(([o, l]) => <button key={o} className="chip-btn" aria-pressed={order === o} onClick={() => { setOrder(o); setPage(0) }}>{tr(l)}</button>)}
        {rarities.length > 1 && rarities.length <= 30 && (
          <select className="field chip-select" value={rar} onChange={e => { setRar(e.target.value); setPage(0) }} aria-label={tr('Filtrer par rareté')}>
            <option value="">{sport ? tr('Tous les types') : tr('Toutes les raretés')}</option>
            {rarities.map(r => <option key={r} value={r}>{rarityLabel(r)}</option>)}
          </select>
        )}
        {phone && checker}
        {list.length > PER_PAGE && <span className="view-pick"><Seg value={view} onChange={pickView} options={[['pages', tr('Classeur')], ['all', tr('Tout voir')]]} /></span>}
      </div>
      {check && <p className="check-hint"><ICheck />{tr("Touche une carte pour l'ajouter, retouche-la pour la retirer.")}</p>}

      {list.length === 0 ? (
        <p className="muted small empty">{tr("Aucune carte ici pour l'instant.")}</p>
      ) : view === 'all' && list.length > PER_PAGE ? (
        <div className={'binder other all-cards' + (check ? ' checking' : '')}>{list.map(slot)}</div>
      ) : (
        <>
          <div className={'binders' + (check ? ' checking' : '')} key={`${p}-${filter}`} onTouchStart={e => { touchX.current = e.touches[0].clientX }} onTouchEnd={e => {
            const dx = e.changedTouches[0].clientX - touchX.current
            if (Math.abs(dx) > 60) { if (dx < 0) next(); else prev() }
          }}>
            <div className={'binder flip-' + dir}>{pageCards(p).map(slot)}</div>
            {p + 1 < pages && <div className={'binder desk-only flip-' + dir}>{pageCards(p + 1).map(slot)}</div>}
          </div>
          <div className="page-nav">
            <button className="btn round" disabled={p === 0} onClick={prev} aria-label={tr('Page précédente')}><ILeft /></button>
            <div className="stack" style={{ gap: 6, alignItems: 'center' }}>
              <span className="lbl">Page {p + 1}{step === 2 && p + 1 < pages ? `–${p + 2}` : ''} / {pages}</span>
              {pages <= 24 && <div className="dots">{Array.from({ length: pages }, (_, i) => <i key={i} className={i === p || (step === 2 && i === p + 1) ? 'on' : ''} />)}</div>}
            </div>
            <button className="btn round" disabled={p >= pages - step} onClick={next} aria-label={tr('Page suivante')}><IRight /></button>
          </div>
          <p className="muted tiny mob-only" style={{ textAlign: 'center' }}>{tr('Glisse le classeur pour tourner les pages')}</p>
        </>
      )}

      {data.otherLang && (
        <section className="stack other-lang" style={{ gap: 8 }}>
          <div className="sec-h"><h2>{tr('Sorties seulement en anglais')}</h2><span className="muted small">{data.otherLang.cards.length}</span></div>
          <p className="muted tiny" style={{ marginTop: -4 }}>{tr('Ces cartes de l’extension n’existent pas en français. Elles ne comptent pas dans le classeur.')}</p>
          <div className={'binder other' + (check ? ' checking' : '')}>{data.otherLang.cards.map(slot)}</div>
        </section>
      )}

      </div>}

      {priced && stats.cheapest.length > 0 && (
        <section className="panel finish">
          <div className="stack" style={{ gap: 4, minWidth: 0 }}>
            <h3>{tr('Pour avancer pas cher')}</h3>{rail(stats.cheapest, 'cheap')}
            <h3>{tr('Les plus chères qui te manquent')}</h3>{rail(stats.dearest, 'hot')}
          </div>
          <p className="muted tiny">{tr(usd ? 'Prix TCGplayer convertis depuis le dollar.' : game === 'pokemon' ? 'Prix Cardmarket pour une carte en bon état.' : usN ? 'Prix Cardmarket du moment. Quelques cartes gardent le prix américain, converti en euros.' : 'Prix Cardmarket du moment.')}</p>
        </section>)}

      {sealedList.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <div className="sec-h"><h2>{tr('Produits scellés de cette extension')}</h2><span className="muted small">{sealedList.length}</span></div>
          <p className="muted tiny" style={{ marginTop: -4 }}>{tr('Prix TCGplayer convertis depuis le dollar, mis à jour chaque jour. Ajoute-en un à ton scellé : son prix suivra tout seul.')}</p>
          <div className="rail">
            {sealedList.filter(x => !(isFr() && usOnly(x.name))).slice(0, 30).map(x => { const nm = named?.item(x, data.set).name ?? x.name; return (
              <div key={x.id} className="sealed-mini">
                <div className="pic">{x.image ? <img src={x.image} alt="" loading="lazy" /> : <span className="muted tiny">{tr('Pas de photo')}</span>}</div>
                <span className="nm" title={nm}>{nm}</span>
                <span className="price-pill">{x.price ? fmt(toEur(x.price)!) : tr('Pas de prix')}</span>
                <button className={'btn sm' + (added[x.id] ? '' : ' primary')} disabled={added[x.id]} onClick={() => {
                  saveSealed({
                    id: `tcg-${x.id}`, game, kind: guessKind(x.name), name: nm, setName: fr(data.set.name), logo: data.set.logo,
                    qty: 1, buy: null, value: x.price?.value != null ? Math.round(toEur(x.price)! * 100) / 100 : null,
                    valueAt: x.price ? Date.now() : null, addedAt: Date.now(), image: x.image || undefined, src: x.src,
                  })
                  setAdded(a => ({ ...a, [x.id]: true }))
                }}>{added[x.id] ? tr('✓ Ajouté') : tr('Ajouter')}</button>
              </div>
            ) })}
          </div>
        </section>
      )}
      </>}

      <BinderMoney mine={ownedInSet(col, game, data.set.id)} url={cardUrl} />
    </div>
  )
}

const isDesk = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches
