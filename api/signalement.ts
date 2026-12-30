/**
 * Cardora : POST /api/signalement, appelé juste après un signalement (src/lib/signal.ts).
 * Ne reçoit rien et ne répond rien : le serveur regarde lui-même dans la base ce qui est nouveau. Voir _signal.ts.
 */
import { sendSignals } from './_signal.js'

export const maxDuration = 30
export async function POST(req: Request): Promise<Response> {
  const from = req.headers.get('origin')
  const ok = from && URL.canParse(from) && new URL(from).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host)
  if (!ok) return new Response(null, { status: 403 })
  await sendSignals().catch(e => console.error('Cardora signalement :', String(e)))
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}
