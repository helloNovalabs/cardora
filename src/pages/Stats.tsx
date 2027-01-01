import { t as tr, loc } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { GAMES, pokemonDetail } from '../lib/games'
import { rarityOf } from '../lib/subSeries'
import { Chg, Donut } from '../components/Trade'
import { defaultLang, fmt, nb, ownedInSet, setRarities, totals, unitValue, useCollection, type Owned } from '../lib/store'
import { TotalSplit } from '../components/TotalSplit'
import { copiesOf } from '../lib/copies'
import { CardFace } from '../components/CardFace'
import { GameMark } from '../components/Logos'
import { rarityName as markName } from '../components/Rarity'

const cardUrl = (o: Owned) => `/carte/${o.card.game}/${encodeURIComponent(o.card.setId)}/${encodeURIComponent(o.card.id)}`
const langName = (code: string) => { try { const n = new Intl.DisplayNames([loc()], { type: 'language' }).of(code); return n ? n[0].toUpperCase() + n.slice(1) : code } catch { return code } }
function count<T>(list: T[], key: (x: T) => string | undefined | null, w: (x: T) => number = () => 1) {
  const m = new Map<string, number>()
  for (const x of list) { const k = key(x); if (k) m.set(k, (m.get(k) ?? 0) + w(x)) }
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

/** Les sites donnent les raretés en anglais et sans majuscule : on les écrit en français, les autres gardent leur nom. */
const RARITY: Record<string, string> = { common: 'Commune', uncommon: 'Peu commune', rare: 'Rare', mythic: 'Mythique', special: 'Spéciale', enchanted: 'Enchantée', legendary: 'Légendaire', 'super rare': 'Super rare',
  c: 'Commune', uc: 'Peu commune', u: 'Peu commune', r: 'Rare', sr: 'Super rare', sec: 'Secrète', l: 'Leader', pr: 'Promo' }
const rarityName = (r?: string) => r && (RARITY[r.toLowerCase()] ? tr(RARITY[r.toLowerCase()]) : markName(r))

/** Les chiffres de la collection : combien, de quoi, d'où, et comment elle a grandi. */
export default function Stats() {
  const s = useCollection()
  const owned = Object.values(s.owned)
  // TCGdex ne donne la rareté que dans la fiche de la carte : on la cherche pour celles ajoutées sans elle
  useEffect(() => {
    const todo = Object.values(s.owned).map(o => o.card).filter(c => c.game === 'pokemon' && !c.rarity && !/^\d+$/.test(c.id)).slice(0, 400)
    if (!todo.length) return
    let live = true, i = 0
    const found: Record<string, string> = {}
    Promise.all(Array.from({ length: 8 }, async () => {
      while (live && i < todo.length) { const c = todo[i++], r = (await pokemonDetail(c.id).catch(() => null))?.rarity; if (r) found[c.key] = r }
    })).then(() => { if (live) setRarities(found) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const st = useMemo(() => {
    const qty = owned.reduce((n, o) => n + o.qty, 0)
    const doubles = owned.reduce((n, o) => n + Math.max(0, o.qty - 1), 0)
    const graded = owned.filter(o => o.grade)
    const sets = new Set(owned.map(o => o.card.game + o.card.setId))
    const games = GAMES.map(g => ({ id: g.id, label: g.name, n: owned.filter(o => o.card.game === g.id).reduce((k, o) => k + o.qty, 0) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)
    const rarity = count(owned, o => rarityName(rarityOf(o.card.id, o.card.rarity)), o => o.qty)
    const noRarity = qty - rarity.reduce((n, r) => n + r[1], 0)
    if (noRarity > 0 && rarity.length) rarity.push([tr('Rareté inconnue'), noRarity])
    const bySet = count(owned, o => `${o.card.game}|${o.card.setName ?? o.card.setId}`).slice(0, 10)
    // Chaque exemplaire compte dans sa propre langue (une carte peut en avoir plusieurs)
    const langs = count(owned.flatMap(o => copiesOf(o, defaultLang(o.card.game))), c => c.lang, c => c.qty)
    const byCompany = count(graded, o => o.grade!.by, o => o.qty)
    const tens = graded.filter(o => o.grade!.g === '10').reduce((n, o) => n + o.qty, 0)
    // Ajouts des 12 derniers mois
    const now = new Date()
    const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); return { k: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString(loc(), { month: 'short' }), n: 0 } })
    for (const o of owned) { const d = new Date(o.addedAt); const m = months.find(x => x.k === `${d.getFullYear()}-${d.getMonth()}`); if (m) m.n += o.qty }
    const priced = owned.filter(o => unitValue(o) != null)
    const records = {
      dear: [...priced].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0))[0],
      last: [...owned].sort((a, b) => b.addedAt - a.addedAt)[0],
      first: [...owned].sort((a, b) => a.addedAt - b.addedAt)[0],
      most: [...owned].sort((a, b) => b.qty - a.qty)[0],
    }
    const binders = s.followed.map(f => {
      const mine = ownedInSet(s, f.game, f.setId).length
      return { f, mine, pct: f.total ? Math.min(100, (mine / f.total) * 100) : 0 }
    }).sort((a, b) => b.pct - a.pct)
    // La valeur : totale, sur 30 jours, par jeu, par tranche de prix
    let value = 0, value30 = 0, known30 = 0
    for (const o of priced) {
      const u = unitValue(o)! * o.qty
      value += u
      const a30 = o.grade ? null : o.price?.avg30
      if (a30 && o.price?.value) { value30 += u * (a30 / o.price.value); known30 += u }
    }
    const ch30 = known30 > 0 && value30 > 0 ? ((known30 - value30) / value30) * 100 : null
    const valueByGame = GAMES.map(g => ({ label: g.name, game: g.id, color: g.color, to: `/collection?jeu=${g.id}`, v: priced.filter(o => o.card.game === g.id).reduce((n, o) => n + unitValue(o)! * o.qty, 0) })).filter(x => x.v > 0)
    const BANDS: [string, number][] = [['moins de 1 €', 1], ['1 à 5 €', 5], ['5 à 20 €', 20], ['20 à 50 €', 50], ['50 à 100 €', 100], ['plus de 100 €', Infinity]]
    const bands = BANDS.map(([label, max], i) => {
      const min = i ? BANDS[i - 1][1] : 0
      const list = priced.filter(o => { const u = unitValue(o)!; return u >= min && u < max })
      return { label, n: list.reduce((k, o) => k + o.qty, 0), v: list.reduce((k, o) => k + unitValue(o)! * o.qty, 0) }
    })
    const pricedQty = priced.reduce((n, o) => n + o.qty, 0)
    const avgCard = pricedQty ? value / pricedQty : 0
    const top10 = [...priced].sort((a, b) => unitValue(b)! * b.qty - unitValue(a)! * a.qty).slice(0, Math.max(1, Math.ceil(priced.length * .1)))
    const top10Share = value ? (top10.reduce((n, o) => n + unitValue(o)! * o.qty, 0) / value) * 100 : 0
    return { value, ch30, best: [...priced].filter(o => o.card.image).sort((a, b) => unitValue(b)! - unitValue(a)!).slice(0, 3), valueByGame, bands, avgCard, top10Share, top10N: top10.length, unpriced: owned.length - priced.length, qty, uniq: owned.length, doubles, graded: graded.reduce((n, o) => n + o.qty, 0), tens, sets: sets.size, games, rarity, bySet, langs, byCompany, months, records, binders }
  }, [s])

  if (!owned.length) {
    return (
      <div className="stack fade-in" style={{ gap: 16 }}>
        <h1>{tr('Statistiques')}</h1>
        <p className="muted box small">{tr('Ajoute tes premières cartes : tu verras ici de quoi est faite ta collection.')}</p>
      </div>
    )
  }
  const maxM = Math.max(1, ...st.months.map(m => m.n))
  const done = st.binders.filter(b => b.pct >= 100).length
  const avg = st.binders.length ? st.binders.reduce((n, b) => n + b.pct, 0) / st.binders.length : 0

  return (
    <div className="stack fade-in" style={{ gap: 26 }}>
      <h1>{tr('Statistiques')}</h1>
      <section className="stt-hero">
        <div className="stt-main">
          <span>{tr('Ta collection vaut')}</span>
          <b className="num">{fmt(totals(s).total)}</b>
          <TotalSplit s={s} />
          {st.ch30 != null && <p><Chg v={st.ch30} big /> {s.sealed?.length ? tr('sur tes cartes en 30 jours') : tr('sur 30 jours')}</p>}
          <p>{[tr(st.qty > 1 ? '{n} cartes' : '{n} carte', { n: nb(st.qty) }), tr(st.sets > 1 ? '{n} extensions' : '{n} extension', { n: st.sets }), tr(st.games.length > 1 ? '{n} jeux' : '{n} jeu', { n: st.games.length })].join(', ')}</p>
        </div>
        <div className="stt-fan" aria-hidden>{st.best.map(o => <span key={o.card.key}><CardFace card={o.card} /></span>)}</div>
      </section>
      <section className="stt-tiles">
        <div><b className="num">{fmt(st.avgCard)}</b><span>{tr('Prix moyen d’une carte')}</span></div>
        <div><b className="num">{Math.round(st.top10Share)} %</b><span>{tr(st.top10N > 1 ? 'Part de tes {n} plus chères' : 'Part de ta plus chère', { n: st.top10N })}</span></div>
        {st.doubles > 0 && <Link to="/collection?voir=Doubles"><b className="num">{nb(st.doubles)}</b><span>{tr(st.doubles > 1 ? 'doubles' : 'double')}</span></Link>}
        {st.graded > 0 && <Link to="/collection?voir=Gradées"><b className="num">{st.graded}</b><span>{tr(st.graded > 1 ? 'gradées' : 'gradée')}</span></Link>}
      </section>

      <section className="stack">
        <div className="sec-h"><h2>{tr('Records')}</h2></div>
        <div className="st-records">
          {([['La plus chère', st.records.dear, st.records.dear ? fmt(unitValue(st.records.dear)) : ''], ['La dernière arrivée', st.records.last, st.records.last ? new Date(st.records.last.addedAt).toLocaleDateString(loc()) : ''], ['La toute première', st.records.first, st.records.first ? new Date(st.records.first.addedAt).toLocaleDateString(loc()) : ''], ['Le plus d’exemplaires', st.records.most, st.records.most ? `× ${st.records.most.qty}` : '']] as [string, Owned | undefined, string][])
            .filter(([l, o]) => o && (l !== 'Le plus d’exemplaires' || o.qty > 1)).map(([l, o, v]) => (
              <Link key={l} to={cardUrl(o!)} className="st-rec">
                <span className="st-pic"><CardFace card={o!.card} /></span>
                <span className="muted tiny">{tr(l)}</span>
                <b className="ellipsis">{o!.card.name}</b>
                <span className="num small">{v}</span>
              </Link>
            ))}
        </div>
      </section>

      {st.binders.length > 0 && (
        <section className="stack">
          <div className="sec-h"><h2>{tr('Mes classeurs')}</h2><span className="muted small">{tr(done > 1 ? '{d} complets, {a} % en moyenne' : '{d} complet, {a} % en moyenne', { d: done, a: Math.round(avg) })}</span></div>
          <div className="box st-bars">
            {st.binders.map(b => (
              <Link key={b.f.game + b.f.setId} to={`/jeux/${b.f.game}/${encodeURIComponent(b.f.setId)}`}>
                <span className="ellipsis">{b.f.name}</span><i><u style={{ width: b.pct + '%' }} /></i><b className="num">{Math.floor(b.pct)} %</b><small className="muted">{b.mine} / {b.f.total || '?'}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="pf-two">
        {st.valueByGame.length > 1 && (
          <section className="stack">
            <div className="sec-h"><h2>{tr('Valeur par jeu')}</h2></div>
            <div className="box"><Donut title="par jeu" total={st.value} rows={[...st.valueByGame].sort((x, y) => y.v - x.v).map((r, i) => ({ ...r, color: `color-mix(in srgb, var(--act) ${[100, 62, 36, 20, 11][Math.min(i, 4)]}%, var(--card))` }))} /></div>
          </section>
        )}
        <section className="stack">
          <div className="sec-h"><h2>{tr('Tes cartes par prix')}</h2></div>
          <div className="box st-bands">
            {st.bands.map(b => {
              const maxN = Math.max(1, ...st.bands.map(x => x.n))
              return (
                <div key={b.label} className={b.n ? '' : 'off'}>
                  <span>{tr(b.label)}</span>
                  <i><u style={{ width: (b.n / maxN) * 100 + '%' }} /></i>
                  <b className="num">{b.n}</b>
                  <small className="muted num">{b.v ? fmt(b.v) : '—'}</small>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <section className="stack">
        <div className="sec-h"><h2>{tr('Ajouts sur 12 mois')}</h2></div>
        <div className="box st-months" role="img" aria-label={st.months.map(m => `${m.label} ${m.n}`).join(', ')}>
          {st.months.map(m => <div key={m.k} className={m.n === maxM && m.n > 0 ? 'top' : undefined}><i style={{ height: (m.n / maxM) * 100 + '%' }}>{m.n > 0 && <em>{m.n}</em>}</i><span>{m.label}</span></div>)}
        </div>
      </section>

      <div className="stt-cols">
        {st.games.length > 1 && <Block title="Par jeu" rows={st.games.map(g => [g.label, g.n, `/collection?jeu=${g.id}`, g.id])} total={st.qty} />}
        {st.rarity.length > 0 && <Block title="Par rareté" rows={st.rarity.map(([k, n]) => [k, n])} total={st.qty} />}
        <Block title="Extensions les plus remplies" rows={st.bySet.map(([k, n]) => [k.slice(k.indexOf('|') + 1), n, undefined, st.games.length > 1 ? k.slice(0, k.indexOf('|')) : undefined, true])} total={st.uniq} unit="différentes" />
        {st.langs.length > 1 && <Block title="Par langue" rows={st.langs.map(([k, n]) => [langName(k), n])} total={st.qty} />}
        {st.byCompany.length > 0 && <Block title="Gradées par société" rows={st.byCompany.map(([k, n]) => [k, n])} total={st.graded} note={st.tens ? tr('{n} en note 10', { n: st.tens }) : undefined} />}
      </div>

    </div>
  )
}

function Block({ title, rows, total, unit, note }: { title: string; rows: [string, number, string?, string?, boolean?][]; total: number; unit?: string; note?: string }) {
  // La plus grande barre remplit la ligne : on compare les lignes entre elles, le pourcentage est écrit à côté
  const top = Math.max(1, ...rows.map(r => r[1]))
  const [all, setAll] = useState(false)
  const shown = all || rows.length <= 8 ? rows : rows.slice(0, 7)
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr(title)}</h2>{note && <span className="muted small">{note}</span>}</div>
      <div className="box st-bars">
        {shown.map(([k, n, to, game, withName]) => {
          const inner = <><span className="ellipsis">{game && <GameMark game={game} name={withName ? undefined : k} size={withName ? 'xs' : 'sm'} />}{(withName || !game) && <> {k}</>}</span><i><u style={{ width: (n / top) * 100 + '%' }} /></i><b className="num">{n.toLocaleString('fr-FR')}</b><small className="muted">{unit ? '' : `${Math.round(total ? (n / total) * 100 : 0)} %`}</small></>
          return to ? <Link key={k} to={to}>{inner}</Link> : <div key={(game ?? '') + k}>{inner}</div>
        })}
        {shown.length < rows.length && <button className="btn sm" onClick={() => setAll(true)}>{tr('Tout voir ({n})', { n: rows.length })}</button>}
      </div>
    </section>
  )
}
