import { tcgImage, type TcgSealed } from './tcg'

/** Le nom de l'emballage français et sa photo, produit par produit (public/data/noms-produits.json, fait par scripts/noms-produits/faire.py).
 *  Nom vide : celui traduit par l'appli est bon. Photo : un fichier de /produits/, ou « =123 » : la photo du produit 123 chez TCGplayer (le même, vendu deux fois). */
type Row = [name: string, pic?: string]
export interface FrProduct { name: string; pic: string }

let job: Promise<Record<string, Row>> | null = null
const file = () => (job ??= fetch('/data/noms-produits.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<Record<string, Row>> }).catch(e => { job = null; throw e }))

export const readProduct = ([name, pic]: Row): FrProduct => ({ name, pic: !pic ? '' : pic[0] === '=' ? tcgImage(pic.slice(1)) : `/produits/${pic}` })
export async function frProducts(): Promise<(x: Pick<TcgSealed, 'id'>) => FrProduct | undefined> {
  const all = await file().catch((): Record<string, Row> => ({}))
  return x => (Object.hasOwn(all, x.id) ? readProduct(all[x.id]) : undefined)
}
/** « Boîte Légendes Azur – Dialga-ex » et « … – Kyogre-ex » : deux modèles du même produit. */
export const familyOf = (name: string) => name.split(' – ')[0]
