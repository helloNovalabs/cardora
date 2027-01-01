import { useTitle } from '../lib/title'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IBack, ICheck, IPlus, IShare } from '../components/Icons'
import { buyLinks, frFirst } from '../components/Lang'
import { GameMark } from '../components/Logos'
import { SetMark } from '../components/Marks'
import { PriceHistory } from '../components/PriceHistory'
import { EST_TEXT, estLabel, PriceSource, priceText } from '../components/PriceSource'
import { TopCards, useSealed } from '../components/SealedInfo'
import { PackArt } from '../components/PackArt'
import { PackLangs } from '../components/PackLangs'
import { SealedSheet } from '../components/SealedSheet'
import { VendorList } from '../components/Vendors'
import { BIT_TEXT } from '../lib/boxContent'
import { isFr } from '../lib/frNames'
import { setToFrName } from '../lib/frSetName'
import { gameColor, gameName, loadSet, type SetData } from '../lib/games'
import { loc, t as tr } from '../lib/i18n'
import { inBox } from '../lib/packs'
import { withModel } from '../lib/packArt'
import { catOf } from '../lib/products'
import { priceRange } from '../lib/priceAvg'
import { modelOf, setUnits, unitUrl, type Unit } from '../lib/sealedUnits'
import { deleteSealed, fmt, guessKind, saveSealed, toEur, useCollection, type Sealed } from '../lib/store'
import { toast } from '../lib/toast'
import type { GameId } from '../lib/types'
import { usePhone } from '../lib/usePhone'
import '../product.css'

type Opt = Unit['opts'][number]
const KIND = { coffret: 'Coffret', display: 'Display', booster: 'Booster', deck: 'Deck' } as const
/** La même photo en plus grand : chez TCGplayer, ou nos scans français (scripts/noms-produits/faire.py). */
const big = (u: string) => u.replace('_400w', '_in_1000x1000').replace(/^\/produits\/(?=[^/]+\.webp$)/, '/produits/grand/')
/** Une petite photo n'est pas étirée : elle deviendrait floue. */
const fitPic = (i: HTMLImageElement) => { const m = Math.max(i.naturalWidth, i.naturalHeight); i.style.maxWidth = i.style.maxHeight = m && m < 400 ? `${Math.round(m * 1.1)}px` : '' }
/** Les ventes terminées de ce produit sur eBay, à regarder soi-même. */
const soldOn = (q: string) => `https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Sold=1&LH_Complete=1`

/** Le nom du modèle seul : ce que les autres n'ont pas après le tiret. */
const modelName = (u: Unit, kin: Unit[]) => (kin.every(k => k.title.includes(' – ')) ? u.title.split(' – ').slice(1).join(' – ') : modelOf({ ...u, title: '' }) || u.title)

/** La fiche d'un coffret, d'un display, d'un booster ou d'un deck : la même page que pour une carte. */
export default function ProductPage() {
  const { game, setId = '', id = '' } = useParams() as { game: GameId; setId: string; id: string }
  const nav = useNavigate()
  const [got, setGot] = useState<{ data: SetData; units: Unit[]; of: string } | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setErr(false)
    loadSet(game, setId).then(async data => { const units = await setUnits(game, data); if (live) setGot({ data, units, of: `${game}/${setId}` }) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [game, setId])
  useEffect(() => { window.scrollTo(0, 0) }, [game, setId])
  const ready = got?.of === `${game}/${setId}` ? got : null
  const unit = ready?.units.find(u => u.opts.some(o => String(o.x.id) === id)), opt = unit?.opts.find(o => String(o.x.id) === id)
  if (err || (ready && !opt)) return <div className="stack"><button className="back" onClick={() => nav(-1)}><IBack />{tr('Retour')}</button><p className="down">{tr('Produit introuvable pour l’instant.')}</p></div>
  if (!ready || !unit || !opt) return (
    <div className="cp"><div className="cp-grid"><div className="cp-stage"><div className="skel pp-pic" /></div><div className="cp-info"><div className="skel" style={{ height: 70 }} /><div className="skel" style={{ height: 110 }} /><div className="skel" style={{ height: 56 }} /></div></div></div>
  )
  return <Product key={opt.x.id} game={game} data={ready.data} unit={unit} opt={opt} kin={ready.units.filter(u => u.family === unit.family)} />
}

function Product({ game, data, unit, opt, kin }: { game: GameId; data: SetData; unit: Unit; opt: Opt; kin: Unit[] }) {
  // Les autres modèles (Mini-boîte Mew, Mentali…) et les autres versions du même (Europe, magasin)
  const others: Opt[] = kin.flatMap(u => (u === unit ? u.opts : [u.opts.find(o => o.x.id === u.x.id)!]).map(o => ({ ...o, label: (kin.length > 1 ? modelName(u, kin) : '') + (u === unit && u.opts.length > 1 && o.badge ? `${kin.length > 1 ? ', ' : ''}${tr(o.badge)}` : '') || o.label })))
  const nav = useNavigate(), phone = usePhone(), col = useCollection()
  useTitle(`${opt.name}, ${gameName(game)}`)
  const { x, solo } = opt, [setLabel, setSetLabel] = useState(data.set.name)
  useEffect(() => { let live = true; setToFrName(game, data.set.name).then(n => { if (live) setSetLabel(n) }).catch(() => {}); return () => { live = false } }, [game, data.set.name])
  const eur = toEur(x.price)
  const asSealed = useMemo((): Sealed => ({
    id: `tcg-${x.id}`, game, kind: guessKind(x.name), name: opt.name, setName: opt.setName || setLabel, logo: data.set.logo, qty: 1, buy: null,
    value: eur != null ? Math.round(eur * 100) / 100 : null, valueAt: eur != null ? Date.now() : null, addedAt: Date.now(), image: x.image || undefined, src: solo ? undefined : x.src,
  }), [x, game, opt, setLabel, data.set.logo, eur, solo])
  const info = useSealed(asSealed, data.set), price = info.price ?? x.price
  const mine = (col.sealed ?? []).find(s => s.id === asSealed.id) ?? (asSealed.src ? (col.sealed ?? []).find(s => s.src === asSealed.src) : undefined)
  const [tab, setTab] = useState<'price' | 'buy' | 'in'>(price?.value != null ? 'price' : 'buy')
  const [row, setRow] = useState<string | null>(null)
  const [edit, setEdit] = useState(false), [full, setFull] = useState(true), [pic, setPic] = useState(x.image)

  const add = () => { if (mine) saveSealed({ ...mine, qty: mine.qty + 1 }); else saveSealed(asSealed); toast(mine ? tr('Un exemplaire de plus') : tr('Ajouté à ton scellé'), { img: x.image || undefined }) }
  const less = () => { if (!mine) return; if (mine.qty > 1) saveSealed({ ...mine, qty: mine.qty - 1 }); else deleteSealed(mine.id); toast(mine.qty > 1 ? tr('Un exemplaire de moins') : tr('Retiré de ton scellé'), { action: { label: tr('Annuler'), run: () => saveSealed(mine) } }) }
  const share = async () => {
    const url = location.origin + unitUrl(game, data.set.id, x.id)
    try { if (navigator.share) await navigator.share({ title: opt.name, text: opt.name, url }); else { await navigator.clipboard.writeText(url); toast(tr('Lien du produit copié')) } } catch { /* partage annulé */ }
  }

  const inside = x.in ?? [], boosters = inside.find(([k]) => k === 'booster')?.[1] ?? inBox(opt.name) ?? 0
  const when = solo?.date ?? data.set.date, day = when && when.length >= 7 ? new Date(when.slice(0, 7) + '-15').toLocaleDateString(loc(), { month: 'long', year: 'numeric' }) : when
  const each = boosters > 1 && price?.value != null && !price.thin && !price.est ? price.value / boosters : null
  const facts = ([
    [tr('Type'), tr(KIND[opt.kind])], [tr('Extension'), setLabel], [tr('Jeu'), <GameMark key="g" game={game} />], [tr('Sortie'), day],
    // Les noms de decks Magic sont traduits : le vrai nom écrit sur la boîte aide à le retrouver
    [tr('Nom d’origine'), isFr() && game === 'magic' && opt.kind === 'deck' ? x.name.replace(/\s*\[.*?\]/g, '') : null],
    [tr('Boosters'), boosters || null], [tr('Prix par booster'), each != null ? fmt(each, price!.currency) : null],
    [tr('Langue'), opt.badge ? tr(opt.badge) : null], [tr('Magasin'), solo?.shop], [tr('Cartes de l’extension'), data.set.total ? String(Math.max(data.set.total, data.set.last ?? 0)) : null],
  ] as [string, ReactNode | null | undefined][]).filter(f => f[1])
  const range = price?.shaky ? priceRange(price) : null
  const figures = price && !price.thin ? ([[tr('La moins chère'), price.low], [tr('Moyenne 7 jours'), price.avg7], [tr('Moyenne 30 jours'), price.avg30]] as [string, number | null | undefined][]).filter(([, v]) => v != null && v > 0) : []

  const sheet = <dl className="cp-facts">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
  const pricePane = price?.value != null ? (
    <>
      {x.src && <PriceHistory cardKey={`sealed:${x.src}`} price={price} tracked sealed />}
      {figures.length > 0 && <dl className="cp-figs">{figures.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{fmt(v!, price.currency)}</dd></div>)}</dl>}
    </>
  ) : <p className="muted small">{tr('Tu peux quand même regarder les offres dans l’onglet Acheter.')}</p>
  const buyPane = (
    <>
      <VendorList links={buyLinks(game, opt.q, frFirst(game), '', solo ? undefined : x.id, { sealed: true, en: solo ? undefined : x.name.replace(/\s*\[.*?\]\s*/g, ' ').trim() })} />
      <p className="muted tiny">{tr('Cardora ne vend rien : chaque site s’ouvre avec la recherche déjà faite. Vérifie la langue et l’état avant de payer.')}</p>
    </>
  )
  const inPane = <ul className="pp-in">{inside.map(([k, n]) => <li key={k}><ICheck />{tr(BIT_TEXT[k][n > 1 ? 1 : 0], { n })}</li>)}</ul>
  const models = others.length > 1 && (
    <ul className="pp-models">
      {others.map(o => (
        <li key={o.x.id}><Link to={unitUrl(game, data.set.id, o.x.id)} replace aria-current={o.x.id === x.id ? 'true' : undefined}>
          <span className="sb-pic">{o.x.image ? <img src={o.x.image} alt="" loading="lazy" /> : <PackArt game={game} cat={catOf(o.x.name)} name={withModel(o.name)} />}</span>
          <b>{o.label || tr('Classique')}</b><small className="num">{o.x.price?.value != null && !o.x.price.thin ? priceText(o.x.price) : tr('Pas de prix')}</small>
        </Link></li>
      ))}
    </ul>
  )
  const top = <TopCards game={game} set={info.set} top={info.top} />
  const tabs = ([['price', tr('Prix')], ['buy', tr('Acheter')], ...(inside.length ? [['in', tr('Contenu')]] : [])] as ['price' | 'buy' | 'in', string][])
  const rows = ([
    ...(models ? [['models', tr('Modèles'), models, String(others.length)]] : []), ['price', tr('Historique du prix'), pricePane], ['buy', tr('Acheter'), buyPane],
    ...(inside.length ? [['in', tr('Contenu'), inPane]] : []), ['facts', tr('Fiche du produit'), sheet],
  ] as [string, string, ReactNode, string?][])

  return (
    <div className="cp pdt fade-in" style={{ '--gc': gameColor(game) } as CSSProperties}>
      <div className="cp-top"><button className="back" onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav(`/jeux/${game}/${encodeURIComponent(data.set.id)}`))}><IBack />{tr('Retour')}</button></div>
      <div className="cp-grid">
        <div className="cp-left">
          <div className="cp-stage"><span className={'pp-pic' + (pic.includes('pokemon.com') ? ' wide' : '')}>{pic
            ? <img key={pic} src={full ? big(pic) : pic} alt={opt.name} onLoad={e => fitPic(e.currentTarget)} onError={() => setFull(false)} />
            : <PackArt game={game} cat={catOf(x.name)} name={withModel(opt.name)} />}</span>
            {!pic && <p className="pp-lang"><span>{tr('Dessin : pas encore de photo de l’emballage')}</span></p>}
            {x.src && !solo && game !== 'pokemonjp' && <PackLangs game={game} id={x.id} name={x.name} image={x.image} shown={pic} onPick={p => { setFull(true); setPic(p) }} />}</div>
          {!phone && sheet}
        </div>
        <div className="cp-info">
          <h1>{opt.name}</h1>
          <p className="cp-meta">
            <Link to={`/jeux/${game}/${encodeURIComponent(data.set.id)}`} className="cp-set"><SetMark game={game} setId={data.set.id} name={setLabel} big /><span>{setLabel}</span></Link>
            {opt.badge && <span>{tr(opt.badge)}</span>}
          </p>
          {price?.value != null ? (
            <div className="cp-price">
              {estLabel(price) && <p className="est-top">{estLabel(price)}</p>}
              {price.thin ? <strong className="none">{tr('Pas de prix fiable')}</strong> : <strong>{priceText(price)}</strong>}
              <PriceSource price={price} />
              {price.est && <p className="small unsure">{tr(EST_TEXT[price.est])}</p>}
              {price.thin && <p className="small unsure">{tr('Trop peu de ventes. La seule connue : {p}.', { p: fmt(price.value, price.currency) })}</p>}
              {price.shaky && !price.thin && <p className="small unsure">{range ? tr('Prix instable : entre {a} et {b} ce mois-ci.', { a: fmt(range[0], price.currency), b: fmt(range[1], price.currency) }) : tr('Prix instable : il a beaucoup bougé ce mois-ci.')}</p>}
            </div>
          ) : <p className="cp-noprice">{data.set.soon ? tr('Pas encore de prix : ce produit n’est pas sorti.') : tr('Aucune vente connue pour ce produit, en Europe ou aux États-Unis.')}</p>}
          {(price?.value == null || price.est || price.thin) && !data.set.soon && <a className="pp-sold" href={soldOn(opt.q)} target="_blank" rel="noreferrer">{tr('Voir ses ventes terminées sur eBay')}</a>}

          <div className="cp-act">
            {mine ? (
              <div className="qty-ctl">
                <button className="btn" onClick={less} aria-label={tr('En retirer un')}>−</button>
                <div className="q"><b style={{ display: 'block' }}>{mine.qty}</b>{tr('dans ton scellé')}</div>
                <button className="btn primary" onClick={add} aria-label={tr('En ajouter un')}><IPlus /></button>
              </div>
            ) : <button className="btn primary pp-add" onClick={add}><IPlus />{tr('Ajouter à mon scellé')}</button>}
            <div className="cp-row">
              {mine && <button type="button" className="wish-btn cp-share" onClick={() => setEdit(true)}>{tr('Mon prix d’achat')}</button>}
              <button type="button" className="wish-btn cp-share" aria-label={tr('Partager')} onClick={share}><IShare />{!phone && tr('Partager')}</button>
            </div>
          </div>

          {phone ? (
            <div className="cp-rows">
              {rows.map(([k, label, pane, note]) => (
                <section key={k}>
                  <h2><button type="button" aria-expanded={row === k} onClick={() => setRow(row === k ? null : k)}><span>{label}</span>{note && <small>{note}</small>}</button></h2>
                  {row === k && <div className="cp-pane">{pane}</div>}
                </section>
              ))}
            </div>
          ) : (
            <>
              {models && <section className="stack" style={{ gap: 12 }}><h2 className="pp-h">{tr('{n} modèles', { n: others.length })}</h2>{models}</section>}
              <div className="cp-tabs" role="tablist" aria-label={tr('Détails du produit')}>{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
              <div className="cp-pane" role="tabpanel" key={tab}>{tab === 'price' ? pricePane : tab === 'buy' ? buyPane : inPane}</div>
            </>
          )}
          {top}
        </div>
      </div>
      {edit && mine && <SealedSheet item={mine} onClose={() => setEdit(false)} />}
    </div>
  )
}
