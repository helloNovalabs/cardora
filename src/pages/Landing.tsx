import { SetLogo, setLabel, useSetNames } from '../components/SetLogo'
import { t } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brand, CountUp } from '../components/Brand'
import { AppLangPicker } from '../components/AppLang'
import { CardFace } from '../components/CardFace'
import { GameLogo, GameMark, LogoRow } from '../components/Logos'
import { GameFace } from '../components/GameFace'
import { Tour } from '../components/Tour'
import { GAMES as ALL_GAMES, PICK_GAMES, listSets } from '../lib/games'
import { marketCards, type MarketCard } from '../lib/market'
import { fmt } from '../lib/store'
import { markSeen } from '../lib/seen'
import { enterAsGuest } from '../components/Gate'
import type { GameId, SetInfo } from '../lib/types'
import '../landing.css'

const pct = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(Math.abs(n) < 10 ? 1 : 0)} %`
const GAMES = PICK_GAMES.filter(g => g.ready && g.shelf !== 'sport')
const SHOWN: GameId[] = ['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'riftbound', 'dbfw', 'swu', 'digimon', 'fab', 'gundam', 'unionarena']
/** La liste à côté des extensions : les jeux, avec les extensions japonaises de Pokémon juste après Pokémon */
const SIDE = [...GAMES.slice(0, 1), ...ALL_GAMES.filter(g => g.id === 'pokemonjp'), ...GAMES.slice(1)]
/** Les autres jeux, écrits de A à Z sous les grandes tuiles */
const OTHERS = GAMES.filter(g => !SHOWN.includes(g.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
const still = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le haut de la page : six cartes et leur prix du jour, comme dans la vitrine d'une boutique. */
function Window({ list }: { list: MarketCard[] }) {
  const cards = useMemo(() => [...list].filter(m => m.card.image && m.price.value! >= 20 && m.price.value! <= 400).sort((a, b) => b.price.value! - a.price.value!).slice(0, 6), [list])
  return (
    <ul className="wl-win">
      {cards.length === 0 ? Array.from({ length: 6 }, (_, i) => <li key={i}><span className="wl-win-pic" /></li>) : cards.map(m => (
        <li key={m.card.key}>
          <span className="wl-win-pic"><CardFace card={m.card} big /></span>
          <b>{m.card.name}</b>
          <span className="wl-win-p"><strong className="num">{fmt(m.price.value)}</strong>{m.trend != null && <em className={m.trend >= 0 ? 'up' : 'down'}>{pct(m.trend)}</em>}</span>
        </li>
      ))}
      {cards.length > 0 && <li className="wl-win-src">{t('Prix Cardmarket du jour, et variation sur la semaine.')}</li>}
    </ul>
  )
}

const FIRST = 16
/** Toutes les extensions d'un jeu, comme dans l'appli : les 16 premières, puis un bouton pour voir les autres. */
function SetShelf({ game }: { game: GameId }) {
  const [sets, setSets] = useState<{ game: GameId; list: SetInfo[] } | null>(null)
  const [all, setAll] = useState(false)
  const fr = useSetNames(game)
  useEffect(() => {
    let live = true
    setAll(false)
    listSets(game).then(l => { if (live) setSets({ game, list: [...l.filter(s => !s.soon), ...l.filter(s => s.soon)] }) }).catch(() => { if (live) setSets({ game, list: [] }) })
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
            <figcaption><b>{setLabel(s, fr)}</b>{(s.soon || s.date || s.total > 0) && <small>{[s.soon ? t('À venir') : '', s.date?.slice(0, 4), s.total > 0 ? t('{n} cartes', { n: s.total }) : ''].filter(Boolean).join(', ')}</small>}</figcaption>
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
      <div className="wl-try-copy">
        <h2>{t('Essaie : touche les cartes que tu as')}</h2>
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
    <div className="wl-head">
      <h2 id={id}>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  )
}

const FAQ: [string, string][] = [
  ['Cardora est-il gratuit ?', 'Oui. Ranger tes cartes, suivre leur prix et ton scellé ne coûte rien. Le scan par photo demande un compte gratuit, avec 30 scans par jour.'],
  ['D’où viennent les prix ?', 'Ils sont relevés chaque jour sur Cardmarket pour Pokémon, Yu-Gi-Oh! et Magic, et sur TCGplayer pour les autres jeux, convertis en euros. Quand on n’a pas de prix fiable, on te le dit.'],
  ['Quels jeux sont dans Cardora ?', 'Pokémon (en français, anglais et japonais), One Piece, Yu-Gi-Oh!, Magic, Lorcana, Riftbound, Dragon Ball, Star Wars Unlimited, Digimon et une quarantaine d’autres, plus les albums de foot et la Formule 1.'],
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

/**
 * La page d'entrée de Cardora sur ordinateur, avant la connexion : quelques cartes et leur prix,
 * tous les jeux avec leur logo, les vraies extensions de chacun, puis l'essai du classeur.
 */
export default function Landing({ onPass }: { onPass?: () => void }) {
  const nav = useNavigate()
  const [market, setMarket] = useState<MarketCard[]>([])
  const [game, setGame] = useState<GameId>('pokemon')
  useEffect(() => { document.title = t('Cardora : toutes tes cartes, un seul classeur'); return () => { document.title = 'Cardora' } }, [])
  // Arrivée avec une ancre (ex. « Découvrir l'appli » depuis le téléphone) : on descend jusqu'à la bonne partie
  useEffect(() => {
    const id = location.hash.slice(1)
    if (!id) return
    const tm = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 120)
    return () => window.clearTimeout(tm)
  }, [])
  useEffect(() => { let live = true; marketCards().then(l => { if (live) setMarket(l) }).catch(() => {}); return () => { live = false } }, [])

  const go = (to: string) => { markSeen(); onPass?.(); nav(to) }
  const guest = () => { markSeen(); enterAsGuest(); onPass?.(); nav('/') }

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
        </span>
      </header>

      <section className="wl-hero">
        <div className="wl-copy">
          <h1>{t('Range tes cartes et suis leur prix')}</h1>
          <p>{t('Scanne une carte, Cardora la reconnaît et te donne son prix du jour en euros.')}</p>
          <div className="wl-cta">
            <button className="wl-btn lg" onClick={() => go('/compte?creer=1')}>{t('Créer mon compte gratuit')}</button>
            <button className="wl-btn ghost lg" onClick={guest}>{t('Essayer sans compte')}</button>
          </div>
          <LogoRow games={['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana']} more={t('et {n} autres jeux', { n: PICK_GAMES.length - 5 })} />
        </div>
        <Window list={market} />
      </section>

      <Tour />

      <section className="wl-games" id="jeux">
        <Head title={t('Tous les jeux')} text={t('Choisis un jeu pour voir toutes ses extensions.')} />
        <div className="gt-grid six">
          {SHOWN.map(id => {
            const g = GAMES.find(x => x.id === id)
            return g && <button key={id} className={'gt' + (game === id ? ' on' : '')} aria-label={g.name} onClick={() => pick(id)}><GameFace g={g} /></button>
          })}
        </div>
        <div className="wl-others">
          <h3>{t('Et {n} autres jeux', { n: OTHERS.length })}</h3>
          <ul>{OTHERS.map(g => <li key={g.id}><button aria-label={g.name} onClick={() => pick(g.id)}><GameLogo game={g.id} name={g.name} /></button></li>)}</ul>
        </div>
      </section>

      <section className="wl-ext" id="extensions">
        <aside className="wl-ext-side">
          <h2>{t('Les extensions de chaque jeu')}</h2>
          <ul>
            {SIDE.filter(g => SHOWN.includes(g.id) || g.id === 'pokemonjp' || g.id === game).map(g => (
              <li key={g.id}><button className={game === g.id ? 'on' : ''} onClick={() => setGame(g.id)}><GameMark game={g.id} name={g.name} /></button></li>
            ))}
          </ul>
        </aside>
        <SetShelf game={game} />
      </section>

      <div id="essai"><TryBinder list={market} /></div>

      <section className="wl-sec wl-faq-sec" id="questions">
        <Head title={t('Tes questions')} />
        <Faq />
      </section>

      <section className="wl-end">
        <h2>{t('Créer un compte')}</h2>
        <p>{t('C’est gratuit, et tu retrouves tes cartes sur ton téléphone et ton ordinateur.')}</p>
        <div className="wl-cta">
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
          <span className="wl-maker"><span>{t('Un projet de')}</span><img src="/brand/brilva-labs-noir.png" alt="BRILVA Labs" width={132} height={79} loading="lazy" /></span>
        </div>
      </footer>
    </div>
  )
}
