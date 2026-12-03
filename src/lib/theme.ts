import { useSyncExternalStore } from 'react'

/** Clair (par défaut) ou sombre. Retenu sur l'appareil ; index.html l'applique avant le premier affichage. */
export type Theme = 'light' | 'dark'
const KEY = 'cardora-theme'
const subs = new Set<() => void>()

export const getTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

export function setTheme(t: Theme) {
  const root = document.documentElement
  // Pas d'animation de toutes les couleurs pendant le changement
  root.classList.add('no-anim')
  if (t === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#000000' : '#F3F3F0')
  try { localStorage.setItem(KEY, t) } catch { /* navigation privée */ }
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('no-anim')))
  subs.forEach(f => f())
}

export function useTheme() {
  return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, getTheme, () => 'light' as Theme)
}
