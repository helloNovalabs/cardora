import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { useAccount } from '../lib/sync'
import { Logo } from './Brand'

const TD = (p: string) => `https://assets.tcgdex.net/fr/${p}/high.webp`
const FAN = ['sv/sv08.5/156', 'sv/sv03.5/199', 'sv/sv08.5/166']
const GUEST = 'cardora-guest'

const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }

/** Une session Supabase est-elle déjà enregistrée sur l'appareil ? (lu tout de suite, sans attendre le réseau) */
function hasSession() {
  try { return Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token')) } catch { return false }
}

/** « Essayer sans compte » : on ne remontre plus l'écran d'entrée sur cet appareil. */
export function enterAsGuest() { try { localStorage.setItem(GUEST, '1') } catch { /* navigation privée */ } }

/** Ordinateur : la page de présentation s'affiche à l'accueil tant qu'on n'est pas connecté et qu'on n'a pas choisi d'essayer sans compte. */
export function useWelcome(pathname: string) {
  const acc = useAccount()
  const [open] = useState(() => !isMobileApp() && !hasSession() && !read(GUEST))
  const [passed, setPassed] = useState(false)
  const show = (pathname === '/decouvrir') || (open && !passed && !acc.email && pathname === '/')
  return { show, pass: () => setPassed(true) }
}

/** Téléphone ou appli installée sur l'écran d'accueil */
export function isMobileApp() {
  if (typeof window === 'undefined') return false
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return standalone || (matchMedia('(max-width: 767px)').matches && matchMedia('(pointer: coarse)').matches)
}

/** Faut-il montrer l'écran d'entrée ? Au téléphone, tant qu'on n'est pas connecté et qu'on n'a pas choisi d'essayer sans compte. */
export function useGate(pathname: string) {
  const acc = useAccount()
  const [open] = useState(() => isMobileApp() && !hasSession() && !read(GUEST))
  const [passed, setPassed] = useState(false)
  // Un lien reçu (vitrine, échange, invitation) s'ouvre tout de suite, sans écran d'entrée
  const received = ((pathname === '/vitrine' || pathname === '/echange') && location.hash.length > 3) || (pathname === '/amis' && /[?&][ig]=/.test(location.search))
  const show = open && !received && !passed && !acc.email && !pathname.startsWith('/compte') && pathname !== '/decouvrir' && pathname !== '/confidentialite'
  return { show, pass: () => setPassed(true) }
}

/**
 * L'écran d'entrée de l'appli au téléphone : une petite animation (le logo, puis trois cartes qui s'ouvrent en éventail),
 * puis deux choix, Créer un compte ou Connexion, et un lien vers la visite de l'appli (/decouvrir).
 */
export function Gate({ onPass }: { onPass: () => void }) {
  const nav = useNavigate()
  const go = (to: string) => { onPass(); nav(to) }
  const guest = () => { enterAsGuest(); onPass(); nav('/') }

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-label="Cardora">
      <div className="gate-fan" aria-hidden>
        {FAN.map((p, i) => <img key={p} src={TD(p)} alt="" draggable={false} style={{ '--i': i - 1 } as React.CSSProperties} />)}
      </div>
      <div className="gate-logo">
        <Logo size={64} />
        <b>CARDORA</b>
      </div>
      <div className="gate-bottom">
        <h1>{tr('Tes cartes, et leur prix chaque jour')}</h1>
        <p>{tr('Ta collection rangée, sa valeur suivie, sur tous tes appareils.')}</p>
        <button type="button" className="gate-btn gate-go" onClick={() => go('/compte?creer=1')}>{tr('Créer un compte')}</button>
        <button type="button" className="gate-btn" onClick={() => go('/compte')}>{tr('Connexion')}</button>
        <button type="button" className="gate-tour" onClick={() => go('/decouvrir#appli')}>{tr('Découvrir l’appli')}</button>
        <button type="button" className="gate-skip" onClick={guest}>{tr('Essayer sans compte')}</button>
      </div>
    </div>
  )
}
