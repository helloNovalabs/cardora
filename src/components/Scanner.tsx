import { getAppLang, t as tr, tn } from '../lib/i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { identify, identifyPage, scanPhoto, warmScan, type Found, type PageCard } from '../lib/identify'
import type { PackType, ScanMode, ScanRead, ScanReply } from '../lib/scanTypes'
import { cardsOf as rawCards, eyeOpen, openEye, pickSeen, seeCard, settle, withPatterns, MAYBE, SURE, warmShelf, type Seen } from '../lib/eyeClient'
import { find, judge, upsideDown, WEAK, type Frame, type Look } from '../lib/scanLook'
import { toast } from '../lib/toast'
import { AutoShutter, LOOK_W, outline, toGray } from '../lib/autoScan'
import { locate } from '../lib/locate'
import { versionLabel, versionsForGame } from '../lib/versions'
import { bestPack, byPack, FR_BLISTER, noPromo, packOf } from '../lib/packs'
import { isPokeTcgCard, JUMBO_SET, jumboOf, pokemonDetail, priceFor } from '../lib/games'
import { addSealedItem, copyValue, dropScans, editScan, fmt, getState, logScans, toEur, useCollection, type Grade, type ScanItem, type SealedKind } from '../lib/store'
import { guessKind } from '../lib/sealedKind'
import type { TcgSealed } from '../lib/tcg'
import type { Card, Price } from '../lib/types'
import { CardFace } from './CardFace'
import { PackArt } from './PackArt'
import { catOf } from '../lib/products'
import { ICheck, IHeart } from './Icons'
import { LangTag } from './Lang'
import { langRead, PageResult } from './PageResult'
import { keepCard, keepWish } from './Scans'
import { COMPANIES, NOTES, Slab, TOP } from './Slab'
import type { GradedEstimate } from '../lib/graded'
import { PriceSource } from './PriceSource'
import { Locked } from './Locked'
import { isOpen, useRights } from '../lib/plus'
import { gradeValue, withValue } from '../lib/gradeValue'
import { mixToFr, setToFr, frSets, isFr, variantFr } from '../lib/frNames'

/** Les cartes vues, avec leur nom et leur collection en français comme partout ailleurs. Une source lente ne fait pas attendre : le nom d'origine reste. */
async function cardsOf(l: Seen[]): Promise<Card[]> {
  const cards = await rawCards(l)
  if (!isFr() || !cards.length) return cards
  const all = (async () => {
    const [by, ...sets] = await Promise.all([mixToFr(cards), ...[...new Set(cards.map(c => c.game))].map(async g => [g, await frSets(g).catch(() => new Map<string, string>())] as const)])
    const names = new Map(sets)
    return cards.map(c => { const f = by.get(c.key) ?? c, m = names.get(c.game); return f.setName && m ? { ...f, setName: setToFr(f.setName, m) } : f })
  })().catch(() => cards)
  return Promise.race([all, new Promise<Card[]>(ok => window.setTimeout(() => ok(cards), 1500))])
}

type Err = NonNullable<ScanReply['error']> | 'nothing'
type Phase = { at: 'live' } | { at: 'busy'; shot: string } | { at: 'found'; shot: string; found: Found; log?: string; pile?: number; grade?: Grade; ask?: Ask; v?: string } | { at: 'pile' } | { at: 'page'; shot: string; cards: PageCard[]; logs: (string | undefined)[] } | { at: 'error'; shot?: string; err: Err }

/** Une carte reconnue, posée sur la pile en bas de l'écran. Elle n'est rangée que quand la personne le demande.
 *  `top` : les cartes possibles quand plusieurs ont la même image. */
interface Piled { id: number; card: Card; top: Card[]; sure: boolean; shot: string; price?: Price | null; read: ScanRead | null; log?: string; grade?: Grade; ask?: Ask; v?: string; /** Les cartes au même dessin, cherchées dans le catalogue seulement si on ouvre la carte */ kin?: Seen[] }
/** Dans un boîtier, mais la note n'est pas lue : c'est à la personne de la dire, Cardora n'en invente pas. `by` : la société, si elle est lue. */
interface Ask { by?: string }
/** Son prix dans la version choisie : une reverse n'a pas le prix d'une normale */
const worthOf = (x: Piled) => x.grade ? x.grade.value ?? null : copyValue(x.price, { v: x.v ?? 'normal', lang: langRead(x.card, x.read) }, x.card)
const NO_READ: ScanRead = { kind: 'card', game: 'autre', confidence: 0 }

/** Le vrai scan : caméra plein écran, cadre carte ou boîte, l'IA reconnaît, la vraie carte s'affiche en grand.
 *  Rien n'est ajouté sans un toucher. La caméra reste ouverte pour la suivante. */
export function Scanner({ mode: start, game, onClose, onSealed, onSearch }: {
  mode: ScanMode
  game?: string
  onClose: () => void
  onSealed?: (game: string, setName: string, item: TcgSealed, kind: SealedKind) => void
  onSearch?: (name: string) => void
}) {
  const [mode, setMode] = useState<ScanMode>(start), rights = useRights()
  /** Ce que la formule ne permet pas : on le dit au moment d'y toucher, sans prendre de photo */
  const shut = (mode === 'slab' && !rights.graded) || (mode === 'page' && !rights.pages)
  const [phase, setPhase] = useState<Phase>({ at: 'live' })
  const [cam, setCam] = useState<'wait' | 'on' | 'off'>(() => (typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'wait' : 'off'))
  const [left, setLeft] = useState<number | null>(null)
  /** La caméra du navigateur n'est pas assez fine pour une page : on conseille l'appareil photo */
  const [blurry, setBlurry] = useState(false)
  /** Enregistrés depuis l'ouverture de la caméra */
  const [kept, setKept] = useState(0)
  /** Leur valeur ; null : on ne la connaît pas en entier (page de classeur, prix inconnu) */
  const [worth, setWorth] = useState<number | null>(0)
  const keep = (n: number, value: number | null) => { setKept(k => k + n); setWorth(w => (w == null || value == null ? null : w + value)) }
  const last = useCollection().scans?.[0], lastPic = last?.card?.image || last?.item?.image
  const ring = useRef<SVGRectElement>(null)
  /** Les cartes reconnues qui attendent d'être rangées, la dernière en premier */
  const [pile, setPile] = useState<Piled[]>([])
  const pileId = useRef(0)
  const change = (id: number, p: Partial<Piled>) => setPile(l => l.map(x => (x.id === id ? { ...x, ...p } : x)))
  const drop = (id: number) => setPile(l => l.filter(x => x.id !== id))
  const go = useNavigate()
  const leave = (to: string) => { onClose(); go(to) }
  const video = useRef<HTMLVideoElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const stream = useRef<MediaStream | null>(null)
  /** La lampe du téléphone, quand le navigateur la donne */
  const [torch, setTorch] = useState<boolean | null>(null)
  const shooting = useRef(false)
  /** Le scan automatique : la photo part dès que la carte est dans le cadre et ne bouge plus */
  const shutter = useRef(new AutoShutter())
  const misses = useRef(0)
  const [hint, setHint] = useState('')

  // Caméra arrière ; refusée ou absente : on propose de déposer une photo
  useEffect(() => {
    let dead = false
    if (typeof navigator.mediaDevices?.getUserMedia !== 'function') return
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then(s => {
        if (dead) { s.getTracks().forEach(t => t.stop()); return }
        stream.current = s
        if (video.current) { video.current.srcObject = s; void video.current.play().catch(() => {}) }
        setCam('on')
        // Mise au point en continu (une carte est tout près) et lampe, si le téléphone les propose
        const track = s.getVideoTracks()[0], can = (track?.getCapabilities?.() ?? {}) as { focusMode?: string[]; torch?: boolean }
        if (can.focusMode?.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] }).catch(() => {})
        if (can.torch) setTorch(false)
      })
      .catch(() => { if (!dead) setCam('off') })
    return () => { dead = true; stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  }, [])

  // Une page entière ou une étiquette de boîtier : il faut lire de petits numéros, on demande à la caméra toute sa finesse
  useEffect(() => {
    if (cam !== 'on' || (mode !== 'page' && mode !== 'slab')) return
    const track = stream.current?.getVideoTracks()[0]
    if (!track) return
    let alive = true
    track.applyConstraints({ width: { ideal: 3840 }, height: { ideal: 2160 } }).catch(() => { /* la caméra garde sa taille */ }).then(() => {
      const { width = 0, height = 0 } = track.getSettings()
      if (alive && mode === 'page') setBlurry(Math.min(width, height) < 1400)
    })
    return () => { alive = false }
  }, [cam, mode])

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev }
  }, [onClose])

  useEffect(() => { warmScan(game, mode === 'sealed') }, [game, mode])
  // L'œil : les empreintes du jeu en cours d'abord, puis les autres
  useEffect(() => {
    if (mode !== 'card' && mode !== 'slab') return
    const first = [game, 'pokemon', 'onepiece', 'dbfw'].filter((g): g is string => !!g)
    void openEye(first, [...new Set(Object.values(getState().owned).map(o => o.card.game))]); warmShelf(first[0])
  }, [game, mode])

  /** La carte qu'on vient de poser sur la pile : elle ne compte pas deux fois tant qu'elle reste devant la caméra.
   *  `keys` : comme l'œil la voit ; `cards` : les cartes du catalogue ; `at` : vue pour la dernière fois. */
  const kept1 = useRef({ keys: new Set<string>(), cards: new Set<string>(), at: 0 })
  const twice = (cards: Card[]) => Date.now() - kept1.current.at < 3000 && cards.some(c => kept1.current.cards.has(c.key))

  /** Pose une carte sur la pile : la caméra continue, la suivante peut arriver tout de suite */
  const put = useCallback((cards: Card[], sure: boolean, shot: string, read: ScanRead | null, grade?: Grade, ask?: Ask): Piled => {
    kept1.current.cards = new Set(cards.map(c => c.key)); kept1.current.at = Date.now()
    const card = cards[0], [log] = logScans([{ card, lang: langRead(card, read), ...(grade ? { grade } : {}) }])
    const x: Piled = { id: ++pileId.current, card, top: cards, sure, shot, read, log, grade, ask }
    setPile(l => [x, ...l]); setHint(''); misses.current = 0
    navigator.vibrate?.(20)
    priceFor(card).catch(() => null).then(p => { setPile(l => l.map(y => (y.id === x.id && y.card.key === card.key ? { ...y, price: p ?? null } : y))); editScan(log, { price: p ?? null }) })
    return x
  }, [])

  /** La carte est reconnue (à l'image, puis comparée de près) : on la pose sur la pile.
   *  Encore plusieurs possibles : l'IA lit le numéro pendant ce temps pour choisir. false : introuvable dans le catalogue. */
  const accept = useCallback(async (look: Look, blob: Blob | (() => Promise<Blob | null>), auto = false) => {
    const { hits: main, other, close: good } = look, cards = await withPatterns(await cardsOf(main))
    if (!cards.length) return false
    const same = auto && twice(cards)
    kept1.current.keys = new Set([...main, ...pickSeen(look.seen, WEAK)].map(h => h.game + h.i)); kept1.current.at = Date.now()
    if (same) return true
    const pic = typeof blob === 'function' ? await blob() : blob
    if (!pic) return false
    const lang = good ? look.lang : undefined
    const shot = URL.createObjectURL(pic), x = put(cards, cards.length === 1 && main.length === 1, shot, lang ? { ...NO_READ, lang } : null)
    if (look.kin.length) change(x.id, { kin: look.kin.slice(0, 12) })
    // La même carte en japonais : proposée à côté, sans rien demander à l'IA
    if (other.length) void cardsOf(other.slice(0, 2)).then(l => { if (l.length) change(x.id, { top: [...cards, ...l] }) }).catch(() => {})
    // Toutes au même numéro (motif Poke Ball ou Master Ball) : lire le numéro ne servirait à rien, c'est à choisir à l'œil
    if (cards.some(c => c.number !== cards[0].number || c.setId !== cards[0].setId)) void scanPhoto(pic, 'card', cards[0].game).then(r => {
      if (r.left != null && !r.error) setLeft(r.left)
      const hit = r.read && settle(r.read.number, cards, r.read.setCode?.toLowerCase())
      if (!hit || !r.read) return
      const read = lang ? { ...r.read, lang } : r.read
      setPile(l => l.map(y => (y.id === x.id && !y.sure ? { ...y, card: hit, sure: true, read, ...(hit.key === y.card.key ? {} : { price: undefined }) } : y)))
      editScan(x.log, { card: hit, lang: langRead(hit, read) })
      if (hit.key !== cards[0].key) priceFor(hit).catch(() => null).then(p => { setPile(l => l.map(y => (y.id === x.id && y.card.key === hit.key ? { ...y, price: p ?? null } : y))); editScan(x.log, { price: p ?? null }) })
    }).catch(() => {})
    return true
  }, [put])

  /** L'IA lit la photo. `guess` : ce que l'œil a cru voir, montré si l'IA ne trouve rien. */
  const run = useCallback(async (blob: Blob, auto = false, guess: Seen[] = []) => {
    const shot = URL.createObjectURL(blob)
    setPhase({ at: 'busy', shot })
    const open = (x: Piled) => setPhase({ at: 'found', shot, found: { kind: 'card', read: x.read ?? NO_READ, sure: x.sure ? x.card : null, top: x.top }, log: x.log, pile: x.id, grade: x.grade, ask: x.ask, v: x.v })
    // Jamais en automatique : une carte devinée ne doit pas se glisser dans la pile
    // En automatique, l'œil propose sans rien poser sur la pile : une carte devinée ne doit pas s'y glisser
    const maybe = async () => {
      const l = await cardsOf(mode === 'slab' ? await inSlab(blob, !!stream.current) : guess.slice(0, 6))
      if (l.length && auto && mode === 'card') setPhase({ at: 'found', shot, found: { kind: 'card', read: NO_READ, sure: null, top: l } })
      else if (l.length) open(put(l, false, shot, null, undefined, mode === 'slab' ? {} : undefined))
      return l.length > 0
    }
    const r = await scanPhoto(blob, mode, game)
    if (r.left != null && !r.error) setLeft(r.left)
    if (r.error === 'limit') setLeft(0)
    if (r.cards?.length && !r.error) {
      const cards = await identifyPage(r.cards), ids: (string | undefined)[] = []
      // Gardé dans « Mes scans », même si on ferme avant d'enregistrer
      const list = cards.flatMap(c => (c.sure ? [{ card: c.sure, lang: langRead(c.sure, c.read) }] : [])), made = logScans(list)
      for (const c of cards) ids.push(c.sure ? made.shift() : undefined)
      setPhase({ at: 'page', shot, cards, logs: ids })
      return
    }
    // Une carte non reconnue en scan automatique (on a vu ses quatre bords) : un mot sous le cadre, et la caméra continue
    if (!r.read && auto && mode === 'card' && r.error !== 'unreadable') {
      if (await maybe()) return
      URL.revokeObjectURL(shot); setHint(r.error === 'login' ? tr('Pas reconnue. Connecte-toi, et l’IA pourra lire son numéro.') : tr('Pas reconnue. Réessaie sans reflet, ou cherche-la à la main.')); setPhase({ at: 'live' })
      return
    }
    // Parti tout seul et rien de lisible : on ne dérange pas avec un message, la caméra reprend (trois fois au plus)
    if (!r.read && auto && r.error === 'unreadable' && ++misses.current < 3) {
      URL.revokeObjectURL(shot); setHint(tr('Pas assez net. Rapproche-toi un peu, sans reflet.')); shutter.current.keep(null); setPhase({ at: 'live' })
      return
    }
    misses.current = 0
    setHint('')
    if (!r.read) { if (!(await maybe())) setPhase({ at: 'error', shot, err: r.error ?? 'unreadable' }); return }
    const found = await identify(r.read).catch(() => null)
    const empty = !found || (found.kind === 'card' ? found.top.length === 0 : found.items.length === 0)
    if (empty) { if (!(await maybe())) setPhase({ at: 'error', shot, err: 'nothing' }); return }
    if (found!.kind === 'card') {
      let { sure, top } = found!
      const read = found!.read, grade: Grade | undefined = read.gradeBy && read.grade ? { by: read.gradeBy, g: read.grade, ...(read.cert ? { cert: read.cert } : {}), ...(read.gradeTop ? { top: true } : {}), ...(read.subs ? { subs: read.subs } : {}) } : undefined
      const ask: Ask | undefined = !grade && (mode === 'slab' || read.gradeBy) ? { by: read.gradeBy } : undefined
      // Dans un boîtier, l'œil aide à choisir entre plusieurs versions lues par l'IA
      if (!sure && mode === 'slab') { const l = await cardsOf(await inSlab(blob, !!stream.current)); sure = top.find(c => l.some(x => x.key === c.key)) ?? null }
      if (auto && twice(sure ? [sure] : top)) { URL.revokeObjectURL(shot); setPhase({ at: 'live' }); return }
      const x = put(sure ? [sure, ...top.filter(c => c.key !== sure.key)] : top, !!sure, shot, read, grade, ask)
      if (!grade && !ask && (sure || auto)) setPhase({ at: 'live' }); else open(x)
      return
    }
    const [log] = onSealed ? [] : logScans([{ item: itemOf(found!, found!.items[0]), price: found!.items[0].price }])
    setPhase({ at: 'found', shot, found: found!, log })
  }, [mode, game, onSealed, put])

  /** Une photo choisie dans l'appareil : l'œil d'abord, l'IA ensuite */
  const pickFile = async (f: File) => {
    if (shut) return
    let guess: Seen[] = []
    if (mode === 'card' && eyeOpen()) {
      const q = await createImageBitmap(f).catch(() => null)
      if (q) {
        // La recherche peut durer quelques secondes sur une photo difficile : on montre qu'elle est en cours
        const shot = URL.createObjectURL(f)
        setPhase({ at: 'busy', shot })
        const r = await find(q, q.width, q.height, null), ok = !!r.look && await accept(r.look, f)
        guess = r.ruled ? [] : pickSeen(r.seen, MAYBE)
        q.close(); URL.revokeObjectURL(shot)
        if (ok) { setPhase({ at: 'live' }); return }
      }
    }
    void run(f, false, guess)
  }

  // Photo de la vidéo, recadrée sur le cadre (la vidéo remplit l'écran en « cover »)
  const light = () => { const on = !torch; stream.current?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).then(() => setTorch(on)).catch(() => setTorch(null)) }
  /** La partie de la vidéo qui est dans le cadre */
  const crop = (pad: number) => {
    const v = video.current, f = frame.current
    if (!v || !f || !v.videoWidth) return null
    const vr = v.getBoundingClientRect(), fr = f.getBoundingClientRect()
    const scale = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight)
    const ox = (vr.width - v.videoWidth * scale) / 2, oy = (vr.height - v.videoHeight * scale) / 2
    let sx = (fr.left - vr.left - ox) / scale, sy = (fr.top - vr.top - oy) / scale
    let sw = fr.width / scale, sh = fr.height / scale
    const at = { x: sx, y: sy, w: sw, h: sh }
    sx -= sw * pad; sy -= sh * pad; sw *= 1 + 2 * pad; sh *= 1 + 2 * pad
    sx = Math.max(0, sx); sy = Math.max(0, sy); sw = Math.min(v.videoWidth - sx, sw); sh = Math.min(v.videoHeight - sy, sh)
    return { v, sx, sy, sw, sh, at }
  }
  const shoot = async (auto = false) => {
    if (shooting.current || shut) return
    const box = crop(mode === 'page' || mode === 'slab' ? 0.04 : mode === 'card' && eyeOpen() ? 0.16 : 0.08)
    if (!box) return
    const { v, sx, sy, sw, sh, at } = box
    shooting.current = true
    shutter.current.keep(shutter.current.last())
    if (auto) navigator.vibrate?.(15)
    // La main bouge en touchant le bouton : quatre images de suite, on garde la plus nette (deux suffisent quand la carte est déjà immobile)
    let best: HTMLCanvasElement | null = null, top = -1
    for (let i = 0; i < (auto ? 2 : 4); i++) {
      if (i) await new Promise(r => window.setTimeout(r, 60))
      if (!stream.current) { shooting.current = false; return }
      const c = document.createElement('canvas')
      c.width = Math.round(sw); c.height = Math.round(sh)
      c.getContext('2d')!.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height)
      const n = sharpness(c)
      if (n > top) { top = n; best = c }
    }
    const blob = await new Promise<Blob | null>(ok => best!.toBlob(ok, 'image/jpeg', 0.92))
    let guess: Seen[] = []
    if (blob && mode === 'card' && eyeOpen()) {
      if (auto) setHint(tr('Je regarde ta carte…'))
      const r = await find(best!, best!.width, best!.height, { x: at.x - sx, y: at.y - sy, w: at.w, h: at.h }, auto, auto ? 1500 : 2500)
      if (r.look && await accept(r.look, blob, auto)) { shooting.current = false; return }
      guess = r.ruled ? [] : pickSeen(r.seen, MAYBE)
    }
    shooting.current = false
    if (blob && stream.current) void run(blob, auto, guess)
  }

  // On regarde la caméra environ 11 fois par seconde, sur une toute petite image : rien ne quitte le téléphone avant la photo
  /** L'œil a reconnu pendant que la carte bougeait encore : pas la peine d'attendre la photo. `c` : l'image exacte qu'il a vue */
  const spot = async (seen: Seen[], c: HTMLCanvasElement, at: Frame) => {
    if (shooting.current) return false
    shooting.current = true
    const ok = await judge(seen, { c, w: c.width, h: c.height }).then(r => !!r.look && accept(r.look, () => jpegOf(c, at), true)).catch(() => false)
    if (ok) shutter.current.keep(shutter.current.last())
    shooting.current = false
    return ok
  }
  const found = useRef(spot)
  useEffect(() => { found.current = spot })
  const fire = useRef(shoot)
  useEffect(() => { fire.current = shoot })
  const eye = useRef(crop)
  useEffect(() => { eye.current = crop })
  useEffect(() => {
    if (cam !== 'on' || phase.at !== 'live' || mode === 'page') return
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })
    if (!x) return
    let ticks = 0, looking = false, alive = true, before = '', fails = 0, turn = 0, empty = 0, real = 0, bad = 0, over = false
    const id = window.setInterval(() => {
      const b = eye.current(0.14)
      // Les premières images d'une caméra sont noires ou floues
      if (!b || b.v.readyState < 2 || ++ticks < 5 || document.hidden || shooting.current) return
      const w = LOOK_W, h = Math.round((b.sh / b.sw) * w)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      x.drawImage(b.v, b.sx, b.sy, b.sw, b.sh, 0, 0, w, h)
      const g = toGray(x.getImageData(0, 0, w, h).data), state = shutter.current.see(g, w, h)
      // Un sol ou une table ne suffit pas : il faut voir les quatre bords d'une carte (ou d'une boîte), ou que l'œil ait reconnu quelque chose
      if (state !== 'none' && (mode === 'card' ? locate(g, w, h, 1, true).length : outline(g, w, h))) real = Date.now()
      const there = state !== 'none' && Date.now() - real < 700
      frame.current?.parentElement?.classList.toggle('seen', there)
      if (ring.current) ring.current.style.strokeDashoffset = String(1 - (there ? shutter.current.progress : 0))
      if (state === 'none') { fails = 0; bad = 0; over = false }
      // Plus rien dans le cadre depuis un moment : la même carte peut revenir, c'est un deuxième exemplaire
      empty = state === 'none' && !shutter.current.same ? empty + 1 : 0
      if (empty === 4) kept1.current.at = 0
      if (shutter.current.same) kept1.current.at = Date.now()
      // Une carte : l'œil a droit à cinq essais avant de déranger l'IA (plus lente, et comptée)
      if (state === 'shoot' && there && !(mode === 'card' && eyeOpen() && fails < 5)) { fails = 0; void fire.current(true); return }
      if (mode !== 'card' || state === 'none' || looking || !eyeOpen()) return
      looking = true
      const e = eye.current(0.26)
      if (!e) { looking = false; return }
      // Une seule image pour les deux : l'œil la regarde en petit, puis on la compare de près
      const pic = document.createElement('canvas')
      pic.width = Math.round(e.sw); pic.height = Math.round(e.sh)
      pic.getContext('2d')!.drawImage(e.v, e.sx, e.sy, e.sw, e.sh, 0, 0, pic.width, pic.height)
      // Pas reconnue à l'endroit : une fois sur deux, on la regarde tête en bas
      const box = { x: e.at.x - e.sx, y: e.at.y - e.sy, w: e.at.w, h: e.at.h }
      const eyes = over ? upsideDown(pic, pic.width, pic.height, box) : seeCard(pic, 0, 0, pic.width, pic.height, box, [[1, 1.25, 0.8][turn++ % 3]]).then(seen => ({ seen, src: { c: pic, w: pic.width, h: pic.height } }))
      void eyes.then(async ({ seen, src }) => {
        // L'image regardée est peut-être retournée : la photo gardée l'est aussi, la carte y est à l'endroit
        const back = over, at = back ? { ...box, x: src.w - (box.x + box.w) * src.w / pic.width, y: src.h - (box.y + box.h) * src.h / pic.height, w: box.w * src.w / pic.width, h: box.h * src.h / pic.height } : box
        const top = seen[0], key = top ? top.game + top.i : ''
        if (top && top.score >= 0.6 && kept1.current.keys.has(key) && Date.now() - kept1.current.at < 3000) {
          kept1.current.at = Date.now(); shutter.current.keep(shutter.current.last())
          return
        }
        if (!alive || !top) return
        const strong = top.score >= SURE
        // Très net : une image suffit. Sinon la même carte deux fois de suite. Moins net (reflet, holo) : seulement immobile, et trois essais au plus
        const go = strong ? top.score >= 0.84 || key === before : top.score >= WEAK && state === 'shoot' && bad < 3
        before = strong ? key : ''
        if (go && (await found.current(seen, src.c, at))) { fails = 0; bad = 0; real = Date.now(); return }
        if (go) bad++
        fails++
        if (!strong) over = !back && !go
      }).finally(() => { looking = false })
    }, 90)
    return () => { alive = false; window.clearInterval(id) }
  }, [cam, phase.at, mode])

  /** `same` : reprendre la photo de la même carte (sinon on attend qu'elle change) */
  const again = (same = false) => { if (same) shutter.current.keep(null); setPhase(p => { if ('shot' in p && p.shot && !('pile' in p && p.pile)) URL.revokeObjectURL(p.shot); return { at: 'live' } }) }
  const busy = phase.at === 'busy'
  const total = pile.reduce((n, x) => n + (worthOf(x) ?? 0), 0)
  const see = (x: Piled) => setPhase({ at: 'found', shot: x.shot, found: { kind: 'card', read: x.read ?? NO_READ, sure: x.sure ? x.card : null, top: x.top }, log: x.log, pile: x.id, grade: x.grade, ask: x.ask, v: x.v })
  const saveAll = () => {
    const todo = pile.find(x => x.ask); if (todo) { see(todo); return }
    for (const x of pile) { keepCard(x.card, x.price, langRead(x.card, x.read), x.grade, x.v); editScan(x.log, { done: 'owned' }) }
    keep(pile.length, pile.every(x => x.price != null) ? total : null)
    toast(tn(pile.length, '{n} carte enregistrée', '{n} cartes enregistrées'), { img: pile[0]?.card.image })
    navigator.vibrate?.(25); setPile([]); setPhase({ at: 'live' })
  }
  const away = (x: Piled) => { if (x.log) dropScans([x.log]); drop(x.id); if (pile.length === 1) setPhase({ at: 'live' }) }

  return createPortal(
    <div className="scn" role="dialog" aria-modal="true" aria-label={tr('Scanner')} onClick={e => { if ((e.target as HTMLElement).closest('[data-close]')) onClose() }}>
      <video ref={video} className="scn-video" playsInline muted aria-hidden />
      {'shot' in phase && phase.shot && <img className="scn-amb" src={phase.shot} alt="" />}

      <div className="scn-top">
        <button type="button" className="scn-x" onClick={onClose} aria-label={tr('Fermer')}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <span className="scn-left" aria-live="polite">{left != null && left <= 5 ? tn(left, '{n} lecture par l’IA restante', '{n} lectures par l’IA restantes') : kept > 0
          ? <><b>{tn(kept, '{n} enregistré', '{n} enregistrés')}</b>{worth ? <b>{fmt(worth)}</b> : null}</>
          : ''}</span>
        {torch != null && phase.at === 'live' ? <button type="button" className={'scn-x' + (torch ? ' lit' : '')} onClick={light} aria-pressed={torch} aria-label={tr('Lampe')}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z" /></svg>
        </button> : <span />}
      </div>

      {shut && phase.at === 'live' && <div className="scn-drop" data-close><b>{mode === 'slab' ? tr('Les cartes gradées') : tr('Une page d’un coup')}</b><Locked tier="plus">{mode === 'slab' ? tr('Scanner un boîtier et ranger la carte avec sa note est dans Pro.') : tr('Scanner 9 cartes en une photo est dans Pro.')}</Locked></div>}
      {!shut && (busy || (cam !== 'off' && phase.at === 'live')) && (
        <div className={'scn-stage' + (busy ? ' busy' : '') + (pile.length && !busy ? ' piled' : '')}>
          <div ref={frame} className={'scn-frame ' + mode}>
            {phase.at === 'busy' ? <img className={cam === 'off' ? 'whole' : ''} src={phase.shot} alt="" />
              : <svg className="scn-ring" aria-hidden><rect width="100%" height="100%" rx="16" /><rect ref={ring} className="go" width="100%" height="100%" rx="16" pathLength={1} /></svg>}
          </div>
          <p className="scn-hint" role="status">
            {busy ? (mode === 'page' ? tr('Je regarde toute la page, ça peut prendre 30 secondes…') : mode === 'card' ? tr('Je regarde ta carte…') : mode === 'slab' ? tr('Je lis l’étiquette et la carte…') : tr('Je regarde ton objet…'))
              : <><span className={'wait' + (hint ? ' say' : '')}>{cam === 'wait' ? tr('J’ouvre la caméra…')
                : hint ? hint
                : mode === 'page' && blurry ? tr('Pour lire les petits numéros, touche « Photo » en bas et prends la page entière, bien à plat.')
                : mode === 'page' ? tr('Mets la page entière dans le cadre, bien à plat. Évite les reflets sur le plastique.')
                : mode === 'card' ? tr('Mets la carte dans le cadre. La photo part toute seule.') : mode === 'slab' ? tr('Mets tout le boîtier dans le cadre, étiquette en haut.') : tr('Mets la face avant dans le cadre. La photo part toute seule.')}</span>
                <span className="hold">{tr('Ne bouge plus')}</span></>}
          </p>
        </div>
      )}

      {cam === 'off' && phase.at === 'live' && !shut && (
        <div className="scn-drop"
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f?.type.startsWith('image/')) void (mode === 'card' ? pickFile(f) : run(f)) }}>
          <b>{tr('Dépose ta photo ou choisis-la')}</b>
          <p>{mode === 'page' ? tr('La page de classeur entière, bien nette : 9 cartes d’un coup.') : mode === 'card' ? tr('Une seule carte par photo, bien nette.') : mode === 'slab' ? tr('Le boîtier entier, avec son étiquette bien lisible.') : tr('Une photo de la face avant du produit.')}</p>
          <button type="button" className="btn primary" onClick={() => file.current?.click()}>{tr('Choisir une photo')}</button>
        </div>
      )}

      {phase.at === 'live' && mode === 'card' && pile.length > 0 && (
        <div className="scn-pile">
          <button type="button" className="scn-top1" key={pile[0].id} onClick={() => see(pile[0])}>
            <span className="scn-th"><CardFace card={pile[0].card} /></span>
            <span className="scn-tt"><b>{pile[0].card.name}</b><small>{pile[0].sure ? [pile[0].card.setName, pile[0].card.number && `n° ${pile[0].card.number}`].filter(Boolean).join(', ') : (pile[0].top.length > 1 ? tr('Plusieurs versions, touche pour choisir') : tr('Pas sûr, touche pour vérifier'))}</small></span>
            <span className="scn-tp">{pile[0].price === undefined ? '…' : worthOf(pile[0]) != null ? fmt(worthOf(pile[0])) : ''}</span>
          </button>
          <div className="scn-pa">
            <button type="button" className="scn-cards" onClick={() => setPhase({ at: 'pile' })} aria-label={tn(pile.length, 'Voir la carte scannée', 'Voir les {n} cartes scannées')}>
              {pile.slice(0, 3).reverse().map(x => <span key={x.id}><CardFace card={x.card} /></span>)}<b>{pile.length}</b>
            </button>
            {cam !== 'off' && <button type="button" className="scn-shoot" onClick={() => { void shoot() }} disabled={cam !== 'on' || shut} aria-label={tr('Scanner')}><span /></button>}
            <button type="button" className="btn primary" onClick={saveAll}>{tr('Enregistrer')}{total > 0 && <small>{fmt(total)}</small>}</button>
          </div>
        </div>
      )}
      {phase.at === 'pile' && (
        <div className="scn-sheet pg scn-list">
          <div className="scn-info"><h2>{tn(pile.length, '{n} carte scannée', '{n} cartes scannées')}</h2><p className="scn-price">{total > 0 ? fmt(total) : ''}</p></div>
          <ul>{pile.map(x => (
            <li key={x.id}>
              <button type="button" className="scn-top1" onClick={() => see(x)}>
                <span className="scn-th"><CardFace card={x.card} /></span>
                <span className="scn-tt"><b>{x.card.name}</b><small>{x.sure ? [x.card.setName, x.card.number && `n° ${x.card.number}`].filter(Boolean).join(', ') : (x.top.length > 1 ? tr('Plusieurs versions, touche pour choisir') : tr('Pas sûr, touche pour vérifier'))}</small></span>
                <span className="scn-tp">{x.price === undefined ? '…' : worthOf(x) != null ? fmt(worthOf(x)) : ''}</span>
              </button>
              <button type="button" className="scn-rm" onClick={() => away(x)} aria-label={tr('Enlever {c}', { c: x.card.name })}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button>
            </li>))}</ul>
          <div className="pg-foot"><button type="button" className="btn primary grow" onClick={saveAll}>{tr('Tout enregistrer')}</button><button type="button" className="btn" onClick={() => again()}>{tr('Continuer')}</button></div>
        </div>
      )}
      {phase.at === 'live' && !(mode === 'card' && pile.length > 0) && (
        <div className="scn-bottom">
          <div className="scn-modes" role="tablist">
            {(['card', 'slab', 'page', 'sealed'] as const).map(m => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setHint(''); again(true) }}>
                {m === 'card' ? tr('Carte') : m === 'slab' ? tr('Gradée') : m === 'page' ? tr('Page') : tr('Scellé')}
              </button>
            ))}
          </div>
          {cam !== 'off' && <>
            <button type="button" className="scn-side" onClick={() => file.current?.click()}>
              <span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 4.6-4 3.4 2.8 3.4-3.4 4.6 4" /></svg></span>{tr('Photo')}
            </button>
            <button type="button" className="scn-shoot" onClick={() => { void shoot() }} disabled={cam !== 'on' || shut} aria-label={tr('Scanner')}><span /></button>
            {onSealed ? <span aria-hidden /> : <button type="button" className="scn-side" onClick={() => leave('/ajouter#scans')}><span>{lastPic ? <img src={lastPic} alt="" /> : <i />}</span>{tr('Mes scans')}</button>}
          </>}
        </div>
      )}

      {phase.at === 'found' && phase.found.kind === 'card' && (
        <CardResult key={phase.pile} found={phase.found} kin={pile.find(x => x.id === phase.pile)?.kin} graded={phase.grade} ask={phase.ask} version={phase.v} onVersion={v => { if (phase.pile) change(phase.pile, { v }); editScan(phase.log, { v }) }} onGrade={g => { if (phase.pile) change(phase.pile, { grade: g ?? undefined, ask: undefined }); editScan(phase.log, { grade: g ?? undefined }) }} shot={phase.shot} log={phase.log} onKept={v => { keep(1, v); if (phase.pile) drop(phase.pile) }} onPick={(c, p) => { if (phase.pile) change(phase.pile, { card: c, sure: true, price: p }) }} onNext={() => again()} onSearch={name => { onSearch?.(name); onClose() }} />
      )}
      {phase.at === 'found' && phase.found.kind === 'sealed' && (
        <SealedResult found={phase.found} shot={phase.shot} log={phase.log} onKept={(v, n) => keep(n, v)} onNext={() => again()} onRetry={() => again(true)} onHand={() => leave('/investir/scelle?voir=nouveau')} onPick={onSealed ? item => {
          const f = phase.found as Extract<Found, { kind: 'sealed' }>
          onSealed(f.game, f.setLabel || f.set?.name || '', { ...item, name: f.labels[item.id] ?? item.name }, guessKind(item.name)); onClose()
        } : undefined} />
      )}
      {phase.at === 'page' && <PageResult cards={phase.cards} logs={phase.logs} onKept={n => keep(n, null)} shot={phase.shot} game={game ?? phase.cards.find(c => c.read && c.read.game !== 'autre')?.read?.game ?? 'pokemon'} onNext={() => again()} />}
      {phase.at === 'error' && <div className="scn-res">
        <div className="scn-hero">{phase.shot && <img className="scn-obj" src={phase.shot} alt={tr('Ta photo')} />}</div>
        <ErrorSheet err={phase.err} onNext={() => again(true)} onClose={onClose} onHand={mode === 'sealed' ? (onSealed ? onClose : () => leave('/investir/scelle?voir=nouveau')) : onSearch ? () => { onSearch(''); onClose() } : undefined} />
      </div>}

      <input ref={file} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void (mode === 'card' ? pickFile(f) : run(f)) }} />
    </div>,
    document.body,
  )
}

/** La carte au fond d'un boîtier gradé (82 × 136 mm, l'étiquette prend le haut), cherchée dans la photo puis comparée de près : aucune carte devinée. `framed` : la photo vient du cadre de l'appli. */
async function inSlab(blob: Blob, framed: boolean): Promise<Seen[]> {
  if (!eyeOpen()) return []
  const q = await createImageBitmap(blob).catch(() => null)
  if (!q) return []
  const W = q.width, H = q.height
  const { look } = await find(q, W, H, framed ? { x: W * 0.145, y: H * 0.315, w: W * 0.71, h: H * 0.6 } : null).catch(() => ({ look: null }))
  q.close()
  return look ? [...look.hits, ...look.other.slice(0, 2)] : []
}

/** La photo gardée : le cadre et un petit bord, sans toute la table autour */
function jpegOf(c: HTMLCanvasElement, f: { x: number; y: number; w: number; h: number }): Promise<Blob | null> {
  const x = Math.max(0, f.x - f.w * 0.08), y = Math.max(0, f.y - f.h * 0.08), d = document.createElement('canvas')
  d.width = Math.round(Math.min(c.width - x, f.w * 1.16)); d.height = Math.round(Math.min(c.height - y, f.h * 1.16))
  d.getContext('2d')!.drawImage(c, -Math.round(x), -Math.round(y))
  return new Promise(done => d.toBlob(done, 'image/jpeg', 0.9))
}

/** La netteté d'une image : à quel point les détails voisins contrastent (sur une copie de 320 px, pour aller vite). */
function sharpness(c: HTMLCanvasElement): number {
  const w = 320, h = Math.max(1, Math.round((c.height / c.width) * w)), s = document.createElement('canvas')
  s.width = w; s.height = h
  const x = s.getContext('2d', { willReadFrequently: true })
  if (!x) return 0
  x.drawImage(c, 0, 0, w, h)
  const d = x.getImageData(0, 0, w, h).data
  let sum = 0
  for (let i = 4 * (w + 1) + 1; i < d.length - 4 * (w + 1); i += 4) { const l = 4 * d[i] - d[i - 4] - d[i + 4] - d[i - 4 * w] - d[i + 4 * w]; sum += l * l }
  return sum
}

function CardResult({ found, kin, graded, ask, version, onVersion, onGrade, shot, log, onKept, onPick, onNext, onSearch }: { found: Extract<Found, { kind: 'card' }>; kin?: Seen[]; graded?: Grade; ask?: Ask; version?: string; onVersion: (v?: string) => void; onGrade: (g: Grade | null) => void; shot: string; log?: string; onKept: (value: number | null) => void; onPick: (c: Card, price: Price | null | undefined) => void; onNext: () => void; onSearch: (name: string) => void }) {
  const col = useCollection()
  const [card, setCard] = useState<Card>(found.sure ?? found.top[0])
  const [others, setOthers] = useState(!found.sure)
  // Le même dessin existe dans d'autres collections, à un autre prix : on les montre toutes, la carte trouvée d'abord
  const [all, setAll] = useState(found.top)
  useEffect(() => { if (!kin?.length) return; let ok = true; void cardsOf(kin).then(l => { if (ok) setAll(a => [...a, ...l.filter(c => !a.some(x => x.key === c.key))]) }).catch(() => {}); return () => { ok = false } }, [kin])
  /** Rééditée ailleurs avec le même numéro : lui non plus ne les départage pas */
  const twinNumber = all.some(c => c.setId !== card.setId && c.number === card.number)
  const sets = new Set(all.filter(c => c.setId !== card.setId).map(c => c.setId)).size
  const [got, setGot] = useState<{ key: string; p: Price | null } | null>(null)
  const price = got?.key === card.key ? got.p : undefined
  const [done, setDone] = useState<'owned' | 'wish' | null>(null)
  // Une carte géante (XXL) a la même image que la normale : la caméra ne peut pas voir sa taille, la personne le dit
  const [pair, setPair] = useState<{ normal: Card; jumbo: Card } | null>(null)
  useEffect(() => { if (card.setId === JUMBO_SET) return; let ok = true; setPair(null); jumboOf(card).then(j => { if (ok && j) setPair({ normal: card, jumbo: j }) }).catch(() => {}); return () => { ok = false } }, [card])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { let ok = true; priceFor(card).catch(() => null).then(p => { if (ok) { setGot({ key: card.key, p: p ?? null }); editScan(log, { price: p ?? null }) } }); return () => { ok = false } }, [card, log])
  // Dans un boîtier : la société, la note, et ce que vaut cette note
  const [grade, setG] = useState<Grade | null>(graded ?? null), [byHand, setByHand] = useState(!!ask), [by, setBy] = useState(graded?.by ?? ask?.by)
  const [est, setEst] = useState<{ k: string; e: GradedEstimate | null } | null>(null), gk = grade ? `${card.key} ${grade.by} ${grade.g}` : ''
  useEffect(() => { if (!grade || price === undefined) return; let ok = true; gradeValue(card, price, grade).catch(() => null).then(e => { if (ok) { setEst({ k: gk, e }); onGrade(withValue(grade, e)) } }); return () => { ok = false } }, [gk, price === undefined])
  const canGrade = useRights().graded
  const worth = est?.k === gk ? est.e : undefined
  const mark = (g: Grade | null) => { setG(g); setByHand(!!g); if (!g) setBy(undefined); onGrade(g) }
  /** Une note changée à la main : le certificat reste, les sous-notes lues ne valent plus */
  const choose = (b: string | undefined, g: string | undefined, top?: boolean) => { setBy(b); if (b && g) mark({ by: b, g, ...(grade?.cert ? { cert: grade.cert } : {}), ...(top && g === '10' && TOP[b] ? { top } : {}) }) }
  const have = col.owned[card.key]?.qty ?? 0, wished = !!col.wish?.[card.key]
  // Normale, reverse, holo : la même image, mais pas le même prix. Seules les versions qui existent pour cette carte sont proposées
  const [v, setV] = useState(version), [known, setKnown] = useState<{ key: string; list: string[] } | null>(null)
  useEffect(() => {
    let ok = true
    const poke = card.game === 'pokemon' && !isPokeTcgCard(card.id) && card.setId !== JUMBO_SET
    if (poke) pokemonDetail(card.id).then(d => { if (ok) setKnown({ key: card.key, list: versionsForGame('pokemon', d.versions) }) }).catch(() => {})
    return () => { ok = false }
  }, [card])
  const versions = known?.key === card.key ? known.list : [], on = v && versions.includes(v) ? v : versions[0]
  const lang = langRead(card, found.read), eur = copyValue(price, { v: on ?? 'normal', lang }, card)
  const pick = (c: Card) => { setCard(c); setV(undefined); onVersion(undefined); onPick(c, undefined); priceFor(c).catch(() => null).then(p => onPick(c, p ?? null)); setDone(null); editScan(log, { card: c, price: undefined, lang: langRead(c, found.read), done: undefined }); box.current?.scrollTo({ top: 0 }) }
  const add = () => { keepCard(card, price, lang, grade && withValue(grade, worth ?? null), v); editScan(log, { done: 'owned' }); setDone('owned'); setOthers(false); setByHand(false); onKept((grade ? worth?.eur : eur) ?? null); navigator.vibrate?.(25) }
  const wish = () => { keepWish(card, price); editScan(log, { done: 'wish' }); setDone('wish'); setOthers(false); onKept(0); navigator.vibrate?.(25) }
  return (
    <div className="scn-res">
    <div className="scn-hero">
      <div className={'scn-flip' + (done ? ' in' : '') + (grade ? ' slabbed' : '')} key={grade ? 'slab' : 'card'}>
        {grade ? <div className="scn-face"><Slab grade={grade} card={card} shine><CardFace card={card} big /></Slab></div> : <div className="scn-face" key={card.key}><CardFace card={card} big /></div>}
        <img className="scn-back" src={shot} alt="" />
      </div>
    </div>
    <div className="scn-sheet" ref={box}>
      <div className="scn-info">
        <h2>{card.name}</h2>
        <p className="scn-price">{grade ? (worth === undefined ? '…' : worth ? (worth.from === 'sales' ? '' : '≈ ') + fmt(worth.eur) : tr('Prix inconnu')) : price === undefined ? '…' : eur != null ? byHand ? <small>{tr('{p} sans gradation', { p: fmt(eur) })}</small> : fmt(eur) : tr('Prix inconnu')}</p>
        <p className="scn-sub">{lang && <LangTag code={lang} small />}{[card.setName, card.number && `n° ${card.number}`, have > 0 && !done && tr('Tu en as déjà {n}', { n: have })].filter(Boolean).join(', ')}</p>
        {grade && worth && <p className="scn-sub">{worth.from === 'sales' ? tn(worth.count ?? 1, 'D’après {n} vente eBay en {g}', 'D’après {n} ventes eBay en {g}', { g: `${grade.by} ${grade.g}` }) : worth.from === 'card' ? tr('Estimation, d’après ses ventes en {g}', { g: worth.base! }) : tr('Estimation, d’après la carte non gradée à {p}', { p: fmt(eur) })}</p>}
        {grade?.top && TOP[grade.by] && worth && <p className="scn-sub">{tr('Prix d’un {g} ordinaire. Un {t} se vend souvent plus cher.', { g: `${grade.by} 10`, t: TOP[grade.by] })}</p>}
      </div>
      {!grade && !done && versions.length > 1 && <div className="scn-gr v"><div role="group" aria-label={tr('Version')}>
        {versions.map(x => <button key={x} type="button" aria-pressed={x === on} onClick={() => { setV(x); onVersion(x) }}>{tr(versionLabel(x))}</button>)}
      </div></div>}
      {byHand && !done && <div className="scn-gr">
        {!grade && <p>{tr('Choisis la société et la note écrites sur l’étiquette.')}</p>}
        <div role="group" aria-label={tr('Société de gradation')}>{COMPANIES.map(c => <button key={c} type="button" aria-pressed={by === c} onClick={() => choose(c, grade?.g)}>{c}</button>)}</div>
        <div role="group" aria-label={tr('Note')}>{[...NOTES, '5', '4', '3', '2', '1'].map(n => <button key={n} type="button" aria-pressed={grade?.g === n} disabled={!by} onClick={() => choose(by, n)}>{n}</button>)}</div>
        {grade?.g === '10' && TOP[grade.by] && <div><button type="button" aria-pressed={!!grade.top} onClick={() => choose(grade.by, '10', !grade.top)}>{TOP[grade.by]}</button></div>}
      </div>}
      {done && <p className="scn-done" role="status"><ICheck />{done === 'wish' ? tr('Enregistrée dans tes envies') : have > 1 ? tr('Enregistrée, tu en as {n}', { n: have }) : tr('Enregistrée dans ta collection')}</p>}
      {!others && !done && sets > 0 && !grade && <button type="button" className="scn-kin" onClick={() => setOthers(true)}>
        <span>{tn(sets, 'Ce dessin existe aussi dans {n} autre collection', 'Ce dessin existe aussi dans {n} autres collections')}</span><b>{tr('Comparer')}</b>
      </button>}
      {others && !done && (
        <div className="scn-packs">
          <p>{all.length > 1 ? tr('Laquelle est la tienne ?') : tr('Vérifie que c’est la bonne')}{sets > 0 && <small>{twinNumber ? tr('Même dessin et même numéro : choisis la collection du booster ou du coffret d’où elle vient.') : tr('Même dessin, plusieurs collections : compare le numéro en bas de ta carte.')}</small>}</p>
          {all.length > 1 && <div className="scn-rail">
            {all.map(c => (
              <button key={c.key} type="button" className={'scn-mini' + (c.key === card.key ? ' on' : '')} aria-pressed={c.key === card.key} onClick={() => pick(c)} aria-label={[c.name, c.setName, c.number].filter(Boolean).join(', ')}>
                <CardFace card={c} /><small>{variant(c, all)}</small>{sets > 0 && c.number && <b className="num">{`n° ${c.number}`}</b>}
              </button>
            ))}
          </div>}
        </div>
      )}
      {!done && <div className="scn-links">
        {others ? <button type="button" className="link" onClick={() => onSearch(found.read.name ?? found.read.nameEn ?? '')}>{tr('Chercher à la main')}</button>
          : <button type="button" className="link" onClick={() => setOthers(true)}>{tr('Ce n’est pas ça')}</button>}
        {grade || byHand ? <>{!byHand && <button type="button" className="link" onClick={() => setByHand(true)}>{tr('Changer la note')}</button>}<button type="button" className="link" onClick={() => mark(null)}>{tr('Elle n’est pas gradée')}</button></>
          : canGrade && <button type="button" className="link" onClick={() => setByHand(true)}>{tr('Elle est gradée')}</button>}
        {pair && !grade && <button type="button" className="link" onClick={() => pick(card.setId === JUMBO_SET ? pair.normal : pair.jumbo)}>{card.setId === JUMBO_SET ? tr('C’est la taille normale') : tr('C’est une carte géante (XXL)')}</button>}
        <button type="button" className="link" onClick={onNext}>{tr('Continuer à scanner')}</button>
      </div>}
      <div className={'scn-acts stick' + (done || wished || grade || byHand ? '' : ' duo')}>
        {done ? <>
          <button type="button" className="btn primary" onClick={onNext}>{tr('Scanner la suivante')}</button>
          {done === 'owned' && <button type="button" className="btn" onClick={add}>{tr('Ajouter un autre exemplaire')}</button>}
        </> : <>
          <button type="button" className="btn primary" disabled={byHand && !grade} onClick={add}>{tr('Enregistrer dans ma collection')}</button>
          {!wished && !grade && !byHand && <button type="button" className="btn wish" onClick={wish} aria-label={tr('Mettre dans mes envies')} title={tr('Mettre dans mes envies')}><IHeart /></button>}
        </>}
      </div>
    </div>
    </div>
  )
}

/** Ce qui distingue une carte des autres proposées : sa version si elles sont de la même extension, sinon son extension. */
function variant(c: Card, all: Card[]): string {
  if (all.some(x => x.setId !== c.setId)) return c.setName ?? c.setId
  const v = [...c.name.matchAll(/[([]([^)\]]*[a-z][^)\]]*)[)\]]/g)].map(m => m[0]).join(' ')
  return v ? (getAppLang() === 'fr' ? variantFr(v) : v).replace(/[()[\]]/g, '') : all.some(x => x.number !== c.number) ? `n° ${c.number}` : tr('Version normale')
}

const PACK_LABEL: Record<PackType, () => string> = {
  loose: () => tr('Booster seul'), sleeved: () => tr('Sous étui carton'), blister: () => tr('Sous blister'), tripack: () => tr('Blister 3 boosters'),
}
/** Le produit scellé reconnu : le bon est déjà choisi, on dit combien, c'est rangé. L'emballage d'un booster est lu sur la photo ; on ne le demande qu'en cas de doute.
 *  `onPick` : la fiche « Ajouter un objet scellé » prend la suite. */
function SealedResult({ found, shot, log, onKept, onNext, onRetry, onPick, onHand }: { found: Extract<Found, { kind: 'sealed' }>; shot: string; log?: string; onKept: (value: number | null, n: number) => void; onNext: () => void; onRetry: () => void; onPick?: (x: TcgSealed) => void; onHand: () => void }) {
  const best = bestPack(found.read, found.items)
  const [item, setItem] = useState<TcgSealed | null>(best?.item ?? null)
  const [ask, setAsk] = useState(!best?.sure), [byHand, setByHand] = useState(false)
  const [qty, setQty] = useState(1), [buy, setBuy] = useState(''), [done, setDone] = useState(false)
  const setName = found.setLabel || (found.set?.name ?? ''), label = (x: TcgSealed) => found.labels[x.id] ?? x.name
  const title = (x: TcgSealed) => itemOf(found, x, byHand).name
  const show = (x: TcgSealed) => { const e = toEur(x.price); return e != null ? fmt(e) : tr('Prix inconnu') }
  const open = (x: TcgSealed, hand = false) => { setItem(x); setByHand(hand); editScan(log, { item: itemOf(found, x, hand), price: x.price }) }
  if (item) {
    const n = parseFloat(buy.replace(',', '.')), paid = Number.isFinite(n) && n >= 0 ? n : null
    const save = () => { if (onPick) { onPick(item); return } addSealedItem(itemOf(found, item, byHand), item.price, qty, paid); editScan(log, { done: 'sealed' }); setDone(true); const v = toEur(item.price); onKept(v == null ? null : v * qty, qty); navigator.vibrate?.(25) }
    const packs = packOf(item.name) ? byPack(found.items) : [], pack = packs.find(g => g.items.some(x => x.id === item.id))
    return (
      <div className="scn-res">
      <div className="scn-hero"><img className="scn-obj" src={shot} alt={tr('Ta photo')} /></div>
      <div className="scn-sheet">
        <div className="scn-info"><h2 className="long">{title(item)}</h2><p className="scn-price">{show(item)}</p>{!title(item).includes(setName) && <p className="scn-sub">{setName}</p>}
          {item.id === FR_BLISTER ? <p className="scn-sub">{tr('Blister français, sans carte promo. Estimé d’après le booster emballé en Europe.')}</p> : item.price?.shaky ? <p className="scn-sub">{tr('Prix instable : il a beaucoup bougé ce mois-ci.')}</p> : null}
          {item.price && <div className="scn-src"><PriceSource price={item.price} /></div>}</div>
        {!done && ask && packs.length > 1 && (
          <div className="scn-packs" role="radiogroup" aria-label={tr('Comment il est emballé')}>
            <p>{!found.read.pack || best?.sure ? tr('Comment il est emballé') : tr('Vérifie l’emballage, le prix change')}</p>
            <div>
              {packs.map(g => {
                const on = g === pack, x = on ? item : g.items[0]
                return <button key={g.pack} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => { if (!on) open(x) }}><span>{PACK_LABEL[g.pack]()}</span><b>{!on && g.items.length > 1 ? tr('dès {p}', { p: show(x) }) : show(x)}</b></button>
              })}
            </div>
          </div>
        )}
        {!done && ask && pack && pack.items.length > 1 && (
          <div className="scn-packs">
            <p>{pack.pack === 'blister' || pack.pack === 'tripack' ? tr('Quelle carte promo ?') : tr('Quel modèle ?')}</p>
            <div className="scn-rail">
              {pack.items.map(x => (
                <button key={x.id} type="button" aria-pressed={x.id === item.id} className={'scn-mini' + (x.id === item.id ? ' on' : '')} onClick={() => open(x, true)}>
                  {x.image ? <img src={x.image} alt="" loading="lazy" /> : <PackArt className="scn-noimg" game={found.game} cat={catOf(x.name)} name={label(x)} />}<small>{x.id === FR_BLISTER ? tr('Sans carte promo') : label(x).match(/\(([^()]+)\)\s*$/)?.[1] ?? label(x)}</small><b>{show(x)}</b>
                </button>
              ))}
            </div>
          </div>
        )}
        {done ? <p className="scn-done" role="status"><ICheck />{tr('Enregistré dans ton scellé')}</p> : !onPick && (
          <div className="scn-how">
            <div><span>{tr('Combien')}</span><div className="qty-mini"><button type="button" className="btn" aria-label={tr('Un de moins')} disabled={qty < 2} onClick={() => setQty(q => q - 1)}>−</button><b className="num" aria-live="polite">{qty}</b><button type="button" className="btn" aria-label={tr('Un de plus')} disabled={qty > 98} onClick={() => setQty(q => q + 1)}>+</button></div></div>
            <label><span>{tr('J’ai payé (pour un)')}</span><input className="field" inputMode="decimal" placeholder={tr('Facultatif')} value={buy} onChange={e => setBuy(e.target.value)} /></label>
          </div>)}
        {!done && <div className="scn-links"><button type="button" className="link" onClick={() => { if (!ask && packs.length > 1) setAsk(true); else setItem(null) }}>{tr('Ce n’est pas celui-là')}</button><button type="button" className="link" onClick={onRetry}>{tr('Reprendre la photo')}</button></div>}
        <div className="scn-acts stick">
          {done ? <><button type="button" className="btn primary" onClick={onNext}>{tr('Scanner le suivant')}</button><Link to="/collection/scelle" className="btn" data-close>{tr('Voir mon scellé')}</Link></>
            : <button type="button" className="btn primary" onClick={save}>{onPick ? tr('Choisir') : tr('Enregistrer dans mon scellé')}</button>}
        </div>
      </div>
      </div>
    )
  }
  return (
    <div className="scn-sheet pg">
      <div><h2 className="scn-sealed-title">{setName || tr('Objet scellé')}</h2>
        <p className="small muted" style={{ margin: '4px 0 0' }}>{tr('Touche le bon produit pour l’enregistrer.')}</p></div>
      <div className="scn-grid">
        {found.items.slice(0, 24).map(x => (
          <button key={x.id} type="button" className="scn-prod" onClick={() => (onPick ? onPick(x) : open(x, true))}>
            {x.image ? <img src={x.image} alt="" loading="lazy" /> : <PackArt className="scn-noimg" game={found.game} cat={catOf(x.name)} name={label(x)} />}
            <b>{label(x)}</b>
            <span>{show(x)}</span>
          </button>
        ))}
      </div>
      <div className="pg-foot"><button type="button" className="btn" onClick={onRetry}>{tr('Reprendre')}</button>{!onPick && <button type="button" className="btn grow" onClick={onHand}>{tr('Il n’y est pas')}</button>}</div>
    </div>
  )
}
/** `hand` : la personne a choisi ce produit précis. Sinon, sans carte promo sur la photo, on n'en invente pas une dans le nom. */
const itemOf = (f: Extract<Found, { kind: 'sealed' }>, x: TcgSealed, hand = false): ScanItem => ({ game: f.game, setName: f.setLabel || f.set?.name || '',
  name: !hand && !f.read.promo && ['blister', 'tripack'].includes(packOf(x.name) ?? '') ? noPromo(f.labels[x.id] ?? x.name) : f.labels[x.id] ?? x.name, kind: guessKind(x.name), image: x.image || undefined, src: x.src })

function ErrorSheet({ err, onNext, onClose, onHand }: { err: Err; onNext: () => void; onClose: () => void; onHand?: () => void }) {
  const go = useNavigate()
  const text: Record<Err, string> = {
    login: tr('Je n’ai pas reconnu cette carte à son image. Avec un compte gratuit, l’IA peut lire son nom et son numéro.'),
    limit: isOpen() ? tr('Tes scans par IA du mois sont finis. Tu peux encore reconnaître les cartes à leur image, ou chercher à la main.') : tr('Je n’ai pas reconnu cette carte, et tes lectures par l’IA sont finies pour aujourd’hui. Cherche-la à la main.'),
    missing: tr('Le scan ne répond pas pour l’instant. Réessaie plus tard.'),
    source: tr('Le scan ne répond pas pour l’instant. Réessaie plus tard.'),
    unreadable: tr('Je n’ai pas reconnu. Reprends la photo de plus près, sans reflet.'),
    nothing: tr('Je n’ai pas trouvé ce que j’ai lu dans le catalogue. Reprends la photo ou cherche à la main.'),
  }
  return (
    <div className="scn-sheet">
      <p className="scn-err">{text[err]}</p>
      <div className="row wrap" style={{ gap: 8 }}>
        {err === 'login' ? (
          <>
            <button type="button" className="btn primary" onClick={() => { onClose(); go('/compte?creer=1') }}>{tr('Créer mon compte')}</button>
            <button type="button" className="btn" onClick={() => { onClose(); go('/compte') }}>{tr('Connexion')}</button>
          </>
        ) : err !== 'limit' && (
          <button type="button" className="btn primary" onClick={onNext}>{tr('Reprendre la photo')}</button>
        )}
        {err === 'limit' && isOpen() && <button type="button" className="btn primary" onClick={() => { onClose(); go('/formules') }}>{tr('Voir les formules')}</button>}
        {err === 'limit' && <button type="button" className="btn primary" onClick={() => { onClose(); go('/amis') }}>{tr('Inviter un ami, 50 scans chacun')}</button>}
        {onHand && <button type="button" className="btn" onClick={onHand}>{tr('Chercher à la main')}</button>}
      </div>
    </div>
  )
}
