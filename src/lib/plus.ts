import { useEffect, useState } from 'react'
import type { Period, PlusState } from './plusInfo'

/** open : les paiements sont ouverts. Tant que non, rien n'apparaît dans l'appli. */
export interface Plus { open: boolean; plus: PlusState | null }
let known: Plus | null = null

async function call(method: 'GET' | 'POST', body?: unknown): Promise<Record<string, unknown> | null> {
  const { supabase } = await import('./supabase')
  const token = (await supabase.auth.getSession()).data.session?.access_token
  try {
    const r = await fetch('/api/abonnement', { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
    return (await r.json()) as Record<string, unknown>
  } catch { return null }
}
export async function loadPlus(): Promise<Plus> {
  const r = await call('GET')
  known = { open: r?.open === true, plus: (r?.plus as PlusState | null) ?? null }
  return known
}
/** null pendant la lecture. `who` : relire quand la personne connectée change. */
export function usePlus(who: string | null | undefined): Plus | null {
  const [p, set] = useState(known)
  useEffect(() => { let on = true; void loadPlus().then(x => { if (on) set(x) }); return () => { on = false } }, [who])
  return p
}
/** Ouvre la page Stripe. Renvoie un message si ça n'a pas marché. */
export async function goStripe(action: 'payer' | 'gerer', period?: Period): Promise<string | null> {
  const r = await call('POST', { action, period })
  if (typeof r?.url === 'string' && r.url.startsWith('https://')) { window.location.assign(r.url); return null }
  return r?.error === 'already' ? 'Tu as déjà Cardora Plus.' : 'Le paiement ne s’ouvre pas. Rien n’a été débité, réessaie dans un instant.'
}
/** Avant de supprimer un compte : l'abonnement s'arrête aussi, sinon Stripe continuerait à débiter. */
export const stopPlus = async (): Promise<boolean> => (await call('POST', { action: 'arreter' }))?.ok === true
