import { IInsta, ITikTok } from './Icons'

export const INSTAGRAM = 'https://www.instagram.com/cardoratcg'
/** Vide tant que l'adresse n'est pas connue : le logo n'apparaît alors que sur l'ordinateur de travail, jamais en ligne. */
export const TIKTOK: string = ''

/** Les logos des réseaux de Cardora. */
export function Socials() {
  const all = [{ name: 'TikTok', url: TIKTOK, pic: <ITikTok /> }, { name: 'Instagram', url: INSTAGRAM, pic: <IInsta /> }].filter(x => x.url || import.meta.env.DEV)
  return <div className="soc">{all.map(x => <a key={x.name} href={x.url || undefined} target="_blank" rel="noreferrer" aria-label={x.name}>{x.pic}</a>)}</div>
}
