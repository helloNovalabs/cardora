import type { CatId } from './products'

/** La forme de l'emballage dessiné quand aucune photo n'existe (src/components/PackArt.tsx). */
export type Shape = 'pack' | 'display' | 'box' | 'deck' | 'blister' | 'tin'
const SHAPE: Record<CatId, Shape> = { booster: 'pack', display: 'display', etb: 'box', coffret: 'box', kit: 'box', lot: 'box', divers: 'box', tripack: 'blister', duopack: 'blister', blister: 'blister', pokebox: 'tin', minitin: 'tin', deck: 'deck' }
export const shapeOf = (cat: CatId): Shape => SHAPE[cat]

const FRONT = /^(?:display de boosters(?: à thème| exclusif)?|boosters? promo|booster bonus du|booster de démonstration|boosters?(?: \d+ cartes)?(?! des arbitres)|coffret fat pack|coffret de démarrage(?: 2 joueurs)?|coffret|blister|tripack|duopack|bundle|kit d[’']avant-première(?: de guilde)?|kit d[’']événement d[’']avant-première|deck (?:de démarrage|de structure|commander|champion)?)\s*(?:–\s*)?/i
const BACK = /\s*(?:-\s*)?\b(?:booster (?:pack|box|display)|prerelease (?:kit|pack)|fat pack|pre-rift kit|display)\b.*$/i
/** Ce qui est écrit sur l'emballage : le nom, sans le type (la forme le dit déjà) ni les parenthèses. Rien ne reste : le nom entier. */
export function packTitle(name: string): string {
  const short = name.replace(/\s*[[(][^\])]*[\])]/g, '').replace(/ \+ \d+ boosters de récompense$/, '').replace(/\/(?=\p{L}{4})/gu, '/ ').replace(FRONT, '').replace(BACK, '').replace(/^[-–:\s]+|[-–:\s]+$/g, '').trim()
  return short.length > 2 ? short[0].toUpperCase() + short.slice(1) : name
}

/** « Deck Champion Héritage (Ashe) » → « … – Ashe » : le modèle se lit alors sur l'emballage. */
export const withModel = (name: string) => name.replace(/\s*\(([^()]*)\)$/, ' – $1')

/** Le texte coupé en lignes de `max` lettres environ, sans couper un mot ; quatre lignes au plus, la dernière finit par « … ». */
export function lines(text: string, max: number, most = 4): string[] {
  const out: string[] = []
  for (const w of text.split(/\s+/)) {
    const last = out.length - 1
    if (last >= 0 && (/^[–:!?&+]$/.test(w) || out[last].length + w.length + 1 <= max)) out[last] += ' ' + w
    else out.push(w)
  }
  if (out.length <= most) return out
  return [...out.slice(0, most - 1), out[most - 1].replace(/[\s–:,]+$/, '') + '…']
}
