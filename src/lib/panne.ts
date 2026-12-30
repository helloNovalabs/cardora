import { cleanDevice, cleanMessage, cleanPage, cleanStack, type Panne } from './panneClean'
import { getAppLang } from './i18n'

declare const __BUILD__: string | undefined
const build = typeof __BUILD__ === 'string' ? __BUILD__ : ''

const text = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : typeof e === 'string' ? e : '')

/** Un fichier de l'appli n'est pas arrivé (publication en cours, réseau coupé) : index.html recharge tout seul, ce n'est pas un bug. */
export const isLoadError = (e: unknown) => /dynamically imported module|importing a module script|unable to preload|error loading/i.test(text(e))
/** Le réseau, une demande annulée, une image : rien à réparer dans le code. */
const NOISE = /abort|failed to fetch|load failed|networkerror|network request|timeout|timed out|resizeobserver|script error|notallowed|quotaexceeded/i

const seen = new Set<string>()
/** Note une panne, une seule fois par ouverture et 5 au plus. Ne lance jamais d'erreur. */
export function notePanne(e: unknown) {
  try {
    if (!import.meta.env.PROD || navigator.onLine === false || isLoadError(e) || NOISE.test(text(e))) return
    const p: Panne = { message: cleanMessage(text(e)), at: cleanStack(e instanceof Error ? e.stack : ''), page: cleanPage(location.pathname), device: cleanDevice(navigator.userAgent), lang: getAppLang(), build }
    const id = p.message + p.at
    if (!p.message || seen.has(id) || seen.size >= 5) return
    seen.add(id)
    fetch('/api/panne', { method: 'POST', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }).catch(() => {})
  } catch { /* la trace ne doit jamais gêner l'appli */ }
}

/** Les pannes qui ne cassent pas l'écran (un bouton qui ne fait rien) : seulement celles de notre code, pas des extensions du navigateur. */
export function watchPannes() {
  const ours = (e: unknown) => e instanceof Error && !!e.stack?.includes(`${location.origin}/assets/`)
  addEventListener('error', e => { if (ours(e.error)) notePanne(e.error) })
  addEventListener('unhandledrejection', e => { if (ours(e.reason)) notePanne(e.reason) })
}
