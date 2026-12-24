/** Chercher les bords partout dans une grande photo prend une seconde : à part, pour que l'écran ne se fige pas. */
import { locateFar } from './locate'

self.onmessage = (e: MessageEvent<{ id: number; views: Uint8Array[]; W: number; H: number }>) => {
  const { id, views, W, H } = e.data
  self.postMessage({ id, places: locateFar(views, W, H) })
}
