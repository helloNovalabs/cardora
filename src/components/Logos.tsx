import { useState, type CSSProperties } from 'react'
import { GAMES } from '../lib/games'
import { t as tr } from '../lib/i18n'

/* Les vrais logos : ceux des jeux et ceux des sites d'où viennent les prix.
   Ils rassurent : on reconnaît tout de suite le jeu et la source du prix. */

const C = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/500px-${path.split('/').pop()}${path.endsWith('.svg') ? '.png' : ''}`
const E = (path: string) => `https://upload.wikimedia.org/wikipedia/en/${path}`

/** Les logos des jeux, rangés dans public/logos : [largeur ÷ hauteur, 1 s'il existe une version pour fond clair (« -clair »)]. */
const LOGOS: Record<string, [ratio: number, light: 0 | 1]> = {
  pokemon: [1.95, 0], magic: [3, 1], onepiece: [3.89, 1], yugioh: [2.74, 0], lorcana: [2.29, 0], riftbound: [2.28, 1],
  dbfw: [1.88, 1], swu: [1.4, 1], digimon: [4.16, 0], gundam: [2.07, 1], fab: [1.97, 0], unionarena: [2.15, 1],
  foot: [3.93, 0], f1: [4, 0], weiss: [2.04, 0], vanguard: [2.33, 0], dbs: [2.28, 0], fftcg: [1.94, 0],
  sorcery: [2.71, 0], grandarchive: [2.56, 1], shadowverse: [1.22, 0], hololive: [3.65, 1], godzilla: [2.37, 0], palworld: [2.82, 0],
  cyberpunk: [3.93, 1], cookierun: [2.39, 0], battlespirits: [2.47, 0], wixoss: [3.66, 0], forceofwill: [3.78, 0], metazoo: [4.04, 0],
  elestrals: [3.75, 0], universus: [2.77, 0], swdestiny: [1.53, 1], dbz: [3.89, 0], buddyfight: [2.01, 0], transformers: [3.87, 1],
  alphaclash: [2.08, 0], akora: [2.94, 0], wow: [2.07, 0], warhammer: [3.39, 0], bakugan: [1.37, 0], munchkin: [1.02, 0],
  metax: [0.98, 0], chronoclash: [2.03, 0], gateruler: [1.92, 1], argentsaga: [2.82, 0], kryptik: [4.37, 0], ikorr: [1.65, 0],
  dragoborne: [4.8, 1], caster: [3.85, 0], exodus: [2.53, 0], zombie: [2.7, 0], naruto: [3.36, 1],
  basket: [0.44, 0], nfl: [0.73, 0], hockey: [0.88, 0], baseball: [1.85, 0], combat: [1.08, 1], moto: [1.83, 1], velo: [1.18, 1],
  rugby: [1, 0], tennis: [3.38, 1], golf: [0.78, 0], darts: [1.19, 0], jo: [2.17, 1], voile: [2.08, 1],
}

/**
 * Le logo d'un jeu. Tous occupent la même surface (largeur et hauteur calculées d'après leur forme) :
 * un logo très long n'écrase pas un logo carré. La taille se règle en CSS avec --gs.
 */
export function GameLogo({ game, name, className = '' }: { game: string; name?: string; className?: string }) {
  const id = game === 'pokemonjp' || game === 'pokemonzh' ? 'pokemon' : game
  const label = name ?? GAMES.find(g => g.id === game)?.name ?? game
  const l = LOGOS[id]
  const [bad, setBad] = useState(false)
  if (!l || bad) return <span className={'glogo-txt ' + className}>{label}</span>
  const img = (file: string, cls: string) => <img className={cls} src={`/logos/${file}.webp`} alt="" loading="lazy" fetchPriority="high" draggable={false} onError={() => setBad(true)} />
  return (
    <span className={`glogo g-${id} ${l[1] ? 'two ' : ''}${className}`} role="img" aria-label={label} title={label} style={{ '--r': Math.sqrt(l[0]).toFixed(3) } as CSSProperties}>
      {img(id, 'd')}
      {l[1] === 1 && img(id + '-clair', 'c')}
    </span>
  )
}

/** Un jeu, partout dans l'appli (filtres, listes, titres) : son logo, jamais son nom écrit. « Japon » ou « Chine » à côté pour ces cartes-là. */
export function GameMark({ game, name, size = 'sm', className = '' }: { game: string; name?: string; size?: 'xs' | 'sm' | 'lg'; className?: string }) {
  return (
    <span className={`gmark gm-${size} ${className}`}>
      <GameLogo game={game} name={name} />
      {game === 'pokemonjp' && <small className="gmark-jp">{tr('Japon')}</small>}
      {game === 'pokemonzh' && <small className="gmark-jp">{tr('Chine')}</small>}
    </span>
  )
}

/** Quelques logos à la suite, pour dire « ces jeux-là, et d'autres ». */
export function LogoRow({ games, more }: { games: string[]; more: string }) {
  return <div className="logo-row">{games.map(g => <GameLogo key={g} game={g} />)}<span>{more}</span></div>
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
const SITES: Record<SourceId, string> = { cardmarket: 'https://www.cardmarket.com/fr', tcgplayer: 'https://www.tcgplayer.com', ebay: 'https://www.ebay.fr', psa: 'https://www.psacard.com', cgc: 'https://www.cgccards.com', beckett: 'https://www.beckett.com' }

export function TrustStrip() {
  return (
    <section className="trust" aria-label={tr('D\'où viennent les prix')}>
      <p>{tr('Prix relevés chaque jour sur les sites de vente')}</p>
      <div className="trust-row">
        {(Object.keys(SOURCES) as SourceId[]).map(id => <a key={id} href={SITES[id]} target="_blank" rel="noreferrer" aria-label={SOURCES[id].name}><SourceLogo id={id} /></a>)}
      </div>
    </section>
  )
}

/** Les logos des jeux qui défilent sans fin. */
export function LogoMarquee({ games }: { games: { id: string; name: string }[] }) {
  const list = games.filter(g => LOGOS[g.id])
  const row = [...list, ...list]
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee-in">
        {row.map((g, i) => <GameLogo key={i} game={g.id} name={g.name} />)}
      </div>
    </div>
  )
}
