import { t } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brand, CountUp } from '../components/Brand'
import { AppLangPicker } from '../components/AppLang'
import { CardFace } from '../components/CardFace'
import { GameMark, GAME_LOGO, LogoMarquee } from '../components/Logos'
import { SetCover } from '../components/SetCover'
import { PICK_GAMES, listSets } from '../lib/games'
import { marketCards, type MarketCard } from '../lib/market'
import { fmt } from '../lib/store'
import { markSeen } from '../lib/seen'
import { enterAsGuest } from '../components/Gate'
import type { GameId, SetInfo } from '../lib/types'
import '../landing.css'

const pct = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(Math.abs(n) < 10 ? 1 : 0)} %`
const TD = (p: string, q = 'high') => `https://assets.tcgdex.net/fr/${p}/${q}.webp`
const HERO = TD('sv/sv08.5/156')
const POKE = ['sv/sv03.5/199', 'sv/sv08.5/166', 'me/me01/161', 'sv/sv10/214', 'sv/sv06/214', 'sv/sv04.5/232', 'sv/sv07/175', 'sv/sv09/184']
const GAMES = PICK_GAMES.filter(g => g.ready && g.id !== 'foot' && g.id !== 'f1')
const SHOWN: GameId[] = ['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'riftbound', 'dbfw', 'swu', 'digimon', 'fab']
/** Images de fond tamponnées « SAMPLE » chez TCGplayer : on garde la couleur du jeu à la place. */
const NO_ART: GameId[] = ['onepiece']
/** Logos noirs, passés en blanc sur le fond sombre */
const DARK_LOGO: GameId[] = ['onepiece', 'magic', 'swu', 'dbfw']
const still = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le mur de vraies cartes du haut de la page : des colonnes qui défilent, penchées, et qui suivent la souris. */
function Wall() {
  const imgs = useMemo(() => {
    const arts = GAMES.map(g => g.art).filter((x): x is string => !!x)
    const all = [...POKE.map(p => TD(p, 'low')), ...arts]
    return Array.from({ length: 7 }, (_, c) => Array.from({ length: 6 }, (_, r) => all[(c * 6 + r * 5) % all.length]))
  }, [])
  return (
    <div className="wl-wall" aria-hidden>
      <div className="wl-wall-in">
        {imgs.map((col, c) => (
          <div key={c} className="wl-col" style={{ '--d': `${46 + (c % 3) * 14}s`, '--o': `${-c * 7}s`, '--dir': c % 2 ? 'reverse' : 'normal' } as CSSProperties}>
            {[...col, ...col].map((src, i) => <img key={i} src={src} alt="" loading={i < 4 ? 'eager' : 'lazy'} draggable={false} />)}
          </div>
        ))}
      </div>
    </div>
  )
}

/** La carte holographique du haut : elle se penche vers la souris et son reflet bouge avec. */
function HoloCard({ tag }: { tag: MarketCard | null }) {
  const ref = useRef<HTMLDivElement>(null)
  const move = (e: React.PointerEvent) => {
    if (still() || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height
    ref.current.style.setProperty('--rx', `${(0.5 - y) * 18}deg`)
    ref.current.style.setProperty('--ry', `${(x - 0.5) * 22}deg`)
    ref.current.style.setProperty('--mx', `${x * 100}%`)
    ref.current.style.setProperty('--my', `${y * 100}%`)
  }
  const leave = () => { ref.current?.style.removeProperty('--rx'); ref.current?.style.removeProperty('--ry') }
  return (
    <div className="wl-holo-zone" onPointerMove={move} onPointerLeave={leave}>
      <div className="wl-holo" ref={ref}>
        <img src={tag?.card.image?.replace('/low.', '/high.') ?? HERO} alt={tag?.card.name ?? ''} draggable={false} />
        <i className="wl-shine" aria-hidden />
      </div>
      {tag && (
        <div className="wl-tag">
          <span><b>{tag.card.name}</b><small>{tag.card.setName}</small></span>
          <strong className="num">{fmt(tag.price.value)}</strong>
          {tag.trend != null && <em className={tag.trend >= 0 ? 'up' : 'down'}>{t('{p} en une semaine', { p: pct(tag.trend) })}</em>}
        </div>
      )}
    </div>
  )
}

/** Les vraies extensions d'un jeu : logo, booster ou symbole, comme elles existent. */
function SetShelf({ game }: { game: GameId }) {
  const [sets, setSets] = useState<{ game: GameId; list: SetInfo[] } | null>(null)
  useEffect(() => {
    let live = true
    listSets(game).then(l => { if (live) setSets({ game, list: l.filter(s => !s.soon && (game !== 'pokemon' || !!s.logo)).slice(0, 18) }) }).catch(() => { if (live) setSets({ game, list: [] }) })
    return () => { live = false }
  }, [game])
  const list = sets?.game === game ? sets.list : null
  if (list && list.length === 0) return <p className="wl-empty">{t('Les extensions de ce jeu se chargent dans l’appli.')}</p>
  return (
    <div className="wl-sets" key={game}>
      {(list ?? Array.from({ length: 12 }, () => null)).map((s, i) => s ? (
        <figure key={s.id} className={'wl-set g-' + game} style={{ '--i': i } as CSSProperties}>
          <span className="wl-set-pic">
            {s.logo
              ? <img src={s.logo} alt="" loading="lazy" draggable={false} />
              : <SetCover game={game} set={s} fallback={<b className="wl-set-txt">{s.code ?? s.name}</b>} />}
          </span>
          <figcaption><b>{s.name}</b>{(s.date || s.total > 0) && <small>{[s.date?.slice(0, 4), s.total > 0 ? t('{n} cartes', { n: s.total }) : ''].filter(Boolean).join(', ')}</small>}</figcaption>
        </figure>
      ) : <span key={i} className="wl-set skel" />)}
    </div>
  )
}

/** Le classeur d'essai : de vraies cartes, leur vrai prix du jour. */
function TryBinder({ list }: { list: MarketCard[] }) {
  const [on, setOn] = useState<Record<string, boolean>>({})
  const cards = useMemo(() => [...list].filter(m => m.price.value! <= 400).sort((a, b) => b.price.value! - a.price.value!).slice(0, 9), [list])
  const total = cards.reduce((n, m) => n + (on[m.card.key] ? m.price.value! : 0), 0)
  const count = cards.filter(m => on[m.card.key]).length
  return (
    <section className="wl-try">
      <div className="wl-try-copy" data-in>
        <h2>{t('Touche les cartes que tu as. Regarde ta collection prendre de la valeur.')}</h2>
        <div className="wl-total">
          <CountUp value={total} className="wl-total-v" />
          <span>{count === 0 ? t('Ta collection, pour l’instant') : t(count > 1 ? '{n} cartes, au prix Cardmarket du jour' : '{n} carte, au prix Cardmarket du jour', { n: count })}</span>
        </div>
      </div>
      <div className="wl-page">
        {cards.length === 0 ? Array.from({ length: 9 }, (_, i) => <div key={i} className="wl-pocket skel" />) : cards.map(m => (
          <button key={m.card.key} className={'wl-pocket' + (on[m.card.key] ? ' on' : '')} aria-pressed={!!on[m.card.key]} aria-label={`${m.card.name}, ${fmt(m.price.value)}`}
            onClick={() => setOn(x => ({ ...x, [m.card.key]: !x[m.card.key] }))}>
            <CardFace card={m.card} />
            <b>{fmt(m.price.value)}</b>
          </button>
        ))}
      </div>
    </section>
  )
}

/** En-tête commun à toutes les sections : un titre, une phrase. */
function Head({ title, text, id }: { title: string; text?: string; id?: string }) {
  return (
    <div className="wl-head" data-in>
      <h2 id={id}>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  )
}

const FAQ: [string, string][] = [
  ['Cardora est-il gratuit ?', 'Oui. Ranger tes cartes, suivre leur prix et ton scellé ne coûte rien. Le scan par photo demande un compte gratuit, avec 30 scans par jour.'],
  ['D’où viennent les prix ?', 'Ils sont relevés chaque jour sur Cardmarket pour Pokémon, Yu-Gi-Oh! et Magic, et sur TCGplayer pour les autres jeux, convertis en euros. Quand on n’a pas de prix fiable, on te le dit.'],
  ['Quels jeux sont dans Cardora ?', 'Pokémon (en français, anglais et japonais), One Piece, Yu-Gi-Oh!, Magic, Lorcana, Riftbound, Dragon Ball, Star Wars Unlimited, Digimon et une trentaine d’autres, plus les albums de foot et la Formule 1.'],
  ['Et sur téléphone ?', 'Cardora marche dans le navigateur de ton téléphone et peut s’ajouter à ton écran d’accueil comme une appli. Ton compte garde ta collection sur tous tes appareils.'],
  ['Que deviennent mes données ?', 'Ta collection sert seulement à te montrer ce qu’elle vaut. Rien n’est revendu. Tu peux supprimer ton compte et tout ce qu’il contient depuis la page Mon compte.'],
]

/** Les questions fréquentes, une seule ouverte à la fois. */
function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <div className="wl-faq">
      {FAQ.map(([q, a], i) => (
        <div key={q} className={'wl-q' + (open === i ? ' on' : '')}>
          <button aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span>{t(q)}</span><i aria-hidden />
          </button>
          <div className="wl-a" role="region"><div><p>{t(a)}</p></div></div>
        </div>
      ))}
    </div>
  )
}

/** Fait apparaître les blocs quand ils arrivent à l'écran. */
function useReveal() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('.wl [data-in]')]
    if (still() || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { threshold: 0.15 })
    els.forEach(e => io.observe(e))
    return () => io.disconnect()
  }, [])
}

/**
 * La page d'entrée de Cardora sur ordinateur, avant la connexion : un mur de vraies cartes,
 * tous les jeux avec leur logo, les vraies extensions de chacun, puis l'essai du classeur.
 */
export default function Landing({ onPass }: { onPass?: () => void }) {
  const nav = useNavigate()
  const [market, setMarket] = useState<MarketCard[]>([])
  const [game, setGame] = useState<GameId>('pokemon')
  const wall = useRef<HTMLElement>(null)
  useReveal()
  useEffect(() => { document.title = t('Cardora : toutes tes cartes, un seul classeur'); return () => { document.title = 'Cardora' } }, [])
  useEffect(() => { let live = true; marketCards().then(l => { if (live) setMarket(l) }).catch(() => {}); return () => { live = false } }, [])

  const go = (to: string) => { markSeen(); onPass?.(); nav(to) }
  const guest = () => { markSeen(); enterAsGuest(); onPass?.(); nav('/') }
  const star = useMemo(() => [...market].filter(m => (m.price.value ?? 0) >= 60 && (m.price.value ?? 0) <= 600 && m.card.image).sort((a, b) => (b.trend ?? -99) - (a.trend ?? -99))[0] ?? null, [market])
  const rising = useMemo(() => market.filter(m => (m.trend ?? 0) > 0).sort((a, b) => b.trend! - a.trend!).slice(0, 6), [market])

  // Le mur suit doucement la souris
  const tilt = (e: React.PointerEvent) => {
    if (still() || !wall.current) return
    wall.current.style.setProperty('--px', String(e.clientX / window.innerWidth - 0.5))
    wall.current.style.setProperty('--py', String(e.clientY / window.innerHeight - 0.5))
  }
  const pick = (g: GameId) => { setGame(g); document.getElementById('extensions')?.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' }) }

  return (
    <div className="wl">
      <header className="wl-nav">
        <Brand />
        <nav>
          <a href="#jeux">{t('Les jeux')}</a>
          <a href="#extensions">{t('Les extensions')}</a>
          <a href="#comment">{t('Comment ça marche')}</a>
          <a href="#questions">{t('Questions')}</a>
        </nav>
        <span className="wl-nav-r">
          <AppLangPicker compact />
          <button className="wl-btn ghost sm" onClick={() => go('/compte')}>{t('Connexion')}</button>
          <button className="wl-btn sm" onClick={() => go('/compte?creer=1')}>{t('Créer un compte')}</button>
        </span>
      </header>

      <section className="wl-hero" ref={wall} onPointerMove={tilt}>
        <Wall />
        <div className="wl-veil" aria-hidden />
        <div className="wl-hero-in">
          <div className="wl-copy">
            <h1>
              <span>{t('Toutes tes cartes,')}</span>
              <span>{t('et ce qu’elles')}</span>
              <span><em>{t('valent vraiment')}</em></span>
            </h1>
            <p>{t('Pokémon, One Piece, Yu-Gi-Oh!, Magic, Lorcana et plus de 30 autres jeux. Scanne une carte, Cardora la reconnaît et te donne son prix du jour en euros.')}</p>
            <div className="wl-cta">
              <button className="wl-btn lg" onClick={() => go('/compte?creer=1')}>{t('Créer mon compte gratuit')}</button>
              <button className="wl-btn ghost lg" onClick={() => go('/compte')}>{t('J’ai déjà un compte')}</button>
            </div>
            <button className="wl-skip" onClick={guest}>{t('Essayer sans compte')}</button>
          </div>
          <HoloCard tag={star} />
        </div>
        <div className="wl-scroll" aria-hidden><i /></div>
      </section>

      <div className="wl-band"><LogoMarquee games={GAMES} /></div>

      <section className="wl-games" id="jeux">
        <Head title={t('Chaque jeu, avec son vrai logo')} text={t('Choisis un jeu pour voir toutes ses extensions.')} />
        <div className="wl-game-grid" data-in>
          {SHOWN.map((id, i) => {
            const g = GAMES.find(x => x.id === id)
            if (!g) return null
            return (
              <button key={id} className={'wl-game' + (i < 2 ? ' big' : '') + (game === id ? ' on' : '')} style={{ '--gc': g.color, '--art': g.art && !NO_ART.includes(id) ? `url("${g.art}")` : 'none' } as CSSProperties} onClick={() => pick(id)}>
                <span className="wl-game-art" aria-hidden />
                {GAME_LOGO[id] ? <img className={'wl-game-logo' + (DARK_LOGO.includes(id) ? ' white' : '')} src={GAME_LOGO[id]} alt={g.name} loading="lazy" draggable={false} /> : <b className="wl-game-name">{g.name}</b>}
              </button>
            )
          })}
        </div>
        <div className="wl-more" data-in>
          {GAMES.filter(g => !SHOWN.includes(g.id)).map(g => (
            <button key={g.id} className="wl-chip" onClick={() => pick(g.id)}><GameMark game={g.id} name={g.name} /></button>
          ))}
        </div>
      </section>

      <section className="wl-ext" id="extensions">
        <aside className="wl-ext-side">
          <h2>{t('Chaque extension, avec son vrai visuel')}</h2>
          <ul>
            {GAMES.filter(g => SHOWN.includes(g.id) || g.id === game).map(g => (
              <li key={g.id}><button className={game === g.id ? 'on' : ''} onClick={() => setGame(g.id)}><GameMark game={g.id} name={g.name} size="md" /></button></li>
            ))}
          </ul>
        </aside>
        <SetShelf game={game} />
      </section>

      <section className="wl-sec">
        <Head title={t('Ce que Cardora fait pour toi')} text={t('Tout ce qu’il faut pour ranger, suivre et vendre tes cartes au bon prix.')} />
        <div className="wl-feats">
        <article data-in>
          <div className="wl-v scan"><img src={TD('sv/sv03.5/199', 'low')} alt="" loading="lazy" /><i /></div>
          <h3>{t('Tu scannes, elle est rangée')}</h3>
          <p>{t('Vise ta carte avec ton téléphone. Cardora retrouve la bonne, avec son numéro et son extension.')}</p>
        </article>
        <article data-in>
          <div className="wl-v rise">
            {rising.slice(0, 3).map(m => (
              <span key={m.card.key}><CardFace card={m.card} /><em className="up">{pct(m.trend!)}</em></span>
            ))}
          </div>
          <h3>{t('Tu vois ce qui monte')}</h3>
          <p>{t('Les prix sont relevés chaque jour sur Cardmarket et TCGplayer. Tu sais ce que vaut ton classeur.')}</p>
        </article>
        <article data-in>
          <div className="wl-v sealed">
            <span className="wl-gm"><GameMark game="pokemon" withName={false} size="md" /></span>
            <span className="wl-gm"><GameMark game="onepiece" withName={false} size="md" /></span>
            <span className="wl-gm"><GameMark game="lorcana" withName={false} size="md" /></span>
          </div>
          <h3>{t('Ton scellé aussi')}</h3>
          <p>{t('Boosters, displays et coffrets, en vraies photos, suivis à côté de tes cartes.')}</p>
        </article>
        </div>
      </section>

      <section className="wl-sec" id="comment">
        <Head title={t('Comment ça marche')} text={t('Trois étapes, et ton classeur est en ligne.')} />
        <ol className="wl-steps">
          <li data-in><b className="wl-step-n">1</b><h3>{t('Crée ton compte')}</h3><p>{t('Une adresse e-mail suffit. C’est gratuit.')}</p></li>
          <li data-in><b className="wl-step-n">2</b><h3>{t('Ajoute tes cartes')}</h3><p>{t('Scanne-les avec ton téléphone, cherche-les par leur nom ou importe un fichier.')}</p></li>
          <li data-in><b className="wl-step-n">3</b><h3>{t('Suis leur valeur')}</h3><p>{t('Chaque jour, Cardora met à jour les prix et te montre ce qui monte.')}</p></li>
        </ol>
      </section>

      <div id="essai"><TryBinder list={market} /></div>

      <section className="wl-sec wl-faq-sec" id="questions">
        <Head title={t('Tes questions')} text={t('Tout ce qu’on nous demande avant de créer un compte.')} />
        <Faq />
      </section>

      <section className="wl-end">
        <div className="wl-halo" aria-hidden />
        <h2 data-in>{t('Ton classeur t’attend.')}</h2>
        <p>{t('Gratuit. Tes cartes restent sur tous tes appareils.')}</p>
        <div className="wl-cta center">
          <button className="wl-btn lg" onClick={() => go('/compte?creer=1')}>{t('Créer mon compte gratuit')}</button>
          <button className="wl-btn ghost lg" onClick={() => go('/compte')}>{t('Connexion')}</button>
        </div>
      </section>

      <footer className="wl-foot">
        <div className="wl-foot-cols">
          <div className="wl-foot-brand">
            <Brand />
            <p>{t('Le classeur de tes cartes, et leur prix chaque jour.')}</p>
          </div>
          <nav aria-label={t('Découvrir')}>
            <b>{t('Découvrir')}</b>
            <a href="#jeux">{t('Les jeux')}</a>
            <a href="#extensions">{t('Les extensions')}</a>
            <a href="#comment">{t('Comment ça marche')}</a>
            <a href="#questions">{t('Questions fréquentes')}</a>
          </nav>
          <nav aria-label={t('Mon compte')}>
            <b>{t('Mon compte')}</b>
            <button onClick={() => go('/compte?creer=1')}>{t('Créer un compte')}</button>
            <button onClick={() => go('/compte')}>{t('Connexion')}</button>
            <button onClick={guest}>{t('Essayer sans compte')}</button>
          </nav>
          <div className="wl-foot-lang">
            <b>{t('Langue')}</b>
            <AppLangPicker />
          </div>
        </div>
        <p className="wl-fine">{t("Images des cartes : leurs éditeurs (The Pokémon Company, Disney, Konami, Panini, Topps…). Photos des vignettes : laststicker.com. Cardora n'est lié à aucun d'eux.")}</p>
        <div className="wl-foot-end">
          <span>© {new Date().getFullYear()} Cardora</span>
          <span className="wl-maker"><span>{t('Un projet de')}</span><img src="/brand/brilva-labs-blanc.png" alt="BRILVA Labs" width={132} height={79} loading="lazy" /></span>
        </div>
        <div className="wl-giant" aria-hidden>CARDORA</div>
      </footer>
    </div>
  )
}
