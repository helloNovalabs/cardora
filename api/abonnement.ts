/**
 * Les formules Plus et Ultra : payer, gérer et arrêter son abonnement avec Stripe.
 * GET  /api/abonnement           → { open, plus } : les paiements sont-ils ouverts, et mon abonnement si je suis connecté
 * POST /api/abonnement { action } avec le jeton Supabase :
 *   'payer' + tier ('plus' | 'ultra') → { url } la page de paiement, au mois ;
 *   'ultra' → { ok } passe de Plus à Ultra, la différence des jours restants est payée tout de suite ;
 *   'gerer' → { url } l'espace Stripe : carte, factures, résiliation ;
 *   'arreter' → { ok } arrête tout de suite (avant de supprimer le compte).
 * Réglages Vercel : STRIPE_SECRET_KEY (sk_test_… pour essayer, sk_live_… ensuite), SUPABASE_SECRET_KEY. SQL 011 et 013.
 * Sans clé Stripe, open vaut false et rien n'apparaît dans l'appli.
 */
import { OFFER, OFFER_CUT } from '../src/lib/fete.js'
import { PRICE, TIER_NAME, type Paid } from '../src/lib/plusInfo.js'
import { alive, readRow, refresh, stateOf, stripe, stripeKey, subsOf, tierOfSub, writeRow } from './_plus.js'

export const maxDuration = 30
const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'

async function whoIs(req: Request, key: string): Promise<{ id: string; email?: string; offer?: unknown } | null> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return null
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } }).catch(() => null)
  const u = r?.ok ? ((await r.json()) as { id?: string; email?: string; user_metadata?: { offer?: unknown } }) : null
  return u?.id ? { id: u.id, email: u.email, offer: u.user_metadata?.offer } : null
}
const out = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function GET(req: Request): Promise<Response> {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key || !stripeKey()) return out({ open: false, plus: null })
  const user = await whoIs(req, key)
  if (!user) return out({ open: true, plus: null })
  let row = await readRow(key, user.id)
  // La table n'est pas encore là : on n'ouvre pas les paiements, sinon quelqu'un paierait pour rien
  if (row === undefined) return out({ open: false, plus: null })
  if (row?.customer) row = await refresh(key, row).catch(e => { console.log('Cardora Plus :', (e as Error).message); return row })
  return out({ open: true, plus: stateOf(row) })
}

/** L'espace Stripe a besoin d'un réglage ; on le crée la première fois. */
async function portalConfig(): Promise<string> {
  const have = await stripe<{ data: { id: string; metadata?: Record<string, string> }[] }>('billing_portal/configurations?active=true&limit=20')
  const mine = have.data.find(c => c.metadata?.app === 'cardora')
  if (mine) return mine.id
  return (await stripe<{ id: string }>('billing_portal/configurations', {
    metadata: { app: 'cardora' },
    features: { invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' } },
  })).id
}

export async function POST(req: Request): Promise<Response> {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) return out({ error: 'closed' }, 503)
  const user = await whoIs(req, key)
  if (!user) return out({ error: 'login' }, 401)
  const body = (await req.json().catch(() => null)) as { action?: unknown; tier?: unknown } | null
  const row = await readRow(key, user.id), open = !!process.env.STRIPE_SECRET_KEY
  const site = new URL(req.url).origin
  try {
    if (body?.action === 'arreter') {
      if (!row?.customer) return out({ ok: true })
      if (!open) return out({ error: 'closed' }, 503)
      for (const s of await subsOf(row.customer)) if (!['canceled', 'incomplete_expired'].includes(s.status)) await stripe(`subscriptions/${s.id}`, undefined, 'DELETE')
      await refresh(key, row)
      return out({ ok: true })
    }
    if (body?.action === 'gerer') {
      if (!row?.customer || !open) return out({ error: 'none' }, 400)
      return out({ url: (await stripe<{ url: string }>('billing_portal/sessions', { customer: row.customer, configuration: await portalConfig(), return_url: `${site}/formules`, locale: 'auto' })).url })
    }
    if (body?.action === 'ultra') {
      if (!row?.customer || !stripeKey()) return out({ error: 'none' }, 400)
      const s = (await subsOf(row.customer)).find(x => x.status === 'active' && tierOfSub(x) === 'plus'), item = s?.items.data[0]?.id
      if (!s || !item) return out({ error: 'none' }, 400)
      const product = (await stripe<{ id: string }>('products', { name: 'Cardora Ultra' }, 'POST', `cardora-ultra-${s.id}`)).id
      // Refusé si la carte bancaire refuse : on ne donne pas Ultra sans paiement, et Plus reste tel quel
      await stripe(`subscriptions/${s.id}`, {
        items: { 0: { id: item, price_data: { currency: 'eur', product, unit_amount: PRICE.ultra, recurring: { interval: 'month' } } } },
        metadata: { ...s.metadata, tier: 'ultra' }, proration_behavior: 'always_invoice', payment_behavior: 'error_if_incomplete', cancel_at_period_end: 'false',
      })
      await refresh(key, row)
      return out({ ok: true })
    }
    const tier: Paid | null = body?.tier === 'plus' || body?.tier === 'ultra' ? body.tier : null
    if (body?.action !== 'payer' || !tier) return out({ error: 'bad' }, 400)
    if (!stripeKey() || row === undefined || !user.email) return out({ error: 'closed' }, 503)

    let customer = row?.customer ?? null
    if (customer) {
      // Déjà abonné (même si la base ne le sait pas encore) : jamais deux paiements
      const now = await refresh(key, row!)
      if (alive(now)) return out({ error: 'already' }, 409)
      const pending = await stripe<{ data: { id: string }[] }>(`checkout/sessions?customer=${encodeURIComponent(customer)}&status=open&limit=20`)
      for (const s of pending.data) await stripe(`checkout/sessions/${s.id}/expire`, {})
    } else {
      customer = (await stripe<{ id: string }>('customers', { email: user.email, metadata: { app: 'cardora', user_id: user.id } }, 'POST', `cardora-client-${user.id}`)).id
      await writeRow(key, { user_id: user.id, customer })
    }
    const meta = { app: 'cardora', user_id: user.id, tier }
    // L'offre du Nouvel An gardée dans le compte : premier mois à moitié prix, seulement pour un premier abonnement
    const gift = user.offer === OFFER && !(await subsOf(customer)).length
      ? (await stripe<{ id: string }>('coupons', { name: 'Nouvel An 2027', amount_off: OFFER_CUT[tier], currency: 'eur', duration: 'once', max_redemptions: 1, metadata: { app: 'cardora' } })).id : null
    const s = await stripe<{ url: string }>('checkout/sessions', {
      mode: 'subscription', customer, client_reference_id: user.id, locale: 'auto', metadata: meta, subscription_data: { metadata: meta },
      line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: PRICE[tier], recurring: { interval: 'month' }, product_data: { name: `Cardora ${TIER_NAME[tier]}` } } } },
      ...(gift ? { discounts: { 0: { coupon: gift } } } : {}),
      success_url: `${site}/formules?merci=1`, cancel_url: `${site}/formules`,
    })
    return out({ url: s.url })
  } catch (e) {
    console.log('Cardora Plus :', (e as Error).message)
    return out({ error: 'source' }, 502)
  }
}
