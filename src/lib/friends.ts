import { useEffect, useSyncExternalStore } from 'react'
import { NOBODY, NO_BANDS, newsCount, okPhoto, readBands, readCircle, readFriendCards, readGroup, readGroupCards, type Bands, type Circle, type FriendCards, type GroupCard, type GroupData } from './friendData'
import { getAccount, onAccount } from './sync'

/**
 * Mes amis, leurs demandes et nos échanges (tables de supabase/007_amis.sql, jamais lues directement : seulement par ses fonctions).
 * status : off = pas connecté, load = première lecture, ok, absent = le script n'est pas encore lancé dans la base, error = pas de réseau.
 */
export type FriendStatus = 'off' | 'load' | 'ok' | 'absent' | 'error'
/** hasGroups : la base connaît les groupes (supabase/008_groupes.sql est lancé). */
interface State extends Circle, Bands { status: FriendStatus; seen: Set<string>; hasGroups: boolean }

const PHOTO = 'cardora-photo', SEEN = 'cardora-echanges-vus', INVITE = 'cardora-invitation', DONE = 'cardora-echanges-faits'
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* navigation privée */ } }
const readList = (k: string): string[] => { try { const l = JSON.parse(read(k) ?? '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : [] } catch { return [] } }

let state: State = { ...NOBODY, ...NO_BANDS, hasGroups: false, status: 'off', seen: new Set(readList(SEEN)) }
const subs = new Set<() => void>()
const set = (s: Partial<State>) => { state = { ...state, ...s }; subs.forEach(f => f()) }
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

let email: string | null = null
let turn = 0
let last = 0

async function rpc(name: string, args: Record<string, unknown> = {}): Promise<{ data?: unknown; bad?: 'absent' | 'error' }> {
  try {
    const { data, error } = await (await import('./supabase')).supabase.rpc(name, args)
    if (!error) return { data }
    return { bad: error.code === 'PGRST202' || error.code === '42883' ? 'absent' : 'error' }
  } catch { return { bad: 'error' } }
}

/** Relit tout. Une réponse arrivée après un changement de compte est jetée. */
export async function loadFriends() {
  if (!email) return
  const me = ++turn
  last = Date.now()
  if (state.status === 'off') set({ status: 'load' })
  const [r, b] = await Promise.all([rpc('my_friends'), rpc('my_groups')])
  if (me !== turn) return
  // Sans réseau, on garde ce qui est déjà à l'écran
  if (r.bad) { if (state.status !== 'ok' || r.bad === 'absent') set({ status: r.bad }); return }
  // Les groupes n'ont pas répondu : on garde ceux qu'on a
  const bands: Bands & { hasGroups: boolean } = b.bad === 'error' ? state : b.bad ? { ...NO_BANDS, hasGroups: false } : { ...readBands(b.data), hasGroups: true }
  const c = readCircle(r.data, bands.mates)
  write(PHOTO, c.me?.photo ? JSON.stringify([email, c.me.photo]) : null)
  set({ ...c, groups: bands.groups, invites: bands.invites, mates: bands.mates, hasGroups: bands.hasGroups, status: 'ok' })
}
/** La photo gardée sur l'appareil, pour l'afficher tout de suite (seulement celle de ce compte). */
function savedPhoto(who: string) {
  try { const [e, p] = JSON.parse(read(PHOTO) ?? '[]'); return e === who && okPhoto(p) ? p : null } catch { return null }
}

let started = false
export function startFriends() {
  if (started) return
  started = true
  const check = () => {
    const e = getAccount().email
    if (e === email) return
    turn++
    email = e
    const photo = e ? savedPhoto(e) : null
    if (!e) write(PHOTO, null)
    set({ ...NOBODY, ...NO_BANDS, hasGroups: false, status: e ? 'load' : 'off', me: photo ? { pseudo: null, photo, show: true, code: '' } : null })
    // Après l'affichage de la page
    if (e) window.setTimeout(loadFriends, 600)
  }
  onAccount(check); check()
  window.addEventListener('focus', () => { if (Date.now() - last > 30000) loadFriends() })
}
export const useFriends = () => useSyncExternalStore(sub, () => state)
export const useFriendNews = () => { const s = useFriends(); return newsCount(s, s.seen) + s.invites.length }
/** Un ami, ou quelqu'un d'un de mes groupes. */
export const personOf = (s: Circle & Bands, id: string | null | undefined) => s.friends.find(f => f.id === id) ?? s.mates.find(f => f.id === id)
/** Relit à l'ouverture d'une page (pas plus d'une fois toutes les 5 secondes). */
export function useFreshFriends() {
  const on = useFriends().status !== 'off'
  useEffect(() => { if (on && Date.now() - last > 5000) loadFriends() }, [on])
}

const NET = 'Pas pu enregistrer. Vérifie ta connexion internet et réessaie.'
const SOON = 'Les amis et les photos de profil ouvrent bientôt. Reviens dans quelques jours.'
const oops = (b: 'absent' | 'error') => (b === 'absent' ? SOON : NET)

/** Mon pseudo, ma photo ('' la retire), ce que mes amis voient. Renvoie un message d'erreur ou null. */
export async function savePerson(p: { pseudo?: string; photo?: string; show?: boolean }): Promise<string | null> {
  const r = await rpc('save_person', { p_pseudo: p.pseudo ?? null, p_photo: p.photo ?? null, p_show: p.show ?? null })
  if (r.bad) return oops(r.bad)
  if (r.data === 'pseudo') return 'Un pseudo fait 3 à 20 lettres ou chiffres, sans espace. Les signes _ . et - sont permis.'
  if (r.data === 'pris') return 'Ce pseudo est déjà pris. Essaies-en un autre.'
  if (r.data === 'photo') return 'Cette photo ne passe pas. Essaies-en une autre.'
  await loadFriends()
  return null
}

/** Le pseudo connu de mes amis, demandé à la base si la page vient de s'ouvrir. */
export async function knownPseudo() {
  if (state.status === 'ok') return state.me?.pseudo ?? null
  return readCircle((await rpc('my_friends')).data).me?.pseudo ?? null
}

/** Demande quelqu'un en ami. ok : c'est parti ; sinon le message dit pourquoi. */
export async function askFriend(by: { pseudo: string } | { code: string }): Promise<{ ok: boolean; text: string }> {
  const r = await rpc('ask_friend', 'code' in by ? { p_code: by.code } : { p_pseudo: by.pseudo.trim().replace(/^@/, '') })
  if (r.bad) return { ok: false, text: oops(r.bad) }
  const say: Record<string, [boolean, string]> = {
    envoye: [true, 'Demande envoyée. Il ne reste plus qu’à attendre sa réponse.'],
    amis: [true, 'Vous êtes maintenant amis.'],
    deja: [true, 'Vous êtes déjà amis.'],
    moi: [false, 'C’est toi. Envoie plutôt ce lien à un ami.'],
    introuvable: [false, 'code' in by ? 'Ce lien ne marche pas ou plus. Demande-lui son pseudo.' : 'Personne n’a ce pseudo. Vérifie l’écriture avec ton ami.'],
    pseudo: [false, 'Choisis d’abord ton pseudo.'],
    trop: [false, 'Beaucoup de demandes aujourd’hui. Réessaie demain.'],
  }
  const [ok, text] = say[String(r.data)] ?? [false, NET]
  if (ok) await loadFriends()
  return { ok, text }
}
const act = async (name: string, args: Record<string, unknown>) => { const r = await rpc(name, args); if (r.bad) return { bad: oops(r.bad) }; await loadFriends(); return { data: r.data } }
export const answerFriend = async (id: string, yes: boolean) => (await act('answer_friend', { p_id: id, p_yes: yes })).bad ?? null
export const removeFriend = async (id: string, opts: { block?: boolean; report?: boolean } = {}) => (await act('remove_friend', { p_id: id, p_block: !!(opts.block || opts.report), p_report: !!opts.report })).bad ?? null
export async function sendTrade(id: string, link: string): Promise<string | null> {
  const r = await act('send_trade', { p_id: id, p_link: link })
  if (r.bad) return r.bad
  return r.data === 'envoye' ? null : r.data === 'trop' ? 'Beaucoup d’échanges aujourd’hui. Réessaie demain.' : r.data === 'lien' ? 'Cet échange est trop grand. Retire quelques cartes.' : 'Vous n’êtes plus amis.'
}
export async function answerTrade(id: string, yes: boolean): Promise<string | null> {
  const r = await act('answer_trade', { p_trade: id, p_yes: yes })
  return r.bad ?? (r.data === true ? null : 'Cet échange a changé entre-temps. Regarde le dernier.')
}

/** Les cartes d'un ami. « ferme » : il les garde pour lui (ou vous n'êtes plus amis). */
export async function friendCards(id: string): Promise<FriendCards | 'ferme' | 'error'> {
  const r = await rpc('friend_cards', { p_id: id })
  return r.bad ? 'error' : readFriendCards(r.data) ?? 'ferme'
}

/** Mes groupes. Chaque action renvoie un message d'erreur, ou null. */
export async function newGroup(name: string, ids: string[]): Promise<string | null> {
  const r = await act('new_group', { p_name: name, p_ids: ids })
  return r.bad ?? (r.data === 'ok' ? null : r.data === 'trop' ? 'Tu es déjà dans 20 groupes, c’est le maximum.' : r.data === 'nom' ? 'Le nom du groupe fait 2 à 40 lettres.' : 'Choisis d’abord ton pseudo.')
}
const LATE = 'Ce groupe a changé entre-temps. Recharge la page.'
export async function answerGroup(id: string, yes: boolean): Promise<string | null> {
  const r = await act('answer_group', { p_group: id, p_yes: yes })
  return r.bad ?? (r.data === 'ok' ? null : r.data === 'trop' ? 'Tu es déjà dans 20 groupes, c’est le maximum.' : LATE)
}
export async function inviteGroup(id: string, ids: string[]): Promise<string | null> { const r = await act('invite_group', { p_group: id, p_ids: ids }); return r.bad ?? (r.data === true ? null : LATE) }
export async function editGroup(id: string, o: { name?: string; out?: string; del?: boolean }): Promise<string | null> {
  const r = await act('edit_group', { p_group: id, p_name: o.name ?? null, p_out: o.out ?? null, p_delete: !!o.del })
  return r.bad ?? (r.data === true ? null : LATE)
}
export const leaveGroup = async (id: string) => (await act('leave_group', { p_group: id })).bad ?? null
export const showInGroup = async (id: string, on: boolean) => (await act('show_group', { p_group: id, p_show: on })).bad ?? null
export async function groupPage(id: string): Promise<GroupData | 'error'> { const r = await rpc('group_page', { p_group: id }); return r.bad ? 'error' : readGroup(r.data) ?? 'error' }
export async function findInGroup(id: string, q: string): Promise<GroupCard[] | 'error'> { const r = await rpc('group_find', { p_group: id, p_text: q }); return r.bad ? 'error' : readGroupCards(r.data) }

/** Les réponses à mes échanges que j'ai vues (la pastille s'éteint). */
export function seeTrades() {
  const now = state.trades.filter(t => t.mine && t.status !== 'new' && !state.seen.has(t.id)).map(t => t.id)
  if (!now.length) return
  const seen = new Set([...state.seen, ...now].slice(-200))
  write(SEEN, JSON.stringify([...seen]))
  set({ seen })
}
/** Un échange accepté déjà rangé dans ma collection sur cet appareil : on ne propose plus de le ranger une deuxième fois. */
export const isDone = (id: string) => readList(DONE).includes(id)
export const markDone = (id: string, on: boolean) => write(DONE, JSON.stringify([...readList(DONE).filter(x => x !== id), ...(on ? [id] : [])].slice(-200)))

/** Un lien d'invitation ouvert avant d'avoir un compte : gardé sur l'appareil jusqu'à la connexion. */
export const pendingInvite = () => read(INVITE)
export const keepInvite = (code: string | null) => write(INVITE, code)
