/** La scène du Nouvel An : l'année en relief doré, de vraies cartes qui tournent autour, des feux d'artifice. Chargée seulement pendant la fête (three.js pèse lourd). */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera,
  PMREMGenerator, Points, PointsMaterial, Scene, Shape, ShapeGeometry, ShapePath, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, ACESFilmicToneMapping,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** Les chiffres de la police du logo (Anton), 2048 par cadratin. */
const DIGITS: Record<string, string> = {
  2: 'M62 0V84Q62 215 102.5 319.5Q143 424 207 513.5Q271 603 342 689Q411 773 473.5 861.5Q536 950 575.5 1053.5Q615 1157 615 1286Q615 1348 596.5 1392.5Q578 1437 520 1437Q432 1437 432 1280V1065H62Q61 1088 59.5 1117Q58 1146 58 1173Q58 1363 98 1495.5Q138 1628 239.5 1697.5Q341 1767 525 1767Q744 1767 865.5 1644Q987 1521 987 1293Q987 1138 947 1021.5Q907 905 841 809.5Q775 714 696 619Q640 552 587.5 482Q535 412 495 332H975V0Z',
  0: 'M506 -16Q283 -16 161.5 109Q40 234 40 469V1263Q40 1511 155.5 1643.5Q271 1776 506 1776Q742 1776 857 1643.5Q972 1511 972 1263V469Q972 234 851 109Q730 -16 506 -16ZM506 308Q547 308 570 345Q593 382 593 428V1297Q593 1359 579.5 1405.5Q566 1452 506 1452Q446 1452 432.5 1405.5Q419 1359 419 1297V428Q419 382 442.5 345Q466 308 506 308Z',
  7: 'M145 1Q161 247 214 461Q267 675 336 859.5Q405 1044 469 1198L567 1435H70V1761H958V1569Q958 1463 923 1355Q888 1247 831 1117Q707 835 633.5 555.5Q560 276 543 1Z',
}
const U = 1 / 1000
function digit(d: string): Shape[] {
  const p = new ShapePath(); let x = 0, y = 0
  for (const [, c, a] of DIGITS[d].matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
    const n = a.trim() ? a.trim().split(/\s+/).map(Number) : []
    if (c === 'M') { [x, y] = n; p.moveTo((x - 506) * U, (y - 880) * U) }
    else if (c === 'Q') { p.quadraticCurveTo((n[0] - 506) * U, (n[1] - 880) * U, (n[2] - 506) * U, (n[3] - 880) * U); [x, y] = [n[2], n[3]] }
    else if (c !== 'Z') { if (c === 'L') [x, y] = n; else if (c === 'H') x = n[0]; else y = n[0]; p.lineTo((x - 506) * U, (y - 880) * U) }
  }
  return p.toShapes()
}

const CW = 0.63, CH = 0.88
function cardShape() {
  const s = new Shape(), w = CW / 2, h = CH / 2, r = 0.034
  s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h)
  s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h)
  return s
}
/** L'image couvre toute la face : les coordonnées de la forme deviennent celles de l'image. */
function face() {
  const g = new ShapeGeometry(cardShape(), 6), p = g.attributes.position, uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / CW + 0.5; uv[i * 2 + 1] = p.getY(i) / CH + 0.5 }
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  return g
}
/** Un point de lumière rond, pour les feux d'artifice. */
function spark() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}

const COLORS = ['#FFD36B', '#FFF1C9', '#FF6B57', '#5FA8FF', '#7BE3A5']
const PER = 130, SHOTS = 7
const back = (t: number) => { const u = t - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u }
const out = (t: number) => 1 - (1 - t) ** 3
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export interface Fete { stop: () => void }
/** Démarre la scène dans ce canvas. `calm` : une image fixe, pour les personnes qui coupent les animations. Lève une erreur sans 3D : l'appelant montre l'année écrite. */
export function startFete(canvas: HTMLCanvasElement, year: number, { calm = false, cards = 9 }: { calm?: boolean; cards?: number } = {}): Fete {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.08
  const scene = new Scene(), cam = new PerspectiveCamera(32, 1, 0.1, 60), world = new Group()
  scene.add(world)
  const pm = new PMREMGenerator(r), env = pm.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environment = env; scene.environmentIntensity = 0.75
  const key = new DirectionalLight('#FFF3D6', 2.6); key.position.set(3, 4, 6); scene.add(key)
  const rim = new DirectionalLight('#6FA3FF', 2.2); rim.position.set(-5, 1, -3); scene.add(rim)

  // L'année
  const gold = new MeshStandardMaterial({ color: '#F0B53C', metalness: 1, roughness: 0.2 }), side = new MeshStandardMaterial({ color: '#A8701B', metalness: 1, roughness: 0.34 })
  const nums = [...String(year)].map((d, i, all) => {
    const g = new ExtrudeGeometry(digit(d), { depth: 0.34, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: 5, curveSegments: 14 })
    g.translate(0, 0, -0.17)
    const m = new Mesh(g, [gold, side]); m.position.x = (i - (all.length - 1) / 2) * 1.05
    world.add(m); return m
  })

  // Les cartes, en anneau penché autour de l'année
  const ring = new Group(); ring.position.y = -0.18; ring.rotation.set(0.2, 0, -0.1); scene.add(ring)
  const geo = face(), edge = new ExtrudeGeometry(cardShape(), { depth: 0.012, bevelEnabled: false, curveSegments: 6 }), load = new TextureLoader()
  edge.translate(0, 0, -0.006)
  const body = new MeshStandardMaterial({ color: '#F4F1E8', roughness: 0.6 }), textures: { dispose: () => void }[] = [], faces: MeshBasicMaterial[] = []
  const deck = Array.from({ length: cards }, (_, i) => {
    const g = new Group(), mat = new MeshBasicMaterial({ color: '#1B2233', side: DoubleSide, toneMapped: false }); faces.push(mat)
    load.load(`/lancement/${21 + (i * 4) % 15}.webp`, t => { if (dead) { t.dispose(); return } t.colorSpace = SRGBColorSpace; t.anisotropy = 4; textures.push(t); mat.map = t; mat.color = new Color('#FFFFFF'); mat.needsUpdate = true; if (calm) draw(9) })
    const a = new Mesh(geo, mat), b = new Mesh(geo, mat)
    a.position.z = 0.008; b.position.z = -0.008; b.rotation.y = Math.PI
    g.add(new Mesh(edge, body), a, b); ring.add(g); return g
  })

  // Les feux d'artifice : un seul nuage de points, découpé en bouquets
  const N = PER * SHOTS, pos = new Float32Array(N * 3).fill(999), col = new Float32Array(N * 3), dir = new Float32Array(N * 3)
  const pg = new BufferGeometry(); pg.setAttribute('position', new BufferAttribute(pos, 3)); pg.setAttribute('color', new BufferAttribute(col, 3))
  const tex = spark(), pmat = new PointsMaterial({ size: 0.27, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })
  const pts = new Points(pg, pmat); pts.frustumCulled = false; scene.add(pts)
  const shots = Array.from({ length: SHOTS }, () => ({ at: -9, x: 0, y: 0, z: 0, c: new Color() }))
  let next = 0, due = 0.9
  const fire = (t: number, x: number, y: number, z: number) => {
    const k = next++ % SHOTS, s = shots[k]
    Object.assign(s, { at: t, x, y, z }); s.c.set(COLORS[Math.floor(Math.random() * COLORS.length)])
    for (let i = 0; i < PER; i++) { // une boule régulière, un peu irrégulière
      const v = 1 - (2 * (i + 0.5)) / PER, q = Math.sqrt(1 - v * v), th = i * 2.39996, sp = 1.9 + Math.random() * 0.5, j = (k * PER + i) * 3
      dir[j] = Math.cos(th) * q * sp; dir[j + 1] = v * sp; dir[j + 2] = Math.sin(th) * q * sp
    }
  }

  let dead = false, raf = 0, wide = 1, px = 0, py = 0, sx = 0, sy = 0, spin = 0, push = 0, began = 0, last = 0, on = true
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(w, h, false)
    wide = w / h; cam.aspect = wide
    // L'année et l'anneau de cartes tiennent en largeur comme en hauteur
    const t = Math.tan((cam.fov * Math.PI) / 360)
    cam.position.set(0, 0.25, Math.max(3.05 / (t * wide), 1.95 / t) + 0.6); cam.lookAt(0, -0.32, 0); cam.updateProjectionMatrix()
    if (calm) draw(9)
  }
  function draw(t: number) {
    const tall = wide < 0.9
    nums.forEach((m, i) => {
      const k = clamp((t - 0.15 - i * 0.14) / 0.95), e = k ? back(k) : 0
      m.scale.setScalar(Math.max(0.001, e)); m.rotation.y = (1 - out(k)) * -Math.PI * 1.5 + Math.sin(t * 0.9 + i * 0.55) * 0.13
      m.position.y = Math.sin(t * 1.15 + i * 0.7) * 0.045
    })
    world.rotation.set(sy * 0.16, sx * 0.34, 0)
    ring.rotation.x = (tall ? 0.62 : 0.3) + sy * 0.1
    const open = out(clamp((t - 0.35) / 1.5)), rx = 2.75, rz = tall ? 2.6 : 2.1
    deck.forEach((g, i) => {
      const a = (i / cards) * Math.PI * 2 + spin + t * 0.2
      g.position.set(Math.cos(a) * rx * open, Math.sin(a * 2 + 1) * 0.16 * open, Math.sin(a) * rz * open)
      g.rotation.set(0, -a * 0.18 + Math.sin(a) * 0.35 + (1 - open) * 6, Math.cos(a) * -0.12); g.scale.setScalar(Math.max(0.001, open) * 1.06)
    })
    for (let k = 0; k < SHOTS; k++) {
      const s = shots[k], age = t - s.at, live = age >= 0 && age < 1.9, d = live ? 1 - Math.exp(-age * 2.4) : 0, f = live ? (1 - age / 1.9) ** 1.4 : 0
      for (let i = 0; i < PER; i++) {
        const j = (k * PER + i) * 3
        pos[j] = live ? s.x + dir[j] * d : 999; pos[j + 1] = s.y + dir[j + 1] * d - age * age * 0.22; pos[j + 2] = s.z + dir[j + 2] * d
        const tw = f * (age > 0.9 && (i + Math.floor(age * 14)) % 3 === 0 ? 0.35 : 1)
        col[j] = s.c.r * tw; col[j + 1] = s.c.g * tw; col[j + 2] = s.c.b * tw
      }
    }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true
    r.render(scene, cam)
  }
  const span = () => { const h = Math.tan((cam.fov * Math.PI) / 360) * (cam.position.z + 3.5); return [h * wide, h] }
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop)
    if (!began) began = last = now
    // Page restée cachée : on reprend là où on en était, sans saut
    const dt = Math.min(0.05, (now - last) / 1000); began += now - last - dt * 1000; last = now
    const t = (now - began) / 1000
    sx += (px - sx) * Math.min(1, dt * 5); sy += (py - sy) * Math.min(1, dt * 5)
    spin += push * dt; push *= Math.exp(-dt * 1.6)
    if (t > due) { const [w, h] = span(); fire(t, (Math.random() * 2 - 1) * w * 0.8, h * (0.15 + Math.random() * 0.6), -3.5 + Math.random() * 0.8); due = t + 0.55 + Math.random() * 0.8 }
    draw(t)
  }
  const play = () => { cancelAnimationFrame(raf); if (!dead && !calm && on && !document.hidden) { if (began) { const n = performance.now(); began += n - last; last = n } raf = requestAnimationFrame(loop) } }

  // Le doigt ou la souris : on fait tourner les cartes, et un appui lance une fusée
  let held: number | null = null, moved = 0
  const rel = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1] }
  const move = (e: PointerEvent) => { [px, py] = rel(e); if (held != null) { const d = e.clientX - held; held = e.clientX; moved += Math.abs(d); spin += d * -0.004; push = d * -0.12 } }
  const down = (e: PointerEvent) => { held = e.clientX; moved = 0 }
  const up = (e: PointerEvent) => { if (held != null && moved < 8 && last) { const [x, y] = rel(e), [w, h] = span(), v = new Vector3(x * w, -y * h, -3.5); fire((last - began) / 1000, v.x, v.y, v.z) } held = null }
  const leave = () => { px = py = 0; held = null }
  if (!calm) { canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', leave); canvas.addEventListener('pointerleave', leave) }
  const ro = new ResizeObserver(size); ro.observe(canvas)
  // Rien ne tourne quand on ne la voit pas : la batterie du téléphone
  const io = new IntersectionObserver(es => { on = es[es.length - 1].isIntersecting; play() }); io.observe(canvas)
  document.addEventListener('visibilitychange', play)
  size()

  return { stop() {
    dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', play)
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', leave); canvas.removeEventListener('pointerleave', leave)
    nums.forEach(m => m.geometry.dispose()); for (const x of [geo, edge, pg, gold, side, body, pmat, tex, env, pm, ...faces, ...textures]) x.dispose()
    r.dispose()
  } }
}
