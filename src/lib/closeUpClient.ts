import { CH, CW } from './closeUp'
import type { Job } from './closeUpWorker'
import { EYE_W, picturesOf, SURE, twinsOf, type Seen } from './eyeClient'

/** Après l'œil : plusieurs cartes ont le même dessin (réédition, japonaise, anglaise…). On les regarde de près, sans IA :
 *  la langue d'abord, puis le numéro et le code de l'extension en bas de la carte. */
export interface Close {
  /** La part de la carte retrouvée sur la photo : en dessous de ALIGNED, ce n'est sans doute pas cette carte */
  ok: number
  /** La bonne d'abord, puis celles qui restent possibles */
  hits: Seen[]
  /** Une seule va nettement mieux que les autres */
  sure: boolean
  lang?: string
}
export const ALIGNED = 0.3
/** Quand on a cherché la carte partout dans la photo, on en demande un peu plus */
export const ALIGNED_FAR = 0.36
/** L'avance qu'il faut pour trancher */
export const LEAD = 0.06
const WEST = 8, JAPAN = 3, GAP = 0.16

let worker: Worker | null = null, next = 1
const waiting = new Map<number, (v: unknown) => void>(), held = new Set<string>()
type Ask = Job extends infer J ? J extends Job ? Omit<J, 'id'> : never : never
function ask<T>(job: Ask, move: Transferable[] = []): Promise<T> {
  if (!worker) {
    worker = new Worker(new URL('./closeUpWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ id: number; out: unknown }>) => { waiting.get(e.data.id)?.(e.data.out); waiting.delete(e.data.id) }
  }
  const id = next++
  return new Promise(done => { waiting.set(id, v => done(v as T)); worker!.postMessage({ ...job, id }, move) })
}
const pixels = (src: CanvasImageSource, w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h)
  return x.getImageData(0, 0, w, h).data.buffer
}
/** Charge une image du catalogue dans l'atelier ; false si elle n'existe pas ou tarde trop */
async function hold(url: string): Promise<boolean> {
  if (held.has(url)) return true
  try {
    const signal = AbortSignal.timeout(3500)
    // Déjà affichée dans l'appli, l'image gardée par le navigateur n'a pas le droit d'être lue : on la redemande
    const r = await fetch(url, { signal }).catch(() => fetch(url, { signal, cache: 'reload' }))
    if (!r.ok) return false
    const q = await createImageBitmap(await r.blob()), px = pixels(q, CW, CH)
    q.close()
    await ask({ op: 'ref', key: url, px }, [px])
    held.add(url)
    // L'atelier garde les 40 dernières
    for (const k of held) { if (held.size <= 40) break; held.delete(k) }
    return true
  } catch { return false }
}

/** Va chercher à l'avance les images des premières cartes, pendant qu'on en compare d'autres */
export function fetchAhead(seen: Seen[], many: number): void {
  for (const s of seen.slice(0, many)) void picturesOf(s).then(l => Promise.all(l.filter(p => !p.lang || p.lang === 'fr' || p.lang === 'en' || p.lang === 'ja').slice(-1).map(p => hold(p.url)))).catch(() => {})
}

let queue: Promise<unknown> = Promise.resolve()
/** `src` : l'image donnée à l'œil, en grand ; `seen` : ce qu'il y a vu. null : rien à comparer, ou images introuvables.
 *  `deep` : l'œil n'est pas sûr de lui, on essaie de caler plus de cartes (`many`) avant d'abandonner. */
export function lookClose(src: CanvasImageSource, w: number, h: number, seen: Seen[], deep = false, many = 12): Promise<Close | null> {
  const run = queue.then(() => look(src, w, h, seen, deep, many)).catch(() => null)
  queue = run
  return run
}

interface Try { hit: Seen; lang?: string; url: string }
async function look(src: CanvasImageSource, w: number, h: number, seen: Seen[], unsure: boolean, many: number): Promise<Close | null> {
  const top = seen[0], deep = unsure && top?.score < SURE
  if (!top?.at || typeof Worker === 'undefined') return null
  const near = seen.filter(s => top.score - s.score < GAP), east = near.filter(s => s.game === 'pokemonjp').slice(0, WEST), jp = east.slice(0, JAPAN), west = near.filter(s => s.game !== 'pokemonjp').slice(0, !deep ? WEST : many < 12 ? 20 : 2 * WEST)
  // 1 600 px de large suffisent pour lire le bas de la carte
  const k = Math.min(1, 1600 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), px = pixels(src, W, H)
  const triesOf = async (s: Seen) => (await picturesOf(s)).map((p): Try => ({ hit: s, ...p }))
  // `shown` : les cartes dont on a pu voir au moins une image. `tried` : celles dont on a demandé l'image
  const name = (s: Seen) => s.game + s.i, tried = new Set<string>(), shown = new Set<string>()
  const got = async (l: Try[]) => (await Promise.all(l.map(async t => { tried.add(name(t.hit)); if (!(await hold(t.url))) return null; shown.add(name(t.hit)); return t }))).filter((t): t is Try => !!t)
  const twoTongues = async (l: Seen[]) => {
    const all = await Promise.all(l.slice(0, deep ? many : 5).map(triesOf))
    // L'œil hésite entre plusieurs jeux : une image de chacune, pour voir laquelle se cale
    if (deep) return all.flatMap(x => x.filter(t => !t.lang || t.lang === 'en' || t.lang === 'fr').slice(-1))
    const main = all.find(x => x.length > 1) ?? all[0] ?? []
    return main.filter(t => !t.lang || t.lang === 'fr' || t.lang === 'en')
  }
  const [, first] = await Promise.all([ask({ op: 'photo', px, w: W, h: H }, [px]), (async () => got([...(await twoTongues(west)), ...(await Promise.all(jp.map(triesOf))).flat()]))()])
  if (!first.length) return null
  // La meilleure place d'abord, calée sur l'image qui colle le mieux
  const ok = await ask<number>({ op: 'align', places: (deep ? first.filter((t, i) => first.findIndex(x => x.hit === t.hit) === i) : first.slice(0, 3)).map(t => ({ key: t.url, at: t.hit.at ?? top.at!, k: W / EYE_W })) })
  if (ok < (unsure ? ALIGNED_FAR : ALIGNED)) return { ok, hits: near, sure: false }
  const judge = async (l: Try[]) => { const lead = l.length > 1 ? await ask<number[]>({ op: 'judge', keys: l.map(t => t.url) }) : [Infinity]; return l.map((t, i) => ({ ...t, lead: lead[i] })).sort((a, b) => b.lead - a.lead) }
  let all = await judge(first)
  // Une seule langue par carte a été regardée : les deux, maintenant qu'on sait laquelle c'est
  if (deep) { const one = all[0].hit; all = await judge([...await got((await triesOf(one)).filter(t => !t.lang || ['fr', 'en', 'ja'].includes(t.lang))), ...all.filter(t => t.hit !== one).slice(0, 4)]) }
  let lang = all[0].lang
  // Vue à travers un reflet : la liste mélange des cartes sans rapport. Seules celles que l'œil note pareil peuvent avoir le même dessin
  const twins = many < 12 ? (s: Seen) => Math.abs(s.score - all[0].hit.score) < 0.05 : () => true
  // Occidentale : les autres cartes au même dessin, dans la langue trouvée
  if (all[0].hit.game !== 'pokemonjp' && west.length > 1) {
    // Langue pas tranchée (vieilles cartes : l'image « française » est parfois en anglais) : les deux restent en jeu
    const langs = [lang, ...(all[1] && all[1].hit === all[0].hit && all[0].lead < 0.2 ? [all[1].lang] : [])]
    const rest = (await Promise.all(west.filter(s => s !== all[0].hit && twins(s)).map(async s => { const l = await triesOf(s), fit = l.filter(t => langs.includes(t.lang)); return fit.length ? fit : l.slice(0, 1) }))).flat()
    all = await judge([...all.filter(t => t.hit === all[0].hit && langs.includes(t.lang)), ...await got(rest)])
    lang = all[0].lang
  }
  // Japonaise : les autres extensions japonaises au même dessin, départagées par le petit code du bas
  else if (all[0].hit.game === 'pokemonjp' && east.length > JAPAN) {
    all = await judge([...all.filter(t => t.hit.game === 'pokemonjp'), ...await got((await Promise.all(east.slice(JAPAN).filter(twins).map(triesOf))).flat())])
    lang = all[0].lang
  }
  // Set de base ou Base Set 2 : même carte, même texte, seul le symbole change. On regarde s'il est là, le reste ne prouve rien.
  const two = all.find(t => t.url.includes('/base/base4/') && all.slice(0, 1).concat(all).some(o => o.url === t.url.replace('/base4/', '/base1/')))
  if (two && /\/base\/base[14]\//.test(all[0].url)) {
    const s = await ask<number | null>({ op: 'symbol', key: two.url }), out = s == null ? '' : s < 0.34 ? '/base4/' : s > 0.6 ? '/base1/' : ''
    // Les images « françaises » de Base Set 2 sont en anglais : si le texte collait à l'une d'elles, la carte est en anglais
    if (out) { const english = all[0].url.includes(out) && out === '/base4/'; all = await judge(all.filter(t => !t.url.includes(out))); lang = english ? 'en' : all[0].lang }
  }
  // Les cartes au même dessin que l'œil n'a pas données : on les regarde aussi
  const rivalsOf = async (s: Seen) => (await twinsOf(s)).filter(k => k.game === s.game || !all.some(t => t.hit.game === k.game))
  const more = (await rivalsOf(all[0].hit)).filter(k => !tried.has(name(k))).slice(0, 12)
  if (more.length) {
    const extra = await got((await Promise.all(more.map(async s => { const l = await triesOf(s), fit = l.filter(t => t.lang === lang); return fit.length ? fit : l.slice(0, 1) }))).flat())
    if (extra.length) { all = await judge([...all.slice(0, 6), ...extra]); lang = all[0].lang }
  }
  // Sûre : elle passe nettement devant la meilleure des AUTRES cartes (deux langues de la même carte à égalité n'y changent rien)
  const best = all[0], one = best.hit, rivals = all.filter(t => t.hit !== one)
  const ahead = !rivals.length ? Infinity : all[1].hit === one ? (await ask<number[]>({ op: 'judge', keys: [best, ...rivals].map(t => t.url) }))[0] : best.lead
  // Une carte au même dessin dont l'image n'est pas venue : on n'a pas pu la départager, c'est à la personne de choisir
  const blind = (await rivalsOf(one)).filter(k => !shown.has(name(k)))
  const sure = ahead > LEAD && !blind.length, left = sure ? [one] : [one, ...(ahead > LEAD ? [] : rivals.filter(t => best.lead - t.lead < 2 * LEAD + 0.02).map(t => t.hit)), ...blind]
  return { ok, sure, lang, hits: left.filter((s, i) => left.findIndex(x => x.game === s.game && x.i === s.i) === i) }
}
