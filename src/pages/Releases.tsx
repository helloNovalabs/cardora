import { useSearchParams } from 'react-router-dom'
import { Upcoming } from '../components/Upcoming'
import { t as tr } from '../lib/i18n'

/** Le calendrier des prochaines sorties, tous jeux confondus. */
export default function Releases() {
  const [p] = useSearchParams(), s = p.get('s')
  return <div className="stack fade-in" style={{ gap: 18 }}><h1>{tr('Prochaines sorties')}</h1><Upcoming key={s ?? ''} full start={s} /></div>
}
