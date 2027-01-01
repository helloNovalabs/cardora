import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { boxKind, boxPage, boxPic, boxSoon, frBoxes, type BoxKind, type FrBox } from '../lib/frBoxes'
import { fmt, guessKind, saveSealed, toEur, useCollection, type Sealed } from '../lib/store'
import { tcgSealedPrice } from '../lib/tcg'
import { toast } from '../lib/toast'
import type { Price } from '../lib/types'
import { buyLinks } from './Lang'
import { SealedLook } from './SealedLook'
import { VendorButtons } from './Vendors'

const KINDS: [BoxKind | 'all', string][] = [['all', 'Tout'], ['etb', 'Coffrets Dresseur d’élite'], ['collection', 'Collections'], ['boite', 'Boîtes en métal'], ['lot', 'Lots de boosters'], ['deck', 'Decks']]

/** Les coffrets Pokémon tels qu'ils sont vendus en France : emballage français, date de sortie, contenu, prix du marché quand on le connaît. */
export function FrBoxes({ short = false }: { short?: boolean }) {
  const col = useCollection()
  const [list, setList] = useState<FrBox[] | null>(null)
  const [kind, setKind] = useState<BoxKind | 'all'>('all')
  const [prices, setPrices] = useState<Record<string, Price | null>>({})
  const [err, setErr] = useState(false)
  useEffect(() => { let live = true; frBoxes().then(l => { if (live) setList(l) }).catch(() => { if (live) setErr(true) }); return () => { live = false } }, [])
  // Ce qu'on peut acheter aujourd'hui d'abord, les annonces ensuite
  const all = useMemo(() => (list ?? []).filter(b => kind === 'all' || boxKind(b.n) === kind).sort((a, b) => Number(boxSoon(a.d)) - Number(boxSoon(b.d))), [list, kind])
  const shown = all.slice(0, 9)
  useEffect(() => {
    let live = true
    for (const b of shown) if (b.src && prices[b.u] === undefined) tcgSealedPrice(b.src).catch(() => null).then(p => { if (live) setPrices(x => ({ ...x, [b.u]: p })) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all])
  if (err) return null
  const mine = new Set((col.sealed ?? []).map(x => x.id))
  const idOf = (b: FrBox) => (b.src ? `tcg-${b.src.split('/')[2]}` : `fr-${b.u}`)
  const asSealed = (b: FrBox): Sealed => {
    const v = toEur(prices[b.u])
    return { id: idOf(b), game: 'pokemon', kind: guessKind(b.n), name: b.n, setName: '', qty: 1, buy: null, value: v != null ? Math.round(v * 100) / 100 : null, valueAt: v != null ? Date.now() : null, addedAt: Date.now(), image: boxPic(b), src: b.src || undefined }
  }
  const add = (b: FrBox) => { saveSealed(asSealed(b)); toast(tr('Ajouté à ton scellé'), { img: boxPic(b) }) }
  return (
    <section className={'stack fb' + (short ? ' short' : '')} style={{ gap: 14 }}>
      <div className="sec-h"><h2>{tr('Les coffrets vendus en France')}</h2><span className="muted small">{tr('Pokémon, emballage français')}</span></div>
      <div className="chips" role="group" aria-label={tr('Type de produit')}>
        {KINDS.map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={kind === k} onClick={() => setKind(k)}>{tr(l)}</button>)}
      </div>
      <div className="fb-grid">
        {!list && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ minHeight: 270 }} />)}
        {shown.map(b => {
          const p = toEur(prices[b.u]), soon = boxSoon(b.d), have = mine.has(idOf(b))
          const shop = { title: b.n, sub: b.d, pic: <img src={boxPic(b)} alt="" />, price: p != null && tr(prices[b.u]?.currency === 'EUR' ? '{v}, prix du marché' : '{v}, prix constaté aux États-Unis', { v: fmt(p) }), links: buyLinks('pokemon', b.n.replace(/[–|]/g, ' ').replace(/\s+/g, ' '), 'fr', '', b.src.split('/')[2], { sealed: true }) }
          const mineBtn = (cls = 'btn sm ghost') => <button className={cls} disabled={have} onClick={() => add(b)}>{have ? tr('Dans mon scellé') : tr('Je l’ai')}</button>
          const face = <><img src={boxPic(b)} alt="" loading="lazy" draggable={false} />{soon && <em>{tr('Bientôt')}</em>}</>
          return (
            <article key={b.u} className="fb-c">
              <SealedLook x={asSealed(b)} className="fb-pic" {...shop} action={<>{mineBtn(have ? 'btn' : 'btn primary')}<a className="link small" href={boxPage(b)} target="_blank" rel="noreferrer">{tr('Fiche officielle Pokémon')}</a></>}>{face}</SealedLook>
              <div className="fb-t">
                <h3 title={b.n}>{b.n}</h3>
                <p>{[b.d.replace(/^1e /, '1er '), b.b > 1 && b.b < 40 ? tr('{n} boosters', { n: b.b }) : ''].filter(Boolean).join(', ')}</p>
                <div className="fb-b">
                  {p != null ? <span><b className="num">{fmt(p)}</b><small>{prices[b.u]?.currency === 'EUR' ? tr('prix du marché') : tr('prix constaté aux États-Unis')}</small></span> : <span><small>{soon ? tr('Pas encore de prix') : b.src && prices[b.u] === undefined ? tr('Prix…') : tr('Compare chez les vendeurs')}</small></span>}
                  {mineBtn()}
                </div>
                <VendorButtons {...shop} />
              </div>
            </article>
          )
        })}
      </div>
      {all.length > (short ? 4 : 9) && <Link className="btn primary" style={{ alignSelf: 'center' }} to={'/boutique/rayons?jeu=pokemon' + (kind === 'all' ? '' : '&type=' + kind)}>{tr('Voir toute la boutique')}</Link>}
      <p className="muted tiny">{tr('Photos et dates : galerie officielle Pokémon France. Le prix est celui du même coffret en anglais chez TCGplayer, converti en euros : en France il peut être différent.')}</p>
    </section>
  )
}
