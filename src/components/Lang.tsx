import { getAppLang, t as tr } from '../lib/i18n'
import { LangMenu } from './LangMenu'
import { gameMeta } from '../lib/games'
import { defaultLang } from '../lib/store'
import { monsToEn } from '../lib/frNames'
import { isJumbo, jumboName } from '../lib/jumbos'
import type { Card, GameId } from '../lib/types'

/** Un site où acheter : son nom, ce que c'est, et la recherche déjà faite. */
export type Vendor = { name: string; about: string; url: string }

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
export function buyLinks(game: GameId, q: string, lang?: string, extra = '', tcgId?: string | number, opts: { en?: string; sealed?: boolean; shop?: string } = {}): Vendor[] {
  const cm = gameMeta(game)?.cm
  const l = langOf(lang)
  const fr = getAppLang() === 'fr'
  const e = encodeURIComponent
  // Le nom anglais : le seul que les sites américains connaissent (« Dracaufeu » n'y donne rien)
  const en = opts.en ?? (game === 'pokemon' ? monsToEn(q) : q)
  const num = extra.split('/')[0].trim()
  const cmQ = e([opts.en ?? q, num].filter(Boolean).join(' '))
  // Petites annonces : le jeu avec le nom (« Foudre » tout seul ramène n'importe quoi)
  const name = opts.shop ?? q
  const ad = e([gameMeta(game)?.name, name].filter(Boolean).join(' '))
  const tcg: Vendor = { name: 'TCGplayer', about: 'Site américain, presque tout en anglais', url: tcgId ? `https://www.tcgplayer.com/product/${e(String(tcgId))}` : `https://www.tcgplayer.com/search/all/product?q=${e(en)}` }
  const shops: (Vendor | false)[] = [
    { name: 'Playin', about: 'Boutique française de cartes', url: `https://www.play-in.com/fr/recherche?q=${e(name)}` },
    { name: 'UltraJeux', about: 'Boutique française de cartes', url: `https://www.ultrajeux.com/search3.php?submit=1&text=${e(name)}` },
    !!opts.sealed && { name: 'Philibert', about: 'Boutique française de jeux', url: `https://www.philibertnet.com/fr/recherche?search_query=${e(name)}` },
    !!opts.sealed && { name: 'Fnac', about: 'Grande enseigne et ses vendeurs', url: `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${ad}` },
  ]
  return [
    cm && { name: 'Cardmarket', about: 'Vendeurs de toute l’Europe', url: `https://www.cardmarket.com/fr/${cm}/Products/Search?searchString=${cmQ}${l ? `&language=${l.cm}` : ''}` },
    // TCGplayer (États-Unis) ne vend presque que des cartes en anglais : en dernier pour les Français
    !fr && tcg,
    // eBay : le nom avec le numéro et la langue, pour tomber sur la bonne carte
    { name: 'eBay', about: 'Achat direct et enchères', url: `https://www.ebay.fr/sch/i.html?_nkw=${opts.sealed ? e([gameMeta(game)?.name, name, l?.tag].filter(Boolean).join(' ')) : e([q, extra, l?.tag].filter(Boolean).join(' '))}` },
    ...(fr ? shops : []),
    fr && { name: 'Vinted', about: 'Entre particuliers', url: `https://www.vinted.fr/catalog?search_text=${ad}` },
    fr && { name: 'Leboncoin', about: 'Entre particuliers, en France', url: `https://www.leboncoin.fr/recherche?text=${ad}` },
    // Ventes en direct : le nom seul (les vendeurs n'écrivent presque jamais le numéro)
    { name: 'Voggt', about: 'Ventes en direct', url: `https://voggt.com/${fr ? 'fr/' : ''}search?key=${e(name)}` },
    { name: 'Whatnot', about: 'Ventes en direct', url: `https://www.whatnot.com/${fr ? 'fr-FR/' : ''}search?query=${e(name)}` },
    fr && tcg,
  ].filter(Boolean) as Vendor[]
}

/** Où acheter cette carte. Une carte géante : « jumbo » dans la recherche (sinon on ne trouve que la normale), et sa fiche exacte chez TCGplayer. */
export const cardLinks = (c: Card, lang?: string, number = c.number, tcgId?: string | number): Vendor[] => {
  const big = isJumbo(c)
  return buyLinks(c.game, big ? `${c.name.replace(/\s*\(.*\)$/, '')} jumbo` : c.name, lang, number, big ? c.id : tcgId, { en: big ? jumboName(c.en ?? c.name) : c.en })
}

/** Les jeux dont les cartes sortent aussi en français. */
const IN_FR = new Set<GameId>(['pokemon', 'yugioh', 'magic', 'lorcana', 'onepiece', 'riftbound'] as GameId[])

/** Appli en français et jeu qui existe en français : on cherche d'abord des cartes en français. */
export const frFirst = (game: GameId): 'fr' | undefined => (getAppLang() === 'fr' && IN_FR.has(game) ? 'fr' : undefined)

/** La langue proposée pour acheter une carte : le français pour les Français, sinon celle du jeu. */
export const buyLang = (game: GameId) => frFirst(game) ?? defaultLang(game)
