import { useSyncExternalStore } from 'react'

/** Petite bulle de confirmation en bas de l'écran (« Prix d'achat enregistré »). Une seule à la fois. */
export interface Toast { id: number; text: string; img?: string; tone?: 'ok' | 'down'; action?: { label: string; run: () => void } }
let cur: Toast | null = null
let timer = 0
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

export function toast(text: string, opts: Omit<Toast, 'id' | 'text'> = {}) {
  // « Nom » ne se coupe jamais juste avant le guillemet
  cur = { id: Date.now(), text: text.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»'), ...opts }
  window.clearTimeout(timer)
  timer = window.setTimeout(() => { cur = null; emit() }, opts.action ? 5000 : 2400)
  emit()
}
export function hideToast() { window.clearTimeout(timer); cur = null; emit() }
export const useToast = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => cur, () => null)
