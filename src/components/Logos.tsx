import { useState } from 'react'
import { t as tr } from '../lib/i18n'

/* Les vrais logos : ceux des jeux et ceux des sites d'où viennent les prix.
   Ils rassurent : on reconnaît tout de suite le jeu et la source du prix. */

const W = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/330px-${path.split('/').pop()}${path.endsWith('.svg') ? '.png' : ''}`

/** Logo officiel du jeu (Wikimedia Commons). Les jeux sans logo libre gardent leur nom écrit. */
export const GAME_LOGO: Record<string, string> = {
  pokemon: W('9/98/International_Pok%C3%A9mon_logo.svg'),
  pokemonjp: W('9/98/International_Pok%C3%A9mon_logo.svg'),
  magic: W('3/3f/Magicthegathering-logo.svg'),
  onepiece: W('6/6c/One_piece_logo.svg'),
  yugioh: W('e/e2/Yu-Gi-Oh%21_%281998%29_Logo.png'),
  dbfw: W('8/86/Dragon_Ball_Logo.png'),
  dbs: W('8/86/Dragon_Ball_Logo.png'),
  swu: W('b/bc/Star_wars_logo_alternate.svg'),
  digimon: W('1/14/Digimon_Logo.png'),
}

const broken = new Set<string>()

/** Le logo d'un jeu, ou son nom en capitales s'il n'y en a pas (ou si l'image ne charge pas). */
export function GameLogo({ game, name, className = '' }: { game: string; name: string; className?: string }) {
  const src = GAME_LOGO[game]
  const [bad, setBad] = useState(() => !src || broken.has(src))
  if (bad) return <span className={'glogo txt ' + className}>{name}</span>
  return <img className={'glogo ' + className} src={src} alt={name} loading="lazy" draggable={false} onError={() => { broken.add(src!); setBad(true) }} />
}

const fav = (d: string) => `https://www.google.com/s2/favicons?domain=${d}&sz=128`

/** Les sites d'où viennent les prix et les notes. */
export const SOURCES = {
  cardmarket: { name: 'Cardmarket', icon: fav('cardmarket.com'), url: 'https://www.cardmarket.com' },
  tcgplayer: { name: 'TCGplayer', icon: fav('tcgplayer.com'), url: 'https://www.tcgplayer.com' },
  ebay: { name: 'eBay', icon: 'https://cdn.jsdelivr.net/npm/simple-icons@13.21.0/icons/ebay.svg', url: 'https://www.ebay.fr' },
  psa: { name: 'PSA', icon: fav('psacard.com'), url: 'https://www.psacard.com' },
  cgc: { name: 'CGC', icon: fav('cgccards.com'), url: 'https://www.cgccards.com' },
  beckett: { name: 'Beckett', icon: fav('beckett.com'), url: 'https://www.beckett.com' },
} as const
export type SourceId = keyof typeof SOURCES

export function SourceLogo({ id, withName = true }: { id: SourceId; withName?: boolean }) {
  const s = SOURCES[id]
  return (
    <span className={'src-logo s-' + id}>
      <img src={s.icon} alt="" loading="lazy" referrerPolicy="no-referrer" />
      {withName && <b>{s.name}</b>}
    </span>
  )
}

/** Bandeau de confiance : d'où viennent les prix, relevés chaque jour. */
export function TrustStrip({ compact = false }: { compact?: boolean }) {
  return (
    <section className={'trust' + (compact ? ' compact' : '')} aria-label={tr('D\'où viennent les prix')}>
      <p>{tr('Prix relevés chaque jour sur les vrais sites de vente')}</p>
      <div className="trust-row">
        <SourceLogo id="cardmarket" />
        <SourceLogo id="tcgplayer" />
        <SourceLogo id="ebay" />
        <span className="trust-sep" />
        <SourceLogo id="psa" />
        <SourceLogo id="cgc" />
        <SourceLogo id="beckett" />
      </div>
    </section>
  )
}

/** Les logos des jeux qui défilent sans fin. */
export function LogoMarquee({ games }: { games: { id: string; name: string }[] }) {
  const list = games.filter(g => GAME_LOGO[g.id] && g.id !== 'pokemonjp' && g.id !== 'dbs')
  const row = [...list, ...list]
  return (
    <div className="marquee" aria-hidden>
      <div className="marquee-in">
        {row.map((g, i) => <GameLogo key={i} game={g.id} name={g.name} />)}
      </div>
    </div>
  )
}
