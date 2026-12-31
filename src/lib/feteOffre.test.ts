import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { OFFER } from './fete'

// Chargé par son nom : le code du serveur a ses propres types
const api = '../../api/abonnement'
const { POST } = (await import(/* @vite-ignore */ api)) as { POST: (r: Request) => Promise<Response> }

/** Un faux Stripe et un faux compte : on regarde seulement ce que le serveur demande. */
let sent: { url: string; body: string }[], offer: unknown, old: object[]
beforeEach(() => {
  sent = []; offer = undefined; old = []
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_faux'); vi.stubEnv('SUPABASE_SECRET_KEY', 'faux')
  vi.stubGlobal('fetch', async (u: string, o?: { body?: unknown }) => {
    sent.push({ url: u, body: String(o?.body ?? '') })
    if (u.includes('/auth/v1/user')) return Response.json({ id: 'u1', email: 'a@b.fr', user_metadata: { offer } })
    if (u.includes('/rest/v1/plus')) return Response.json([])
    if (u.includes('/v1/customers')) return Response.json({ id: 'cus_1' })
    if (u.includes('/v1/subscriptions')) return Response.json({ data: old })
    if (u.includes('/v1/coupons')) return Response.json({ id: 'co_1' })
    return Response.json({ url: 'https://stripe/ok' })
  })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })
const pay = (tier: string) => POST(new Request('https://c.test/api/abonnement', { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify({ action: 'payer', tier }) }))
const find = (s: string) => sent.find(x => x.url.includes(s))?.body

it('offre gardée : 2 € de moins sur le premier mois de Pro, une seule fois', async () => {
  offer = OFFER
  expect((await pay('plus')).status).toBe(200)
  expect(find('/coupons')).toContain('amount_off=200'); expect(find('/coupons')).toContain('duration=once')
  expect(decodeURIComponent(find('/checkout/sessions')!)).toContain('discounts[0][coupon]=co_1')
})
it('pas d’offre, ou déjà abonné avant : plein tarif', async () => {
  await pay('ultra'); expect(find('/coupons')).toBeUndefined()
  offer = OFFER; old = [{ id: 's', status: 'canceled', items: { data: [] } }]
  await pay('ultra'); expect(find('/coupons')).toBeUndefined()
  expect(decodeURIComponent(find('/checkout/sessions')!)).not.toContain('discounts')
})
