import { afterEach, expect, it, vi } from 'vitest'
import { sendSignals } from '../../api/_signal'

const env = { SUPABASE_SECRET_KEY: 'sb_secret_x', BREVO_API_KEY: 'x', ALERT_FROM: 'a@b.fr' }
/** Une fausse base (alert_sent garde ce qui est déjà parti) et un faux Brevo. */
function fake(mailOk = true) {
  const sent = new Set<string>(), mails: { to: { email: string }[]; subject: string; htmlContent: string }[] = [], box = { mailOk }
  vi.stubGlobal('fetch', async (u: string, i?: RequestInit) => {
    const body = i?.body ? JSON.parse(String(i.body)) : null, json = (x: unknown) => new Response(JSON.stringify(x))
    if (u.includes('brevo')) { if (box.mailOk) mails.push(body); return new Response('{}', { status: box.mailOk ? 201 : 500 }) }
    if (u.includes('message_reports')) return json([{ message: 7, by_user: 'u1', sender: 'u2', body: '<b>méchant</b>', created_at: '2026-12-30T10:00:00Z' }])
    if (u.includes('/blocks')) return json([{ user_id: 'u1', other: 'u3', created_at: '2026-12-30T11:00:00Z' }])
    if (u.includes('/people')) return json([{ user_id: 'u1', pseudo: 'Sam' }, { user_id: 'u2', pseudo: 'Max' }])
    if (i?.method === 'DELETE') { sent.delete(decodeURIComponent(u.split('card_key=eq.')[1])); return new Response(null, { status: 204 }) }
    const fresh = (body as { user_id: string; card_key: string }[]).filter(r => !sent.has(r.card_key))
    fresh.forEach(r => sent.add(r.card_key))
    return json(fresh)
  })
  return { mails, box }
}
afterEach(() => vi.unstubAllGlobals())

it('un seul e-mail pour les nouveaux signalements, puis plus rien', async () => {
  const { mails } = fake()
  expect(await sendSignals(env)).toBe(2)
  expect(await sendSignals(env)).toBe(0)
  expect(mails).toHaveLength(1)
  expect(mails[0].to[0].email).toBe('contact@brilva.fr')
  expect(mails[0].htmlContent).toContain('Max')
  expect(mails[0].htmlContent).toContain('&lt;b&gt;méchant')
})
it('e-mail raté : il repart la fois suivante', async () => {
  const { mails, box } = fake(false)
  expect(await sendSignals(env)).toBeNull()
  box.mailOk = true
  expect(await sendSignals(env)).toBe(2)
  expect(mails).toHaveLength(1)
})
it('sans réglage, ne fait rien', async () => { expect(await sendSignals({})).toBeNull() })
