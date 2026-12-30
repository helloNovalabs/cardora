/** L'animation de lancement. Tout est dans index.html (elle s'affiche avant le code) ; ici, seulement la fin. */
/** Le temps de lire la phrase et de voir les cartes défiler, pas plus */
const LEAST = 1900

/** L'appli est prête derrière : le lancement s'efface. */
export function openApp() {
  const l = document.getElementById('launch')
  if (!l) return
  const go = () => {
    document.documentElement.classList.remove('launching')
    // La barre du téléphone reprend sa couleur, sauf si le thème l'a déjà changée
    const bar = document.querySelector<HTMLMetaElement>('meta[name=theme-color]')
    if (bar && l.dataset.bar && bar.content === '#08080A') bar.content = l.dataset.bar
    l.classList.add('go')
    window.setTimeout(() => l.remove(), 360)
  }
  // Deux images après la vraie page, pas avant : sinon on ouvrirait sur du vide. Et jamais plus de 3 s.
  const began = performance.now()
  const wait = () => {
    const page = document.querySelector('.main, .gate, .wl, .au, .crash'), full = (page?.textContent?.length ?? 0) > 60
    if (!full && performance.now() - began < 3000) { window.setTimeout(wait, 40); return }
    window.setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(go)), Math.max(0, LEAST - (performance.now() - Number(l.dataset.t ?? 0))))
  }
  wait()
}
