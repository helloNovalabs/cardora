import type { GameId } from './types'

/** Les versions d'impression d'une carte (identifiants stables) et leur nom en français. */
export const VERSION_LABEL: Record<string, string> = {
  normal: 'Normale', reverse: 'Reverse', holo: 'Holo', first: '1re édition', foil: 'Brillante',
  'reverse-pokeball': 'Reverse Pokéball', 'reverse-masterball': 'Reverse Masterball',
}

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Nom d'une version ; une version inconnue (« reverse-energy ») devient « Reverse Energy ». */
export function versionLabel(v: string): string {
  return VERSION_LABEL[v] ?? v.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

type TcgdexVariants = { variants?: Record<string, boolean | undefined>; variants_detailed?: { type?: string; foil?: string }[] }
const OLD: [string, string][] = [['normal', 'normal'], ['reverse', 'reverse'], ['holo', 'holo'], ['firstEdition', 'first']]

/** Les versions qui existent pour une carte Pokémon, d'après sa fiche TCGdex. */
export function versionsOf(d: TcgdexVariants): string[] {
  const out: string[] = []
  const push = (v: string) => { if (v && !out.includes(v)) out.push(v) }
  if (d.variants_detailed?.length) {
    for (const x of d.variants_detailed) {
      const t = slug(x.type ?? '')
      const base = t === 'normal' ? 'normal' : t === 'reverse' ? 'reverse' : t === 'holo' ? 'holo' : t.startsWith('first') ? 'first' : t
      push(x.foil ? `${base}-${slug(x.foil)}` : base)
    }
    return out
  }
  for (const [k, v] of OLD) if (d.variants?.[k]) push(v)
  return out
}

/** Les versions à proposer pour une carte : celles de TCGdex pour Pokémon, sinon Normale / Brillante. */
export function versionsForGame(game: GameId, pokeVersions?: string[]): string[] {
  if (game !== 'pokemon' && game !== 'pokemonjp' && game !== 'pokemonzh') return ['normal', 'foil']
  return pokeVersions?.length ? pokeVersions : ['normal', 'reverse', 'holo']
}

/** La version écrite dans un fichier importé (Collectr, Dex, TCGplayer…). */
export function versionFromText(s: string): string | undefined {
  const t = s.toLowerCase().trim()
  if (!t) return undefined
  if (/1st|first|1re|premi/.test(t)) return 'first'
  if (/reverse/.test(t)) return /pok[eé] ?ball/.test(t) ? 'reverse-pokeball' : /master ?ball/.test(t) ? 'reverse-masterball' : 'reverse'
  if (/holo/.test(t)) return 'holo'
  if (/normal|standard|non.?foil/.test(t)) return 'normal'
  if (/foil|brillant/.test(t)) return 'foil'
  return undefined
}
