import { knownPath } from './routes'

/** Ce qu'il faut savoir, sans rien charger de lourd, pour décider si l'écran d'entrée s'affiche au lancement.
 *  La même règle est écrite en court dans index.html (couleur du tout premier écran). */
const GUEST = 'cardora-guest'

export const isGuest = () => { try { return !!localStorage.getItem(GUEST) } catch { return false } }
/** « Essayer sans compte » : on ne remontre plus l'écran d'entrée sur cet appareil. */
export function enterAsGuest() { try { localStorage.setItem(GUEST, '1') } catch { /* navigation privée */ } }

/** Une session Supabase est-elle déjà enregistrée sur l'appareil ? (lu tout de suite, sans attendre le réseau) */
export function hasSession() {
  try { return Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token')) } catch { return false }
}

/** Téléphone ou appli installée sur l'écran d'accueil */
export function isMobileApp() {
  if (typeof window === 'undefined') return false
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || (matchMedia('(max-width: 767px)').matches && matchMedia('(pointer: coarse)').matches)
}

/** Les adresses qui s'ouvrent tout de suite, sans écran d'entrée : compte, présentation, et les liens reçus (vitrine, échange, invitation). */
export function gateAllowed(pathname: string) {
  const received = ((pathname === '/vitrine' || pathname === '/echange') && location.hash.length > 3) || (pathname === '/amis' && /[?&][ig]=/.test(location.search))
  return knownPath(pathname) && !received && !pathname.startsWith('/compte') && pathname !== '/decouvrir' && pathname !== '/confidentialite' && pathname !== '/conditions' && pathname !== '/formules'
}
/** Un lien de connexion reçu par e-mail : l'appli entière doit s'ouvrir pour le lire */
const loginLink = () => /access_token=|error_description=/.test(location.hash) || /[?&](code|token_hash)=/.test(location.search)
export const gateAtStart = () => isMobileApp() && !hasSession() && !isGuest() && !loginLink() && gateAllowed(location.pathname)
