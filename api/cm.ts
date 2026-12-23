import { cmPrices } from './_cm.js'

/** /api/cm?g=onepiece : le prix européen du jour de chaque carte reliée à Cardmarket (voir src/lib/euPrices.ts). */
export const maxDuration = 30

export async function GET(req: Request): Promise<Response> {
  const t = await cmPrices(new URL(req.url, 'https://x').searchParams.get('g') ?? '')
  return t ? Response.json(t, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=10800, stale-while-revalidate=86400' } })
    : Response.json({}, { status: 404, headers: { 'Cache-Control': 'no-store' } })
}
