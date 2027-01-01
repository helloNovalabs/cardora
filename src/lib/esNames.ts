import { getAppLang } from './i18n'

/** Les noms espagnols des produits fermés. Le type d'emballage est traduit ; le nom de l'extension seulement quand on connaît l'officiel (Pokémon). */
const TYPES: [RegExp, string][] = ([
  ['Pok[eé]mon Center Elite Trainer Box', 'Caja de Entrenador Élite Pokémon Center'], ['Elite Trainer Box', 'Caja de Entrenador Élite'],
  ['Play Booster (?:Box|Display)', 'Caja de sobres de juego'], ['Play Booster Pack', 'Sobre de juego'],
  ['Collector Booster (?:Box|Display)', 'Caja de sobres de coleccionista'], ['Collector Booster Pack', 'Sobre de coleccionista'],
  ['Set Booster (?:Box|Display)', 'Caja de sobres de edición'], ['Set Booster Pack', 'Sobre de edición'],
  ['Draft Booster (?:Box|Display)', 'Caja de sobres de draft'], ['Draft Booster Pack', 'Sobre de draft'],
  ['Booster (?:Display Box|Box|Display)', 'Caja de sobres'], ['Booster Bundle', 'Pack de sobres'], ['(?:3|Three)[- ]Pack Blister', 'Blíster de 3 sobres'], ['(?:2|Two)[- ]Pack Blister', 'Blíster de 2 sobres'],
  ['Blister Pack', 'Blíster'], ['Booster Pack', 'Sobre'], ['Commander Deck', 'Mazo de Commander'], ['Structure Deck', 'Baraja de Estructura'], ['Starter Deck', 'Mazo de inicio'], ['Starter Set', 'Set de inicio'],
  ['Theme Deck', 'Mazo temático'], ['Battle Deck', 'Mazo de combate'], ['Trial Deck', 'Mazo de prueba'], ['Ultra[- ]Premium Collection', 'Colección Ultra Premium'], ['Super[- ]Premium Collection', 'Colección Súper Premium'],
  ['Premium Collection', 'Colección Premium'], ['Special Collection', 'Colección Especial'], ['Collection Box', 'Caja de colección'], ['Gift Box', 'Caja de regalo'], ['Gift Bundle', 'Bundle de regalo'],
  ['Promo(?:tion|tional)? Pack', 'Sobre promocional'], ['Mini Tin', 'Minilata'], ['Tin', 'Lata'],
] as [string, string][]).map(([en, es]) => [new RegExp(`^(.*?)\\s*\\b${en}(?=$|\\s*[-–:([])(.*)$`, 'i'), es])

/** « Delta Reign Booster Pack » → « Sobre Dominio Delta ». Un type qu'on ne connaît pas garde son nom d'origine. */
export function sealedToEs(name: string, sets: Record<string, string> = {}): string {
  for (const [re, es] of TYPES) {
    const m = name.match(re)
    if (!m) continue
    let what = m[1].replace(/[\s:–-]+$/, '').trim(), tail = m[2]
    for (const en of Object.keys(sets).sort((a, b) => b.length - a.length)) if (what.includes(en)) { what = what.replace(en, sets[en]); break }
    if (es.includes('Pokémon Center')) tail = tail.replace(/\s*\(Exclusive\)/i, '')
    return [es, what].filter(Boolean).join(' ') + tail.replace(/^\s*(?=[-–([])/, ' ').trimEnd()
  }
  return name
}

let job: Promise<Record<string, string>> | null = null
/** Les extensions Pokémon, anglais → espagnol officiel (TCGdex). */
const sets = () => (job ??= fetch('/data/series-es.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<Record<string, string>> }).catch(() => { job = null; return {} }))
/** Comment nommer un produit quand l'appli est en espagnol ; sinon rien à changer. */
export async function esNamer(game: string): Promise<((name: string) => string) | null> {
  if (getAppLang() !== 'es') return null
  const known = game === 'pokemon' ? await sets() : {}
  return n => sealedToEs(n, known)
}
