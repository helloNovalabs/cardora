import { GAMES } from './games'
import type { SealedKind } from './store'

/**
 * Les liens de partage (vitrine, échange) : les cartes sont écrites dans le lien lui-même, après le #.
 * Rien n'est gardé sur un serveur, et la personne qui le reçoit n'a pas besoin de compte.
 * Ce qui arrive d'un lien n'est jamais cru sur parole : tout est vérifié et raccourci ici.
 */
export interface LinkCard { game: string; set: string; id: string; qty: number; price?: number; tag?: string }
export interface LinkSealed { game: string; name: string; kind: SealedKind; qty: number; price?: number }
export type LinkItem = LinkCard | LinkSealed
export interface TradeLink { give: LinkItem[]; get: LinkItem[]; cash: number }
export interface ShowLink { title: string; prices: boolean; cards: LinkCard[] }

export const isSealed = (x: LinkItem): x is LinkSealed => 'kind' in x
const KINDS: SealedKind[] = ['booster', 'display', 'etb', 'coffret', 'tin', 'deck']
const MAX = 30

const enc = (v: unknown) => {
  let bin = ''
  for (const b of new TextEncoder().encode(JSON.stringify(v))) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const dec = (s: string): unknown => {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))))
  } catch { return null }
}

const text = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : '')
const id = (v: unknown) => { const s = text(v, 80); return s && !s.includes('..') && !/[?#\\]/.test(s) ? s : '' }
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1e7 ? Math.round(v * 100) / 100 : undefined)
const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? Math.min(99, Math.max(1, v)) : 1)
const known = (g: unknown) => GAMES.some(x => x.id === g)

const packItem = (x: LinkItem) => isSealed(x)
  ? [1, x.game, x.name, KINDS.indexOf(x.kind), x.qty, x.price ?? null]
  : [0, x.game, x.set, x.id, x.qty, x.price ?? null, x.tag ?? null]

function readItem(v: unknown): LinkItem | null {
  if (!Array.isArray(v) || !known(v[1])) return null
  const game = v[1] as string
  if (v[0] === 1) {
    const name = text(v[2], 80), kind = KINDS[v[3] as number]
    return name && kind ? { game, name, kind, qty: count(v[4]), price: num(v[5]) } : null
  }
  const set = id(v[2]), card = id(v[3])
  return set && card ? { game, set, id: card, qty: count(v[4]), price: num(v[5]), tag: text(v[6], 12) || undefined } : null
}
const readList = (v: unknown) => (Array.isArray(v) ? v.slice(0, MAX).map(readItem).filter((x): x is LinkItem => !!x) : [])

export const packTrade = (t: TradeLink) => '#e=' + enc([t.give.slice(0, MAX).map(packItem), t.get.slice(0, MAX).map(packItem), Math.round(t.cash * 100) / 100])

/** L'échange vu par celui qui reçoit le lien : ce que l'autre donne, il le reçoit. */
export function readTrade(hash: string): TradeLink | null {
  if (!hash.startsWith('#e=')) return null
  const v = dec(hash.slice(3))
  if (!Array.isArray(v)) return null
  const give = readList(v[1]), get = readList(v[0])
  if (!give.length && !get.length) return null
  const cash = typeof v[2] === 'number' && Number.isFinite(v[2]) && Math.abs(v[2]) <= 1e6 ? -v[2] : 0
  return { give, get, cash: cash || 0 }
}

export const packShow = (s: ShowLink) => '#v=' + enc([s.title, s.prices ? 1 : 0, s.cards.slice(0, 9).map(packItem)])
export function readShow(hash: string): ShowLink | null {
  if (!hash.startsWith('#v=')) return null
  const v = dec(hash.slice(3))
  if (!Array.isArray(v)) return null
  const cards = readList(v[2]).filter((x): x is LinkCard => !isSealed(x)).slice(0, 9)
  return cards.length ? { title: text(v[0], 40), prices: v[1] === 1, cards } : null
}

/** Partage par le téléphone, sinon copie. true : le lien a été copié (à dire à la personne). */
export async function shareUrl(title: string, message: string, url: string): Promise<boolean> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, text: message, url }) } catch { /* partage annulé */ }
    return false
  }
  await navigator.clipboard.writeText(url)
  return true
}
