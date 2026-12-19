import { LangMenu } from '../components/LangMenu'
import { SetCover } from '../components/SetCover'
import { POKE_LANGS, getPokeLang, setPokeLang } from '../lib/pokeLang'
import { t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { gameColor, gameName, listSets } from '../lib/games'
import { ownedInSet, useCollection } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { IBack, ISearch } from '../components/Icons'
import { SealedArt } from '../components/Sealed'
import { isSport } from '../lib/sport'
import { GameLogo, GameMark } from '../components/Logos'
import { logoError } from '../lib/logo'
import { POKE_REGIONS, isPokemonGame, secretCount } from '../lib/pokeRegions'

type Sort = 'serie' | 'name' | 'mine'
const SORTS: { id: Sort; label: string }[] = [
  { id: 'serie', label: 'Par série' },
  { id: 'name', label: 'De A à Z' },
  { id: 'mine', label: 'Mes classeurs d’abord' },
]

export default function Sets() {
  const game = useParams().game as GameId
  const nav = useNavigate()
  const col = useCollection()
  const [sets, setSets] = useState<SetInfo[] | null>(null)
  const [err, setErr] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('serie')
  const [shut, setShut] = useState<Record<string, boolean>>({})

  const isPokemon = isPokemonGame(game)
  const [pl, setPl] = useState(getPokeLang)
  const pickLang = (c: string) => {
    setPokeLang(c); setPl(c)
    nav(c === 'ja' ? '/jeux/pokemonjp' : '/jeux/pokemon', { replace: true })
  }
  /** International / Japon / Chine (comme Pokécardex) ; International reprend une langue occidentale */
  const pickRegion = (id: string) => {
    if (id === game) return
    if (id === 'pokemonjp') return pickLang('ja')
    if (id === 'pokemon') return pickLang(pl === 'ja' ? 'fr' : pl)
    nav('/jeux/' + id, { replace: true })
  }
  useEffect(() => { if (game === 'pokemon' && getPokeLang() === 'ja') nav('/jeux/pokemonjp', { replace: true }) }, [game, nav])

  useEffect(() => {
    setSets(null); setErr(false); setShut({})
    listSets(game).then(setSets).catch(() => setErr(true))
  }, [game, pl])

  const isFollowed = (id: string) => col.followed.some(f => f.game === game && f.setId === id)

  /** Les extensions rangées en rayons (série, année…) dans l'ordre où elles arrivent. */
  const groups = useMemo(() => {
    const t = q.trim().toLowerCase()
    // Les sous-séries (Collection Classique, Galerie…) sont dans la tuile de leur extension, sauf quand on les cherche
    const list = (sets ?? []).filter(s => t ? s.name.toLowerCase().includes(t) || s.id.toLowerCase().includes(t) || (s.code ?? '').toLowerCase().includes(t) : !s.parent)
    if (sort === 'name') return [{ name: '', items: [...list].sort((a, b) => a.name.localeCompare(b.name, 'fr')) }]
    const out: { name: string; items: SetInfo[] }[] = []
    if (sort === 'mine') {
      const mine = list.filter(s => isFollowed(s.id))
      if (mine.length) out.push({ name: tr('Mes classeurs'), items: mine })
    }
    for (const s of list) {
      if (sort === 'mine' && isFollowed(s.id)) continue
      const g = s.group ?? tr('Autres')
      let box = out.find(o => o.name === g)
      if (!box) out.push(box = { name: g, items: [] })
      box.items.push(s)
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets, q, sort, col.followed])

  const count = groups.reduce((n, g) => n + g.items.length, 0)
  const gc = { '--gc': gameColor(game) } as CSSProperties

  const tile = (s: SetInfo) => {
    const followed = isFollowed(s.id)
    const have = followed ? ownedInSet(col, game, s.id).length : 0
    const pct = followed && s.total ? Math.min(100, (have / s.total) * 100) : 0
    return (
      <Link key={s.id} to={`/jeux/${game}/${encodeURIComponent(s.id)}`} className={'ext' + (isSport(game) && s.logo ? ' cover' : '') + (followed ? ' followed' : '') + (s.soon ? ' soon' : '')} style={gc}>
        {s.soon && <span className="soon-tag">{tr('À venir')}</span>}
        {!s.soon && game === 'pokemon' && s.lang && s.lang !== pl && <span className="soon-tag lang-tag" title={tr('Cartes en anglais')}>EN</span>}
        <div className="lg">
          <ExtLogo game={game} set={s} invert={game === 'magic'} color={gameColor(game)} />
        </div>
        <h3>{s.name}</h3>
        {game === 'pokemonzh' && <p className="ext-sub">{[s.code, s.alt].filter(Boolean).join(' · ')}</p>}
        {s.subs && <p className="ext-sub">{s.subs.map(x => '+ ' + x.name.replace(s.name, '').trim()).join(', ')}</p>}
        {followed ? (
          <>
            <div className="bar"><span style={{ width: pct + '%' }} /></div>
            <div className="meta"><span className="lav">{have} / {s.total}</span><span>{tr('Suivi')}</span></div>
          </>
        ) : (
          <div className="meta"><span>{s.total ? (secretCount(s) ? tr('{n} + {s} secrètes', { n: s.total, s: secretCount(s) }) : tr('{n} cartes', { n: s.total })) : s.code ?? ''}</span><span>{fmtDate(s.date)}</span></div>
        )}
      </Link>
    )
  }

  return (
    <div className="stack" style={{ gap: 16, ...gc }}>
      <button className="back" onClick={() => nav('/jeux')}><IBack />{tr('Jeux')}</button>
      <div className="row" style={{ gap: 12 }}>
        <h1 className="sets-h1"><GameMark game={game} name={gameName(game)} size="lg" /></h1>
        <span style={{ marginLeft: 'auto' }}>{game === 'pokemon' && <LangMenu value={pl} options={POKE_LANGS.filter(l => l.code !== 'ja')} label={tr('Langue des cartes')} onChange={pickLang} />}</span>
      </div>
      {isPokemon && (
        <div className="poke-regions" role="tablist" aria-label={tr('Catalogue Pokémon')}>
          {POKE_REGIONS.map(r => <button key={r.id} role="tab" aria-selected={game === r.id} className={game === r.id ? 'on' : ''} onClick={() => pickRegion(r.id)}>{tr(r.label)}</button>)}
        </div>
      )}
      {game === 'pokemonzh' && <p className="muted tiny" style={{ marginTop: -6 }}>{tr('Cartes en chinois traditionnel (Taïwan, Hong Kong). Pas encore de prix pour ces cartes. Quand la photo chinoise manque, on montre la même carte japonaise.')}</p>}
      {sets && <p className="muted small" style={{ marginTop: -8 }}>{tr(sets.length > 1 ? '{n} extensions' : '{n} extension', { n: sets.length.toLocaleString('fr-FR') })}</p>}
      <div className="search">
        <ISearch />
        <input className="field" placeholder={tr('Chercher une extension, un code (ex. OP09, SV8)')} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="chips" role="group" aria-label={tr('Ranger les extensions')}>
        {SORTS.map(s => <button key={s.id} className="chip-btn" aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{tr(s.label)}</button>)}
      </div>
      {err && <p className="down small">{tr('Impossible de charger les extensions. Vérifie ta connexion et réessaie.')}</p>}
      {!sets && !err && (
        <div className="grid-ext">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ height: 150 }} />)}</div>
      )}
      {groups.map(g => g.items.length > 0 && (
        <section key={g.name || 'all'} className="set-group">
          {g.name && (
            <button className="set-group-h" aria-expanded={!shut[g.name]} onClick={() => setShut(x => ({ ...x, [g.name]: !x[g.name] }))}>
              <h2>{tr(g.name)}</h2>
              <span className="muted small">{g.items.length}</span>
              <span className="chev" aria-hidden>›</span>
            </button>
          )}
          {!shut[g.name] && <div className="grid-ext">{g.items.map(tile)}</div>}
        </section>
      ))}
      {sets && count === 0 && <p className="muted small empty">{tr('Aucune extension ne correspond. Essaie un autre mot.')}</p>}
    </div>
  )
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
function fmtDate(d?: string) {
  if (!d) return ''
  const m = Number(d.slice(5, 7))
  return m ? `${MOIS[m - 1]} ${d.slice(0, 4)}` : d.slice(0, 4)
}

function ExtLogo({ game, set, invert, color }: { game: GameId; set: SetInfo; invert: boolean; color: string }) {
  const [bad, setBad] = useState(false)
  const src = set.logo
  const code = (set.code || set.id).toUpperCase().slice(0, 8)
  // Juste le logo (choix de l'utilisateur, pas de cartes) ; sans logo : Pokémon prend le logo de sa série, les autres jeux le booster ou la boîte officielle, sinon le logo du jeu et le code
  const plain = set.seriesLogo
    ? <img src={set.seriesLogo} alt="" loading="lazy" referrerPolicy="no-referrer" />
    : <span className="ext-ph poke"><GameLogo game={game} name={gameName(game)} /></span>
  const drawn = <span className="ext-ph"><SealedArt kind="booster" color={color} label="" size={42} /><span className="code">{code}</span></span>
  if (!src || bad) return isSport(game) ? drawn : game === 'pokemon' && set.seriesLogo ? plain : <SetCover game={game} set={set} fallback={plain} />
  return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" style={invert ? { filter: 'invert(1)', maxHeight: 34 } : undefined} onError={e => logoError(e, () => setBad(true))} />
}
