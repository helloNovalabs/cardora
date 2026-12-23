import { useSyncExternalStore } from 'react'
// Supabase est chargé à part, après l'affichage de la page (il pèse lourd).
const sb = () => import('./supabase').then(m => m.supabase)
import { getState, replaceState, setOnLocalChange, type State } from './store'
import { mergeStates } from './merge'

export type SyncStatus = 'off' | 'sync' | 'ok' | 'error'
/** Ce que la personne dit d'elle à l'inscription (gardé dans son compte Supabase, « user_metadata »). */
export interface Profile { first?: string; last?: string; pseudo?: string; country?: string
  /** Les jeux qu'elle collectionne (demandé juste après l'inscription). Absent = pas encore demandé ; [] = passé. */
  games?: string[]
  /** La carte de sa collection choisie comme photo de profil (sa clé). */
  face?: string }
interface Account { email: string | null; status: SyncStatus; savedAt: number | null; profile: Profile; since: string | null }

let account: Account = { email: null, status: 'off', savedAt: null, profile: {}, since: null }
let userId: string | null = null
let timer: number | undefined
const subs = new Set<() => void>()
const set = (a: Partial<Account>) => { account = { ...account, ...a }; subs.forEach(f => f()) }

export const getAccount = () => account
export const onAccount = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useAccount = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => account)

async function push() {
  if (!userId) return
  set({ status: 'sync' })
  const { error } = await (await sb()).from('collections').upsert({ user_id: userId, data: getState(), updated_at: new Date().toISOString() })
  set(error ? { status: 'error' } : { status: 'ok', savedAt: Date.now() })
}

/** Enregistre dans le compte un peu plus tard (regroupe plusieurs clics d'affilée). */
function pushSoon() {
  window.clearTimeout(timer)
  timer = window.setTimeout(push, 800)
}

/** À la connexion : on réunit la collection de l'appareil et celle du compte, puis on enregistre. */
async function pull() {
  if (!userId) return
  set({ status: 'sync' })
  const { data, error } = await (await sb()).from('collections').select('data').eq('user_id', userId).maybeSingle()
  if (error) { set({ status: 'error' }); return }
  const cloud = (data?.data as State | undefined) ?? { owned: {}, followed: [] }
  replaceState(mergeStates(getState(), cloud))
  await push()
}

let started = false
export function startSync() {
  if (started) return
  started = true
  setOnLocalChange(() => { if (userId) pushSoon() })
  sb().then(supabase => supabase.auth.onAuthStateChange((_e, session) => {
    const id = session?.user.id ?? null
    if (id === userId) return
    userId = id
    const meta = (session?.user.user_metadata ?? {}) as Profile
    set({ email: session?.user.email ?? null, status: id ? 'sync' : 'off', since: session?.user.created_at ?? null,
      profile: { first: meta.first, last: meta.last, pseudo: meta.pseudo, country: meta.country, games: Array.isArray(meta.games) ? meta.games : undefined, face: typeof meta.face === 'string' ? meta.face : undefined } })
    // on sort du rappel avant d'appeler la base (recommandé par Supabase)
    if (id) window.setTimeout(pull, 0)
  })).catch(() => {})
  // Rattrape un enregistrement raté quand on revient sur l'appli
  window.addEventListener('focus', () => { if (userId && account.status === 'error') push() })
}

/** Nettoie ce qui est tapé (espaces en trop, longueur raisonnable). */
export const cleanProfile = (p: Profile): Profile => {
  const c = (v?: string, n = 40) => v?.replace(/\s+/g, ' ').trim().slice(0, n) || undefined
  return { first: c(p.first), last: c(p.last), pseudo: c(p.pseudo?.replace(/^@/, ''), 30), country: c(p.country, 2),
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
  const profile = { ...cleanProfile(p), ...(account.profile.games ? { games: account.profile.games } : {}), face: account.profile.face }
  // null efface un champ vidé (undefined serait ignoré par Supabase)
  const { error } = await (await sb()).auth.updateUser({ data: { first: profile.first ?? null, last: profile.last ?? null, pseudo: profile.pseudo ?? null, country: profile.country ?? null } })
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
  window.clearTimeout(timer)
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
