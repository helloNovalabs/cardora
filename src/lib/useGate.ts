import { useState } from 'react'
import { useAccount } from './sync'
import { gateAllowed, hasSession, isGuest, isMobileApp } from './gateState'

/** Ordinateur : la page de présentation s'affiche à l'accueil tant qu'on n'est pas connecté et qu'on n'a pas choisi d'essayer sans compte. */
export function useWelcome(pathname: string) {
  const acc = useAccount()
  const [open] = useState(() => !isMobileApp() && !hasSession() && !isGuest())
  const [passed, setPassed] = useState(false)
  const show = (pathname === '/decouvrir') || (open && !passed && !acc.email && pathname === '/')
  return { show, pass: () => setPassed(true) }
}

/** Faut-il montrer l'écran d'entrée ? Au téléphone, tant qu'on n'est pas connecté et qu'on n'a pas choisi d'essayer sans compte. */
export function useGate(pathname: string) {
  const acc = useAccount()
  const [open] = useState(() => isMobileApp() && !hasSession())
  // Relu à chaque page : « Retour » depuis la connexion ramène ici, « Essayer sans compte » ouvre l'appli pour de bon
  return open && !isGuest() && !acc.email && gateAllowed(pathname)
}
