import { useEffect, useState } from 'react'
import { listSets } from '../lib/games'

/** Le blister vendu en France : le carton blanc, son trou d'accroche, le logo français et le booster dedans.
 *  Aucun site officiel n'en a de photo : c'est un dessin, avec la vraie image du booster et le vrai logo de l'extension.
 *  Un seul <svg> : il se place et se réduit partout comme une photo (.sealed-photo). */
export function BlisterFr({ image, setName, onError }: { image: string; setName?: string; onError: () => void }) {
  const [logo, setLogo] = useState('')
  useEffect(() => {
    let live = true
    listSets('pokemon').then(l => { if (live) setLogo(l.find(s => s.name === setName)?.logo ?? '') }).catch(() => {})
    return () => { live = false }
  }, [setName])
  return (
    <svg className="sealed-photo blister-fr" viewBox="0 0 240 420" aria-hidden>
      <defs>
        <clipPath id="blf-c"><rect x="4" y="4" width="232" height="412" rx="14" /></clipPath>
        <clipPath id="blf-b"><rect x="43" y="112" width="154" height="278" /></clipPath>
      </defs>
      <path fillRule="evenodd" d="M18 4h204a14 14 0 0 1 14 14v384a14 14 0 0 1-14 14H18a14 14 0 0 1-14-14V18A14 14 0 0 1 18 4Zm80 14a7 7 0 0 0 0 14h10a12 9 0 0 0 24 0h10a7 7 0 0 0 0-14h-10a12 5 0 0 0-24 0Z" fill="#FBFBFC" stroke="#C6CAD3" strokeWidth="1.5" />
      <path clipPath="url(#blf-c)" d="M236 330v90H120Z" fill="#D9242B" />
      <path clipPath="url(#blf-c)" d="M4 70V4h84Z" fill="#D9242B" />
      {logo && <image href={logo} x="50" y="42" width="140" height="62" preserveAspectRatio="xMidYMid meet" />}
      <image href={image} x="43" y="112" width="154" height="278" preserveAspectRatio="xMidYMid slice" clipPath="url(#blf-b)" onError={onError} />
      {/* La coque en plastique : un bord clair et un reflet */}
      <rect x="32" y="106" width="176" height="290" rx="9" fill="#fff" fillOpacity=".04" stroke="#AEB4C0" strokeWidth="1.5" />
      <path d="M40 114h34L46 250h-6Z" fill="#fff" fillOpacity=".22" />
    </svg>
  )
}
