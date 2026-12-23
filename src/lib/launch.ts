import type { Owned } from './store'

/** L'animation de lancement. Le début est dans index.html (il s'affiche avant le code) ; ici, la fin et les cartes à montrer. */
const KEY = 'cardora-launch-cards'
/** Assez pour lire le nom, pas assez pour faire attendre */
const LEAST = 1250

/** L'appli est prête derrière : le nom va prendre sa place dans l'en-tête, le reste s'efface. */
export function openApp() {
  const l = document.getElementById('launch')
  if (!l) return
  const go = () => {
    // Deux en-têtes existent (téléphone et ordinateur) : on prend le logo visible
    const svg = l.querySelector('svg'), to = [...document.querySelectorAll('.brand .logo')].map(x => x.getBoundingClientRect()).find(r => r.width > 0 && r.bottom > 0 && r.top < innerHeight / 3)
    if (svg && to) {
      const from = svg.getBoundingClientRect(), k = to.height / from.height
      svg.style.transform = `translate(-50%, -50%) translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${k})`
    } else { l.classList.add('off'); document.documentElement.classList.remove('launching') }
    l.classList.add('go')
    window.setTimeout(() => { document.documentElement.classList.remove('launching'); l.remove() }, 560)
  }
  // Deux images après la vraie page, pas avant : sinon on ouvrirait sur du vide. Et jamais plus de 3 s.
  const began = performance.now()
  const wait = () => {
    const page = document.querySelector('.main, .gate, .wl, .au'), full = (page?.textContent?.length ?? 0) > 60
    if (!full && performance.now() - began < 3000) { window.setTimeout(wait, 40); return }
    window.setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(go)), Math.max(0, LEAST - (performance.now() - Number(l.dataset.t ?? 0))))
  }
  wait()
}

/** Les photos One Piece portent un gros « SAMPLE » : elles passent après les autres. */
const stamped = (o: Owned) => (o.card.game === 'onepiece' ? 1 : 0)

/** Garde l'adresse des grandes images de tes 9 cartes les plus chères (différentes), pour le prochain lancement. */
export async function keepLaunchCards(owned: Record<string, Owned>) {
  const { unitValue } = await import('./store')
  const pics = [...new Set(Object.values(owned).filter(o => o.card.image).sort((a, b) => stamped(a) - stamped(b) || (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).map(o => o.card.image!.replace(/\/low\.webp$/, '/high.webp')))].slice(0, 9)
  try { localStorage.setItem(KEY, JSON.stringify(pics)) } catch { /* navigation privée */ }
}
