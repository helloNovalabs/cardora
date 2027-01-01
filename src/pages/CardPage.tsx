import { useTitle } from '../lib/title'
import { isSold, priceRange } from '../lib/priceAvg'
import { WishBox } from '../components/InvestTools'
import { useAlertRoom, useRights } from '../lib/plus'
import { Locked } from '../components/Locked'
import { loadPatterns, TwinStrip, VersionPic, VersionStrip } from '../components/Versions'
import { CopiesBox } from '../components/CopiesBox'
import { copiesOf, nextToRemove } from '../lib/copies'
import { versionLabel, versionsForGame } from '../lib/versions'
import { COMPANIES, NOTES, Slab, TOP } from '../components/Slab'
import { estimateGraded, type GradedEstimate } from '../lib/graded'
import { ScanBadge } from '../components/ScanBadge'
import { t as tr, loc } from '../lib/i18n'
import { useMemo, useEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { gameColor, gameName, imgLarge, isTcgOnly, loadCard, loadSet, picFallback, pokemonDetail, type PokeDetail } from '../lib/games'
import { FEES, SellSheet } from '../components/SellSheet'
import { GradeTag, SetMark } from '../components/Marks'
import { currentMode } from '../lib/mode'
import { PriceHistory, useHistory } from '../components/PriceHistory'
import { SiteTable, StockHead } from '../components/StockHead'
import { isSport, sportBrand } from '../lib/sport'
import { EST_TEXT, estLabel, PriceSource, priceText } from '../components/PriceSource'
import { MyPrice } from '../components/MyPrice'
import { YourPrice } from '../components/YourPrice'
import { CardMarket } from '../components/CardMarket'
import { GradedPrices, Variants, ebayRawSold, useGraded, type Graded } from '../components/PriceMore'
import { PriceVerdict } from '../components/PriceVerdict'
import { BoughtButton } from '../components/PurchaseSheet'
import { annualize, pctTxt, since } from '../lib/portfolio'
import { addCard, counted, noted, dayInput, defaultLang, fmt, fromDayInput, removeCard, setBought, setBuy, setCardLang, setSell, setGrade, toEur, totals, useCollection, USD_TO_EUR, unitValue, type Grade, type Owned } from '../lib/store'
import { LangPicker, buyLang, cardLinks } from '../components/Lang'
import { VendorList } from '../components/Vendors'
import { GradeCalc } from '../components/GradeCalc'
import { cardsToFr, hasFr, isFr, loadMons, numberIn, rarityLabel } from '../lib/frNames'
import { fromTwin } from '../lib/twins'
import { CardFace, PortraitCredit } from '../components/CardFace'
import type { MasterInfo } from '../lib/master'
import { cardTitle, foilInfo, jpTwins, jpVersion } from '../lib/mirror'
import type { Card, GameId, Price, SetInfo } from '../lib/types'
import { ShareTo } from '../components/ShareTo'
import { IBack, ILeft, IPlus, IRight, ISend, IShare, ISwap } from '../components/Icons'
import { HoloCard, PriceChart } from '../components/Visuals'
import { toast } from '../lib/toast'
import { usePhone } from '../lib/usePhone'
import { GameMark } from '../components/Logos'

type Tab = 'price' | 'inv' | 'buy' | 'mine' | 'grade'
type Row = Tab | 'versions' | 'facts'
const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

export default function CardPage() {
  const { game, setId = '', id = '' } = useParams() as { game: GameId; setId: string; id: string }
  const nav = useNavigate()
  const col = useCollection()
  const canProfit = useRights().profit
  const [card, setCard] = useState<Card | null>(null)
  const [price, setPrice] = useState<Price | null>(null)
  const [err, setErr] = useState(false)
  const [tell, setTell] = useState(false)
  const [tab, setTab] = useState<Tab>('price')
  const [bump, setBump] = useState(0)
  const phone = usePhone()
  useTitle(card && [cardTitle(card), card.number].filter(Boolean).join(' ') + `, ${gameName(game)}`)
  const [row, setRow] = useState<Row | null>(null)
  const [more, setMore] = useState(false)
  const [selling, setSelling] = useState(false)
  const [detail, setDetail] = useState<PokeDetail | null>(null)
  const [kin, setKin] = useState<{ twins: Card[]; prices: Record<string, Price>; info?: MasterInfo } | null>(null)
  const [around, setAround] = useState<{ prev?: Card; next?: Card; idx: number; count: number; set: SetInfo } | null>(null)

  // La version montrée en grand (« ?v=reverse-pokeball » depuis une extension) ; un motif a sa propre photo
  const [ver, setVer] = useState<{ v: string; pic?: string }>({ v: '' })
  useEffect(() => {
    const v = new URLSearchParams(location.search).get('v') ?? ''
    setVer({ v: /^[a-z0-9-]*$/.test(v) && v !== 'normal' ? v : '' })
  }, [game, setId, id])
  useEffect(() => {
    const v = ver.v, n = decodeURIComponent(id).match(/-0*(\d+)$/)?.[1]
    if (!v.startsWith('reverse-') || !n) return
    let live = true
    loadPatterns(setId).then(p => { const pic = p.pics[`${n}|${v}`]; if (live && pic) setVer(x => (x.v === v && x.pic !== pic ? { v, pic } : x)) })
    return () => { live = false }
  }, [ver.v, setId, id])

  useEffect(() => {
    setCard(null); setErr(false); setDetail(null)
    setTab(location.hash === '#ma-carte' && col.owned[`${game}:${id}`] ? 'mine' : currentMode() === 'inv' && col.owned[`${game}:${id}`] ? 'inv' : 'price')
    setRow(location.hash === '#ma-carte' && col.owned[`${game}:${id}`] ? 'mine' : null); setMore(false)
    let same = true
    loadCard(game, setId, id).then(async r => {
      // En français : le nom et l'image de la version française, quand elle existe
      const c = isFr() && hasFr(game) ? (await cardsToFr([r.card]).catch(() => [r.card]))[0] : r.card
      if (same) { setCard(c); setPrice(r.price) }
    }).catch(() => { if (same) setErr(true) })
    if (game === 'pokemon') loadMons().catch(() => {})
    if (game === 'pokemon' && !/^\d+$/.test(id)) pokemonDetail(id).then(setDetail).catch(() => {})
    // La carte d'avant et celle d'après dans l'extension (l'extension est déjà en cache la plupart du temps)
    let live = true
    setAround(null); setKin(null)
    loadSet(game, setId).then(d => {
      const i = d.cards.findIndex(c => c.id === id)
      if (live && i >= 0) setAround({ prev: d.cards[i - 1], next: d.cards[i + 1], idx: i + 1, count: d.cards.length, set: d.set })
      // Les autres versions : Mirror japonaises (une carte chacune), motifs des cartes chinoises
      if (live && i >= 0 && (game === 'pokemonjp' || d.infos)) setKin({ twins: game === 'pokemonjp' ? jpTwins(d.cards[i], d.cards) : [], prices: d.prices, info: d.infos?.[d.cards[i].key] })
    }).catch(() => {})
    return () => { live = false; same = false }
  }, [game, setId, id])
  // Flèches du clavier : carte d'avant / d'après
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName) || document.querySelector('.sheet-bg')) return
      const c = e.key === 'ArrowLeft' ? around?.prev : e.key === 'ArrowRight' ? around?.next : undefined
      if (c) nav(cardUrl(c), { replace: true })
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [around, nav])
  // Ventes eBay des cartes gradées : Pokémon (numéro TCGplayer donné par TCGdex) et Pokémon japonais (déjà un produit TCGplayer)
  const graded = useGraded(game === 'pokemon' ? detail?.tp : game === 'pokemonjp' ? Number(id) : undefined)
  const own = col.owned[`${game}:${id}`]
  const rawHist = useHistory(`${game}:${id}`, price?.currency ?? 'EUR')
  // Carte ancienne : nos relevés sont bruts, on les met à l'échelle « bon état » pour comparer ce qui est comparable
  const hist = useMemo(() => (isSold(price) ? [] : price?.k && rawHist ? rawHist.map(p => ({ ...p, v: p.v * price.k! })) : rawHist), [rawHist, price])
  // Ma carte gradée sans valeur notée : la médiane des ventes de sa note, sinon une estimation (marquée comme telle)
  const rawEur = toEur(price)
  useEffect(() => {
    const gr = own?.grade
    if (!gr || (gr.value != null && !gr.auto)) return
    const e = estimateGraded(rawEur, gr, graded?.grades, USD_TO_EUR)
    if (!e) return
    const est = e.from !== 'sales'
    if (gr.value !== e.eur || !!gr.est !== est) setGrade(own.card.key, { ...gr, value: e.eur, auto: true, est })
  }, [graded, rawEur, own?.grade?.by, own?.grade?.g])

  if (err) return <div className="stack"><button className="back" onClick={() => nav(-1)}><IBack />{tr('Retour')}</button><p className="down">{tr("Carte introuvable pour l'instant.")}</p></div>
  if (!card) return (
    <div className="cp"><div className="cp-grid"><div className="cp-stage"><div className="skel card-big" style={{ aspectRatio: '63/88' }} /></div><div className="cp-info"><div className="skel" style={{ height: 70 }} /><div className="skel" style={{ height: 110 }} /><div className="skel" style={{ height: 56 }} /></div></div></div>
  )

  const q = col.owned[card.key]?.qty ?? 0
  const grade = col.owned[card.key]?.grade ?? null
  const add = () => { addCard(card, price); setBump(b => b + 1); if (navigator.vibrate) navigator.vibrate(12); toast(q > 0 ? tr('Un exemplaire de plus') : tr('Ajoutée à ta collection'), { img: card.image }) }

  // Une version à motif (Reverse Pokéball…) a sa propre photo
  const info = detail?.master ?? kin?.info ?? foilInfo(card, price), mirror = info?.foils?.[ver.v]
  const vsrc = ver.pic ?? info?.pics?.[ver.v], vpic = vsrc?.replace('_400w', '_in_1000x1000').replace('/low.webp', '/high.webp')
  const face = vpic ? <HoloCard key={vpic} src={vpic} backup={async () => vsrc ?? ''} alt={`${card.name}, ${tr(versionLabel(ver.v))}`} rare className="card-big" /> : (mirror || ver.v.startsWith('reverse') || card.extra?.foil) && card.image ? <HoloCard src="" alt={`${card.name}, ${tr(versionLabel(ver.v))}`} className="card-big" face={<VersionPic card={{ ...card, image: imgLarge(card) }} v={ver.v} foil={detail?.master?.foil} own={mirror} />} /> : <HoloCard src={card.image ? imgLarge(card) : ''} backup={() => picFallback({ ...card, image: imgLarge(card) })} face={card.image ? undefined : <CardFace card={card} big />} alt={card.name} rare={!/^(common|commune|c)$/i.test(card.rarity ?? '')} className={[!grade && 'card-big', card.extra?.wide && 'wide'].filter(Boolean).join(' ')} />
  const invFirst = currentMode() === 'inv' && q > 0
  const pane = (tab === 'mine' || tab === 'inv') && q === 0 ? 'price' : tab
  const invTab: [Tab, string][] = q > 0 ? [['inv', tr('Investissement')]] : []
  const tabs: [Tab, string][] = [
    ...(invFirst ? invTab : []),
    ['price', tr('Prix')], ...(invFirst ? [] : invTab), ['buy', tr('Acheter')], ...(q > 0 ? [['mine', tr('Ma carte')] as [Tab, string]] : []), ['grade', tr('Gradation')],
  ]
  const total = around?.set.total
  const released = around?.set.date ? around.set.date.length === 4 ? around.set.date : new Date(around.set.date + 'T12:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' }) : null
  const facts = ([
    [tr('Numéro'), total && /^\d+$/.test(card.number) ? `${card.number}/${String(total).padStart(card.number.length, '0')}` : card.number],
    [tr('Extension'), card.setName ?? around?.set.name],
    isSport(game) && sportBrand(card) ? [tr(game === 'foot' || game === 'rugby' ? 'Marque' : 'Compétition'), sportBrand(card)] : [tr('Jeu'), <GameMark game={game} />],
    [tr('Rareté'), rarityLabel(detail?.rarity ?? card.rarity ?? '') || undefined],
    [tr('Tirage'), card.extra?.run ? tr(card.extra.run === '1' ? 'Exemplaire unique' : '{n} exemplaires', { n: card.extra.run }) : undefined],
    [tr('Sortie'), released],
    [tr('Illustration'), detail?.illustrator],
    [tr('Points de vie'), detail?.hp ? String(detail.hp) : null],
    [tr('Type'), detail?.types?.join(', ')],
    [tr('Marque de règlement'), detail?.mark],
  ] as [string, React.ReactNode | null | undefined][]).filter((x): x is [string, React.ReactNode] => !!x[1])
  const mine = col.owned[card.key]
  const held = mine && price ? { ...mine, price } : mine
  // Une carte à moi sans prix qui compte : je peux noter le mien (une carte gradée a sa propre case)
  const canNote = !!held && held.grade?.value == null && counted(held.price) == null
  const mineValue = mine ? unitValue(price ? { ...mine, price } : mine) : null
  const mineGain = mine?.buy != null && mineValue != null ? (mineValue - mine.buy) * mine.qty : null
  const share = async () => {
    const url = location.origin + cardUrl(card)
    const text = price?.value != null ? `${card.name}, ${fmt(price.value, price.currency)}` : card.name
    try {
      if (navigator.share) await navigator.share({ title: card.name, text, url })
      else { await navigator.clipboard.writeText(url); toast(tr('Lien de la carte copié')) }
    } catch { /* partage annulé */ }
  }
  const figures: [string, number | null | undefined][] = price ? [[tr('La moins chère'), price.low], [tr('Moyenne 7 jours'), price.avg7], [tr('Moyenne 30 jours'), price.avg30]] : []

  const paneOf = (pane: Tab) => (
    <>
            {pane === 'price' && (price?.value == null ? (
              <>
                <p className="muted small">{tr('Tu peux quand même regarder les offres dans l’onglet Acheter.')}</p>
                <GradedPrices card={card} data={graded} mine={grade ? `${grade.by} ${grade.g}` : undefined} />
              </>
            ) : (
              <>
                <PriceHistory cardKey={card.key} price={price} tracked={q > 0 || !!col.wish?.[card.key]} />
                {(price.avg30 || price.avg7) && (hist?.length ?? 0) < 3 && <h3 className="small ph-title">{tr('Tendance sur 30 jours')}</h3>}
                {(price.avg30 || price.avg7) && (hist?.length ?? 0) < 3 && <PriceChart currency={price.currency} mark={mine?.buy != null && price.currency === 'EUR' && !mine.grade ? { v: mine.buy, label: tr('Payée') } : undefined} points={[
                  { label: tr('Moy. 30 j'), v: price.avg30 }, { label: tr('Moy. 7 j'), v: price.avg7 },
                  { label: tr('Hier'), v: price.avg1 }, { label: tr("Aujourd'hui"), v: price.value },
                ]} />}
                <details className="cp-more">
                  <summary>{tr('Voir plus')}</summary>
                  <StockHead pts={hist} price={price} />
                <dl className="cp-figs">
                  {figures.filter(([, v]) => v != null && v > 0).map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{fmt(v, price.currency)}</dd></div>)}
                </dl>
                <CardMarket price={price} market={detail?.market} buy={mine && !mine.grade && price.currency === 'EUR' ? mine.buy : null} />
                {detail && <Variants list={detail.variants} />}
                <SiteTable price={price} market={detail?.market} />
                <p className="small"><a className="link" href={ebayRawSold(card)} target="_blank" rel="noreferrer">{tr('Voir les ventes sur eBay')}</a> <span className="muted tiny">{tr('Les ventes terminées de cette carte, sans les cartes gradées.')}</span></p>
                <GradedPrices card={card} data={graded} mine={grade ? `${grade.by} ${grade.g}` : undefined} />
                </details>
              </>
            ))}
            {pane === 'inv' && mine && <InvestPane o={mine} price={price} graded={graded?.grades ?? null} onSell={() => setSelling(true)} />}
            {pane === 'buy' && (
              <>
                <PriceVerdict price={price} />
                {detail && detail.variants.length > 0 && <Variants list={detail.variants} />}
                <LangBox card={card} owned={false} lang={col.owned[card.key]?.lang} tcgId={isTcgOnly(card.game) ? card.id : detail?.tp} />
                <div className="box row between wrap" style={{ gap: 10 }}>
                  <span className="small">{tr('Tu l’as achetée ? Note ce que tu l’as payée : elle rejoint ta collection, et Investir suit ton bénéfice.')}</span>
                  <BoughtButton card={card} price={price} className="btn primary" />
                </div>
              </>
            )}
            {pane === 'mine' && (
              <>
                {mine && <CopiesBox card={card} o={mine} price={price} versions={versionsForGame(card.game, detail?.versions ?? kin?.info?.versions)} />}
                <BuyPrice cardKey={card.key} qty={q} buy={col.owned[card.key]?.buy ?? null} now={mineValue} boughtAt={col.owned[card.key]?.boughtAt ?? null} addedAt={col.owned[card.key]?.addedAt ?? Date.now()} />
                <SellTarget cardKey={card.key} sell={col.owned[card.key]?.sell ?? null} now={mineValue} />
                <GradePicker card={card} grade={grade} graded={graded?.grades ?? null} raw={toEur(price)} />
                <button className="btn sell-btn" onClick={() => setSelling(true)}>{tr('J’ai vendu cette carte')}</button>
              </>
            )}
            {pane === 'grade' && <GradeCalc card={card} price={price} graded={graded?.grades ?? null} />}
    </>
  )
  const strip = info ? <VersionStrip card={card} info={info} price={price} now={ver.v || info.versions[0]} onPick={(v, pic) => setVer({ v: v === info.versions[0] ? '' : v, pic })} />
    : kin && kin.twins.length > 1 && <TwinStrip card={card} list={kin.twins} prices={kin.prices} url={cardUrl} />
  const sheet = facts.length > 0 && (
          <dl className="cp-facts">
            {facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}
          </dl>
        )
  // Au téléphone : une ligne par sujet, fermée. On n'ouvre que ce qu'on cherche.
  const nVer = info?.versions.length ?? kin?.twins.length ?? 0
  const rows = ([
    ['price', tr('Historique du prix')],
    ...(q > 0 ? [['mine', tr('Ma carte')], ['inv', tr('Investissement')]] : []),
    ...(nVer > 1 ? [['versions', tr('Versions'), String(nVer)]] : []),
    ['buy', tr('Acheter')], ['grade', tr('Gradation')], ['facts', tr('Fiche de la carte')],
  ] as [Row, string, string?][])
  const range = price?.shaky ? priceRange(price) : null
  return (
    <div className="cp fade-in" style={{ '--gc': gameColor(game) } as CSSProperties}>
      <div className="cp-top">
        <button className="back" onClick={() => nav(-1)}><IBack />{tr('Retour')}</button>
        {around && around.count > 1 && (
          <nav className="cp-nav" aria-label={tr('Cartes de l’extension')}>
            {around.prev ? <Link to={cardUrl(around.prev)} replace title={`${around.prev.number}  ${around.prev.name}`} aria-label={tr('Carte d’avant : {c}', { c: around.prev.name })}><ILeft /></Link> : <span className="off"><ILeft /></span>}
            <Link to={`/jeux/${game}/${encodeURIComponent(card.setId)}`} className="cp-nav-pos">{around.set.total && around.set.total !== around.count && /^\d+$/.test(card?.number ?? '') ? `${card!.number}/${String(around.set.total).padStart(card!.number.length, '0')}` : tr('{i} sur {n}', { i: around.idx, n: around.count })}</Link>
            {around.next ? <Link to={cardUrl(around.next)} replace title={`${around.next.number}  ${around.next.name}`} aria-label={tr('Carte d’après : {c}', { c: around.next.name })}><IRight /></Link> : <span className="off"><IRight /></span>}
          </nav>
        )}
      </div>
      <div className="cp-grid">
        <div className="cp-left">
        <div className="cp-stage">
          {grade ? (
            <Slab grade={grade} card={card} className="card-big">{face}</Slab>
          ) : face}
        </div>
        {ver.v && <p className="cv-now">{tr(versionLabel(ver.v))}{info?.prices[ver.v] ? <span className="num">{fmt(toEur(info.prices[ver.v]))}</span> : null}</p>}
        {!card.image && <PortraitCredit card={card} />}
        {!phone && sheet}
        </div>

        <div className="cp-info">
          <h1>{cardTitle(card)}</h1>
          <p className="cp-meta">
            <Link to={`/jeux/${game}/${encodeURIComponent(card.setId)}`} className="cp-set"><SetMark game={game} setId={card.setId} name={card.setName} big /><span>{card.setName ?? card.setId}</span></Link>
            {card.number && <span>n° {card.number}</span>}
            {game === 'pokemonjp' && jpVersion(card.name) !== 'normal' && <span>{tr(versionLabel(jpVersion(card.name)))}</span>}
            {!phone && card.rarity && <span>{rarityLabel(card.rarity)}</span>}
            {fromTwin(card) && <span>{!card.extra?.tw ? tr('Photo d’une autre édition') : card.extra.tw.startsWith('*') ? tr('Photo du joueur sur une autre carte') : tr('Photo d’une autre version')}</span>}
          </p>

          {price?.value == null && !isSport(game) && !noted(held) && <p className="small muted">{tr('Pas de prix trouvé pour cette carte.')}</p>}
          {price?.value != null && (
            <div className="cp-price">
              {estLabel(price) && <p className="est-top">{estLabel(price)}</p>}
              {price.thin ? <strong className="none">{tr('Pas de prix fiable')}</strong> : <><strong>{priceText(price)}</strong>{!price.est && !price.shaky && !price.unsure && <StockHead pts={hist} price={price} brief />}</>}
              <PriceSource price={price} />
              {price.thin && <p className="small unsure">{tr('Trop peu de ventes. La seule connue : {p}.', { p: fmt(price.value, price.currency) })}</p>}
              {game === 'pokemon' && price.currency === 'USD' && price.value >= 800 && !price.unsure && !price.est && <p className="small unsure">{tr('Carte rare, très peu vendue : ce prix américain peut être loin du vrai. Regarde les ventes récentes.')}</p>}
              {price.est && <p className="small unsure">{tr(EST_TEXT[price.est])}</p>}
              {price.shaky && !price.thin && !price.unsure && <p className="small unsure">{range ? tr('Prix instable : entre {a} et {b} ce mois-ci.', { a: fmt(range[0], price.currency), b: fmt(range[1], price.currency) }) : tr('Prix instable : il a beaucoup bougé ce mois-ci.')}</p>}
              {price?.unsure && <p className="small unsure">{tr('Prix peu sûr : l’Europe et les États-Unis ne sont pas d’accord sur cette carte. Regarde les annonces avant d’acheter ou de vendre.')}</p>}
            </div>
          )}
          {price?.value != null && !grade && <YourPrice key={card.key + (mine?.lang ?? '')} card={card} price={price} v={ver.v || undefined} lang={mine?.lang} cond={mine?.copies?.length === 1 ? mine.copies[0].cond : undefined} />}
          {price?.value != null && col.owned[card.key]?.grade?.value != null ? (
            <p className="cp-mine">
              <span>{tr('Prix sans gradation. La tienne vaut')}</span><GradeTag by={col.owned[card.key]!.grade!.by} g={col.owned[card.key]!.grade!.g} />
              <b className="num">{fmt(col.owned[card.key]!.grade!.value)}</b>
            </p>
          ) : null}
          {phone && mine && (
            <p className="cp-line">
              {mine.buy != null ? tr('Payée {p}', { p: fmt(mine.buy) }) : <button type="button" className="link" onClick={() => setRow('mine')}>{tr('Note ton prix d’achat')}</button>}
              {mineGain != null && canProfit && <b className={mineGain >= 0 ? 'up' : 'down'}>{mineGain >= 0 ? '+' : '−'}{fmt(Math.abs(mineGain))}</b>}
            </p>
          )}
          {!phone && mine && (
            <button type="button" className="cp-own" onClick={() => setTab('mine')}>
              <span className="cp-own-k">{tr('Ta carte')}</span>
              <span>{mine.qty > 1 ? tr('{n} exemplaires', { n: mine.qty }) : tr('1 exemplaire')}</span><ScanBadge o={mine} />{mine.grade && <GradeTag by={mine.grade.by} g={mine.grade.g} size="xs" />}
              {mine.buy != null ? <span>{tr('payée {p}', { p: fmt(mine.buy) })}</span> : <span className="link">{tr('Note ton prix d’achat')}</span>}
              {mineGain != null && canProfit && <b className={mineGain >= 0 ? 'up' : 'down'}>{mineGain >= 0 ? '+' : '−'}{fmt(Math.abs(mineGain))}{mine.buy ? ` (${pctTxt(((mineValue! - mine.buy) / mine.buy) * 100)})` : ''}</b>}
              <span className="muted">{(d => (d < 1 ? tr('depuis aujourd’hui') : tr('depuis {d}', { d: since(d, tr) })))(Math.floor((Date.now() - (mine.boughtAt ?? mine.addedAt)) / 864e5))}</span>
            </button>
          )}
          {price?.value != null || noted(held) ? null : (
            <p className="cp-noprice">{tr('Pas de prix fiable pour cette carte. On préfère ne rien inventer.')}{!held && <> {tr('Ajoute-la à ta collection pour noter le tien.')}</>}</p>
          )}
          {canNote && <MyPrice key={card.key} o={held} />}

          <div className="cp-act">
            {q > 0 ? (
              <div className="qty-ctl">
                <button className="btn" onClick={() => { const back = mine ? nextToRemove(copiesOf(mine, defaultLang(card.game))) : null; removeCard(card.key); toast(q > 1 ? tr('Un exemplaire de moins') : tr('Retirée de ta collection'), { action: { label: tr('Annuler'), run: () => { addCard(card, price, undefined, back ?? undefined); setBump(b => b + 1) } } }) }} aria-label={tr('En retirer une')}>−</button>
                <div className="q"><b key={bump} className="fade-in" style={{ display: 'block' }}>{q}</b>{tr('dans ta collection')}</div>
                <button className="btn primary" onClick={add} aria-label={tr('En ajouter une')}><IPlus /></button>
              </div>
            ) : (
              <button className="btn primary" style={{ height: 56, fontSize: 'clamp(14px, 4vw, 16px)', whiteSpace: 'nowrap', gap: 6, paddingInline: 14 }} onClick={add}><IPlus />{tr('Ajouter à ma collection')}</button>
            )}
            {phone ? <>
              <WishBox card={card} price={price} compact />
              <button type="button" className="wish-btn cp-dots" aria-haspopup="dialog" aria-label={tr('Partager ou échanger')} onClick={() => setMore(true)}><IShare /></button>
            </> : (
            <div className="cp-row">
              <WishBox card={card} price={price} />
              <button type="button" className="wish-btn cp-share" onClick={share}><IShare />{tr('Partager')}</button>
              <button type="button" className="wish-btn cp-share" onClick={() => setTell(true)}><ISend />{tr('Envoyer à un ami')}</button>
              {mine && <Link to={'/echange?je=' + encodeURIComponent(card.key)} className="wish-btn cp-share">{tr('Échanger')}</Link>}
            </div>
            )}
          </div>

          {phone ? (
            <div className="cp-rows">
              {rows.map(([k, label, note]) => (
                <section key={k} id={'cp-' + k}>
                  <h2><button type="button" aria-expanded={row === k} onClick={() => setRow(row === k ? null : k)}><span>{label}</span>{note && <small>{note}</small>}</button></h2>
                  {row === k && <div className="cp-pane">{k === 'versions' ? strip : k === 'facts' ? sheet : paneOf(k)}</div>}
                </section>
              ))}
            </div>
          ) : <>
          {strip}

          <div className={'cp-tabs' + (tabs.length > 4 ? ' many' : '')} role="tablist" aria-label={tr('Détails de la carte')}>
            {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={pane === k} onClick={() => setTab(k)}>{label}</button>)}
          </div>

          <div className="cp-pane" role="tabpanel" key={pane}>
            {paneOf(pane)}
          </div>
          </>}
        </div>
      </div>
      {tell && <ShareTo card={card} onClose={() => setTell(false)} />}
      {more && createPortal(
        <div className="sheet-bg" onClick={() => setMore(false)}>
          <div className="sheet cp-menu" role="dialog" aria-modal="true" aria-label={tr('Partager ou échanger')} onClick={e => { e.stopPropagation(); setMore(false) }}>
            <div className="sheet-grip" />
            <button type="button" onClick={share}><IShare />{tr('Partager')}</button>
            <button type="button" onClick={() => setTell(true)}><ISend />{tr('Envoyer à un ami')}</button>
            {mine && <Link to={'/echange?je=' + encodeURIComponent(card.key)}><ISwap />{tr('Échanger')}</Link>}
            <button type="button" className="cp-close">{tr('Fermer')}</button>
          </div>
        </div>, document.body)}
      {selling && col.owned[card.key] && <SellSheet o={{ ...col.owned[card.key], price: price ?? col.owned[card.key].price }} onClose={() => setSelling(false)} />}
    </div>
  )
}

/** La langue de ma carte (si je l'ai), et où l'acheter dans une langue. */
function LangBox({ card, owned, lang, tcgId }: { card: Card; owned: boolean; lang?: string; tcgId?: string | number }) {
  const [want, setWant] = useState<string | undefined>(lang ?? buyLang(card.game))
  useEffect(() => { setWant(lang ?? buyLang(card.game)) }, [card.key, lang])
  const cur = owned ? lang ?? defaultLang(card.game) : want
  const pick = (v?: string) => { if (!v) return; if (owned) setCardLang(card.key, v); else setWant(v) }
  return (
    <section className="box stack" style={{ gap: 12 }}>
      <div className="sec-h"><h2 style={{ fontSize: 20 }}>{owned ? tr('Ma carte est en') : tr('Je la cherche en')}</h2></div>
      <LangPicker value={cur} onChange={pick} />
      <p className="muted tiny">{tr('Le prix au-dessus vaut pour toutes les langues. Une carte japonaise ou anglaise peut coûter bien plus ou bien moins : regarde les offres dans sa langue.')}</p>
      <VendorList links={cardLinks(card, cur, numberIn(card, cur), tcgId)} />
    </section>
  )
}

/** Ma carte est-elle gradée ? Par qui, quelle note, et combien elle vaut dans son boîtier. */
/** Ventes réelles d'une note, ou estimation avec sa fourchette et d'où elle vient. */
function EstimateLine({ est, graded, label }: { est: GradedEstimate | null; graded: Graded | null; label: string }) {
  if (!est) return <p className="small muted">{tr('Pas encore de ventes connues pour cette note, et pas de prix brut pour estimer.')}</p>
  if (est.from === 'sales') {
    const last = graded?.[label]?.last
    return <p className="small">{tr('Ventes eBay en {g} :', { g: label })} <b className="num">{fmt(est.eur)}</b> ({tr(est.count! > 1 ? '{n} ventes' : '{n} vente', { n: est.count! })}{last ? `, ${tr('la dernière le {d}', { d: new Date(last + 'T12:00').toLocaleDateString(loc()) })}` : ''})</p>
  }
  return (
    <p className="small est-line">
      <span className="est-tag">{tr('Estimation')}</span> {tr('en {g} :', { g: label })} <b className="num">≈ {fmt(est.eur)}</b>{' '}
      <span className="muted">({tr('entre {a} et {b}', { a: fmt(est.low), b: fmt(est.high) })}, {est.from === 'card' ? tr('d’après ses ventes en {g}', { g: est.base! }) : tr('d’après le prix de la carte brute')})</span>
    </p>
  )
}

function GradePicker({ card, grade, graded, raw }: { card: Card; grade: Grade | null; graded: Graded | null; raw: number | null }) {
  const est = grade ? estimateGraded(raw, grade, graded, USD_TO_EUR) : null
  const [v, setV] = useState(grade?.value != null ? String(grade.value) : '')
  useEffect(() => { setV(grade?.value != null ? String(grade.value) : '') }, [card.key, grade?.value])
  const pick = (by: string | null, g?: string) => {
    if (!by) return setGrade(card.key, null)
    setGrade(card.key, { ...(grade?.n ? { n: grade.n } : {}), by, g: g ?? grade?.g ?? '10', value: grade?.auto ? null : grade?.value ?? null })
  }
  const commit = () => {
    if (!grade) return
    const n = parseFloat(v.replace(',', '.'))
    const value = Number.isFinite(n) && n >= 0 ? n : null
    if (value === (grade.value ?? null)) return
    // Prix noté par la personne : Cardora ne le remplace plus (ni ventes ni estimation)
    setGrade(card.key, { ...(grade.n ? { n: grade.n } : {}), ...(grade.cert ? { cert: grade.cert } : {}), ...(grade.top ? { top: true } : {}), ...(grade.subs ? { subs: grade.subs } : {}), by: grade.by, g: grade.g, value, auto: value == null ? undefined : false })
  }
  const rights = useRights()
  if (!grade && !rights.graded) return <Locked tier="plus">{tr('Ranger une carte gradée avec sa note est dans Pro.')}</Locked>
  const search = grade ? encodeURIComponent(`${card.name} ${card.number} ${grade.by} ${grade.g}`) : ''
  return (
    <section className="box stack" style={{ gap: 12 }}>
      <h2>{tr('Ma carte est gradée ?')}</h2>
      <div className="chips wrap" role="group" aria-label={tr('Société de gradation')}>
        <button className="chip-btn" aria-pressed={!grade} onClick={() => pick(null)}>{tr('Non gradée')}</button>
        {COMPANIES.map(c => <button key={c} className="chip-btn gco" aria-pressed={grade?.by === c} onClick={() => pick(c)} aria-label={c}><GradeTag by={c} /></button>)}
      </div>
      {grade && (
        <>
          <span className="kicker">{tr('Sa note')}</span>
          <div className="chips wrap" role="group" aria-label={tr('Note')}>
            {NOTES.map(n => <button key={n} className="chip-btn round" aria-pressed={grade.g === n} onClick={() => pick(grade.by, n)}>{n}</button>)}
            <button className="chip-btn" aria-pressed={grade.g === '5'} onClick={() => pick(grade.by, '5')}>{tr('5 ou moins')}</button>
            {grade.g === '10' && TOP[grade.by] && <button className="chip-btn" aria-pressed={!!grade.top} onClick={() => setGrade(card.key, { ...grade, top: grade.top ? undefined : true, subs: undefined })}>{TOP[grade.by]}</button>}
          </div>
          <EstimateLine est={est} graded={graded} label={`${grade.by} ${grade.g}`} />
          {grade.top && TOP[grade.by] && est && <p className="small muted">{tr('Prix d’un {g} ordinaire. Un {t} se vend souvent plus cher.', { g: `${grade.by} 10`, t: TOP[grade.by] })}</p>}
          <label className="stack" style={{ gap: 6 }}>
            <span className="kicker">{tr("Ce qu'elle vaut en {g}, en euros", { g: `${grade.by} ${grade.g}` })}</span>
            <input className="field" inputMode="decimal" placeholder={tr('Regarde les ventes eBay, puis note le prix')} value={v} onChange={e => setV(e.target.value)}
              onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          </label>
          <a className="btn sm" target="_blank" rel="noreferrer" href={`https://www.ebay.fr/sch/i.html?_nkw=${search}&LH_Sold=1&LH_Complete=1`}>{tr('Voir les ventes en {g} sur eBay ↗', { g: `${grade.by} ${grade.g}` })}</a>
          <p className="muted tiny">{grade.value != null && grade.auto && grade.est ? tr('Cardora compte cette estimation dans ta collection. Note le prix réel pour la remplacer.') : grade.value != null ? tr('Cardora compte ce prix dans ta collection et ton investissement, à la place du prix brut.') : tr('Tant que tu ne notes pas de prix, Cardora compte le prix brut.')}</p>
        </>
      )}
    </section>
  )
}

/** « J'ai payé » : prix et date d'achat d'une carte, pour suivre la plus-value (et le rendement par an). */
function BuyPrice({ cardKey, qty, buy, now, boughtAt, addedAt }: { cardKey: string; qty: number; buy: number | null; now: number | null; boughtAt: number | null; addedAt: number }) {
  const [v, setV] = useState(buy != null ? String(buy) : '')
  useEffect(() => { setV(buy != null ? String(buy) : '') }, [cardKey, buy])
  const commit = () => {
    const n = parseFloat(v.replace(',', '.'))
    const next = Number.isFinite(n) && n >= 0 ? n : null
    if (next !== buy) { setBuy(cardKey, next); toast(next == null ? tr('Prix d’achat retiré') : tr('Prix d’achat enregistré')) }
  }
  const rights = useRights()
  const gain = buy != null && now != null ? (now - buy) * qty : null
  const p = buy && gain != null ? Math.round((gain / (buy * qty)) * 100) : null
  const days = Math.max(0, Math.floor((Date.now() - (boughtAt ?? addedAt)) / 864e5))
  const yearly = buy != null && now != null ? annualize(now * qty, buy * qty, days) : null
  return (
    <section className="box buy">
      <div className="buy-fields">
        <label className="stack" style={{ gap: 6 }}>
          <span className="kicker">{tr('J’ai payé (pour une carte), en euros')}</span>
          <input className="field" inputMode="decimal" placeholder={tr('Par ex. 12')} value={v} onChange={e => setV(e.target.value)}
            onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        </label>
        <label className="stack" style={{ gap: 6 }}>
          <span className="kicker">{tr('Achetée le')}</span>
          <input className="field" type="date" max={dayInput(Date.now())} value={dayInput(boughtAt ?? addedAt)}
            onChange={e => { setBought(cardKey, e.target.value ? fromDayInput(e.target.value) : null); toast(tr('Date d’achat enregistrée')) }} />
        </label>
      </div>
      {gain != null && !rights.profit ? <Locked tier="ultra">{tr('Ton bénéfice sur chaque carte est dans Ultra.')}</Locked> : gain != null ? (
        <div className={'verdict ' + (gain >= 0 ? 'up' : 'down')}>
          <b className={gain >= 0 ? 'up' : 'down'}>{gain >= 0 ? '+' : '−'}{fmt(Math.abs(gain))}{p != null ? ` (${p >= 0 ? '+' : ''}${p} %)` : ''}</b>
          {gain >= 0 ? (qty > 1 ? tr('Tu gagnes ça sur tes {n} cartes, au prix d’aujourd’hui.', { n: qty }) : tr('Tu gagnes ça sur cette carte, au prix d’aujourd’hui.')) : tr('Elle vaut moins que ce que tu l’as payée.')}
        </div>
      ) : (
        <p className="muted tiny">{tr('Note ton prix d’achat : Cardora calcule ta plus-value ici et dans Investissement.')}</p>
      )}
      <p className="muted tiny">
        {days < 1 ? tr('Tu l’as depuis aujourd’hui.') : tr('Tu l’as depuis {d}.', { d: since(days, tr) })}
        {yearly != null && rights.profit && <> {tr('Ça fait {p} par an.', { p: pctTxt(yearly) })}</>}
        {boughtAt == null && <> {tr('Pour l’instant, c’est la date où tu l’as ajoutée dans Cardora.')}</>}
      </p>
    </section>
  )
}

/** « Me prévenir si elle vaut … » : le prix auquel la personne voudrait vendre. */
function SellTarget({ cardKey, sell, now }: { cardKey: string; sell: number | null; now: number | null }) {
  const [v, setV] = useState(sell != null ? String(sell).replace('.', ',') : '')
  useEffect(() => { setV(sell != null ? String(sell).replace('.', ',') : '') }, [cardKey, sell])
  const commit = () => {
    const n = parseFloat(v.replace(',', '.'))
    const next = Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null
    if (next !== sell) { setSell(cardKey, next); toast(next == null ? tr('Prix de vente retiré') : tr('Prix de vente enregistré')) }
  }
  const reached = sell != null && now != null && now >= sell, room = useAlertRoom(), { alerts } = useRights()
  if (sell == null && !room) return <Locked tier={alerts ? 'ultra' : 'plus'}>{alerts ? tr('Tu suis déjà {n} prix, le maximum de ta formule.', { n: alerts }) : tr('Être prévenu quand elle atteint ton prix est dans Pro.')}</Locked>
  return (
    <section className="box buy">
      <label className="stack" style={{ gap: 6, maxWidth: 320 }}>
        <span className="kicker">{tr('Je la vendrais à (pour une), en euros')}</span>
        <input className="field" inputMode="decimal" placeholder={now != null ? tr('Par ex. {p}', { p: String(Math.ceil(now * 1.2)) }) : tr('Par ex. 50')} value={v} onChange={e => setV(e.target.value)}
          onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
      </label>
      {reached
        ? <div className="verdict up"><b className="up">{tr('Prix atteint')}</b>{tr('Elle vaut {p} aujourd’hui : c’est le moment si tu veux vendre.', { p: fmt(now!) })}</div>
        : <p className="muted tiny">{sell != null && now != null ? tr('Elle vaut {p} aujourd’hui. Cardora te prévient dans Investissement quand elle atteint ton prix, et par e-mail si tu l’as demandé.', { p: fmt(now) }) : tr('Note un prix : Cardora te prévient dans Investissement quand la carte l’atteint, et par e-mail si tu l’as demandé.')}</p>}
    </section>
  )
}

/** Onglet Investissement (seulement quand on vient de la partie Investissement) : ce que la carte rapporte, et à quel prix la vendre. */
function InvestPane({ o, price, graded, onSell }: { o: Owned; price: Price | null; graded: Graded | null; onSell: () => void }) {
  const col = useCollection()
  const unit = unitValue(price ? { ...o, price } : o)
  const value = unit != null ? unit * o.qty : null
  const paid = o.buy != null ? o.buy * o.qty : null
  const gain = value != null && paid != null ? value - paid : null
  const days = Math.max(0, Math.floor((Date.now() - (o.boughtAt ?? o.addedAt)) / 864e5))
  const yearly = value != null && paid ? annualize(value, paid, days) : null
  const all = totals(col).total
  const weight = value != null && all > 0 ? (value / all) * 100 : null
  const raw = toEur(price)
  const vs30 = price?.value != null && price.avg30 ? ((price.value - price.avg30) / price.avg30) * 100 : null
  const vs7 = price?.avg7 && price.avg30 ? ((price.avg7 - price.avg30) / price.avg30) * 100 : null
  const psa10 = graded?.['PSA 10'] ? graded['PSA 10'].median * USD_TO_EUR : null
  const sign = (n: number) => (n >= 0 ? '+' : '−')
  const pct = (n: number) => `${sign(n)}${Math.abs(n).toLocaleString('fr-FR', { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 })} %`
  const sites = FEES.filter(([n]) => n !== 'Sans frais')
  if (!useRights().profit) return <Locked tier="ultra">{tr('Ton bénéfice sur chaque carte est dans Ultra.')}</Locked>

  return (
    <div className="stack" style={{ gap: 14 }}>
      <section className="box inv-figs">
        <div><span>{tr('Valeur aujourd’hui')}</span><b className="num">{fmt(value)}</b>{o.qty > 1 && unit != null && <small>{tr('{p} pour une', { p: fmt(unit) })}</small>}</div>
        <div><span>{tr('Payé')}</span><b className="num">{paid != null ? fmt(paid) : '—'}</b>{paid == null && <small className="muted">{tr('prix d’achat non noté')}</small>}</div>
        <div><span>{tr('Plus-value')}</span><b className={'num ' + (gain == null ? '' : gain >= 0 ? 'up' : 'down')}>{gain != null ? `${sign(gain)}${fmt(Math.abs(gain))}` : '—'}</b>{gain != null && paid ? <small className={gain >= 0 ? 'up' : 'down'}>{pct((gain / paid) * 100)}</small> : null}</div>
        <div><span>{tr('Par an')}</span><b className={'num ' + (yearly == null ? '' : yearly >= 0 ? 'up' : 'down')}>{yearly != null ? pct(yearly) : '—'}</b><small className="muted">{yearly == null ? tr('après 3 mois') : tr('rendement annuel')}</small></div>
        <div><span>{tr('Gardée depuis')}</span><b className="num">{days < 1 ? tr('Aujourd’hui').toLowerCase() : since(days, tr)}</b><small className="muted">{o.boughtAt ? tr('date d’achat') : tr('date d’ajout')}</small></div>
        <div><span>{tr('Poids')}</span><b className="num">{weight != null ? `${weight.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` : '—'}</b><small className="muted">{tr('de ton portefeuille')}</small></div>
      </section>

      {value != null && (
        <section className="box stack" style={{ gap: 10 }}>
          <h2 style={{ fontSize: 20 }}>{tr('Si tu la vends aujourd’hui')}</h2>
          <div className="inv-sell">
            <div className="inv-sell-h"><span>{tr('Site')}</span><span>{tr('Tu touches')}</span><span>{tr('Bénéfice')}</span>{o.buy != null && <span>{tr('Prix pour rentrer dans tes frais')}</span>}</div>
            {sites.map(([n, f]) => {
              const net = value * (1 - f / 100)
              const g = paid != null ? net - paid : null
              return (
                <div key={n}>
                  <span>{tr(n)}{f ? <small> {f} %</small> : <small> {tr('sans frais')}</small>}</span>
                  <b className="num">{fmt(net)}</b>
                  <b className={'num ' + (g == null ? 'muted' : g >= 0 ? 'up' : 'down')}>{g == null ? '—' : `${sign(g)}${fmt(Math.abs(g))}`}</b>
                  {o.buy != null && <span className="num"><small className="m-only">{tr('Sans perte à partir de')} </small>{fmt(o.buy / (1 - f / 100))}</span>}
                </div>
              )
            })}
          </div>
          <p className="muted tiny">{tr('Frais du site retirés, envoi non compté. Le dernier chiffre est le prix (pour une) en dessous duquel tu perds de l’argent.')}</p>
          <button className="btn sell-btn" onClick={onSell}>{tr('J’ai vendu cette carte')}</button>
        </section>
      )}

      <section className="box stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 20 }}>{tr('Le marché de cette carte')}</h2>
        <ul className="inv-signals">
          {vs30 != null && <li><b className={vs30 >= 0 ? 'up' : 'down'}>{pct(vs30)}</b><span>{vs30 >= 0 ? tr('au-dessus de sa moyenne sur 30 jours : plutôt un moment pour vendre.') : tr('sous sa moyenne sur 30 jours : plutôt un moment pour acheter.')}</span></li>}
          {vs7 != null && <li><b className={vs7 >= 0 ? 'up' : 'down'}>{pct(vs7)}</b><span>{vs7 >= 0 ? tr('les prix ont monté cette semaine.') : tr('les prix ont baissé cette semaine.')}</span></li>}
          {price?.low != null && raw != null && price.value ? <li><b>{fmt(price.low, price.currency)}</b><span>{tr('l’offre la moins chère en ligne, {p} sous le prix du jour.', { p: `${Math.max(0, Math.round((1 - price.low / price.value) * 100))} %` })}</span></li> : null}
          {psa10 != null && raw ? <li><GradeTag by="PSA" g="10" /><span>{tr('vaut {p}, soit {x} fois le prix brut.', { p: fmt(psa10), x: (psa10 / raw).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) })}</span></li> : null}
        </ul>
        <Link to="/investir/positions" className="link small">{tr('Voir toutes mes positions')}</Link>
      </section>
    </div>
  )
}
