/**
 * Cardora : garde une trace des pannes de l'appli, pour pouvoir les réparer.
 * POST /api/panne  { message, at, page, device, lang, build } (voir src/lib/panneClean.ts)
 * Tout est nettoyé une deuxième fois ici. Ni compte, ni adresse IP, ni contenu : seulement où le code a cassé.
 * Rangé dans la table pannes (supabase/015_pannes.sql), effacé au bout de 90 jours.
 * Réglage Vercel : SUPABASE_SECRET_KEY. Sans la table, la panne est seulement écrite dans le journal de Vercel.
 */
import { cleanPanne } from '../src/lib/panneClean.js'

export const maxDuration = 10
const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'
const done = (status = 204) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(req: Request): Promise<Response> {
  const from = req.headers.get('origin')
  if (!from || !URL.canParse(from) || new URL(from).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host)) return done(403)
  if (Number(req.headers.get('content-length') ?? 0) > 4000) return done(413)
  const raw = await req.text().catch(() => '')
  if (raw.length > 4000) return done(413)
  let body: unknown
  try { body = JSON.parse(raw) } catch { return done(400) }
  const p = cleanPanne(body)
  if (!p) return done(400)
  const key = process.env.SUPABASE_SECRET_KEY
  if (key) {
    const h: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
    if (key.startsWith('eyJ')) h.Authorization = `Bearer ${key}`
    const r = await fetch(`${SB}/rest/v1/rpc/note_panne`, { method: 'POST', headers: h, signal: AbortSignal.timeout(6000), body: JSON.stringify({ p_message: p.message, p_at: p.at, p_page: p.page, p_device: p.device, p_lang: p.lang, p_build: p.build }) }).catch(() => null)
    if (r?.ok) return done()
  }
  console.error('Cardora panne', JSON.stringify(p))
  return done()
}
