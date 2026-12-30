/** Ce qu'on garde d'une panne, et rien d'autre. Le même nettoyage sert sur l'appareil (panne.ts) et sur le serveur (api/panne.ts).
 *  Jamais d'identité, d'e-mail, de carte possédée, de recherche ni d'adresse IP. */
export type Panne = { message: string; at: string; page: string; device: string; lang: string; build: string }

const cut = (v: unknown, n: number) => (typeof v === 'string' ? v : '').slice(0, n)

/** Le message de l'erreur, sans ce qui pourrait venir de la personne : textes cités, e-mails, adresses, identifiants, longs nombres. */
export function cleanMessage(v: unknown): string {
  return cut(v, 2000)
    .replace(/["“«`][\s\S]*/, '…') // un texte cité peut en contenir d'autres : on coupe tout ce qui suit
    .replace(/\b(?:https?|blob|data|capacitor):\S+/gi, '(adresse)')
    .replace(/\S+@\S+/g, '(e-mail)')
    .replace(/[\w-]{24,}(?:\.[\w-]+)*/g, '(code)')
    .replace(/\d{5,}/g, '(nombre)')
    .replace(/\s+/g, ' ').trim().slice(0, 200)
}

/** Où ça casse dans le code : « CardPage-x1.js:2:4510 », jamais l'adresse de la page. */
export function cleanStack(v: unknown): string {
  return [...cut(v, 8000).matchAll(/([\w.-]{1,60}\.(?:js|mjs|tsx?))(?:\?[^\s:)]*)?:(\d{1,7}):(\d{1,7})/g)].slice(0, 6).map(m => `${m[1]}:${m[2]}:${m[3]}`).join(' < ')
}

/** Les seules adresses gardées en entier : la partie du site. Le reste (ami, groupe, carte, recherche) est coupé. */
const PAGES = ['ajouter', 'amis', 'boutique', 'carte', 'classeurs', 'collection', 'compte', 'confidentialite', 'decouvrir', 'echange', 'envies', 'formules', 'investir', 'jeux', 'nouveautes', 'sorties', 'stats', 'vitrine']
export function cleanPage(v: unknown): string {
  const [first, ...rest] = cut(v, 500).split(/[?#]/)[0].split('/').filter(Boolean)
  if (!first) return '/'
  if (!PAGES.includes(first)) return '/autre'
  return `/${first}${rest.length ? '/…' : ''}`
}

/** « iPhone, Safari » : le genre d'appareil, sans version ni modèle. */
export function cleanDevice(ua: unknown): string {
  const s = cut(ua, 500)
  const os = /iPhone|iPad/.test(s) ? 'iPhone' : /Android/.test(s) ? 'Android' : /Macintosh/.test(s) ? 'Mac' : /Windows/.test(s) ? 'Windows' : 'Autre'
  const nav = /Edg/.test(s) ? 'Edge' : /Firefox|FxiOS/.test(s) ? 'Firefox' : /SamsungBrowser/.test(s) ? 'Samsung' : /Chrome|CriOS/.test(s) ? 'Chrome' : /Safari|AppleWebKit/.test(s) ? 'Safari' : 'Autre'
  return `${os}, ${nav}`
}

/** Relit tout ce qui arrive au serveur : une demande inventée ne peut rien glisser d'autre. */
export function cleanPanne(v: unknown): Panne | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const message = cleanMessage(o.message)
  if (!message) return null
  return {
    message, at: cleanStack(o.at), page: cleanPage(o.page),
    device: /^(iPhone|Android|Mac|Windows|Autre), (Edge|Firefox|Samsung|Chrome|Safari|Autre)$/.test(String(o.device)) ? String(o.device) : 'Autre, Autre',
    lang: ['fr', 'en', 'es'].includes(String(o.lang)) ? String(o.lang) : 'fr',
    build: /^[0-9a-f]{7}$/.test(String(o.build)) ? String(o.build) : '',
  }
}
