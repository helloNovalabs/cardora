import { useSyncExternalStore } from 'react'

/** Écran étroit : la page d'une carte et les classeurs se rangent autrement (même limite que les styles : 899 px). */
const Q = '(max-width: 899px)'
export const usePhone = () => useSyncExternalStore(f => { const m = matchMedia(Q); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, () => matchMedia(Q).matches)
