import { getAppLang } from './i18n'
import { getPokeLang } from './pokeLang'
import type { GameId } from './types'

/** La photo de l'emballage dans chaque langue (public/data/photos-langues.json) : langue → produit TCGplayer → photo.
 *  1 : notre fichier /emballages/<langue>/<produit>.webp. Sinon, une adresse chez pokemon.com, abrégée comme dans coffrets-fr.json.
 *  Un produit absent n'a pas de photo connue dans cette langue : il garde celle de TCGplayer. */
export type LangPics = Record<string, Record<string, 1 | string>>

let job: Promise<LangPics> | null = null
const file = () => (job ??= fetch('/data/photos-langues.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() as Promise<LangPics> }).catch(e => { job = null; throw e }))

/** Pokémon a un catalogue par langue ; les autres jeux suivent la langue de l'appli. */
export const picLang = (game: GameId) => (game === 'pokemon' ? getPokeLang() : getAppLang())
export function picIn(all: LangPics, lang: string, id: number): string {
  const v = all[lang]?.[id]
  return !v ? '' : v === 1 ? `/emballages/${lang}/${id}.webp` : 'https://www.pokemon.com/static-assets/content-assets/' + v.replace('~', '/img/trading-card-game/series/incrementals/')
}
export async function langPics(lang: string): Promise<(id: number) => string> {
  const all = await file().catch((): LangPics => ({}))
  return id => picIn(all, lang, id)
}
/** Les langues où l'emballage de ce produit est en photo chez nous, avec son adresse. */
export async function packPics(ids: number[]): Promise<Record<string, string>> {
  const all = await file().catch((): LangPics => ({})), out: Record<string, string> = {}
  for (const lang of Object.keys(all)) { const pic = ids.map(id => picIn(all, lang, id)).find(Boolean); if (pic) out[lang] = pic }
  return out
}
