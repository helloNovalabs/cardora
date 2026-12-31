/** Le Nouvel An, du 1er au 10 janvier : la scène 3D, les vœux et l'offre sur les formules. Tout s'arrête tout seul le 11. */
import { PRICE, type Paid } from './plusInfo.js'

const FIRST = 1, LAST = 10
/** L'année qu'on fête à cette date (heure de l'appareil), ou null. */
export const newYear = (d = new Date()): number | null => (d.getMonth() === 0 && d.getDate() >= FIRST && d.getDate() <= LAST ? d.getFullYear() : null)

/** Pour voir la fête avant l'heure : ouvrir l'appli avec ?fete=essai (gardé jusqu'à la fermeture de l'onglet). Ne marche plus une fois la fête finie. */
const TRY = 'cardora-fete-essai', SEEN = 'cardora-fete-vue'
function preview(d = new Date()): number | null {
  if (typeof location === 'undefined' || d >= new Date(2027, 0, LAST + 1)) return null
  try {
    if (new URLSearchParams(location.search).get('fete') === 'essai') sessionStorage.setItem(TRY, '1')
    return sessionStorage.getItem(TRY) ? 2027 : null
  } catch { return null }
}
export const party = () => newYear() ?? preview()

/** Le plein écran ne s'ouvre qu'une fois par an sur un appareil. */
export const partySeen = (year: number) => { try { return localStorage.getItem(SEEN) === String(year) } catch { return true } }
export const markParty = (year: number) => { try { localStorage.setItem(SEEN, String(year)) } catch { /* navigation privée */ } }

/** L'offre : le premier mois à moitié prix. Le nom gardé dans le compte, relu par api/abonnement.ts à l'ouverture des paiements. */
export const OFFER = 'nouvel-an-2027'
/** Ce qu'on enlève au premier mois, en centimes (3,99 € → 1,99 € ; 7,99 € → 3,99 €). */
export const OFFER_CUT: Record<Paid, number> = { plus: 200, ultra: 400 }
export const offerPrice = (t: Paid) => PRICE[t] - OFFER_CUT[t]
