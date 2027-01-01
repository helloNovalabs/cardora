import { t as tr, loc } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { pickGames, type GameMeta, gameColor, gameMeta, gameName, listSets } from '../lib/games'
import { dayInput, deleteSealed, fmt, fromDayInput, saveSealed, toEur, type Sealed, type SealedKind } from '../lib/store'
import { guessKind } from '../lib/sealedKind'
import { tcgCover, tcgCoverCached, tcgSealed, tcgSets, type TcgSealed } from '../lib/tcg'
import type { GameId, SetInfo } from '../lib/types'
import { PackArt } from './PackArt'
import { KINDS, SealedArt, kindLabel } from './Sealed'
import { catOf } from '../lib/products'
import { SealedPic, englishPokemon, norm } from './Marks'
import { Scanner } from './Scanner'
import { toast } from '../lib/toast'
import { GameMark } from './Logos'
import { SealedInfo } from './SealedInfo'

export const cardmarketSearch = (game: GameId, q: string) => {
  const cm = gameMeta(game)?.cm
  return cm ? `https://www.cardmarket.com/fr/${cm}/Products/Search?searchString=${encodeURIComponent(q)}`
    : `https://www.tcgplayer.com/search/all/product?q=${encodeURIComponent(q)}`
}

const ready = () => pickGames().filter(g => g.ready) as (GameMeta & { id: GameId })[]
const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

/** Étapes : extension → vrai produit (photo et prix) → détails. Ou bien le scan, ou bien la saisie libre. */
type Step = 'set' | 'product' | 'details' | 'free'
type Picked = { item: TcgSealed; setName: string; kind: SealedKind }

export function SealedSheet({ item, onClose }: { item: Sealed | null; onClose: () => void }) {
  const [game, setGame] = useState<GameId>(item?.game ?? 'pokemon')
  const cat = gameMeta(game)?.tcg
  const [step, setStep] = useState<Step>(item ? (item.src ? 'details' : 'free') : cat ? 'set' : 'free')
  const [scan, setScan] = useState(false)
  const [set, setSet] = useState<SetInfo | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)

  // Détails (communs à tous les chemins)
  const [qty, setQty] = useState(item?.qty ?? 1)
  const [buy, setBuy] = useState(item?.buy != null ? String(item.buy) : '')
  const [value, setValue] = useState(item?.value != null ? String(item.value) : '')
  const [day, setDay] = useState(dayInput(item?.boughtAt ?? item?.addedAt ?? Date.now()))

  // Saisie libre (objet que TCGplayer ne connaît pas)
  const [kind, setKind] = useState<SealedKind>(item?.kind ?? 'booster')
  const [setName, setSetName] = useState(item?.setName ?? '')
  const [logo, setLogo] = useState(item?.logo)

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !scan) onClose() }
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose, scan])

  const choose = (p: Picked) => {
    setPicked(p)
    const eur = toEur(p.item.price)
    if (!value && eur != null) setValue(String(Math.round(eur)))
    setStep('details')
  }

  const save = () => {
    const v = toNum(value)
    const dayAt = day === dayInput(item?.boughtAt ?? item?.addedAt ?? Date.now()) ? (item?.boughtAt ?? null) : day ? fromDayInput(day) : null
    const base = {
      id: item?.id ?? newId(), game, qty, buy: toNum(buy), value: v,
      valueAt: v == null ? null : (item && item.value === v ? item.valueAt : Date.now()),
      addedAt: item?.addedAt ?? Date.now(), boughtAt: dayAt,
    }
    if (step === 'free') {
      saveSealed({ ...base, kind, name: `${kindLabel(kind)} ${setName}`.trim(), setName: setName.trim() || undefined, logo, image: item?.image, src: item?.src })
    } else if (picked) {
      saveSealed({ ...base, kind: picked.kind, name: picked.item.name, setName: picked.setName || undefined, image: picked.item.image || undefined, src: picked.item.src })
    } else if (item) {
      saveSealed({ ...item, ...base })
    }
    onClose()
    toast(item ? tr('Objet scellé enregistré') : tr('Ajouté à ton scellé'))
  }

  const color = gameColor(game)
  const title = item ? (item.setName || gameName(item.game)) : tr('Ajouter un objet scellé')
  const [retype, setRetype] = useState(false)
  const back = step === 'product' ? () => setStep('set') : step === 'details' && !item ? () => setStep(set ? 'product' : 'set') : step === 'free' && !item && cat ? () => setStep('set') : null

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet sl" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} style={{ '--gc': color } as CSSProperties}>
        <div className="sheet-grip" />
        <div className="sl-head">
          {back ? <button type="button" className="btn ghost sm" onClick={back}>{tr('Retour')}</button> : <span />}
          <h2>{title}</h2>
          <button type="button" className="btn ghost sm" onClick={onClose}>{tr('Fermer')}</button>
        </div>

        {(step === 'set' || (step === 'free' && !item)) && (
          <div className="chips">
            {ready().map(g => (
              <button key={g.id} className={'chip' + (game === g.id ? ' on' : '')} style={{ '--gc': g.color } as CSSProperties}
                onClick={() => { if (g.id !== game) { setGame(g.id); setSet(null); setSetName(''); setLogo(undefined); if (step !== 'free' && !gameMeta(g.id)?.tcg) setStep('free') } }}>
                <GameMark game={g.id} name={g.name} />
              </button>
            ))}
          </div>
        )}

        {step === 'set' && cat != null && (
          <>
            <button type="button" className="add-scan sl-scan" onClick={() => setScan(true)}>
              <span className="add-scan-ico" aria-hidden>
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="m12 7 4 2.2v4.6L12 16l-4-2.2V9.2z" /></svg>
              </span>
              <span className="add-scan-txt"><b>{tr('Scanner un objet')}</b><span>{tr('Booster, display, coffret : vise la face avant.')}</span></span>
            </button>
            <SetList cat={cat} game={game} onPick={s => { setSet(s); setStep('product') }} />
            <button type="button" className="link sl-free" onClick={() => setStep('free')}>{tr('Je ne trouve pas mon extension')}</button>
          </>
        )}

        {step === 'product' && cat != null && set && (
          <ProductGrid cat={cat} game={game} set={set} onPick={x => choose({ item: x, setName: set.name, kind: guessKind(x.name) })} onFree={() => { setSetName(set.name); setStep('free') }} />
        )}

        {item && !picked && (step === 'details' || !retype) && <><SealedSummary x={item} /><SealedInfo x={item} onClose={onClose} /><h3 className="si-mine">{tr('Dans ma collection')}</h3></>}
        {step === 'details' && picked && (
          <div className="sl-picked">
            {picked.item.image ? <img src={picked.item.image} alt="" /> : <PackArt className="sealed-photo" game={game} cat={catOf(picked.item.name)} name={picked.item.name} />}
            <div className="stack" style={{ gap: 4, minWidth: 0 }}>
              <b>{picked.item.name}</b>
              <span className="muted small">{picked.setName || gameName(game)}</span>
              <span className="small">{toEur(picked.item.price) != null ? tr('Prix du marché : {p}', { p: fmt(toEur(picked.item.price)) }) : tr('Prix du marché inconnu')}</span>
            </div>
          </div>
        )}

        {step === 'free' && item && !retype && <button type="button" className="link sl-free" onClick={() => setRetype(true)}>{tr('Changer le type ou l’extension')}</button>}
        {step === 'free' && (!item || retype) && (
          <>
            <div className="sheet-preview">
              {item?.image
                ? <SealedPic x={{ ...item, game, kind, setName: setName.trim(), logo } as Sealed} label={setName || gameName(game)} />
                : <SealedArt kind={kind} color={color} logo={logo} label={setName || gameName(game)} size={150} invert={game === 'magic'} />}
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <span className="kicker">{tr('Type')}</span>
              <div className="kinds">
                {KINDS.map(k => (
                  <button key={k.id} className={'kind' + (kind === k.id ? ' on' : '')} onClick={() => setKind(k.id)} aria-pressed={kind === k.id}>
                    <SealedArt kind={k.id} color={color} label="" size={46} />
                    <span>{tr(k.short)}</span>
                  </button>
                ))}
              </div>
            </div>
            <FreeSet game={game} value={setName} onChange={(v, l) => { setSetName(v); setLogo(l) }} />
          </>
        )}

        {(step === 'details' || step === 'free') && (
          <>
            <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
              <div className="stack grow" style={{ gap: 8 }}>
                <span className="kicker">{tr('Combien')}</span>
                <div className="qty-mini">
                  <button className="btn sm" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label={tr('Un de moins')}>−</button>
                  <b>{qty}</b>
                  <button className="btn sm" onClick={() => setQty(q => q + 1)} aria-label={tr('Un de plus')}>+</button>
                </div>
              </div>
              <label className="stack grow" style={{ gap: 8 }}>
                <span className="kicker">{tr('Acheté le')}</span>
                <input className="field" type="date" max={dayInput(Date.now())} value={day} onChange={e => setDay(e.target.value)} />
              </label>
            </div>
            <div className="two">
              <label className="stack" style={{ gap: 8 }}>
                <span className="kicker">{tr('J’ai payé (pour un)')}</span>
                <input className="field" inputMode="decimal" placeholder={tr('Par ex. 55')} value={buy} onChange={e => setBuy(e.target.value)} />
              </label>
              <label className="stack" style={{ gap: 8 }}>
                <span className="kicker">{tr('Prix aujourd’hui (pour un)')}</span>
                <input className="field" inputMode="decimal" placeholder={tr('Par ex. 80')} value={value} onChange={e => setValue(e.target.value)} />
              </label>
            </div>
            {step === 'free' && (!item || retype) && (
              <a className="btn sm" target="_blank" rel="noreferrer" href={cardmarketSearch(game, setName.trim() || gameName(game))}>{tr('Voir les prix sur Cardmarket')}</a>
            )}
            <p className="muted tiny">{step === 'free'
              ? tr('Sans prix du jour, on compte le prix que tu as payé. Pense à le mettre à jour de temps en temps.')
              : tr('Le prix du jour se met à jour tout seul avec le marché.')}</p>
            <div className="row" style={{ gap: 10, marginTop: 4 }}>
              {item && <button className="btn ghost down" onClick={() => { if (confirm(tr('Retirer cet objet de ta collection ?'))) { deleteSealed(item.id); onClose(); toast(tr('Retiré de ton scellé')) } }}>{tr('Retirer')}</button>}
              <button className="btn primary" style={{ marginLeft: 'auto' }} onClick={save}>{item ? tr('Enregistrer') : tr('Ajouter')}</button>
            </div>
          </>
        )}
      </div>
      {scan && (
        <Scanner mode="sealed" game={game} onClose={() => setScan(false)}
          onSealed={(g, sName, x, k) => { setGame(g); choose({ item: x, setName: sName, kind: k }) }} />
      )}
    </div>
  )
}

/** Image d'une extension (son booster ou sa boîte), chargée quand on en a besoin. */
function SetThumb({ cat, id }: { cat: number; id: string }) {
  const [url, setUrl] = useState(() => tcgCoverCached(cat, id))
  useEffect(() => { if (url === undefined) { let ok = true; tcgCover(cat, id).then(u => { if (ok) setUrl(u) }); return () => { ok = false } } }, [cat, id, url])
  return url ? <img src={url} alt="" loading="lazy" /> : <span className="sl-ph" />
}

function SetList({ cat, game, onPick }: { cat: number; game: GameId; onPick: (s: SetInfo) => void }) {
  const [sets, setSets] = useState<SetInfo[] | null>(null)
  const [q, setQ] = useState('')
  const [more, setMore] = useState(false)
  // Pokémon : TCGplayer est en anglais, on traduit le nom français tapé (« Évolutions Prismatiques » → « Prismatic Evolutions »)
  const [en, setEn] = useState<{ q: string; names: string[] }>({ q: '', names: [] })
  useEffect(() => { let ok = true; tcgSets(cat).then(s => { if (ok) setSets(s.filter(x => !x.soon)) }).catch(() => { if (ok) setSets([]) }); return () => { ok = false } }, [cat])
  useEffect(() => {
    const t = q.trim().toLowerCase()
    if (game !== 'pokemon' || t.length < 3) return
    let ok = true
    const id = window.setTimeout(async () => {
      const fr = (await listSets('pokemon').catch(() => [] as SetInfo[])).filter(x => x.name.toLowerCase().includes(t)).slice(0, 6)
      const names = (await Promise.all(fr.map(x => englishPokemon(x.name).catch(() => '')))).map(norm).filter(n => n.length > 2)
      if (ok) setEn({ q: t, names })
    }, 250)
    return () => { ok = false; window.clearTimeout(id) }
  }, [q, game])
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    const alt = en.q === t ? en.names : []
    const list = (sets ?? []).filter(s => !t || s.name.toLowerCase().includes(t) || s.code?.toLowerCase() === t || alt.some(a => norm(s.name).includes(a)))
    return more || t ? list.slice(0, 80) : list.slice(0, 18)
  }, [sets, q, more, en])
  return (
    <div className="stack" style={{ gap: 10 }}>
      <input className="field" placeholder={tr('Cherche ton extension')} value={q} onChange={e => setQ(e.target.value)} />
      {sets === null ? (
        <div className="sl-sets">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ height: 64 }} />)}</div>
      ) : shown.length === 0 ? (
        <p className="muted small">{tr('Aucune extension trouvée.')}</p>
      ) : (
        <div className="sl-sets">
          {shown.map(s => (
            <button key={s.id} type="button" className="sl-set" onClick={() => onPick(s)}>
              <SetThumb cat={cat} id={s.id} />
              <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                <b className="ellipsis">{s.name}</b>
                <span className="tiny muted">{s.date?.slice(0, 4)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {!more && !q && (sets?.length ?? 0) > 18 && <button type="button" className="btn sm" onClick={() => setMore(true)}>{tr('Voir plus d’extensions')}</button>}
    </div>
  )
}

const FILTERS: { id: SealedKind | 'all'; label: string }[] = [{ id: 'all', label: 'Tout' }, ...KINDS.map(k => ({ id: k.id, label: k.short }))]

function ProductGrid({ cat, game, set, onPick, onFree }: { cat: number; game: GameId; set: SetInfo; onPick: (x: TcgSealed) => void; onFree: () => void }) {
  const [items, setItems] = useState<TcgSealed[] | null>(null)
  const [f, setF] = useState<SealedKind | 'all'>('all')
  useEffect(() => { let ok = true; tcgSealed(cat, set.id).then(x => { if (ok) setItems(x.filter(p => !/\bcase\b|bundle of|\blot\b/i.test(p.name))) }).catch(() => { if (ok) setItems([]) }); return () => { ok = false } }, [cat, set.id])
  const kinds = new Set((items ?? []).map(p => guessKind(p.name)))
  const shown = (items ?? []).filter(p => f === 'all' || guessKind(p.name) === f)
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="small"><b>{set.name}</b></p>
      {items && items.length > 0 && (
        <div className="chips">
          {FILTERS.filter(x => x.id === 'all' || kinds.has(x.id)).map(x => (
            <button key={x.id} type="button" className={'chip' + (f === x.id ? ' on' : '')} onClick={() => setF(x.id)}>{tr(x.label)}</button>
          ))}
        </div>
      )}
      {items === null ? (
        <div className="scn-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ aspectRatio: '1 / 1.3' }} />)}</div>
      ) : items.length === 0 ? (
        <p className="muted small">{tr('Aucun produit scellé connu pour cette extension.')}</p>
      ) : (
        <div className="scn-grid">
          {shown.map(x => {
            const eur = toEur(x.price)
            return (
              <button key={x.id} type="button" className="scn-prod" onClick={() => onPick(x)}>
                {x.image ? <img src={x.image} alt="" loading="lazy" /> : <PackArt className="scn-noimg" game={game} cat={catOf(x.name)} name={x.name} />}
                <b>{x.name}</b>
                <span>{eur != null ? fmt(eur) : tr('Prix inconnu')}</span>
              </button>
            )
          })}
        </div>
      )}
      <button type="button" className="link sl-free" onClick={onFree}>{tr('Je ne le trouve pas')}</button>
    </div>
  )
}

/** Nom d'extension tapé à la main, avec les extensions connues en propositions. */
function FreeSet({ game, value, onChange }: { game: GameId; value: string; onChange: (v: string, logo?: string) => void }) {
  const [sets, setSets] = useState<SetInfo[]>([])
  const [focus, setFocus] = useState(false)
  useEffect(() => { let ok = true; listSets(game).then(s => { if (ok) setSets(s) }).catch(() => { if (ok) setSets([]) }); return () => { ok = false } }, [game])
  const sugg = useMemo(() => {
    const q = value.trim().toLowerCase()
    return q ? sets.filter(x => x.name.toLowerCase().includes(q) && x.name !== value).slice(0, 6) : []
  }, [sets, value])
  return (
    <label className="stack" style={{ gap: 8, position: 'relative' }}>
      <span className="kicker">{tr('Extension')}</span>
      <input className="field" placeholder={tr('Par exemple : 151, Évolutions Prismatiques…')} value={value}
        onChange={e => { const v = e.target.value; onChange(v, sets.find(x => x.name.toLowerCase() === v.trim().toLowerCase())?.logo) }} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} />
      {focus && sugg.length > 0 && (
        <div className="sugg">
          {sugg.map(x => (
            <button key={x.id} type="button" onMouseDown={e => e.preventDefault()} onClick={() => { onChange(x.name, x.logo); setFocus(false) }}>
              {x.logo ? <img src={x.logo} alt="" className={game === 'magic' ? 'inv-dark' : undefined} /> : <span className="ph" />}
              <span className="ellipsis">{x.name}</span>
              {x.date && <span className="muted tiny">{x.date.slice(0, 4)}</span>}
            </button>
          ))}
        </div>
      )}
    </label>
  )
}

/** Le haut de la fiche d'un objet déjà rangé : sa photo, ce qu'il vaut, ce qu'il a rapporté. */
function SealedSummary({ x }: { x: Sealed }) {
  const unit = x.value ?? x.buy ?? 0
  const gain = x.buy != null ? (unit - x.buy) * x.qty : null
  const ch = x.src && x.value != null && x.avg30 ? ((x.value - x.avg30) / x.avg30) * 100 : null
  return (
    <div className="sl-sum">
      <span className="sl-sum-pic"><SealedPic x={x} label={x.setName ?? gameName(x.game)} /></span>
      <div className="sl-sum-txt">
        <span className="muted small">{x.name}</span>
        <b className="num">{fmt(unit * x.qty)}</b>
        <span className="small">{x.qty > 1 ? tr('{n} × {p}', { n: x.qty, p: fmt(unit) }) : tr('Valeur du jour')}</span>
        {gain != null && <span className={'small ' + (gain >= 0 ? 'up' : 'down')}><b>{(gain >= 0 ? '+' : '−') + fmt(Math.abs(gain))}</b> {tr('depuis l’achat')}</span>}
        {ch != null && <span className={'small ' + (ch >= 0 ? 'up' : 'down')}>{tr('{p} sur 30 jours', { p: `${ch >= 0 ? '+' : '−'}${Math.abs(ch).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %` })}</span>}
        {!x.src && <span className={'small' + (x.valueAt == null || Date.now() - x.valueAt > 30 * 864e5 ? ' sl-old' : ' muted')}>{x.valueAt == null ? tr('Pas de prix du jour : on compte le prix payé.') : tr('Prix noté le {d}', { d: new Date(x.valueAt).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' }) })}</span>}
      </div>
    </div>
  )
}
