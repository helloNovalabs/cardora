import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { stripeKey, sumUp, tierOf, type StripeSub } from '../api/_plus'
import { GET, POST } from '../api/abonnement'

const NOW = Date.now(), sec = (d: number) => Math.floor((NOW + d * 86_400_000) / 1000)
const sub = (status: string, d: number, o: Partial<StripeSub> = {}): StripeSub => ({ id: 'sub_1', status, items: { data: [{ current_period_end: sec(d), price: { recurring: { interval: 'month' } } }] }, ...o })

describe('ce que vaut un abonnement', () => {
  it('payé, résilié, en retard, fini', () => {
    expect(sumUp([sub('active', 20)], NOW)).toMatchObject({ cancel: false, period: 'month', until: new Date(sec(20) * 1000).toISOString() })
    expect(sumUp([sub('active', 20, { cancel_at_period_end: true })], NOW).cancel).toBe(true)
    expect(Date.parse(sumUp([sub('past_due', 25)], NOW).until!)).toBe(NOW + 3 * 86_400_000)
    for (const s of ['canceled', 'incomplete', 'incomplete_expired', 'unpaid', 'paused']) expect(sumUp([sub(s, 20)], NOW).until).toBeNull()
    expect(sumUp([sub('active', -1)], NOW).until).toBeNull()
  })
  it('refuse les vrais paiements sans SIRET, accepte les essais', () => {
    expect(stripeKey({}, '')).toBeNull()
    expect(stripeKey({ STRIPE_SECRET_KEY: 'sk_test_x' }, '')).toBe('sk_test_x')
    expect(stripeKey({ STRIPE_SECRET_KEY: 'sk_live_x' }, '')).toBeNull()
    expect(stripeKey({ STRIPE_SECRET_KEY: 'sk_live_x' }, '123')).toBe('sk_live_x')
    expect(stripeKey({ STRIPE_SECRET_KEY: 'pk_test_x' }, '')).toBeNull()
  })
})

/** Un faux Stripe et une fausse base */
let row: Record<string, unknown> | null, subs: StripeSub[], calls: { m: string; u: string; b: string }[], table: boolean
beforeEach(() => {
  row = null; subs = []; calls = []; table = true
  vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_x'); vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_x')
  vi.stubGlobal('fetch', async (u: string, o: RequestInit = {}) => {
    const m = o.method ?? 'GET'; calls.push({ m, u, b: String(o.body ?? '') })
    if (u.includes('/auth/v1/user')) return Response.json({ id: 'u1', email: 'essai@exemple.fr' })
    if (u.includes('/rest/v1/plus')) {
      if (!table) return Response.json({}, { status: 404 })
      if (m === 'POST') { row = { ...(row ?? { customer: null, until: null, cancel: false, period: null }), ...JSON.parse(String(o.body)) }; return new Response(null, { status: 201 }) }
      return Response.json(row ? [row] : [])
    }
    if (u.endsWith('/customers')) return Response.json({ id: 'cus_1' })
    if (u.includes('/subscriptions?')) return Response.json({ data: subs })
    if (m === 'DELETE') { subs = subs.map(s => ({ ...s, status: 'canceled' })); return Response.json({ id: 'sub_1' }) }
    if (u.includes('checkout/sessions?')) return Response.json({ data: [{ id: 'cs_old' }] })
    if (u.endsWith('checkout/sessions')) return Response.json({ url: 'https://checkout.stripe.com/x' })
    if (u.includes('configurations?')) return Response.json({ data: [] })
    if (u.endsWith('configurations')) return Response.json({ id: 'bpc_1' })
    if (u.includes('billing_portal/sessions')) return Response.json({ url: 'https://billing.stripe.com/x' })
    return Response.json({})
  })
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
const req = (body?: unknown, auth = true) => new Request('https://cardora-ecru.vercel.app/api/abonnement', { method: body ? 'POST' : 'GET', headers: auth ? { Authorization: 'Bearer j' } : {}, body: body ? JSON.stringify(body) : undefined })

describe('payer, gérer, arrêter', () => {
  it('reste fermé sans clé Stripe ou sans table', async () => {
    table = false
    expect(await (await GET(req())).json()).toEqual({ open: false, plus: null })
    expect((await POST(req({ action: 'payer', tier: 'plus' }))).status).toBe(503)
    vi.stubEnv('STRIPE_SECRET_KEY', '')
    expect(await (await GET(req())).json()).toEqual({ open: false, plus: null })
  })
  it('ouvre le paiement au bon prix, dans la bonne monnaie', async () => {
    expect(await (await POST(req({ action: 'payer', tier: 'ultra' }))).json()).toEqual({ url: 'https://checkout.stripe.com/x' })
    const p = new URLSearchParams(calls.find(c => c.u.endsWith('checkout/sessions'))!.b)
    expect(p.get('line_items[0][price_data][unit_amount]')).toBe('799')
    expect(p.get('line_items[0][price_data][currency]')).toBe('eur')
    expect(p.get('line_items[0][price_data][recurring][interval]')).toBe('month')
    expect(p.get('subscription_data[metadata][tier]')).toBe('ultra')
    expect(p.get('success_url')).toBe('https://cardora-ecru.vercel.app/formules?merci=1')
    expect(row).toMatchObject({ user_id: 'u1', customer: 'cus_1' })
  })
  it('ne fait jamais payer deux fois', async () => {
    row = { user_id: 'u1', customer: 'cus_1', until: null, cancel: false, period: null }; subs = [sub('active', 20)]
    expect((await POST(req({ action: 'payer', tier: 'ultra' }))).status).toBe(409)
    subs = []
    await POST(req({ action: 'payer', tier: 'plus' }))
    expect(calls.some(c => c.u.endsWith('cs_old/expire'))).toBe(true)
  })
  it('montre l’abonnement après le paiement, puis l’arrête', async () => {
    row = { user_id: 'u1', customer: 'cus_1', until: null, cancel: false, period: null }; subs = [sub('active', 20)]
    expect((await (await GET(req())).json()).plus).toMatchObject({ cancel: false, period: 'month' })
    expect((await (await POST(req({ action: 'gerer' }))).json()).url).toMatch(/^https:\/\/billing/)
    expect(await (await POST(req({ action: 'arreter' }))).json()).toEqual({ ok: true })
    expect(calls.some(c => c.m === 'DELETE')).toBe(true)
    expect((await (await GET(req())).json()).plus).toBeNull()
  })
  it('Ultra passe avant Plus, et le prix suffit à le reconnaître', () => {
    const ultra = sub('active', 5); ultra.items.data[0].price!.unit_amount = 799
    expect(sumUp([sub('active', 20), ultra], NOW).tier).toBe('ultra')
    expect(sumUp([sub('active', 20)], NOW).tier).toBe('plus')
  })
  it('passe de Plus à Ultra : la différence est payée tout de suite, et refusé sans abonnement', async () => {
    expect((await POST(req({ action: 'ultra' }))).status).toBe(400)
    row = { user_id: 'u1', customer: 'cus_1', until: null, cancel: false, period: null }; const s = sub('active', 20); s.items.data[0].id = 'si_1'; subs = [s]
    expect(await (await POST(req({ action: 'ultra' }))).json()).toEqual({ ok: true })
    const p = new URLSearchParams(calls.find(c => c.m === 'POST' && c.u.endsWith('subscriptions/sub_1'))!.b)
    expect([p.get('items[0][id]'), p.get('items[0][price_data][unit_amount]'), p.get('proration_behavior'), p.get('metadata[tier]')]).toEqual(['si_1', '799', 'always_invoice', 'ultra'])
  })
  it('dit la formule au serveur', async () => {
    expect(await tierOf('k', 'u1')).toBe('free')
    row = { user_id: 'u1', customer: null, until: new Date(NOW + 1e8).toISOString(), cancel: false, period: 'month', tier: 'ultra' }
    expect(await tierOf('k', 'u1')).toBe('ultra')
    table = false; expect(await tierOf('k', 'u1')).toBeUndefined()
  })
  it('demande un compte, et laisse supprimer un compte jamais abonné', async () => {
    expect((await POST(req({ action: 'payer', tier: 'plus' }, false))).status).toBe(401)
    expect(await (await POST(req({ action: 'arreter' }))).json()).toEqual({ ok: true })
    table = false; vi.stubEnv('STRIPE_SECRET_KEY', '')
    expect(await (await POST(req({ action: 'arreter' }))).json()).toEqual({ ok: true })
  })
})
