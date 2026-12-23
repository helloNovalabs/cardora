/**
 * Scryfall (Magic) n'accepte que 2 recherches et 10 autres demandes par seconde ; au-delà il bloque 30 secondes
 * (scryfall.com/docs/api/rate-limits). Ses demandes passent donc une par une, espacées, et on attend la fin d'un blocage.
 */
export const isScryfall = (url: string) => url.startsWith('https://api.scryfall.com/')
/** L'attente demandée après une adresse, en millièmes de seconde. */
export const gapOf = (url: string) => (/\/cards\/(search|named|random|collection)\b/.test(url) ? 560 : 110)
export const BLOCKED = 31_000

type Tools = { get: (url: string, init?: RequestInit) => Promise<Response>; now: () => number; wait: (ms: number) => Promise<void>; online: () => boolean }
const TOOLS: Tools = { get: (u, i) => fetch(u, i), now: () => Date.now(), wait: ms => new Promise(r => setTimeout(r, ms)), online: () => navigator.onLine }

export function makePolite(t: Tools = TOOLS) {
  let line: Promise<unknown> = Promise.resolve(), free = 0
  /** Attend son tour, puis part : la réponse des autres n'est pas attendue, seulement l'écart. */
  const turn = (url: string) => {
    const mine = line.then(async () => {
      for (let left = free - t.now(); left > 0; left = free - t.now()) await t.wait(left)
      free = t.now() + gapOf(url)
    })
    line = mine
    return mine
  }
  return async (url: string, init?: RequestInit): Promise<Response> => {
    if (!isScryfall(url)) return t.get(url, init)
    for (let again = 0; ; again++) {
      await turn(url)
      // Le blocage arrive sans autorisation de lecture : le navigateur n'en montre qu'une « panne de réseau »
      const res = await t.get(url, init).catch(e => { if (again >= 1 || !t.online()) throw e; return null })
      if (res && (res.status !== 429 || again >= 1)) return res
      free = Math.max(free, t.now() + BLOCKED)
    }
  }
}
export const politeFetch = makePolite()
