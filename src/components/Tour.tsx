import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { t } from '../lib/i18n'
import '../tour.css'

/**
 * La visite de l'appli sur la page d'entrée : un téléphone reste à l'écran pendant qu'on fait défiler,
 * son écran change à chaque étape (vraies captures, public/tour) et un cadre de couleur montre ce dont on parle.
 * Sur téléphone, chaque étape a son propre petit téléphone au-dessus du texte.
 */
interface Step {
  shot: string
  color: string
  kicker: string
  title: string
  text: string
  points: string[]
  /** Zone mise en avant sur la capture, en % de l'écran : gauche, haut, largeur, hauteur */
  spot: [number, number, number, number]
  label: string
}

const STEPS: Step[] = [
  {
    shot: 'home', color: '#FDE047', kicker: 'Accueil', title: 'Ta collection, en un coup d’œil',
    text: 'Dès que tu ouvres Cardora, tu vois ce que valent toutes tes cartes, et ce qui a bougé depuis ta dernière visite.',
    points: ['Valeur totale en euros', 'Ta carte la plus chère', 'Ce qui a changé depuis hier'],
    spot: [3, 12, 94, 16.5], label: 'Ce que vaut ta collection',
  },
  {
    shot: 'rayons', color: '#A78BFA', kicker: 'Classeurs', title: 'Chaque jeu, bien rangé',
    text: 'Choisis un jeu, puis une extension. Tout est rangé comme les joueurs s’y attendent : boosters, decks, promos, coffrets.',
    points: ['Plus de 35 jeux', 'Le vrai visuel de chaque extension', 'Recherche par nom ou par code'],
    spot: [3, 35.5, 94, 30], label: 'Rangé par type de produit',
  },
  {
    shot: 'classeur', color: '#2DD4BF', kicker: 'Une extension', title: 'Ce qu’il te manque, et combien ça coûte',
    text: 'Coche les cartes que tu as. Cardora calcule ce qu’il te reste à acheter pour finir le classeur, et te montre les cartes les moins chères pour avancer.',
    points: ['Pourcentage terminé', 'Prix pour compléter', 'Les cartes pas chères d’abord'],
    spot: [3, 33, 94, 23], label: 'Le prix pour finir',
  },
  {
    shot: 'carte', color: '#FB7185', kicker: 'Une carte', title: 'Le vrai prix, chaque jour',
    text: 'Chaque carte a son prix du jour, relevé sur Cardmarket ou TCGplayer, et son évolution sur 30 jours. Tu sais si c’est le moment d’acheter ou de vendre.',
    points: ['Prix Cardmarket et TCGplayer', 'Historique du prix', 'Prix gradés PSA et CGC'],
    spot: [2, 76, 70, 9.5], label: 'Prix du jour et tendance',
  },
  {
    shot: 'ajouter', color: '#60A5FA', kicker: 'Ajouter', title: 'Tu scannes, elle est rangée',
    text: 'Vise ta carte avec l’appareil photo. Cardora reconnaît la carte, son numéro et son extension, même en japonais. Tu peux aussi la chercher par son nom ou importer un fichier.',
    points: ['Scan par photo', 'Recherche par nom', 'Import depuis une autre appli'],
    spot: [3, 19.5, 94, 12.5], label: 'Le scanner',
  },
  {
    shot: 'investir', color: '#4ADE80', kicker: 'Investissement', title: 'Suis ce que rapporte ta collection',
    text: 'Note ce que tu as payé : Cardora te montre ton gain, jour après jour, cartes et produits scellés compris.',
    points: ['Courbe de valeur', 'Gain sur 7 jours, 30 jours, 1 an', 'Boosters, displays et coffrets'],
    spot: [3, 29, 94, 36], label: 'Ton gain dans le temps',
  },
  {
    shot: 'stats', color: '#F97316', kicker: 'Statistiques', title: 'Tous tes chiffres',
    text: 'Combien de cartes, de doubles, de cartes gradées, et où tu en es dans chaque classeur.',
    points: ['Doubles et cartes gradées', 'Avancement des classeurs', 'Valeur par jeu'],
    spot: [3, 19, 94, 22], label: 'Le résumé de ta collection',
  },
]

const src = (s: string) => `/tour/${s}.jpg`

function Phone({ steps, on }: { steps: Step[]; on: number }) {
  const s = steps[on]
  const [x, y, w, h] = s.spot
  return (
    <div className="tr-phone" style={{ '--c': s.color } as CSSProperties}>
      <div className="tr-screen">
        <div className="tr-bar"><b>9:41</b><span /></div>
        <div className="tr-view"><div className="tr-img">
        {steps.map((st, i) => <img key={st.shot} src={src(st.shot)} alt="" draggable={false} loading={i < 2 ? 'eager' : 'lazy'} className={i === on ? 'on' : ''} />)}
        <span key={on} className="tr-spot" style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}>
          <em>{t(s.label)}</em>
        </span>
        </div></div>
      </div>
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
      <div className="tr-head" data-in>
        <span className="tr-badge">{t('La visite')}</span>
        <h2 id="tr-h">{t('L’appli, écran par écran')}</h2>
        <p>{t('Voici ce que tu trouves dans Cardora, avec de vrais écrans de l’appli.')}</p>
      </div>
      <div className="tr-grid">
        <ol className="tr-steps">
          {STEPS.map((s, i) => (
            <li key={s.shot} ref={el => { refs.current[i] = el }} data-i={i} className={'tr-step' + (i === on ? ' on' : '')} style={{ '--c': s.color } as CSSProperties}>
              <div className="tr-mini" aria-hidden><Phone steps={[s]} on={0} /></div>
              <span className="tr-kick"><b>{String(i + 1).padStart(2, '0')}</b>{t(s.kicker)}</span>
              <h3>{t(s.title)}</h3>
              <p>{t(s.text)}</p>
              <ul>{s.points.map(p => <li key={p}>{t(p)}</li>)}</ul>
            </li>
          ))}
        </ol>
        <div className="tr-stick" aria-hidden>
          <div className="tr-glow" style={{ '--c': STEPS[on].color } as CSSProperties} />
          <Phone steps={STEPS} on={on} />
          <div className="tr-dots">{STEPS.map((s, i) => <i key={s.shot} className={i === on ? 'on' : ''} style={{ '--c': s.color } as CSSProperties} />)}</div>
        </div>
      </div>
    </section>
  )
}
