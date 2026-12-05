/**
 * Cardora : reconnaître une carte ou un objet scellé sur une photo, avec Gemini.
 * POST /api/scan  (en-tête Authorization: Bearer <jeton Supabase>)
 * Corps : { image: base64 JPEG sans préfixe, mode: 'card' | 'sealed', game?: string }
 * Réservé aux comptes, 30 scans par jour et par personne (table scans, SQL 006).
 * Un scan raté (l'IA ne répond pas ou ne lit rien) est rendu : on ne compte que les scans utiles.
 *
 * Réglages Vercel : GEMINI_API_KEY (clé Gemini à part de Luxie), SUPABASE_SECRET_KEY.
 */
export const maxDuration = 20

const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'
const MODEL = 'gemini-3.8-flash'
const PER_DAY = 30
const MAX_IMAGE = 4_000_000

export type ScanKind = 'card' | 'sealed'
export type ProductType = 'booster' | 'display' | 'etb' | 'coffret' | 'tin' | 'deck'
export interface ScanRead {
  kind: ScanKind; game: string; confidence: number
  name?: string; nameEn?: string; number?: string; setName?: string; setCode?: string
  lang?: string; rarity?: string; productType?: ProductType
}
export interface ScanReply { read: ScanRead | null; left: number; error?: 'login' | 'limit' | 'unreadable' | 'source' | 'missing' }

const GAMES = ['pokemon', 'onepiece', 'magic', 'yugioh', 'lorcana']
const TYPES: ProductType[] = ['booster', 'display', 'etb', 'coffret', 'tin', 'deck']

/** Lit la réponse de Gemini (JSON, parfois entouré de texte) et la remet au propre. null si rien d'utile. */
export function parseScan(text: string): ScanRead | null {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  let raw: Record<string, unknown>
  try { raw = JSON.parse(text.slice(a, b + 1)) } catch { return null }
  if (!raw || typeof raw !== 'object') return null
  const kind = raw.kind
  if (kind !== 'card' && kind !== 'sealed') return null
  const str = (k: string) => { const v = raw[k]; return typeof v === 'string' && v.trim() ? v.trim() : undefined }
  const c = Number(raw.confidence)
  const game = str('game')?.toLowerCase()
  const type = str('product_type')?.toLowerCase() as ProductType | undefined
  const out: ScanRead = {
    kind, game: game && GAMES.includes(game) ? game : 'autre',
    name: str('name'), nameEn: str('name_en'), number: str('number'), setName: str('set_name'), setCode: str('set_code'),
    lang: str('lang')?.toLowerCase(), rarity: str('rarity'),
    productType: type && TYPES.includes(type) ? type : undefined,
    confidence: Number.isFinite(c) ? Math.min(1, Math.max(0, c)) : 0,
  }
  if (kind === 'card' && !out.name && !out.number) return null
  if (kind === 'sealed' && !out.setName && !out.productType) return null
  for (const k of Object.keys(out) as (keyof ScanRead)[]) if (out[k] === undefined) delete out[k]
  return out
}

const PROMPT = (mode: ScanKind, game?: string) => `Tu regardes la photo d'${mode === 'card' ? 'une carte à collectionner' : 'un produit scellé de cartes à collectionner (booster, display, coffret…)'}.
${game && game !== 'autre' ? `Le jeu est probablement : ${game}.` : ''}
Réponds uniquement avec un objet JSON, sans texte autour, avec ces champs :
- "kind" : "card" pour une carte seule, "sealed" pour un produit fermé.
- "game" : "pokemon", "onepiece", "magic", "yugioh", "lorcana" ou "autre".
- Pour une carte : "name" (le nom tel qu'il est imprimé), "name_en" (son nom anglais si tu le connais avec certitude), "number" (le numéro imprimé, par exemple "199/165", "OP05-119", "LOB-FR001"), "set_name" (le nom de l'extension), "set_code" (le code ou sigle de l'extension), "lang" (code de la langue de la carte : fr, en, ja, de, es, it, pt, ko, zh), "rarity".
- Pour un produit scellé : "product_type" ("booster" pour un paquet seul, "display" pour une boîte de boosters, "etb" pour un coffret dresseur d'élite, "coffret" pour les autres coffrets, "tin" pour une boîte en métal, "deck" pour un deck), "set_name" (le nom de l'extension tel qu'écrit), "lang".
- "confidence" : un nombre de 0 à 1, ta certitude d'avoir reconnu le bon objet.
Ne devine pas : laisse vide ("") ce que tu ne lis pas. Si la photo ne montre ni carte ni produit, réponds {"kind":"none","confidence":0}.`

export async function POST(req: Request): Promise<Response> {
  const key = process.env.SUPABASE_SECRET_KEY, gem = process.env.GEMINI_API_KEY
  const reply = (r: ScanReply, status = 200) => Response.json(r, { status })
  if (!key || !gem) return reply({ read: null, left: 0, error: 'missing' })

  // La personne doit avoir un compte
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return reply({ read: null, left: 0, error: 'login' }, 401)
  const who = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } }).catch(() => null)
  const user = who?.ok ? ((await who.json()) as { id?: string }) : null
  if (!user?.id) return reply({ read: null, left: 0, error: 'login' }, 401)

  const body = (await req.json().catch(() => null)) as { image?: unknown; mode?: unknown; game?: unknown } | null
  const image = typeof body?.image === 'string' ? body.image : ''
  const mode: ScanKind = body?.mode === 'sealed' ? 'sealed' : 'card'
  const game = typeof body?.game === 'string' ? body.game : undefined
  if (!image || image.length > MAX_IMAGE || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) return reply({ read: null, left: 0, error: 'unreadable' }, 400)

  // Un scan de moins pour aujourd'hui (null : plus aucun)
  const h: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
  if (key.startsWith('eyJ')) h.Authorization = `Bearer ${key}`
  const took = await fetch(`${SB}/rest/v1/rpc/take_scan`, { method: 'POST', headers: h, body: JSON.stringify({ p_user: user.id, p_limit: PER_DAY }) }).catch(() => null)
  if (!took?.ok) { console.log('Cardora scan : compteur indisponible', took?.status); return reply({ read: null, left: 0, error: 'source' }) }
  const left = (await took.json()) as number | null
  if (left == null) return reply({ read: null, left: 0, error: 'limit' }, 429)
  const giveBack = () => fetch(`${SB}/rest/v1/rpc/give_back_scan`, { method: 'POST', headers: h, body: JSON.stringify({ p_user: user.id }) }).catch(() => {})

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gem },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: image } }, { text: PROMPT(mode, game) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    }),
  }).catch(() => null)
  if (!r?.ok) {
    console.log('Cardora scan : Gemini a répondu', r?.status)
    await giveBack()
    return reply({ read: null, left: left + 1, error: 'source' })
  }
  const data = (await r.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? ''
  const read = parseScan(text)
  if (!read) { await giveBack(); return reply({ read: null, left: left + 1, error: 'unreadable' }) }
  return reply({ read, left })
}
