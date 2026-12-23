import type { Owned } from './store'

/** L'animation de lancement. Le début est dans index.html (il s'affiche avant le code) ; ici, la fin et les cartes à montrer. */
const KEY = 'cardora-launch-cards'
/** Le temps laissé à l'image pour arriver, puis celui de voir la carte retournée. */
const LOGO = 650, SEEN = 1000

/** L'appli est prête derrière : la carte s'ouvre dessus. */
export function openApp() {
  const l = document.getElementById('launch')
  if (!l) return
  const go = () => {
    l.classList.add('go')
    window.setTimeout(() => { l.remove(); document.documentElement.classList.remove('launching') }, 380)
  }
  // Deux images après la vraie page, pas avant : sinon on ouvrirait sur du vide. Et jamais plus de 3 s.
  const began = performance.now()
  const wait = () => {
    const page = document.querySelector('.main, .gate, .wl, .auth'), full = (page?.textContent?.length ?? 0) > 60
    if (!full && performance.now() - began < 3000) { window.setTimeout(wait, 40); return }
    // Carte retournée : on la laisse voir. Image pas encore là : on n'attend pas plus que le logo.
    const until = l.dataset.turn ? Number(l.dataset.turn) + SEEN : Number(l.dataset.t ?? 0) + LOGO
    if (performance.now() < until) { window.setTimeout(wait, 30); return }
    requestAnimationFrame(() => requestAnimationFrame(go))
  }
  wait()
}

/** Garde l'adresse des images de tes 5 cartes les plus chères (différentes), pour le prochain lancement. */
export async function keepLaunchCards(owned: Record<string, Owned>) {
  const { unitValue } = await import('./store')
  const pics = [...new Set(Object.values(owned).filter(o => o.card.image).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).map(o => o.card.image!))].slice(0, 5)
  try { localStorage.setItem(KEY, JSON.stringify(pics)) } catch { /* navigation privée */ }
}
