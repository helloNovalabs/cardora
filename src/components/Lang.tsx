import { getAppLang, t as tr } from '../lib/i18n'
import { LangMenu } from './LangMenu'
import { gameMeta } from '../lib/games'
import { defaultLang } from '../lib/store'
import type { GameId } from '../lib/types'

/** Langues des cartes, avec leur numéro chez Cardmarket (filtre « langue » des offres). */
export const CARD_LANGS = [
  { code: 'fr', tag: 'FR', name: 'Français', cm: 2 },
  { code: 'en', tag: 'EN', name: 'Anglais', cm: 1 },
  { code: 'ja', tag: 'JP', name: 'Japonais', cm: 7 },
  { code: 'de', tag: 'DE', name: 'Allemand', cm: 3 },
  { code: 'es', tag: 'ES', name: 'Espagnol', cm: 4 },
  { code: 'it', tag: 'IT', name: 'Italien', cm: 5 },
  { code: 'pt', tag: 'PT', name: 'Portugais', cm: 8 },
  { code: 'ko', tag: 'KO', name: 'Coréen', cm: 10 },
  { code: 'zh', tag: 'ZH', name: 'Chinois', cm: 11 },
] as const
export type CardLang = (typeof CARD_LANGS)[number]['code']
export const langOf = (c?: string) => CARD_LANGS.find(l => l.code === c)

/** Une étiquette de langue, comme le petit code imprimé en bas des cartes. */
export function LangTag({ code, small = false }: { code?: string; small?: boolean }) {
  const l = langOf(code)
  if (!l) return null
  return <span className={'lang-tag' + (small ? ' sm' : '')} title={tr(l.name)}>{l.tag}</span>
}

/** Choix de la langue d'une carte : un seul bouton, une petite liste. */
export function LangPicker({ value, onChange, label = 'Langue de la carte', any = false }: { value?: string; onChange: (v: string | undefined) => void; label?: string; any?: boolean }) {
  const options = [...(any ? [{ code: '', label: tr('Toutes les langues') }] : []), ...CARD_LANGS.map(l => ({ code: l.code as string, label: tr(l.name), tag: l.tag }))]
  return <LangMenu value={value ?? ''} options={options} label={tr(label)} placeholder={any ? undefined : tr(label)} onChange={c => onChange(c || undefined)} />
}

/**
 * Où acheter une carte. TCGplayer ouvre la fiche exacte quand on a son numéro de produit ;
 * Cardmarket cherche le nom avec le numéro (« 122/086 » → 122) et la langue ; eBay, le nom, le numéro et la langue.
 */
export function buyLinks(game: GameId, q: string, lang?: string, extra = '', tcgId?: string | number) {
  const cm = gameMeta(game)?.cm
  const l = langOf(lang)
  const fr = getAppLang() === 'fr'
  const num = extra.split('/')[0].trim()
  const cmQ = encodeURIComponent([q, num].filter(Boolean).join(' '))
  const tcg = { name: 'TCGplayer', url: tcgId ? `https://www.tcgplayer.com/product/${encodeURIComponent(String(tcgId))}` : `https://www.tcgplayer.com/search/all/product?q=${encodeURIComponent(q)}` }
  return [
    cm && { name: 'Cardmarket', url: `https://www.cardmarket.com/fr/${cm}/Products/Search?searchString=${cmQ}${l ? `&language=${l.cm}` : ''}` },
    // TCGplayer (États-Unis) ne vend presque que des cartes en anglais : en dernier pour les Français
    !fr && tcg,
    // eBay : le nom avec le numéro et la langue, pour tomber sur la bonne carte
    { name: 'eBay', url: `https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent([q, extra, l?.tag].filter(Boolean).join(' '))}` },
    // Ventes en direct : le nom seul (les vendeurs n'écrivent presque jamais le numéro)
    { name: 'Voggt', url: `https://voggt.com/${fr ? 'fr/' : ''}search?key=${encodeURIComponent(q)}` },
    { name: 'Whatnot', url: `https://www.whatnot.com/${fr ? 'fr-FR/' : ''}search?query=${encodeURIComponent(q)}` },
    fr && tcg,
  ].filter(Boolean) as { name: string; url: string }[]
}

/** Les jeux dont les cartes sortent aussi en français. */
const IN_FR = new Set<GameId>(['pokemon', 'yugioh', 'magic', 'lorcana', 'onepiece', 'riftbound'] as GameId[])

/** Appli en français et jeu qui existe en français : on cherche d'abord des cartes en français. */
export const frFirst = (game: GameId): 'fr' | undefined => (getAppLang() === 'fr' && IN_FR.has(game) ? 'fr' : undefined)

/** La langue proposée pour acheter une carte : le français pour les Français, sinon celle du jeu. */
export const buyLang = (game: GameId) => frFirst(game) ?? defaultLang(game)
