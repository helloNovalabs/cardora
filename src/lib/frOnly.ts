import { frPhoto } from './frPhotos'
import { JUMBO_SET, jumboEnPic } from './jumbos'
import type { SetData } from './games'
import type { Card, SetInfo } from './types'

/** Catalogue en français : rien que des cartes françaises. Le reste se voit en choisissant « Anglais » ;
 *  une carte déjà rangée dans une collection reste toujours visible. */

/** Pages TCGplayer qui ont de vraies cartes françaises (photos du site officiel) : géantes, promos et énergies récentes. */
const KEEP = new Set([JUMBO_SET, 'tcg-24451', 'tcg-24461', 'tcg-24382'])
export const frPage = (id: string) => KEEP.has(id)
export const inFrCatalogue = (s: Pick<SetInfo, 'id' | 'lang'>) => s.lang !== 'en' || KEEP.has(s.id)

/** Legendary Treasures : TCGdex n'a pas la fiche française, mais il a les photos françaises, sauf celles-ci. */
const BW11_EN = new Set(['RC3', 'RC4', 'RC6', 'RC7', 'RC10', 'RC12', 'RC13', 'RC14', 'RC19'])
/** Ses dresseurs et énergies, lus sur les cartes françaises. */
export const BW11_NAMES: Record<string, string> = { 109: 'Bianca', 110: 'Spruce Keteleeria', 111: 'Maillet Écrasant', 112: 'Échange d’Énergie', 113: 'Double Énergie Incolore', RC20: 'Inezia' }
export const bw11Fr = (image: string | undefined, localId: string) => (BW11_EN.has(localId) ? undefined : image?.replace('/en/', '/fr/'))

/** Cartes des séries POP dont la photo « française » de TCGdex est en réalité une carte anglaise (toutes regardées le 23/12/2026). */
const POP_EN: Record<string, string> = {
  pop1: '3 4', pop2: '1 2 4 6 17', pop3: '4 5 6 7 8 9 11', pop4: '1 3 4 5 8', pop7: '1 2 5 6 7 8 9 10 11 12 13 14 15 16 17', pop9: '1 6 8 12 14 17',
}
export const enScan = (cardId: string) => {
  const at = cardId.lastIndexOf('-')
  return !frPhoto(cardId) && (POP_EN[cardId.slice(0, at)]?.split(' ').includes(cardId.slice(at + 1)) ?? false)
}

/** La photo de cette carte est anglaise. */
const enPhoto = (c: Card) => !!c.image && (enScan(c.id) || jumboEnPic(c) || c.image.includes('/cms2/'))

/** La page d'une extension sans ses cartes anglaises, sauf celles que la personne possède. */
export function frOnly(d: SetData, has: (c: Card) => boolean): SetData {
  const other = d.otherLang?.cards.filter(has) ?? []
  const cards = (KEEP.has(d.set.id) ? d.cards.filter(c => !jumboEnPic(c) || has(c)) : d.cards)
    // Aucune photo française connue : la carte dessinée par Cardora, jamais la photo anglaise
    .map(c => (enPhoto(c) && !has(c) ? { ...c, image: '', extra: { ...c.extra, noFr: '1' } } : c))
  const { otherLang, ...rest } = d
  return { ...rest, cards, ...(KEEP.has(d.set.id) ? { enPics: cards.filter(jumboEnPic).length } : { enPics: cards.filter(enPhoto).length }), ...(other.length ? { otherLang: { ...otherLang!, cards: other } } : {}) }
}

/** L'image d'une série : le logo de l'extension qui lui a donné son nom, sinon de la première sortie (la liste va de la plus récente à la plus ancienne). */
export function serieFace(name: string, items: SetInfo[]): SetInfo | undefined {
  const low = (s: string) => s.toLowerCase().trim(), ok = items.filter(s => s.logo && !/promo/i.test(s.name))
  const own = ok.find(s => low(s.name) === low(name)) ?? ok[ok.length - 1]
  if (own) return own
  // Les géantes n'ont pas de logo à elles ; les POP ont le même, sans le numéro d'une seule des séries
  if (items[0]?.id === JUMBO_SET) return { ...items[0], badge: { img: '/logos/pokemon.webp', text: '' } }
  const b = items.find(s => s.badge)
  return b && { ...b, badge: { img: b.badge!.img, text: '' } }
}
