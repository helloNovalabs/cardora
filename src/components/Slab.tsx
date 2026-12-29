import type { CSSProperties, ReactNode } from 'react'
import { picInLang } from '../lib/games'
import { t as tr } from '../lib/i18n'
import type { Grade } from '../lib/store'
import type { Card } from '../lib/types'

export const COMPANIES = ['PSA', 'CGC', 'BGS', 'SGC', 'PCA', 'CollectAura', 'TAG', 'ACE']
export const NOTES = ['10', '9.5', '9', '8.5', '8', '7', '6']
/** Le 10 au-dessus du 10 : son étiquette est différente, et il se vend plus cher */
export const TOP: Record<string, string> = { CGC: 'Pristine', BGS: 'Black Label', PCA: '10+', TAG: 'Pristine' }

/** Les mots écrits à côté de la note, relevés sur de vraies étiquettes. Pas relevé : rien n'est écrit. */
const WORDS: Record<string, Record<string, string>> = {
  PSA: { '10': 'GEM MT', '9': 'MINT', '8.5': 'NM-MT+', '8': 'NM-MT', '7': 'NM', '6': 'EX-MT', '5': 'EX', '4': 'VG-EX', '3': 'VG', '2': 'GOOD', '1': 'PR' },
  CGC: { '10': 'GEM MINT', '9.5': 'MINT+', '9': 'MINT', '8.5': 'NM/MINT+', '8': 'NM/MINT', '7': 'NEAR MINT', '6': 'EX/NM' },
  BGS: { '10': 'PRISTINE', '9.5': 'GEM MINT', '9': 'MINT', '8.5': 'NM-MT+', '8': 'NM-MT', '7': 'NEAR MINT', '6': 'EX-MT' },
  SGC: { '10': 'GM', '9.5': 'MT+', '9': 'MT', '8.5': 'NM MT+', '8': 'NM MT', '7': 'NM', '6': 'EX NM' },
  PCA: { '10': 'Gem mint', '9': 'Proche du neuf' }, CollectAura: { '9.5': 'Mint+' },
  TAG: { '10': 'GEM MINT', '9': 'MINT', '8.5': 'NM MT+', '8': 'NM MT' }, ACE: { '10': 'GEM MINT', '9': 'MINT' },
}
const SUBS = ['CENTERING', 'CORNERS', 'EDGES', 'SURFACE']
/** Ces deux sociétés impriment l'illustration de la carte sur l'étiquette */
const ART = ['CollectAura', 'ACE'], BAR = ['PSA', 'CGC', 'ACE']

/** Une carte gradée dans son boîtier : la forme, les couleurs et la place de chaque chose suivent la vraie étiquette de la société.
 *  Le nom de la société est écrit, son logo n'est pas recopié. `children` : la carte (sinon son image).
 *  `mini` : dans une grille, l'étiquette ne garde que la société et la note, en plus gros. */
export function Slab({ grade, card, children, className = '', shine, mini, style }: { grade: Pick<Grade, 'by' | 'g' | 'cert' | 'top' | 'subs'>; card: Card; children?: ReactNode; className?: string; shine?: boolean; mini?: boolean; style?: CSSProperties }) {
  const { by, g, cert, subs } = grade, n = parseFloat(g), top = n >= 10 && !!grade.top && !!TOP[by]
  const word = top && by !== 'PCA' ? 'PRISTINE' : WORDS[by]?.[g], art = ART.includes(by) && !card.extra?.noFr ? picInLang(card) : ''
  const tone = by !== 'BGS' ? '' : n >= 9.5 ? 'gold' : n >= 8.5 ? 'silver' : ''
  return (
    <div className={['slab', by.toLowerCase(), top ? 'top' : tone, shine && 'shine', mini && 'mini-slab', className].filter(Boolean).join(' ')} style={style} role="group" aria-label={tr('{c}, gradée {g}', { c: card.name, g: `${by} ${g}${top ? ` ${TOP[by]}` : ''}` })}>
      <div className="slab-label" aria-hidden>
        {art && <img className="sl-art" src={art} alt="" loading="lazy" draggable={false} />}
        <em className="sl-by">{by === 'BGS' ? 'BECKETT' : by === 'CollectAura' ? 'COLLECT AURA' : by}</em>
        {by === 'CGC' && !mini && <span className="sl-full">CERTIFIED GUARANTY COMPANY</span>}
        <div className="sl-in">
          {!mini && <div className="sl-t"><b>{card.name}</b>{card.setName && <span>{card.setName}</span>}{card.number && <span className="sl-no">#{card.number}</span>}
            {by === 'BGS' && subs?.length === 4 && <span className="sl-subs">{SUBS.map((s, i) => <span key={s}>{s} <i>{subs[i]}</i></span>)}</span>}
            {cert && BAR.includes(by) && <span className="sl-bar" />}
          </div>}
          <div className="sl-g">{word && !mini && <small>{by === 'SGC' ? word.split(' ').map(w => <i key={w}>{w}</i>) : word}</small>}<strong>{g}{top && by === 'PCA' && '+'}</strong></div>
          {cert && !mini && <span className="sl-cert">{cert}</span>}
        </div>
      </div>
      <div className="slab-well">{children ?? (card.image ? <img src={card.image} alt="" /> : null)}</div>
    </div>
  )
}
