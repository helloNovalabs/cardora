import { t as tr } from '../lib/i18n'
import { useState } from 'react'
import { PICK_GAMES } from '../lib/games'
import { saveGames, useAccount } from '../lib/sync'
import { GameLogo } from './Logos'

/** Les jeux à choisir : les plus collectionnés d'abord, le sport, puis les autres (Pokémon Chine s'ouvre depuis Pokémon). */
const ALL = PICK_GAMES.filter(g => g.id !== 'pokemonzh')
const FIRST = ALL.filter(g => g.shelf === 'big')

/** Choisir ses jeux : touche un logo pour le cocher, touche encore pour l'enlever. */
export function GameGrid({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [more, setMore] = useState(() => value.some(id => !FIRST.some(g => g.id === id)))
  const list = more ? ALL : FIRST
  const flip = (id: string) => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id])
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="logo-grid gp-grid">
        {list.map(g => (
          <button key={g.id} type="button" className={value.includes(g.id) ? 'on' : ''} aria-pressed={value.includes(g.id)} aria-label={g.name} onClick={() => flip(g.id)}>
            <GameLogo game={g.id} name={g.name} />
            {value.includes(g.id) && <span className="gp-check" aria-hidden>✓</span>}
          </button>
        ))}
      </div>
      {!more && <button type="button" className="link small" style={{ justifySelf: 'start' }} onClick={() => setMore(true)}>{tr('Voir les {n} jeux (sport, autres jeux…)', { n: ALL.length })}</button>}
    </div>
  )
}

/** Juste après l'inscription : quels jeux tu collectionnes ? Une seule fois (« Passer » est aussi retenu). */
export function GamePick() {
  const acc = useAccount()
  const [pick, setPick] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (!acc.email || acc.profile.games) return null
  const go = async (games: string[]) => {
    setBusy(true); setErr(null)
    const e = await saveGames(games)
    setBusy(false)
    if (e) setErr(e)
  }
  return (
    <div className="gp-back" role="dialog" aria-modal="true" aria-labelledby="gp-t">
      <div className="gp">
        <h2 id="gp-t" style={{ textWrap: 'balance' }}>{acc.profile.first ? tr('Bienvenue {p} ! Tu collectionnes quels jeux ?', { p: acc.profile.first }) : tr('Tu collectionnes quels jeux ?')}</h2>
        <p className="small muted">{tr('Choisis-en autant que tu veux. Ils passent en premier dans le Catalogue, le Marché et quand tu ajoutes une carte. Tu pourras changer dans « Mon compte ».')}</p>
        <GameGrid value={pick} onChange={setPick} />
        {err && <p className="small" role="alert" style={{ color: 'var(--down)' }}>{tr(err)}</p>}
        <div className="row wrap gp-act">
          <button type="button" className="btn ghost" disabled={busy} onClick={() => go([])}>{tr('Passer')}</button>
          <button type="button" className="btn primary" disabled={busy || !pick.length} onClick={() => go(pick)}>
            {busy ? tr('Enregistrement…') : pick.length ? tr(pick.length > 1 ? 'Valider mes {n} jeux' : 'Valider mon jeu', { n: pick.length }) : tr('Choisis au moins un jeu')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Dans « Mon compte » : changer ses jeux. */
export function MyGames() {
  const acc = useAccount()
  const saved = acc.profile.games ?? []
  const [pick, setPick] = useState<string[]>(saved)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const changed = pick.length !== saved.length || pick.some(g => !saved.includes(g))
  const save = async () => { setBusy(true); const e = await saveGames(pick); setBusy(false); setMsg(e ?? 'Enregistré ✓') }
  return (
    <section className="stack acc-half" style={{ gap: 10 }}>
      <h2>{tr('Mes jeux')}</h2>
      <div className="box stack" style={{ gap: 12 }}>
        <p className="small muted">{tr('Les jeux que tu collectionnes passent en premier dans le Catalogue, le Marché et quand tu ajoutes une carte.')}</p>
        <GameGrid value={pick} onChange={v => { setPick(v); setMsg(null) }} />
        <div className="row wrap" style={{ gap: 10, alignItems: 'center' }}>
          <button type="button" className="btn sm primary" disabled={!changed || busy} onClick={save}>{busy ? tr('Enregistrement…') : tr('Enregistrer')}</button>
          {msg && <span className={'small ' + (msg.endsWith('✓') ? 'up' : '')} style={msg.endsWith('✓') ? undefined : { color: 'var(--down)' }}>{tr(msg)}</span>}
        </div>
      </div>
    </section>
  )
}
