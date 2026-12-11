import { useState } from 'react'
import { GAMES } from '../lib/games'
import { t as tr } from '../lib/i18n'

/* Les vrais logos : ceux des jeux et ceux des sites d'où viennent les prix.
   Ils rassurent : on reconnaît tout de suite le jeu et la source du prix. */

const C = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/500px-${path.split('/').pop()}${path.endsWith('.svg') ? '.png' : ''}`
const E = (path: string) => `https://upload.wikimedia.org/wikipedia/en/${path}`
const ET = (path: string) => `https://upload.wikimedia.org/wikipedia/en/thumb/${path}/500px-${path.split('/').pop()}`

/** Logos officiels des jeux de cartes (versions « jeu de cartes » quand elles existent). Les autres gardent leur nom écrit. */
export const GAME_LOGO: Record<string, string> = {
  pokemon: C('1/1a/Pok%C3%A9mon_Trading_Card_Game_logo.svg'),
  pokemonjp: C('1/1a/Pok%C3%A9mon_Trading_Card_Game_logo.svg'),
  magic: C('a/ad/Magic_the_Gathering_2017.svg'),
  onepiece: ET('c/c2/One_Piece_Card_Game_logo.webp'),
  yugioh: E('0/0a/Yu-Gi-Oh%21_Trading_Card_Game_logo.png'),
  lorcana: E('0/08/Disney_Lorcana_Logo.png'),
  dbfw: ET('5/54/DBSCG_logo.png'),
  dbs: ET('5/54/DBSCG_logo.png'),
  swu: E('d/d2/Star_Wars_Unlimited_logo.png'),
  digimon: C('5/5f/Digimon_Logo.svg'),
  fab: E('e/ed/Flesh_and_Blood_TCG_Logo.png'),
  vanguard: 'https://upload.wikimedia.org/wikipedia/commons/1/18/Vg_new_logo.png',
  sorcery: ET('9/93/Sorcery_TCG_logo.webp'),
  foot: C('3/3b/Panini_group_logo.png'),
  f1: C('2/29/Topps_Logo.svg'),
  metazoo: C('5/5b/MetaZoo_Logo_2020-2023.png'),
}

const broken = new Set<string>()

/** Le logo d'un jeu, ou son nom en capitales s'il n'y en a pas (ou si l'image ne charge pas). */
export function GameLogo({ game, name, className = '' }: { game: string; name: string; className?: string }) {
  const src = GAME_LOGO[game]
  const [bad, setBad] = useState(() => !src || broken.has(src))
  if (bad) return <span className={'glogo txt ' + className}>{name}</span>
  return <img className={'glogo g-' + game + ' ' + className} src={src} alt={name} loading="lazy" draggable={false} onError={() => { broken.add(src!); setBad(true) }} />
}

/**
 * Le nom d'un jeu. Dans les listes, les filtres et les lignes : le nom seul, pour que tout soit aligné
 * (les logos ont tous des formes différentes, et la moitié des jeux n'en ont pas). En grand titre (« lg ») : le logo devant.
 */
export function GameMark({ game, name, size = 'sm', className = '' }: { game: string; name?: string; size?: 'xs' | 'sm' | 'md' | 'lg'; className?: string }) {
  const label = name ?? GAMES.find(g => g.id === game)?.name ?? game
  const src = GAME_LOGO[game]
  const [bad, setBad] = useState(() => !src || broken.has(src))
  return (
    <span className={`gmark gm-${size} ${className}`}>
      {size === 'lg' && !bad && <span className="gmark-plate" aria-hidden><img src={src} alt="" loading="lazy" draggable={false} onError={() => { broken.add(src!); setBad(true) }} /></span>}
      <span className="gmark-name">{label}</span>
    </span>
  )
}

const fav = (d: string) => `https://www.google.com/s2/favicons?domain=${d}&sz=128`

/** Les sites d'où viennent les prix et les notes. `mark` = logo complet (avec le nom), sinon icône + nom écrit. */
export const SOURCES = {
  cardmarket: { name: 'Cardmarket', icon: fav('cardmarket.com'), mark: false },
  tcgplayer: { name: 'TCGplayer', icon: C('a/ab/TCGplayer_Logo.svg'), mark: true },
  ebay: { name: 'eBay', icon: C('1/1b/EBay_logo.svg'), mark: true },
  psa: { name: 'PSA', icon: E('f/fc/Professional_Sports_Authenticator_Logo.png'), mark: true },
  cgc: { name: 'CGC', icon: fav('cgccards.com'), mark: false },
  beckett: { name: 'Beckett', icon: E('e/e4/Beckett_media_logo.png'), mark: true },
} as const
export type SourceId = keyof typeof SOURCES

export function SourceLogo({ id }: { id: SourceId }) {
  const s = SOURCES[id]
  return (
    <span className={'src-logo s-' + id + (s.mark ? ' mark' : '')} title={s.name}>
      <img src={s.icon} alt={s.mark ? s.name : ''} loading="lazy" referrerPolicy="no-referrer" />
      {!s.mark && <b>{s.name}</b>}
    </span>
  )
}

/** D'où viennent les prix : six cases pareilles, en bas de l'accueil. */
export function TrustStrip() {
  return (
    <section className="trust" aria-label={tr('D\'où viennent les prix')}>
      <p>{tr('Prix relevés chaque jour sur les sites de vente')}</p>
      <div className="trust-row">
        {(Object.keys(SOURCES) as SourceId[]).map(id => <SourceLogo key={id} id={id} />)}
      </div>
    </section>
  )
}

/** Les logos des jeux qui défilent sans fin. */
export function LogoMarquee({ games }: { games: { id: string; name: string }[] }) {
  const list = games.filter(g => GAME_LOGO[g.id] && !['pokemonjp', 'dbs', 'foot', 'f1'].includes(g.id))
  const row = [...list, ...list]
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee-in">
        {row.map((g, i) => <GameLogo key={i} game={g.id} name={g.name} />)}
      </div>
    </div>
  )
}
