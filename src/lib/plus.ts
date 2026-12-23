import { useEffect, useSyncExternalStore } from 'react'
import { BEFORE, RIGHTS, type Paid, type PlusState, type Rights, type Tier } from './plusInfo'
import { useCollection, type State } from './store'

/** open : les paiements sont ouverts. Tant que non, rien n'apparaît dans l'appli et rien n'est limité. */
export interface Plus { open: boolean; plus: PlusState | null }
const KEY = 'cardora-formule'
/** La dernière réponse du serveur, gardée pour l'ouverture suivante (et sans réseau). */
let known: Plus | null = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Plus | null } catch { return null } })()
let asked: string | null = null
const subs = new Set<() => void>()

async function call(method: 'GET' | 'POST', body?: unknown): Promise<Record<string, unknown> | null> {
  const { supabase } = await import('./supabase')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  try {
    const r = await fetch('/api/abonnement', { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
    return (await r.json()) as Record<string, unknown>
  } catch { return null }
}
export async function loadPlus(): Promise<void> {
  const r = await call('GET')
  // Pas de réponse : on garde ce qu'on savait, un abonné sans réseau ne perd rien
  if (!r && known) return
  known = { open: r?.open === true, plus: (r?.plus as PlusState | null) ?? null }
  try { localStorage.setItem(KEY, JSON.stringify(known)) } catch { /* plein */ }
  subs.forEach(f => f())
}
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** null pendant la toute première lecture. `who` : relire quand la personne connectée change. */
export function usePlus(who: string | null | undefined): Plus | null {
  const p = useSyncExternalStore(sub, () => known)
  useEffect(() => { const k = who ?? ''; if (asked !== k) { asked = k; void loadPlus() } }, [who])
  return p
}
export const tierIn = (p: Plus | null): Tier => (p?.plus && Date.parse(p.plus.until) > Date.now() ? p.plus.tier ?? 'plus' : 'free')
export const rightsIn = (p: Plus | null): Rights => (p?.open ? RIGHTS[tierIn(p)] : BEFORE)
/** Ce que la formule de la personne permet. */
export const useRights = (): Rights => rightsIn(useSyncExternalStore(sub, () => known))
export const isOpen = () => !!known?.open

/** Les prix suivis en ce moment : prix visés sur les envies, et prix de vente sur ses cartes. */
export const alertCount = (s: Pick<State, 'wish' | 'owned'>) => Object.values(s.wish ?? {}).filter(w => w.target != null).length + Object.values(s.owned).filter(o => o.sell != null).length
/** Encore de la place pour un prix de plus ? */
export function useAlertRoom(): boolean { const r = useRights(), s = useCollection(); return alertCount(s) < r.alerts }

const FAIL = 'Le paiement ne s’ouvre pas. Rien n’a été débité, réessaie dans un instant.'
/** Ouvre la page de paiement ou de gestion. Renvoie un message si ça n'a pas marché. */
export async function goStripe(action: 'payer' | 'gerer', tier?: Paid): Promise<string | null> {
  const r = await call('POST', { action, tier })
  if (typeof r?.url === 'string' && r.url.startsWith('https://')) { window.location.assign(r.url); return null }
  return r?.error === 'already' ? 'Tu as déjà un abonnement.' : FAIL
}
/** Passer de Plus à Ultra : la différence des jours restants est payée tout de suite. */
export async function goUltra(): Promise<string | null> {
  const r = await call('POST', { action: 'ultra' })
  if (r?.ok !== true) return FAIL
  await loadPlus(); return null
}
/** Avant de supprimer un compte : l'abonnement s'arrête aussi, sinon Stripe continuerait à débiter. */
export const stopPlus = async (): Promise<boolean> => (await call('POST', { action: 'arreter' }))?.ok === true
