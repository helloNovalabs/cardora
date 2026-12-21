import type { CSSProperties } from 'react'

/** La photo d'une personne dans un rond, ou la première lettre de son pseudo. */
export function Face({ photo, name, size = 52 }: { photo: string | null | undefined; name: string; size?: number }) {
  return <span className="pp" style={{ '--pp': size + 'px' } as CSSProperties} aria-hidden>{photo ? <img src={photo} alt="" draggable={false} /> : <b>{(name[0] ?? '?').toUpperCase()}</b>}</span>
}
