/** Relais vers TCGCSV (extensions, produits et prix de TCGplayer) : /tcg/… arrive ici (voir vercel.json).
 *  TCGCSV refuse les navigateurs (401) et demande aux applis de donner leur nom : une simple redirection ne suffit pas. */
export const maxDuration = 30

const NAME = 'Cardora/1.0'
const OK = 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400'

/** Seulement les trois sortes de fichiers dont l'appli a besoin. */
export function tcgPath(url: string): string | null {
  const u = new URL(url, 'https://x')
  const p = (u.searchParams.get('p') ?? u.pathname.replace(/^\/tcg\//, '')).replace(/^\/|\/$/g, '')
  return /^\d{1,4}\/(groups|\d{1,7}\/(products|prices))$/.test(p) ? p : null
}

const no = (status: number) => new Response('{"results":[]}', { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

export async function GET(req: Request): Promise<Response> {
  const p = tcgPath(req.url)
  if (!p) return no(404)
  try {
    const r = await fetch(`https://tcgcsv.com/tcgplayer/${p}`, { headers: { 'User-Agent': NAME, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) })
    if (!r.ok) return no(r.status === 404 || r.status === 403 ? 404 : 502)
    return new Response(r.body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': OK } })
  } catch { return no(502) }
}
