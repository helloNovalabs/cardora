import { useEffect, useState } from 'react'

/** Deux espaces dans la même appli : la collection (le plaisir de collectionner) et l'investissement (l'argent). */
export type Mode = 'col' | 'inv'

const INV = ['/investir']
const COL = ['/collection', '/jeux', '/envies', '/stats']
/** L'espace d'une page. Les pages communes (fiche carte, ajouter, compte) gardent l'espace où l'on était. */
export function modeOf(path: string): Mode | null {
  if (INV.some(p => path.startsWith(p))) return 'inv'
  if (path === '/' || COL.some(p => path.startsWith(p))) return 'col'
  return null
}

const KEY = 'cardora-mode'
const LAST = 'cardora-mode-last'
const read = (): Mode => (localStorage.getItem(KEY) === 'inv' ? 'inv' : 'col')

/** L'espace en cours, et la dernière page ouverte dans chacun (pour y revenir en changeant d'espace). */
export function useMode(path: string, search: string) {
  const [mode, setMode] = useState<Mode>(() => modeOf(path) ?? read())
  useEffect(() => {
    const m = modeOf(path)
    if (!m) return
    setMode(m)
    try {
      localStorage.setItem(KEY, m)
      const last = JSON.parse(localStorage.getItem(LAST) ?? '{}')
      last[m] = path + search
      localStorage.setItem(LAST, JSON.stringify(last))
    } catch { /* rien */ }
  }, [path, search])
  return mode
}
/** L'espace d'où l'on vient (pour la page d'une carte). */
export const currentMode = (): Mode => read()
/** Où aller quand on passe dans un espace : la dernière page ouverte là-bas, sinon son accueil. */
export function lastIn(m: Mode) {
  try { const v = JSON.parse(localStorage.getItem(LAST) ?? '{}')[m]; if (typeof v === 'string' && modeOf(v.split('?')[0]) === m) return v } catch { /* rien */ }
  return m === 'inv' ? '/investir' : '/'
}
