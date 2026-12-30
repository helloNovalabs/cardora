import { tellOwner } from './signal'
import { useEffect, useSyncExternalStore } from 'react'
import { isUuid, readCard } from './friendData'
import { getAccount, onAccount } from './sync'
import type { Card } from './types'

/**
 * Mes discussions avec mes amis et mes groupes (supabase/010_messages.sql, jamais lu directement : seulement par ses fonctions).
 * Le temps réel ne porte que « il y a du nouveau ici » ; le texte est toujours relu par la base, qui vérifie qui demande.
 */
export const FACES = { coeur: '❤️', feu: '🔥', rire: '😂', wow: '😮', pouce: '👍' } as const
export type FaceId = keyof typeof FACES
/** Une prochaine sortie envoyée à un ami. */
export interface SharedSet { game: string; id: string; name: string; date: string; pic: string }
export interface Msg { id: number; who: string; mine: boolean; kind: 'text' | 'card' | 'set' | 'call'; body: string; card?: Card; set?: SharedSet; call?: 'missed' | 'done'; secs?: number; at: string; likes: { f: FaceId; mine: boolean }[]; /** Parti de cet appareil, pas encore confirmé */ wait?: boolean; failed?: boolean }
export interface Chat { room: string; group: boolean; fresh: number; last: Msg }
type Obj = Record<string, unknown>
const bag = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {})
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n) : '')

function readSet(v: unknown): SharedSet | undefined {
  const x = bag(v), game = text(x.game, 40), id = text(x.id, 40), name = text(x.name, 120), date = text(x.date, 10), pic = text(x.pic, 200)
  return /^[a-z0-9]+$/.test(game) && /^[\w.-]+$/.test(id) && name && /^\d{4}-\d\d(-\d\d)?$/.test(date) ? { game, id, name, date, pic: /^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+_\w+\.jpg$/.test(pic) ? pic : '' } : undefined
}
/** Rien de ce qui arrive d'un autre appareil n'est cru sur parole. */
export function readMsg(v: unknown): Msg | null {
  const x = bag(v), id = Number(x.id), kind = x.kind, d = bag(x.data)
  if (!Number.isSafeInteger(id) || id < 1 || !isUuid(x.who) || !(kind === 'text' || kind === 'card' || kind === 'set' || kind === 'call')) return null
  const m: Msg = { id, who: x.who, mine: x.mine === true, kind, body: text(x.body, 1000), at: text(x.at, 40), likes: (Array.isArray(x.likes) ? x.likes : []).map(bag).filter(l => typeof l.f === 'string' && Object.hasOwn(FACES, l.f)).map(l => ({ f: l.f as FaceId, mine: l.mine === true })) }
  if (kind === 'card') { const card = readCard(x.data); if (!card) return null; m.card = card }
  if (kind === 'set') { const set = readSet(x.data); if (!set) return null; m.set = set }
  if (kind === 'call') { m.call = d.r === 'done' ? 'done' : 'missed'; m.secs = Math.max(0, Math.min(86400, Math.floor(Number(d.s) || 0))) }
  return m
}
const some = <T,>(l: (T | null)[]) => l.filter((x): x is T => x != null)
export const readChats = (v: unknown): Chat[] => some((Array.isArray(v) ? v : []).map(c => { const x = bag(c), last = readMsg(x.last); return isUuid(x.room) && last ? { room: x.room, group: x.group === true, fresh: Math.max(0, Math.floor(Number(x.new) || 0)), last } : null }))
export const readPage = (v: unknown) => { const x = bag(v); return { list: some((Array.isArray(x.list) ? x.list : []).map(readMsg)), seen: Number(x.seen) || 0 } }

/** status : absent = la base ne connaît pas encore les messages (010 pas lancé). */
interface State { status: 'off' | 'load' | 'ok' | 'absent' | 'error'; chats: Chat[]; live: boolean }
let state: State = { status: 'off', chats: [], live: false }
const subs = new Set<() => void>()
const set = (s: Partial<State>) => { state = { ...state, ...s }; subs.forEach(f => f()) }
export const useChats = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => state)
export const useUnread = () => useChats().chats.reduce((a, c) => a + c.fresh, 0)

export async function rpc(name: string, args: Obj = {}): Promise<{ data?: unknown; bad?: 'absent' | 'error' }> {
  try {
    const { data, error } = await (await import('./supabase')).supabase.rpc(name, args)
    return error ? { bad: error.code === 'PGRST202' || error.code === '42883' ? 'absent' : 'error' } : { data }
  } catch { return { bad: 'error' } }
}

let email: string | null = null, turn = 0
export async function loadChats() {
  if (!email) return
  const me = ++turn, r = await rpc('my_chats')
  if (me !== turn) return
  if (r.bad) { if (state.status !== 'ok' || r.bad === 'absent') set({ status: r.bad }); return }
  set({ status: 'ok', chats: readChats(r.data) })
}

/** Ceux qui veulent savoir qu'une discussion a bougé (la page ouverte), et ceux qui gèrent les appels. */
const roomSubs = new Set<(room: string) => void>()
export const onRoom = (f: (room: string) => void) => { roomSubs.add(f); return () => { roomSubs.delete(f) } }
let onCall: (d: Obj) => void = () => {}
export const setCallHandler = (f: (d: Obj) => void) => { onCall = f }

let stop: (() => void) | null = null
async function listen(who: string) {
  const { supabase } = await import('./supabase')
  const { data } = await supabase.auth.getSession(), id = data.session?.user.id
  if (!id || email !== who) return
  await supabase.realtime.setAuth().catch(() => {})
  const ch = supabase.channel('moi:' + id, { config: { private: true } })
    .on('broadcast', { event: 'message' }, ({ payload }) => { const room = bag(payload).room; loadChats(); if (isUuid(room)) roomSubs.forEach(f => f(room)) })
    .on('broadcast', { event: 'call' }, ({ payload }) => onCall(bag(payload)))
    .subscribe(s => set({ live: s === 'SUBSCRIBED' }))
  stop = () => { supabase.removeChannel(ch) }
}
let started = false
export function startChat() {
  if (started) return
  started = true
  const check = () => {
    const e = getAccount().email
    if (e === email) return
    turn++; stop?.(); stop = null; email = e
    set({ status: e ? 'load' : 'off', chats: [], live: false })
    if (e) window.setTimeout(async () => { await loadChats(); if (state.status === 'ok' && email === e) listen(e).catch(() => {}) }, 900)
  }
  onAccount(check); check()
  window.addEventListener('focus', () => loadChats())
  // Le temps réel est coupé (réseau, veille) : on relit de temps en temps tant que la page est visible
  window.setInterval(() => { if (state.status === 'ok' && !state.live && document.visibilityState === 'visible') loadChats() }, 25000)
}

export const NET = 'Pas pu envoyer. Vérifie ta connexion internet et réessaie.'
export async function chatPage(room: string, group: boolean, before?: number) {
  const r = await rpc('chat_page', { p_room: room, p_group: group, p_before: before ?? null })
  if (r.bad) return r.bad
  if (r.data == null) return 'ferme' as const
  if (!before) set({ chats: state.chats.map(c => (c.room === room ? { ...c, fresh: 0 } : c)) })
  return readPage(r.data)
}
/** Ce qu'on garde d'une carte pour l'envoyer : de quoi la montrer et ouvrir sa page. */
export const lightCard = (c: Card) => ({ key: c.key, game: c.game, id: c.id, setId: c.setId, setName: c.setName, number: c.number, name: c.name, image: c.image, rarity: c.rarity, ...(c.extra ? { extra: c.extra } : {}) })
export async function sendMsg(room: string, group: boolean, m: { body?: string; card?: Card; set?: SharedSet; call?: { r: 'missed' | 'done'; s: number } }): Promise<Msg | string> {
  const kind = m.card ? 'card' : m.set ? 'set' : m.call ? 'call' : 'text'
  const r = await rpc('send_message', { p_room: room, p_group: group, p_body: m.body ?? '', p_kind: kind, p_data: m.card ? lightCard(m.card) : m.set ?? m.call ?? null })
  if (r.bad) return r.bad === 'absent' ? 'Les messages ouvrent bientôt.' : NET
  if (r.data === 'trop') return 'Tu envoies beaucoup de messages. Attends une minute.'
  if (r.data === 'ferme') return group ? 'Tu n’es plus dans ce groupe.' : 'Vous n’êtes plus amis.'
  loadChats()
  if (m.call) roomSubs.forEach(f => f(room))
  return readMsg(r.data) ?? NET
}
const did = async (name: string, args: Obj) => { const r = await rpc(name, args); return r.bad ? NET : r.data === true ? null : NET }
export const likeMsg = (id: number, face: FaceId | null) => did('like_message', { p_id: id, p_face: face })
export const deleteMsg = (id: number) => did('delete_message', { p_id: id })
export const reportMsg = async (id: number) => { const e = await did('report_message', { p_id: id }); if (!e) tellOwner(); return e }

/** Relit la discussion ouverte : tout de suite quand on est prévenu, sinon toutes les 5 secondes si le temps réel est coupé. */
export function useRoomPing(room: string, again: () => void) {
  useEffect(() => {
    const off = onRoom(r => { if (r === room) again() })
    const id = window.setInterval(() => { if (!state.live && document.visibilityState === 'visible') again() }, 5000)
    return () => { off(); window.clearInterval(id) }
  }, [room])
}
