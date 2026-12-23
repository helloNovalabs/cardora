import { MAX_PHOTO } from './friendData'

/** Le cadrage d'une photo dans un carré de côté 1 : z = zoom (1 = la photo remplit juste le cadre), x et y = décalage de son centre. */
export interface View { z: number; x: number; y: number }
export const START: View = { z: 1, x: 0, y: 0 }
export const MAX_ZOOM = 5

/** La taille de la photo dans le cadre. */
export const drawn = (w: number, h: number, z: number) => { const m = Math.min(w, h) || 1; return { w: (w / m) * z, h: (h / m) * z } }

/** Le zoom reste raisonnable, et la photo couvre toujours tout le cadre. */
export function hold(w: number, h: number, v: View): View {
  const z = Math.min(MAX_ZOOM, Math.max(1, v.z)), d = drawn(w, h, z)
  const lim = (n: number, size: number) => { const m = (size - 1) / 2; return Math.min(m, Math.max(-m, n)) + 0 }
  return { z, x: lim(v.x, d.w), y: lim(v.y, d.h) }
}

/** Zoomer sans que le point visé (mesuré depuis le centre du cadre) bouge. */
export function zoomAt(w: number, h: number, v: View, z: number, px = 0, py = 0): View {
  const to = Math.min(MAX_ZOOM, Math.max(1, z)), k = to / v.z
  return hold(w, h, { z: to, x: px - (px - v.x) * k, y: py - (py - v.y) * k })
}

/** La photo cadrée, en JPEG assez léger pour la base. `ratio` : la largeur du cadre pour une hauteur de 1 (3 pour une bannière).
 *  Dans un cadre allongé, les calculs ci-dessus reçoivent la hauteur de la photo multipliée par `ratio` : tout y est mesuré en part du cadre. */
export function cropPhoto(img: HTMLImageElement, v: View, side = 256, ratio = 1, max = MAX_PHOTO): string | null {
  const c = document.createElement('canvas'); c.width = side; c.height = Math.round(side / ratio)
  const x = c.getContext('2d')
  if (!x) return null
  const d = drawn(img.naturalWidth, img.naturalHeight * ratio, v.z)
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height)
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, (0.5 + v.x - d.w / 2) * c.width, (0.5 + v.y - d.h / 2) * c.height, d.w * c.width, d.h * c.height)
  for (const q of [0.88, 0.8, 0.7, 0.55, 0.4, 0.25]) { const s = c.toDataURL('image/jpeg', q); if (s.length <= max) return s }
  return null
}
