import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '../lib/i18n'
import '../tour.css'

/**
 * Le tour de l'appli sur la page d'entrée : un téléphone reste à l'écran pendant qu'on fait défiler,
 * son écran change à chaque étape (captures de l'appli, public/tour). Ce dont on parle est entouré
 * au feutre, avec un petit mot écrit à la main sur un post-it, comme quand on montre l'appli à un pote.
 * Sur téléphone, chaque étape a son propre petit téléphone au-dessus du texte.
 */
interface Step {
  shot: string
  color: string
  title: string
  text: string
  /** Zone entourée sur la capture, en % de l'écran : gauche, haut, largeur, hauteur */
  spot: [number, number, number, number]
  note: string
}

const STEPS: Step[] = [
  {
    shot: 'home', color: '#FDE047', title: 'Tu ouvres l’appli, tu sais où t’en es',
    text: 'La valeur de toutes tes cartes, ta plus chère, et ce qui a bougé depuis ta dernière visite.',
    spot: [3, 12, 94, 16.5], note: 'ce que vaut tout ton classeur, ce matin',
  },
  {
    shot: 'rayons', color: '#A78BFA', title: 'Chaque jeu rangé comme en boutique',
    text: 'Pokémon par série, Yu-Gi-Oh! en boosters, decks de structure et boîtes métal, Lorcana par chapitre. Tu retrouves une extension en deux secondes, par son nom ou son code.',
    spot: [3, 35.5, 94, 30], note: 'boosters, decks, promos : chacun son rayon',
  },
  {
    shot: 'classeur', color: '#2DD4BF', title: 'Tu coches ce que t’as, il te dit ce qui manque',
    text: 'Ouvre une extension et coche tes cartes. Cardora calcule combien il te faut pour la finir, et te montre les cartes les moins chères pour avancer.',
    spot: [3, 33, 94, 23], note: 'ce qu’il reste à payer pour finir 151',
  },
  {
    shot: 'carte', color: '#FB7185', title: 'Le prix d’une carte, au jour le jour',
    text: 'Relevé chaque jour sur Cardmarket ou TCGplayer, avec la tendance sur 30 jours. Pratique avant d’acheter, ou avant un échange avec un pote.',
    spot: [2, 75.5, 92, 10.5], note: 'son prix du jour, et s’il monte ou descend',
  },
  {
    shot: 'ajouter', color: '#60A5FA', title: 'Ajouter une carte prend trois secondes',
    text: 'Tu vises la carte avec l’appareil photo et Cardora la reconnaît, même en japonais. Sinon tu tapes son nom, ou tu importes ton ancien fichier.',
    spot: [3, 19.5, 94, 12.5], note: 'tu vises la carte, c’est rangé',
  },
  {
    shot: 'investir', color: '#4ADE80', title: 'Pour ceux qui achètent pour garder',
    text: 'Note ce que tu as payé, cartes et scellé. Tu vois ce que ça a pris sur une semaine, un mois ou un an.',
    spot: [3, 29, 94, 36], note: 'ce que t’as gagné depuis l’achat',
  },
  {
    shot: 'stats', color: '#F97316', title: 'Tes chiffres, sans tableur',
    text: 'Combien de cartes en tout, tes doubles, tes cartes gradées, et où tu en es dans chaque classeur.',
    spot: [3, 19, 94, 22], note: 'doubles, gradées, tout est compté',
  },
]

const src = (s: string) => `/tour/${s}.jpg`

/** Un rond tracé au feutre : pas parfait, il dépasse un peu où il se referme. */
function Scribble() {
  return (
    <svg className="tr-loop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      <path d="M 52 6 C 80 4, 96 16, 95 48 C 94 82, 77 95, 48 94 C 19 93, 6 79, 7 50 C 8 22, 22 8, 58 9 C 66 10, 72 12, 76 15" pathLength={1} />
    </svg>
  )
}

function Phone({ steps, on }: { steps: Step[]; on: number }) {
  const s = steps[on]
  const [x, y, w, h] = s.spot
  return (
    <div className="tr-hold" style={{ '--c': s.color } as CSSProperties}>
      <div className="tr-phone">
        <div className="tr-screen">
          <div className="tr-bar"><b>9:41</b><span /></div>
          <div className="tr-view"><div className="tr-img">
            {steps.map((st, i) => <img key={st.shot} src={src(st.shot)} alt="" draggable={false} loading={i < 2 ? 'eager' : 'lazy'} className={i === on ? 'on' : ''} />)}
            <span key={on} className="tr-spot" style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}><Scribble /></span>
          </div></div>
        </div>
      </div>
      <div key={'n' + on} className="tr-note" style={{ '--y': y + h / 2 + '%' } as CSSProperties}>{t(s.note)}</div>
    </div>
  )
}

export function Tour() {
  const [on, setOn] = useState(0)
  const refs = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i))
    }, { rootMargin: '-45% 0px -45% 0px' })
    refs.current.forEach(el => el && io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <section className="tr" id="appli" aria-labelledby="tr-h">
      <div className="tr-head">
        <h2 id="tr-h">{t('Un tour dans l’appli')}</h2>
        <p>{t('Des captures de Cardora, telles que tu les verras sur ton téléphone.')}</p>
      </div>
      <div className="tr-grid">
        <ol className="tr-steps">
          {STEPS.map((s, i) => (
            <li key={s.shot} ref={el => { refs.current[i] = el }} data-i={i} className={'tr-step' + (i === on ? ' on' : '')} style={{ '--c': s.color } as CSSProperties}>
              <div className="tr-mini" aria-hidden><Phone steps={[s]} on={0} /></div>
              <span className="tr-n" aria-hidden>{i + 1}</span>
              <h3>{t(s.title)}</h3>
              <p>{t(s.text)}</p>
            </li>
          ))}
        </ol>
        <div className="tr-stick" aria-hidden>
          <Phone steps={STEPS} on={on} />
        </div>
      </div>
    </section>
  )
}
