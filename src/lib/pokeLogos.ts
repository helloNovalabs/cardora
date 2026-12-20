import type { SetInfo } from './types'

/** Les logos qu'on garde chez nous : TCGdex ne les a pas (ou seulement en anglais). `langs` = langues où on a la bonne image. */
const MINE: Record<string, string[]> = { me05: ['fr', 'en'], me06: ['fr', 'en'], '30th': ['fr', 'en', 'de', 'es', 'it'] }
/** La langue dans les adresses du site officiel. */
const SITE: Record<string, string> = { fr: 'fr-fr', en: 'en-us', de: 'de-de', es: 'es-es', it: 'it-it', pt: 'pt-br' }

/** Le code officiel d'une extension de la série Méga-Évolution (« ME07 : Flowing Fists » ou l'id « me07 » → « me07 »). */
const meCode = (id: string, name: string) => (/^me\d\d$/.test(id) ? id : name.match(/^(ME\d\d)\b/)?.[1]?.toLowerCase())

/** Le vrai logo d'une extension Pokémon, dans la langue choisie. Les prochaines extensions Méga-Évolution sont prises
 *  toutes seules sur le site officiel du JCC (si le logo n'y est pas encore, la tuile montre le code de l'extension). */
export function pokeLogo(id: string, name: string, lang: string, tcgdex?: string): string | undefined {
  const base = id === '30th-c' ? '30th' : id
  if (MINE[base]?.includes(lang)) return `/logos/ext/${base}-${lang}.webp`
  const code = meCode(id, name)
  if (code && SITE[lang] && (!tcgdex || MINE[code])) return `https://d1i787aglh9bmb.cloudfront.net/assets/img/me-expansions/${code}/logo/${SITE[lang]}/${code}-logo.png`
  return tcgdex
}

/** Les petites séries sans logo à elles : une marque connue (promo, McDonald's, POP) et ce qui les distingue. */
export function pokeBadge(name: string): SetInfo['badge'] {
  const year = name.match(/\b(20\d\d)\b/)?.[1]
  if (/mcdonald/i.test(name)) return { img: '/logos/ext/mcdo.webp', text: year ?? '' }
  const pop = name.match(/^POP\D*(\d+)/i)
  if (pop) return { img: '/logos/ext/pop.webp', text: pop[1] }
  if (/promo/i.test(name) && !/rare|prize/i.test(name)) {
    const rest = name.replace(/\(.*?\)/g, '').replace(/black star|promotional|promos?|cartes?/gi, '').replace(/\s+/g, ' ').trim().replace(/^de /, '')
    return { img: '/logos/ext/promo.webp', text: rest.length <= 18 ? rest.charAt(0).toUpperCase() + rest.slice(1) : '' }
  }
  return undefined
}
