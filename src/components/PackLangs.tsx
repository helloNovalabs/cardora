import { useEffect, useState } from 'react'
import { t as tr } from '../lib/i18n'
import { gameInFr, GAMES } from '../lib/games'
import { packPics, picLang } from '../lib/photosLangues'
import { POKE_CARDS } from '../lib/pokeLang'
import { tcgImage } from '../lib/tcg'
import type { GameId } from '../lib/types'

/** Les langues de l'emballage, sous la photo : on touche une langue pour voir sa boîte.
 *  Quand on n'a que la photo anglaise, c'est écrit : la boîte reçue sera dans une autre langue.
 *  Les boîtes en métal Pokémon sont imprimées en anglais, même en Europe : leur photo est déjà la bonne. */
export function PackLangs({ game, id, name, image, shown, onPick }: { game: GameId; id: number; name: string; image: string; shown: string; onPick: (pic: string) => void }) {
  const want = picLang(game), en = tcgImage(id)
  const [pics, setPics] = useState<Record<string, string>>({})
  useEffect(() => { let live = true; packPics([id]).then(p => { if (live) setPics(p) }); return () => { live = false } }, [id])
  const all: Record<string, string> = { ...pics, en: pics.en ?? en }
  // La photo de départ : celle de la langue voulue, sauf si c'est celle de TCGplayer
  if (image && image !== en) all[want] = image
  const langs = POKE_CARDS.filter(l => all[l.code])
  if (langs.length > 1) return (
    <p className="pp-lang"><span>{tr('Emballage')}</span>{langs.map(l => (
      <button key={l.code} type="button" aria-pressed={all[l.code] === shown} onClick={() => onPick(all[l.code])}>{tr(l.label)}</button>
    ))}</p>
  )
  const printed = GAMES.some(g => g.id === game && gameInFr(g))
  const tin = game === 'pokemon' && /\btins?\b/i.test(name)
  return want !== 'en' && image === en && printed ? <p className="pp-lang"><span>{tin ? tr('Boîte imprimée en anglais, même en Europe') : tr('Photo de l’emballage anglais')}</span></p> : null
}
