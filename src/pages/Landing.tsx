import { SetLogo, setLabel, useSetNames } from '../components/SetLogo'
import { Showcase } from '../components/Showcase'
import { getAppLang, t } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brand } from '../components/Brand'
import { CountUp } from '../components/CountUp'
import { AppLangPicker } from '../components/AppLang'
import { CardFace } from '../components/CardFace'
import { GameLogo, GameMark, LogoMarquee, LogoRow } from '../components/Logos'
import { GameFace } from '../components/GameFace'
import { Tour } from '../components/Tour'
import { getPokeLang } from '../lib/pokeLang'
import { inFrCatalogue } from '../lib/frOnly'
import { SPLIT_FR, isFr, markFr } from '../lib/frNames'
import { GAMES as ALL_GAMES, pickGames, listSets } from '../lib/games'
import { marketCards, type MarketCard } from '../lib/market'
import { fmt } from '../lib/store'
import { enterAsGuest } from '../lib/gateState'
import type { GameId, SetInfo } from '../lib/types'
import { NewYearBand } from '../components/NewYearBand'
import { offerPrice, party } from '../lib/fete'
import { PRICE, RIGHTS, TIER_NAME, type Tier } from '../lib/plusInfo'
import { CardFlow } from '../components/CardFlow'
import { Socials } from '../components/Socials'
import '../landing.css'
import '../gate.css'
import '../landing-tel.css'

const TD = (p: string, q = 'high') => `https://assets.tcgdex.net/fr/${p}/${q}.webp`
const POKE = ['sv/sv03.5/199', 'sv/sv08.5/166', 'me/me01/161', 'sv/sv10/214', 'sv/sv06/214', 'sv/sv04.5/232', 'sv/sv07/175', 'sv/sv09/184']
const games = () => pickGames().filter(g => g.ready && g.shelf !== 'sport')
const SHOWN: GameId[] = ['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'riftbound', 'swu', 'fab', 'fftcg', 'dbfw', 'digimon', 'gundam']
/** La liste à côté des extensions : les jeux, avec les extensions japonaises de Pokémon juste après Pokémon */
const side = () => [...games().slice(0, 1), ...ALL_GAMES.filter(g => g.id === 'pokemonjp' && !isFr()), ...pickGames().slice(1)]
/** Les autres jeux et le sport, de A à Z sous les grandes tuiles */
const othersNow = () => pickGames().filter(g => !SHOWN.includes(g.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
const still = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le mur de vraies cartes du haut de la page : des colonnes qui défilent, penchées, et qui suivent la souris. */
function Wall() {
  const imgs = useMemo(() => {
    const arts = games().map(g => g.art).filter((x): x is string => !!x)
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

/** Écran de téléphone : moins de choses à la fois, et des cartes qu'on fait glisser à la place du mur. */
function useSmall() {
  const [q] = useState(() => matchMedia('(max-width: 760px)')), [v, setV] = useState(q.matches)
  useEffect(() => { const f = () => setV(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [q])
  return v
}

/** Toutes les extensions d'un jeu, comme dans l'appli : les 16 premières (6 sur téléphone), puis un bouton pour voir les autres. */
function SetShelf({ game }: { game: GameId }) {
  const [sets, setSets] = useState<{ game: GameId; list: SetInfo[] } | null>(null)
  const [all, setAll] = useState(false), FIRST = useSmall() ? 6 : 16
  const fr = useSetNames(game)
  useEffect(() => {
    let live = true
    setAll(false)
    listSets(game).then(async all => { const l = game === 'pokemon' && getPokeLang() === 'fr' ? all.filter(inFrCatalogue) : isFr() && SPLIT_FR.has(game) ? (await markFr(game, all).catch(() => all)).filter(s => s.region !== 'us') : all; if (live) setSets({ game, list: [...l.filter(s => !s.soon), ...l.filter(s => s.soon)] }) }).catch(() => { if (live) setSets({ game, list: [] }) })
    return () => { live = false }
  }, [game])
  const list = sets?.game === game ? sets.list : null
  if (list && list.length === 0) return <p className="wl-empty">{t('Les extensions de ce jeu se chargent dans l’appli.')}</p>
  return (
    <div>
      <p className="wl-sets-n">{list ? t(list.length > 1 ? '{n} extensions' : '{n} extension', { n: list.length.toLocaleString('fr-FR') }) : ' '}</p>
      <div className="wl-sets" key={game}>
        {(list ? (all ? list : list.slice(0, FIRST)) : Array.from({ length: 12 }, () => null)).map((s, i) => s ? (
          <figure key={s.id} className={'wl-set g-' + game} style={{ '--i': Math.min(i, FIRST) } as CSSProperties}>
            <span className="wl-set-pic">
              {/* Le logo de l'extension, sinon son code ou son nom en grand : jamais de booster */}
              <SetLogo game={game} set={s} name={fr(s.name)} />
            </span>
            <figcaption><b>{setLabel(s, fr)}</b>{(s.soon || s.date || s.total > 0) && <small>{[s.soon ? t('À venir') : '', s.date?.slice(0, 4), s.total > 0 ? t(s.total > 1 ? '{n} cartes' : '{n} carte', { n: s.total }) : ''].filter(Boolean).join(', ')}</small>}</figcaption>
          </figure>
        ) : <span key={i} className="wl-set skel" />)}
      </div>
      {list && list.length > FIRST && !all && <button className="wl-btn ghost lg wl-all" onClick={() => setAll(true)}>{t('Voir les {n} extensions', { n: list.length.toLocaleString('fr-FR') })}</button>}
    </div>
  )
}

/** Le classeur d'essai : de vraies cartes, leur vrai prix du jour. */
function TryBinder({ list }: { list: MarketCard[] }) {
  const [picked, setOn] = useState<Record<string, boolean>>({})
  const cards = useMemo(() => [...list].filter(m => m.price.value! <= 400).sort((a, b) => b.price.value! - a.price.value!).slice(0, 9), [list])
  // Trois cartes déjà cochées au départ : on voit tout de suite à quoi sert la page
  const on = Object.fromEntries(cards.map((m, i) => [m.card.key, picked[m.card.key] ?? (i === 1 || i === 3 || i === 8)]))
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
            onClick={() => setOn(x => ({ ...x, [m.card.key]: !on[m.card.key] }))}>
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
  ['Cardora est-il gratuit ?', 'Oui. Ranger tes cartes, suivre leur prix et ton scellé ne coûte rien. Une carte se scanne sans compte et sans limite dans tous les jeux de cartes, dont Pokémon, Magic et Yu-Gi-Oh!. Avec un compte gratuit, l’IA lit aussi les boosters et les coffrets, avec un nombre de scans limité.'],
  ['D’où viennent les prix ?', 'Ils sont relevés chaque jour sur Cardmarket, le grand marché européen, pour Pokémon, One Piece, Yu-Gi-Oh!, Magic, Lorcana et la plupart des grands jeux. Pour le reste, c’est le prix américain de TCGplayer converti en euros. Quand on n’a pas de prix fiable, on te le dit.'],
  ['Quels jeux sont dans Cardora ?', '{n} jeux en tout. Des jeux de cartes : Pokémon (en français, anglais et japonais), One Piece, Yu-Gi-Oh!, Magic, Lorcana, Riftbound, Star Wars Unlimited et d’autres. Et du sport : le foot, la Formule 1, le basket, le rugby et d’autres.'],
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
          <div className="wl-a" role="region"><div><p>{t(a, { n: pickGames().length })}</p></div></div>
        </div>
      ))}
    </div>
  )
}

/** Les trois formules en bref ; le tableau complet est dans l'appli. */
function Plans({ go }: { go: (to: string) => void }) {
  const deal = party() != null
  const eur = (c: number) => (c / 100).toLocaleString(getAppLang(), { style: 'currency', currency: 'EUR' })
  const text: Record<Tier, string> = {
    free: t('Ta collection, les prix du jour et {n} scans par IA par mois.', { n: RIGHTS.free.reads }),
    plus: t('{n} scans par IA, 6 mois de prix, les cartes gradées et {a} alertes.', { n: RIGHTS.plus.reads, a: RIGHTS.plus.alerts }),
    ultra: t('Tout sans limite, l’export vers Excel et ton bénéfice par carte.'),
  }
  return (
    <section className="wl-plans" id="formules">
      <Head title={t('Les formules')} />
      <ul>{(['free', 'plus', 'ultra'] as Tier[]).map(k => (
        <li key={k}>
          <h3>{t(TIER_NAME[k])}</h3>
          <strong className="num">{k === 'free' ? '0 €' : <>{eur(PRICE[k])}<small>{t('par mois')}</small></>}</strong>
          {deal && k !== 'free' && <em>{t('1er mois {p}', { p: eur(offerPrice(k)) })}</em>}
          <p>{text[k]}</p>
        </li>))}</ul>
      <div className="wl-cta"><button className="wl-btn lg" onClick={() => go('/formules')}>{t('Comparer les formules')}</button><span>{t('Les abonnements ne sont pas encore ouverts. En attendant, tout est ouvert à tout le monde.')}</span></div>
    </section>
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
  const small = useSmall(), [menu, setMenu] = useState(false), [more, setMore] = useState(false)
  const wall = useRef<HTMLElement>(null)
  useReveal()
  useEffect(() => { document.title = t('Cardora : toutes tes cartes, un seul classeur'); return () => { document.title = 'Cardora' } }, [])
  // Arrivée avec une ancre (ex. « Découvrir l'appli » depuis le téléphone) : on descend jusqu'à la bonne partie
  useEffect(() => {
    const id = location.hash.slice(1)
    if (!id) return
    const tm = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 120)
    return () => window.clearTimeout(tm)
  }, [])
  useEffect(() => { let live = true; marketCards().then(l => { if (live) setMarket(l) }).catch(() => {}); return () => { live = false } }, [])

  const go = (to: string) => { onPass?.(); nav(to) }
  const guest = () => { enterAsGuest(); onPass?.(); nav('/') }

  useEffect(() => { document.documentElement.style.overflow = menu && small ? 'hidden' : ''; return () => { document.documentElement.style.overflow = '' } }, [menu, small])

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
          <a href="#appli">{t('L’appli')}</a>
          <a href="#jeux">{t('Les jeux')}</a>
          <a href="#extensions">{t('Les extensions')}</a>
          <a href="#questions">{t('Questions')}</a>
        </nav>
        <span className="wl-nav-r">
          <AppLangPicker compact />
          <button className="wl-btn ghost sm" onClick={() => go('/compte')}>{t('Connexion')}</button>
          <button className="wl-btn sm" onClick={() => go('/compte?creer=1')}>{t('Créer un compte')}</button>
          <button className="wl-burger" aria-expanded={menu} aria-label={menu ? t('Fermer') : t('Menu')} onClick={() => setMenu(m => !m)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d={menu ? 'M6 6l12 12M18 6L6 18' : 'M4 8h16M4 16h16'} /></svg></button>
        </span>
      </header>
      {menu && small && (
        <div className="wl-menu">
          {([['#appli', 'L’appli'], ['#jeux', 'Les jeux'], ['#extensions', 'Les extensions'], ['#questions', 'Questions']] as const).map(([h, l]) => <a key={h} href={h} onClick={() => setMenu(false)}>{t(l)}</a>)}
          <div className="wl-cta">
            <button className="wl-btn lg" onClick={() => go('/compte?creer=1')}>{t('Créer un compte')}</button>
            <button className="wl-btn ghost lg" onClick={() => go('/compte')}>{t('Connexion')}</button>
          </div>
          <div className="wl-menu-end"><Socials /><AppLangPicker /></div>
        </div>
      )}

      <section className="wl-hero" ref={wall} onPointerMove={tilt}>
        {!small && <><Wall /><div className="wl-veil" aria-hidden /></>}
        <div className="wl-hero-in">
          <div className="wl-copy">
            <h1>
              <span>{t('Toutes tes cartes,')}</span>
              <span>{t('et ce qu’elles')}</span>
              <span><em>{t('valent aujourd’hui')}</em></span>
            </h1>
            <p>{t('Scanne une carte, Cardora la reconnaît et te donne son prix du jour en euros.')}</p>
            {small && <CardFlow />}
            <LogoRow games={['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana']} more={t('et {n} autres jeux', { n: pickGames().length - 5 })} />
            <div className="wl-cta">
              <button className="wl-btn lg" onClick={() => go('/compte?creer=1')}>{t('Créer mon compte gratuit')}</button>
              <button className="wl-btn ghost lg" onClick={() => go('/compte')}>{t('J’ai déjà un compte')}</button>
            </div>
            <button className="wl-skip" onClick={guest}>{t('Essayer sans compte')}</button>
          </div>
          {!small && <CardFlow />}
        </div>
      </section>

      <div className="wl-band"><LogoMarquee games={games()} /></div>

      <NewYearBand go={go} />

      <Tour />

      <Showcase />

      <section className="wl-games" id="jeux">
        <Head title={t('Tous les jeux')} text={t('Choisis un jeu pour voir toutes ses extensions.')} />
        <div className="gt-grid six" data-in>
          {SHOWN.map(id => {
            const g = games().find(x => x.id === id)
            return g && <button key={id} className={'gt' + (game === id ? ' on' : '')} aria-label={g.name} onClick={() => pick(id)}><GameFace g={g} /></button>
          })}
        </div>
        <div className="wl-others" data-in>
          {small && !more ? <button className="wl-btn ghost lg wl-more" onClick={() => setMore(true)}>{t('Et {n} autres jeux', { n: othersNow().length })}</button> : <><h3>{t('Et {n} autres jeux', { n: othersNow().length })}</h3>
          <ul>{othersNow().map(g => <li key={g.id}><button aria-label={g.name} onClick={() => pick(g.id)}><GameLogo game={g.id} name={g.name} /></button></li>)}</ul></>}
        </div>
      </section>

      <section className="wl-ext" id="extensions">
        <aside className="wl-ext-side">
          <h2>{t('Les extensions de chaque jeu')}</h2>
          <ul>
            {side().filter(g => SHOWN.includes(g.id) || g.id === 'pokemonjp' || g.id === game).map(g => (
              <li key={g.id}><button className={game === g.id ? 'on' : ''} onClick={() => setGame(g.id)}><GameMark game={g.id} name={g.name} /></button></li>
            ))}
          </ul>
        </aside>
        <SetShelf game={game} />
      </section>

      <div id="essai"><TryBinder list={market} /></div>

      <Plans go={go} />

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
            <Socials />
          </div>
          <nav aria-label={t('Découvrir')}>
            <b>{t('Découvrir')}</b>
            <a href="#appli">{t('L’appli')}</a>
            <a href="#jeux">{t('Les jeux')}</a>
            <a href="#extensions">{t('Les extensions')}</a>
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
