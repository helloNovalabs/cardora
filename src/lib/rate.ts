/** Le taux du jour (Banque centrale européenne) : 1 dollar en euros. Gardé sur l'appareil, relu une fois par jour. */
const KEY = 'cardora-usd-eur', URL = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR'
/** Un taux possible : tout le reste est une erreur de la source */
export const okRate = (x: unknown): x is number => typeof x === 'number' && x > 0.6 && x < 1.5

const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as { r: number; t: number } | null } catch { return null } })()
/** Taux de secours : celui du 21 décembre 2026 */
export let USD_TO_EUR = okRate(saved?.r) ? saved.r : 0.934

/** Relit le taux s'il a plus de 12 heures. Dit si le chiffre a changé. */
export async function loadRate(): Promise<boolean> {
  if (saved && Date.now() - saved.t < 12 * 3600_000) return false
  try {
    const r = ((await (await fetch(URL)).json()) as { rates?: { EUR?: number } }).rates?.EUR
    if (!okRate(r)) return false
    const changed = r !== USD_TO_EUR
    USD_TO_EUR = r
    localStorage.setItem(KEY, JSON.stringify({ r, t: Date.now() }))
    return changed
  } catch { return false }
}
