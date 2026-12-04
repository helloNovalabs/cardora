import { t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { PICK_GAMES, gameColor, gameMeta, gameName, listSets } from '../lib/games'
import { dayInput, deleteSealed, fromDayInput, saveSealed, type Sealed, type SealedKind } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { KINDS, SealedArt, kindLabel } from './Sealed'
import { SealedPic } from './Marks'
import { toast } from '../lib/toast'

export const cardmarketSearch = (game: GameId, q: string) => {
  const cm = gameMeta(game)?.cm
  return cm ? `https://www.cardmarket.com/fr/${cm}/Products/Search?searchString=${encodeURIComponent(q)}`
    : `https://www.tcgplayer.com/search/all/product?q=${encodeURIComponent(q)}`
}

const READY = PICK_GAMES.filter(g => g.ready) as (typeof PICK_GAMES[number] & { id: GameId })[]
const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }

export function SealedSheet({ item, onClose }: { item: Sealed | null; onClose: () => void }) {
  const [game, setGame] = useState<GameId>(item?.game ?? 'pokemon')
  const [kind, setKind] = useState<SealedKind>(item?.kind ?? 'booster')
  const [setName, setSetName] = useState(item?.setName ?? '')
  const [logo, setLogo] = useState(item?.logo)
  const [qty, setQty] = useState(item?.qty ?? 1)
  const [buy, setBuy] = useState(item?.buy != null ? String(item.buy) : '')
  const [value, setValue] = useState(item?.value != null ? String(item.value) : '')
  const [day, setDay] = useState(dayInput(item?.boughtAt ?? item?.addedAt ?? Date.now()))
  const [sets, setSets] = useState<SetInfo[]>([])
  const [focus, setFocus] = useState(false)

  useEffect(() => { listSets(game).then(setSets).catch(() => setSets([])) }, [game])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])

  const sugg = useMemo(() => {
    const q = setName.trim().toLowerCase()
    return q ? sets.filter(x => x.name.toLowerCase().includes(q) && x.name !== setName).slice(0, 6) : []
  }, [sets, setName])

  const color = gameColor(game)
  const label = setName || gameName(game)
  const save = () => {
    const v = toNum(value)
    saveSealed({
      id: item?.id ?? Math.random().toString(36).slice(2, 10) + Date.now().toString(36),
      game, kind, name: `${kindLabel(kind)} ${setName}`.trim(), setName: setName.trim() || undefined, logo,
      qty, buy: toNum(buy), value: v, valueAt: v == null ? null : (item && item.value === v ? item.valueAt : Date.now()),
      addedAt: item?.addedAt ?? Date.now(), image: item?.image, src: item?.src,
      // Date pas touchée : on garde ce qui était noté (ou « pas notée ») ; changée : c'est la vraie date d'achat
      boughtAt: day === dayInput(item?.boughtAt ?? item?.addedAt ?? Date.now()) ? (item?.boughtAt ?? null) : day ? fromDayInput(day) : null,
    })
    onClose()
    toast(item ? tr('Objet scellé enregistré') : tr('Ajouté à ton scellé'))
  }

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={item ? tr('Modifier l’objet scellé') : tr('Ajouter un objet scellé')} onClick={e => e.stopPropagation()} style={{ '--gc': color } as CSSProperties}>
        <div className="sheet-grip" />
        <div className="sheet-preview">
          {item?.image || sets.some(x => x.name === setName.trim())
            ? <SealedPic key={`${game}/${setName}/${kind}`} x={{ ...(item ?? {}), game, kind, setName: setName.trim(), logo, image: kind === item?.kind ? item?.image : undefined } as Sealed} size={150} label={label} />
            : <SealedArt kind={kind} color={color} logo={logo} label={label} size={150} invert={game === 'magic'} />}
        </div>
        <h2>{item ? tr('Modifier') : tr('Ajouter un objet scellé')}</h2>

        <div className="stack" style={{ gap: 8 }}>
          <span className="kicker">{tr('Jeu')}</span>
          <div className="chips">
            {READY.map(g => (
              <button key={g.id} className={'chip' + (game === g.id ? ' on' : '')} style={{ '--gc': g.color } as CSSProperties}
                onClick={() => { if (g.id !== game) { setGame(g.id); setSetName(''); setLogo(undefined) } }}>
                <span className="gdot-s" style={{ background: g.color }} />{g.name}
              </button>
            ))}
          </div>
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

        <label className="stack" style={{ gap: 8, position: 'relative' }}>
          <span className="kicker">{tr('Extension')}</span>
          <input className="field" placeholder={tr('Par exemple : 151, Évolutions Prismatiques…')} value={setName}
            onChange={e => { const v = e.target.value; setSetName(v); setLogo(sets.find(x => x.name.toLowerCase() === v.trim().toLowerCase())?.logo) }} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} />
          {focus && sugg.length > 0 && (
            <div className="sugg">
              {sugg.map(x => (
                <button key={x.id} type="button" onMouseDown={e => e.preventDefault()} onClick={() => { setSetName(x.name); setLogo(x.logo); setFocus(false) }}>
                  {x.logo ? <img src={x.logo} alt="" style={game === 'magic' ? { filter: 'invert(1)' } : undefined} /> : <span className="ph" />}
                  <span className="ellipsis">{x.name}</span>
                  {x.date && <span className="muted tiny">{x.date.slice(0, 4)}</span>}
                </button>
              ))}
            </div>
          )}
        </label>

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
        <a className="btn sm" target="_blank" rel="noreferrer" href={cardmarketSearch(game, `${setName}`.trim() || gameName(game))}>
          {tr('Voir les prix sur Cardmarket ↗')}
        </a>
        <p className="muted tiny">{tr('Sans prix du jour, on compte le prix que tu as payé. Pense à le mettre à jour de temps en temps.')}</p>

        <div className="row" style={{ gap: 10, marginTop: 4 }}>
          {item && <button className="btn ghost down" onClick={() => { if (confirm(tr('Retirer cet objet de ta collection ?'))) { deleteSealed(item.id); onClose(); toast(tr('Retiré de ton scellé')) } }}>{tr('Retirer')}</button>}
          <button className="btn ghost" style={{ marginLeft: 'auto' }} onClick={onClose}>{tr('Annuler')}</button>
          <button className="btn primary" onClick={save}>{item ? tr('Enregistrer') : tr('Ajouter')}</button>
        </div>
      </div>
    </div>
  )
}
