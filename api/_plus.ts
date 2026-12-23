/**
 * Cardora Plus, côté serveur : lire l'abonnement en base (table plus, SQL 011) et le remettre à jour depuis Stripe.
 * Pas de webhook : on redemande à Stripe au retour du paiement, à l'ouverture de la page des formules et quand la date payée est passée.
 */
import { SELLER, type Period, type PlusState } from '../src/lib/plusInfo.js'

const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'
export interface PlusRow { user_id: string; customer: string | null; until: string | null; cancel: boolean; period: Period | null }

export function sbHeaders(key: string): Record<string, string> {
  const h: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
  if (key.startsWith('eyJ')) h.Authorization = `Bearer ${key}`
  return h
}

/** La clé Stripe, si les paiements peuvent être ouverts. De vrais paiements demandent un SIRET affiché. */
export function stripeKey(env: Record<string, string | undefined> = process.env, siret = SELLER.siret): string | null {
  const k = env.STRIPE_SECRET_KEY?.trim()
  if (!k || !/^(sk|rk)_(test|live)_/.test(k)) return null
  return /^(sk|rk)_live_/.test(k) && !siret ? null : k
}

/** Une demande à Stripe. Les objets deviennent a[b][c]=…, comme Stripe l'attend. */
export async function stripe<T>(path: string, body?: Record<string, unknown>, method = body ? 'POST' : 'GET', idem?: string): Promise<T> {
  const k = process.env.STRIPE_SECRET_KEY?.trim() ?? ''
  const p = new URLSearchParams()
  const put = (name: string, v: unknown) => {
    if (v == null) return
    if (typeof v === 'object') for (const [a, b] of Object.entries(v)) put(`${name}[${a}]`, b)
    else p.append(name, String(v))
  }
  for (const [a, b] of Object.entries(body ?? {})) put(a, b)
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method, body: method === 'POST' ? p : undefined, signal: AbortSignal.timeout(12_000),
    headers: { Authorization: `Bearer ${k}`, ...(idem ? { 'Idempotency-Key': idem } : {}) },
  })
  const j = (await r.json().catch(() => null)) as (T & { error?: { type?: string; code?: string } }) | null
  // Jamais de clé ni de donnée de carte dans les journaux
  if (!r.ok || !j) throw new Error(`Stripe ${r.status} ${j?.error?.type ?? ''} ${j?.error?.code ?? ''}`)
  return j
}

/** undefined : la table n'existe pas encore ou la base ne répond pas. null : jamais abonné. */
export async function readRow(key: string, user: string): Promise<PlusRow | null | undefined> {
  const r = await fetch(`${SB}/rest/v1/plus?user_id=eq.${user}&select=user_id,customer,until,cancel,period`, { headers: sbHeaders(key) }).catch(() => null)
  if (!r?.ok) return undefined
  return ((await r.json()) as PlusRow[])[0] ?? null
}
export async function writeRow(key: string, row: Partial<PlusRow> & { user_id: string }): Promise<void> {
  const r = await fetch(`${SB}/rest/v1/plus`, { method: 'POST', headers: { ...sbHeaders(key), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }) })
  if (!r.ok) throw new Error(`base ${r.status}`)
}

export interface StripeSub {
  id: string; status: string; cancel_at_period_end?: boolean; cancel_at?: number | null; current_period_end?: number; metadata?: Record<string, string>
  items: { data: { current_period_end?: number; price?: { recurring?: { interval?: string } } }[] }
}
const DAY = 86_400_000
/** Ce que vaut une liste d'abonnements Stripe : le plus loin payé gagne. Un paiement en retard garde 3 jours. */
export function sumUp(subs: StripeSub[], now = Date.now()): Pick<PlusRow, 'until' | 'cancel' | 'period'> {
  let best: { t: number; cancel: boolean; period: Period } | null = null
  for (const s of subs) {
    const it = s.items.data[0], end = ((it?.current_period_end ?? s.current_period_end) ?? 0) * 1000
    const t = s.status === 'active' || s.status === 'trialing' ? end : s.status === 'past_due' ? Math.min(end, now + 3 * DAY) : 0
    if (t > now && (!best || t > best.t)) best = { t, cancel: !!s.cancel_at_period_end || !!s.cancel_at, period: it?.price?.recurring?.interval === 'year' ? 'year' : 'month' }
  }
  return best ? { until: new Date(best.t).toISOString(), cancel: best.cancel, period: best.period } : { until: null, cancel: false, period: null }
}
export const subsOf = async (customer: string) => (await stripe<{ data: StripeSub[] }>(`subscriptions?customer=${encodeURIComponent(customer)}&status=all&limit=20`)).data

/** Redemande à Stripe et garde la réponse en base */
export async function refresh(key: string, row: PlusRow): Promise<PlusRow> {
  if (!row.customer) return row
  const next = { ...row, ...sumUp(await subsOf(row.customer)) }
  await writeRow(key, next)
  return next
}
export const alive = (row: PlusRow | null | undefined, now = Date.now()) => !!row?.until && Date.parse(row.until) > now
export const stateOf = (row: PlusRow | null | undefined): PlusState | null => (alive(row) ? { until: row!.until!, cancel: row!.cancel, period: row!.period ?? 'month' } : null)

/** Abonné en ce moment ? Si la date payée vient de passer, on demande à Stripe si le mois suivant est payé. */
export async function hasPlus(key: string, user: string): Promise<boolean> {
  const row = await readRow(key, user)
  if (alive(row)) return true
  if (!row?.until || !row.customer || !stripeKey()) return false
  return alive(await refresh(key, row).catch(() => row))
}
