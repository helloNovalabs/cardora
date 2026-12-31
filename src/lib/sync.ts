import { useSyncExternalStore } from 'react'
// Supabase est chargé à part, après l'affichage de la page (il pèse lourd).
const sb = () => import('./supabase').then(m => m.supabase)
import { putSafe } from './cache'
import { getState, isStored, replaceState, setOnLocalChange, type State } from './store'
import { baseOf, mergeSince, sameState, type Base } from './syncMerge'

export type SyncStatus = 'off' | 'sync' | 'ok' | 'error'
/** Ce que la personne dit d'elle à l'inscription (gardé dans son compte Supabase, « user_metadata »). */
export interface Profile { first?: string; last?: string; pseudo?: string; country?: string
  /** Les jeux qu'elle collectionne (demandé juste après l'inscription). Absent = pas encore demandé ; [] = passé. */
  games?: string[]
  /** La carte de sa collection choisie comme photo de profil (sa clé). */
  face?: string
  /** La version des conditions d'utilisation acceptée à l'inscription (lib/terms.ts). */
  terms?: string
  /** L'offre gardée avant l'ouverture des abonnements (lib/fete.ts). */
  offer?: string }
interface Account { email: string | null; status: SyncStatus; savedAt: number | null; profile: Profile; since: string | null }

let account: Account = { email: null, status: 'off', savedAt: null, profile: {}, since: null }
let userId: string | null = null
let timer: number | undefined
const subs = new Set<() => void>()
const set = (a: Partial<Account>) => { account = { ...account, ...a }; subs.forEach(f => f()) }

export const getAccount = () => account
export const onAccount = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useAccount = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => account)

/** Ce que l'appareil et le compte avaient en commun (voir syncMerge.ts), gardé avec le compte auquel il correspond. */
const BASE = 'cardora-sync-base'
let base: Base | null = null
function readBase(id: string): Base | null {
  try { const b = JSON.parse(localStorage.getItem(BASE) ?? 'null'); return b?.id === id ? b.base : null } catch { return null }
}
function keepBase(b: Base | null) {
  base = b
  try {
    // La collection n'a pas pu être écrite sur l'appareil : sans elle, `base` ferait passer des cartes pour supprimées à la prochaine ouverture
    if (!b || !userId || !isStored() || !putSafe(BASE, JSON.stringify({ id: userId, base: b }))) localStorage.removeItem(BASE)
  } catch { /* pas de stockage */ }
}

/** La date d'enregistrement du compte vue en dernier : on n'écrit que si elle n'a pas bougé. undefined : pas encore lu, donc interdit d'écrire. */
let seen: string | null | undefined
let running: Promise<void> | null = null, again = false, retry: number | undefined, fails = 0

/** Lit le compte si besoin, réunit, puis écrit. Jamais d'écriture avant une lecture réussie, ni par-dessus ce qu'un autre appareil vient d'enregistrer. */
async function round(me: string) {
  for (let i = 0; i < 6; i++) {
    if (userId !== me) return
    if (seen === undefined) {
      const { data, error } = await (await sb()).from('collections').select('data,updated_at').eq('user_id', me).maybeSingle()
      if (error) throw error
      if (userId !== me) return
      const cloud = data?.data as State | undefined
      seen = data ? (data.updated_at as string) : null
      if (cloud) {
        const all = { ...cloud, owned: cloud.owned ?? {}, followed: cloud.followed ?? [] }
        const next = mergeSince(getState(), all, base)
        if (!sameState(next, getState())) replaceState(next)
        if (sameState(next, all)) { keepBase(baseOf(next)); return }
      }
    }
    const data = getState(), updated_at = new Date().toISOString()
    const { data: rows, error } = seen === null
      ? await (await sb()).from('collections').insert({ user_id: me, data, updated_at }).select('updated_at')
      : await (await sb()).from('collections').update({ data, updated_at }).eq('user_id', me).eq('updated_at', seen).select('updated_at')
    if (error && error.code !== '23505') throw error
    if (userId !== me) return
    // Un autre appareil a enregistré entre-temps : on relit, on réunit, on recommence
    if (error || !rows?.length) { seen = undefined; continue }
    seen = rows[0].updated_at as string
    keepBase(baseOf(data))
    return
  }
  throw new Error('trop de changements en même temps')
}
function sync(): Promise<void> {
  if (!userId) return Promise.resolve()
  if (running) { again = true; return running }
  window.clearTimeout(timer); timer = undefined
  window.clearTimeout(retry)
  const me = userId
  set({ status: 'sync' })
  running = round(me).then(() => { if (userId === me) { fails = 0; set({ status: 'ok', savedAt: Date.now() }) } }, () => {
    if (userId !== me) return
    seen = undefined
    set({ status: 'error' })
    // On réessaie tout seul, de moins en moins souvent
    retry = window.setTimeout(sync, Math.min(5000 * 2 ** fails++, 120_000))
  }).finally(() => {
    running = null
    if (again) { again = false; if (account.status !== 'error') void sync() }
  })
  return running
}

/** Enregistre dans le compte un peu plus tard (regroupe plusieurs clics d'affilée). */
function pushSoon() {
  window.clearTimeout(timer)
  timer = window.setTimeout(sync, 800)
}

let looked = 0
/** De retour sur l'appli : le compte a-t-il changé ailleurs ? */
async function look() {
  if (!userId || document.hidden || running) return
  if (account.status === 'error') { void sync(); return }
  if (Date.now() - looked < 5000) return
  looked = Date.now()
  const me = userId
  const { data, error } = await (await sb()).from('collections').select('updated_at').eq('user_id', me).maybeSingle()
  if (error || userId !== me || running || (data?.updated_at ?? null) === seen) return
  seen = undefined
  void sync()
}

let started = false
export function startSync() {
  if (started) return
  started = true
  setOnLocalChange(() => { if (userId) pushSoon() })
  sb().then(supabase => supabase.auth.onAuthStateChange((_e, session) => {
    const id = session?.user.id ?? null
    if (id === userId) return
    if (userId) keepBase(null) // déconnecté : la prochaine fois on réunira tout, sans rien enlever
    userId = id; seen = undefined; fails = 0
    window.clearTimeout(timer); window.clearTimeout(retry)
    base = id ? readBase(id) : null
    const meta = (session?.user.user_metadata ?? {}) as Profile
    set({ email: session?.user.email ?? null, status: id ? 'sync' : 'off', since: session?.user.created_at ?? null,
      profile: { first: meta.first, last: meta.last, pseudo: meta.pseudo, country: meta.country, games: Array.isArray(meta.games) ? meta.games : undefined, face: typeof meta.face === 'string' ? meta.face : undefined, offer: typeof meta.offer === 'string' ? meta.offer : undefined } })
    // on sort du rappel avant d'appeler la base (recommandé par Supabase)
    if (id) window.setTimeout(() => { if (running) again = true; else void sync() }, 0)
  })).catch(() => {})
  // De retour sur l'appli ou sur le réseau : on rattrape un enregistrement raté et on prend ce qui a changé ailleurs
  window.addEventListener('focus', () => { look().catch(() => {}) })
  window.addEventListener('online', () => { look().catch(() => {}) })
  document.addEventListener('visibilitychange', () => { look().catch(() => {}) })
}

/** Nettoie ce qui est tapé (espaces en trop, longueur raisonnable). */
export const cleanProfile = (p: Profile): Profile => {
  const c = (v?: string, n = 40) => v?.replace(/\s+/g, ' ').trim().slice(0, n) || undefined
  return { first: c(p.first), last: c(p.last), pseudo: c(p.pseudo?.replace(/^@/, ''), 30), country: c(p.country, 2), ...(p.terms ? { terms: c(p.terms, 10) } : {}),
    ...(Array.isArray(p.games) ? { games: [...new Set(p.games.filter(g => typeof g === 'string'))].slice(0, 20) } : {}) }
}

/** Envoie le code. À la création du compte, « profile » (prénom, nom…) est gardé avec le compte. */
export async function sendCode(email: string, profile?: Profile) {
  try {
    const { error } = await (await sb()).auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { emailRedirectTo: location.origin + '/compte', ...(profile ? { data: cleanProfile(profile) } : {}) } })
    return error ? frError(error.message, error.status) : null
  } catch { return frError('network') }
}
export async function verifyCode(email: string, token: string, profile?: Profile) {
  try {
    const { data, error } = await (await sb()).auth.verifyOtp({ email: email.trim().toLowerCase(), token, type: 'email' })
    if (error) return frError(error.message, error.status)
    // Compte déjà existant créé sans ces infos : on les ajoute (sans écraser ce qui est déjà rempli)
    const meta = (data.user?.user_metadata ?? {}) as Profile
    if (profile && !meta.first && !meta.last) await saveProfile({ ...cleanProfile(profile), ...Object.fromEntries(Object.entries(meta).filter(([, v]) => v)) })
    return null
  } catch { return frError('network') }
}
/** Change prénom, nom, pseudo ou pays (et garde les jeux choisis). Renvoie un message d'erreur ou null. */
export async function saveProfile(p: Profile) {
  const profile = { ...cleanProfile(p), ...(account.profile.games ? { games: account.profile.games } : {}), face: account.profile.face, offer: account.profile.offer }
  // null efface un champ vidé (undefined serait ignoré par Supabase)
  const { error } = await (await sb()).auth.updateUser({ data: { first: profile.first ?? null, last: profile.last ?? null, pseudo: profile.pseudo ?? null, country: profile.country ?? null, ...(profile.terms ? { terms: profile.terms } : {}) } })
  if (error) return 'Pas pu enregistrer. Vérifie ta connexion internet et réessaie.'
  set({ profile })
  return null
}
/** Les jeux que la personne collectionne. Renvoie un message d'erreur ou null. */
export async function saveGames(games: string[]) {
  const list = cleanProfile({ games }).games ?? []
  const { error } = await (await sb()).auth.updateUser({ data: { games: list } })
  if (error) return 'Pas pu enregistrer. Vérifie ta connexion internet et réessaie.'
  set({ profile: { ...account.profile, games: list } })
  return null
}
/** La carte montrée comme photo de profil. Renvoie un message d'erreur ou null. */
export async function saveFace(face: string) {
  const { error } = await (await sb()).auth.updateUser({ data: { face: face.slice(0, 120) } })
  if (error) return 'Pas pu enregistrer. Vérifie ta connexion internet et réessaie.'
  set({ profile: { ...account.profile, face } })
  return null
}
/** Garde l'offre du moment dans le compte. Renvoie un message d'erreur ou null. */
export async function saveOffer(offer: string) {
  const { error } = await (await sb()).auth.updateUser({ data: { offer } })
  if (error) return 'Pas pu enregistrer. Vérifie ta connexion internet et réessaie.'
  set({ profile: { ...account.profile, offer } })
  return null
}
/** Ses jeux préférés (vide si pas de compte ou pas choisis). */
export const useFavGames = () => useAccount().profile.games ?? []
/** Supprime le compte et sa collection en ligne (fonction SQL 002). Renvoie un message d'erreur ou null. */
export async function deleteAccount() {
  window.clearTimeout(timer)
  // L'abonnement d'abord : sans compte, on ne pourrait plus l'arrêter
  if (!(await (await import('./plus')).stopPlus())) return 'La suppression n’a pas marché. Vérifie ta connexion internet et réessaie.'
  const { error } = await (await sb()).rpc('delete_my_account')
  if (error) return 'La suppression n’a pas marché. Vérifie ta connexion internet et réessaie.'
  await (await sb()).auth.signOut({ scope: 'local' })
  return null
}
export async function signOut() {
  // Un changement attendait d'être enregistré : on l'envoie d'abord (3 secondes au plus)
  if (timer !== undefined) await Promise.race([sync(), new Promise(ok => window.setTimeout(ok, 3000))])
  await (await sb()).auth.signOut()
}

export function frError(m: string, status?: number) {
  const s = m.toLowerCase()
  if (/after \d+ seconds?/.test(s)) return 'Un code vient déjà de partir. Attends une minute avant d’en redemander un.'
  if (s.includes('rate limit') || status === 429) return 'Trop de codes demandés. Attends quelques minutes puis réessaie, ou utilise le dernier code reçu.'
  if (s.includes('error sending') || s.includes('smtp') || (status ?? 0) >= 500) return 'L’e-mail n’a pas pu partir. Réessaie dans quelques minutes.'
  if (s.includes('expired') || s.includes('invalid') || s.includes('otp')) return 'Ce code ne marche pas ou a expiré. Utilise le dernier code reçu, ou redemande un code.'
  if (s.includes('signup') || s.includes('not allowed')) return 'La création de compte est fermée pour l’instant.'
  if (s.includes('network') || s.includes('fetch') || s.includes('load failed')) return 'Pas de connexion internet. Vérifie ton réseau et réessaie.'
  if (s.includes('valid email') || s.includes('invalid format') || s.includes('email address')) return 'Cette adresse e-mail ne semble pas valide.'
  return 'Ça n’a pas marché. Vérifie ta connexion internet et réessaie.'
}
