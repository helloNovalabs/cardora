import { useState } from 'react'
import { gameColor } from '../lib/games'
import { lines, packTitle, shapeOf } from '../lib/packArt'
import type { CatId } from '../lib/products'
import type { GameId } from '../lib/types'

/** Un carton mat foncé, un peu teinté à la couleur du jeu : les logos sont faits pour un fond sombre. */
const mix = (c: string, part: number, base: string) => `color-mix(in srgb, ${c} ${part}%, ${base})`

/** Ces logos sont écrits en noir : leur carton est clair. */
const LIGHT = new Set<GameId>(['dbs', 'sorcery', 'fab', 'vanguard', 'forceofwill', 'wow'])

/** Où écrire sur chaque forme : centre, haut, largeur et hauteur de la face libre. */
const SPOT = {
  pack: { x: 100, y: 34, w: 90, h: 132 }, display: { x: 92, y: 66, w: 150, h: 104 }, box: { x: 92, y: 42, w: 132, h: 138 },
  deck: { x: 92, y: 32, w: 94, h: 150 }, blister: { x: 100, y: 50, w: 104, h: 126 }, tin: { x: 100, y: 58, w: 144, h: 100 },
}

/** L'emballage d'un produit que personne n'a en photo : un carton uni à la bonne forme, le logo du jeu et le nom.
 *  Sans décor inventé, pour qu'on ne le prenne jamais pour la vraie boîte. Un seul <svg> : il se place comme une photo. */
export function PackArt({ game, cat, name, className = '' }: { game: GameId; cat: CatId; name: string; className?: string }) {
  const [bad, setBad] = useState(false)
  const shape = shapeOf(cat), s = SPOT[shape], color = gameColor(game)
  const light = LIGHT.has(game), ink = light ? '#1C1E24' : '#fff', soft = light ? '#5B5F69' : '#C9CCD4'
  const [face, side, top, edge] = light ? [mix(color, 7, '#F3F1EC'), mix(color, 12, '#D5D2CB'), mix(color, 7, '#E6E3DD'), mix(color, 10, '#BFBBB2')] : [mix(color, 20, '#15171C'), mix(color, 14, '#0B0C0F'), mix(color, 26, '#2A2D35'), mix(color, 24, '#3A3E48')]
  // « Héritage – Ashe » : l'extension en petit, le modèle en grand
  const parts = packTitle(name).split(/\s+[–-]\s+/), model = parts.length > 1 ? parts.pop()! : '', word = model || parts[0], main = word[0].toUpperCase() + word.slice(1), over = model ? parts.join(' – ') : ''
  const small = over ? lines(over, Math.floor(s.w / 5.4), 2) : [], room = s.h - 46 - small.length * 12
  const long = Math.max(...main.split(/\s+/).map(w => w.length))
  // La taille baisse tant que le nom ne tient pas : en largeur (le mot le plus long) et en hauteur (le nombre de lignes)
  let size = 20, text = [main]
  for (; size > 9; size--) { text = lines(main, Math.floor(s.w / (size * .6)), 9); if (long * size * .64 <= s.w && text.length * size * 1.12 <= room) break }
  if (size <= 9) text = lines(main, Math.floor(s.w / 5.6), Math.floor(room / 10))
  const logo = 32, tall = small.length * 12 + text.length * size * 1.12, y = s.y + (s.h - logo - 12 - tall) / 2, base = y + logo + 12
  return (
    <svg className={`pack-art ${className}`} viewBox="0 0 200 200" aria-hidden>
      <g stroke={edge} strokeWidth="1" strokeLinejoin="round">
        {shape === 'pack' && <>
          <path d="M50 14h100v172H50Z" fill={face} />
          <path d="M50 14h100v12H50ZM50 174h100v12H50Z" fill={side} />
          <path d="M56 14v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12M56 174v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12m8-12v12" />
        </>}
        {shape === 'display' && <>
          <path d="M14 64 32 40h154l-18 24Z" fill={top} /><path d="M168 64 186 40v108l-18 24Z" fill={side} /><path d="M14 64h154v108H14Z" fill={face} />
        </>}
        {shape === 'box' && <>
          <path d="M22 42 38 20h140l-16 22Z" fill={top} /><path d="M162 42 178 20v138l-16 24Z" fill={side} /><path d="M22 42h140v140H22Z" fill={face} />
        </>}
        {shape === 'deck' && <>
          <path d="M46 26 60 12h96l-14 14Z" fill={top} /><path d="M142 26 156 12v158l-14 16Z" fill={side} /><path d="M46 26h96v160H46Z" fill={face} />
        </>}
        {shape === 'blister' && <>
          <path fillRule="evenodd" d="M46 12h108a8 8 0 0 1 8 8v160a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8Zm42 10a4 4 0 0 0 0 8h24a4 4 0 0 0 0-8Z" fill={face} />
          <rect x="46" y="40" width="108" height="140" rx="6" fill="#fff" fillOpacity=".05" />
        </>}
        {shape === 'tin' && <>
          <rect x="20" y="36" width="160" height="134" rx="18" fill={side} /><rect x="20" y="36" width="160" height="124" rx="18" fill={face} /><path d="M20 58h160" fill="none" />
        </>}
      </g>
      {bad
        ? <rect x={s.x - 12} y={y + logo / 2} width="24" height="3" fill={ink} />
        : <image href={`/logos/${game === 'pokemonjp' || game === 'pokemonzh' ? 'pokemon' : game}.webp`} x={s.x - s.w * .4} y={y} width={s.w * .8} height={logo} preserveAspectRatio="xMidYMid meet" onError={() => setBad(true)} />}
      <g textAnchor="middle" style={{ fontFamily: 'inherit' }}>
        {small.map((l, i) => <text key={l} x={s.x} y={base + 8 + i * 12} fontSize="9.5" fontWeight="500" fill={soft}>{l}</text>)}
        {text.map((l, i) => <text key={i} x={s.x} y={base + small.length * 12 + size * .84 + i * size * 1.12} fontSize={size} fontWeight="700" fill={ink}>{l}</text>)}
      </g>
    </svg>
  )
}
