import { parentSet } from '../lib/subSeries'
import { LangMenu } from '../components/LangMenu'
import { POKE_LANGS, getPokeLang, setPokeLang } from '../lib/pokeLang'
import { monthName, t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { gameColor, gameMeta, gameName, listSets } from '../lib/games'
import { useCollection, type Owned } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { IBack, ISearch } from '../components/Icons'
import { isSport, sportRegion } from '../lib/sport'
import { GameFace } from '../components/GameFace'
import { MiniPage } from '../components/MiniPage'
import { SetLogo, setLabel, useSetNames } from '../components/SetLogo'
import { POKE_REGIONS, fullCount, isPokemonGame } from '../lib/pokeRegions'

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
  const fr = useSetNames(game)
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

  // Sport : les collections françaises et européennes, ou les américaines (selon la langue de l'appli, au choix)
  const [reg, setReg] = useState(sportRegion)
  const both = !!sets?.some(s => s.region === 'fr') && sets.some(s => s.region === 'us')
  const seen = useMemo(() => (sets ?? []).filter(s => !both || !s.region || s.region === reg || q.trim()), [sets, both, reg, q])

  const isFollowed = (id: string) => col.followed.some(f => f.game === game && f.setId === id)

  /** Les extensions rangées en rayons (série, année…) dans l'ordre où elles arrivent. */
  const groups = useMemo(() => {
    const t = q.trim().toLowerCase()
    // Les sous-séries (Collection Classique, Galerie…) sont dans la tuile de leur extension, sauf quand on les cherche
    const list = seen.filter(s => t ? s.name.toLowerCase().includes(t) || fr(s.name).toLowerCase().includes(t) || s.id.toLowerCase().includes(t) || (s.code ?? '').toLowerCase().includes(t) : !s.parent)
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
  }, [seen, q, sort, col.followed])

  /** Mes cartes de ce jeu, par extension (même sans suivre le classeur). */
  const mineBySet = useMemo(() => {
    const m: Record<string, Owned[]> = {}
    for (const o of Object.values(col.owned)) if (o.card.game === game) (m[parentSet(o.card.setId)] ??= []).push(o)
    return m
  }, [col.owned, game])
  const myCards = Object.values(mineBySet).flat().reduce((n, o) => n + o.qty, 0)
  const started = col.followed.filter(f => f.game === game)
  const meta = gameMeta(game)
  const jump = (name: string) => {
    setShut(x => ({ ...x, [name]: false }))
    // Les séries hors écran n'ont qu'une hauteur estimée : on recale une fois qu'elles sont dessinées
    let n = 0
    const go = () => { document.getElementById(anchor(name))?.scrollIntoView({ block: 'start' }); if (++n < 5) window.setTimeout(go, 60) }
    go()
  }

  const count = groups.reduce((n, g) => n + g.items.length, 0)
  const gc = { '--gc': gameColor(game) } as CSSProperties

  const tile = (s: SetInfo) => {
    const followed = isFollowed(s.id)
    const have = mineBySet[s.id]?.length ?? 0
    // Certains jeux ne donnent pas le nombre de cartes dans la liste : on prend celui du classeur suivi
    // Le même total que dans le classeur : secrètes et séries spéciales comprises
    const total = col.followed.find(f => f.game === game && f.setId === s.id)?.total || fullCount(s)
    const pct = have && total ? Math.min(100, (have / total) * 100) : 0
    return (
      <Link key={s.id} to={`/jeux/${game}/${encodeURIComponent(s.id)}`} className={'ext' + (isSport(game) && s.logo ? ' cover' : '') + (followed ? ' followed' : '') + (s.soon ? ' soon' : '')} style={gc}>
        {s.soon && <span className="soon-tag">{tr('À venir')}</span>}
        {!s.soon && game === 'pokemon' && s.lang && s.lang !== pl && <span className="soon-tag lang-tag" title={tr('Cartes en anglais')}>EN</span>}
        <div className="lg">
          <SetLogo game={game} set={s} name={fr(s.name)} />
        </div>
        <h3>{setLabel(s, fr)}</h3>
        {game === 'pokemonzh' && <p className="ext-sub">{[s.code, s.alt].filter(Boolean).join(', ')}</p>}
        {s.subs && <p className="ext-sub">{s.subs.map(x => '+ ' + x.name.replace(s.name, '').trim()).join(', ')}</p>}
        {followed || have > 0 ? (
          <>
            <div className="meta"><span className="lav">{total ? `${have} / ${total}` : `${have} ${tr(have > 1 ? 'cartes' : 'carte')}`}</span>{total > 0 && <span>{Math.floor(pct)} %</span>}</div>
            {total > 0 && <div className="bar"><span style={{ width: pct + '%' }} /></div>}
          </>
        ) : (
          <div className="meta"><span>{total ? tr(total > 1 ? '{n} cartes' : '{n} carte', { n: total }) : s.logo ? s.code ?? '' : ''}</span><span>{fmtDate(s.date)}</span></div>
        )}
      </Link>
    )
  }

  return (
    <div className="stack" style={{ gap: 16, ...gc }}>
      <button className="back" onClick={() => nav('/jeux')}><IBack />{tr('Jeux')}</button>
      <header className="gt gm-hero">
        <h1 className="gm-logo" aria-label={gameName(game)}>{meta && <GameFace g={meta} />}</h1>
        {sets && (
          <p className="gm-facts">
            <span><b className="num">{seen.length.toLocaleString('fr-FR')}</b> {isSport(game) ? tr(seen.length > 1 ? 'collections' : 'collection') : tr(seen.length > 1 ? 'extensions' : 'extension')}</span>
            {started.length > 0 && <span><b className="num">{started.length}</b> {tr(started.length > 1 ? 'classeurs' : 'classeur')}</span>}
            {myCards > 0 && <span><b className="num">{myCards.toLocaleString('fr-FR')}</b> {tr(myCards > 1 ? 'cartes' : 'carte')}</span>}
          </p>
        )}
      </header>
      {isPokemon && (
        <div className="row between wrap" style={{ gap: 10 }}>
          <div className="poke-regions" role="tablist" aria-label={tr('Catalogue Pokémon')}>
            {POKE_REGIONS.map(r => <button key={r.id} role="tab" aria-selected={game === r.id} className={game === r.id ? 'on' : ''} onClick={() => pickRegion(r.id)}>{tr(r.label)}</button>)}
          </div>
          {game === 'pokemon' && <LangMenu value={pl} options={POKE_LANGS.filter(l => l.code !== 'ja')} label={tr('Langue des cartes')} onChange={pickLang} />}
        </div>
      )}
      {both && (
        <div className="poke-regions" role="tablist" aria-label={tr('Collections')}>
          {([['fr', 'Françaises et européennes'], ['us', 'Américaines']] as const).map(([id, label]) => <button key={id} role="tab" aria-selected={reg === id} className={reg === id ? 'on' : ''} onClick={() => { setReg(id); setShut({}) }}>{tr(label)}</button>)}
        </div>
      )}
      {game === 'pokemonzh' && <p className="muted tiny" style={{ marginTop: -6 }}>{tr('Cartes en chinois traditionnel (Taïwan, Hong Kong). Pas encore de prix pour ces cartes. Quand la photo chinoise manque, on montre la même carte japonaise.')}</p>}
      {started.length > 0 && !q.trim() && (
        <section className="stack" style={{ gap: 10 }}>
          <div className="sec-h"><h2>{tr('Continuer')}</h2><Link to="/classeurs" className="link small">{tr('Mes classeurs')}</Link></div>
          <div className="rail gm-cont">
            {started.slice(0, 12).map(f => {
              const mine = mineBySet[f.setId] ?? [], pct = f.total ? Math.min(100, (mine.length / f.total) * 100) : 0
              return (
                <Link key={f.setId} to={`/jeux/${game}/${encodeURIComponent(f.setId)}`} className="gm-c">
                  <MiniPage mine={mine} />
                  <span className="gm-ct"><b>{fr(f.name)}</b><small>{mine.length} / {f.total || '?'}</small><strong className="num">{Math.floor(pct)} %</strong><span className="bar"><span style={{ width: pct + '%' }} /></span></span>
                </Link>
              )
            })}
          </div>
        </section>
      )}
      <div className="search">
        <ISearch />
        <input className="field" placeholder={tr(isSport(game) ? 'Chercher une collection, une année' : 'Chercher une extension, un code (ex. OP09, SV8)')} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      <div className="chips" role="group" aria-label={tr('Ranger les extensions')}>
        {SORTS.map(s => <button key={s.id} className="chip-btn" aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{tr(s.label)}</button>)}
      </div>
      {sort !== 'name' && !q.trim() && groups.length > 3 && (
        <nav className="gm-jump" aria-label={tr('Aller à une série')}>
          {groups.map(g => <button key={g.name} onClick={() => jump(g.name)}>{tr(g.name)} <small>{g.items.length}</small></button>)}
        </nav>
      )}
      {err && <p className="down small">{tr('Impossible de charger les extensions. Vérifie ta connexion et réessaie.')}</p>}
      {!sets && !err && (
        <div className="grid-ext">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ height: 150 }} />)}</div>
      )}
      {groups.map(g => g.items.length > 0 && (
        <section key={g.name || 'all'} id={anchor(g.name)} className="set-group">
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

const anchor = (name: string) => 'serie-' + name.toLowerCase().replace(/[^\p{L}\d]+/gu, '-')

function fmtDate(d?: string) {
  if (!d) return ''
  const m = Number(d.slice(5, 7))
  return m ? `${monthName(m)} ${d.slice(0, 4)}` : d.slice(0, 4)
}
