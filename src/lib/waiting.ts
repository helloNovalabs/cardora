import { useSyncExternalStore } from 'react'

/** Les sorties que j'attends (« jeu.extension »), gardées sur l'appareil. */
const KEY = 'cardora-attendues'
const read = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : [] } catch { return [] } }
let list = read()
const subs = new Set<() => void>()
export const useWaiting = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => list)
export function toggleWaiting(id: string) {
  list = list.includes(id) ? list.filter(x => x !== id) : [...list, id].slice(-60)
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* navigation privée */ }
  subs.forEach(f => f())
}

const esc = (s: string) => s.replace(/[\\;,]/g, x => '\\' + x).replace(/\n/g, ' ')
/** Un rendez-vous pour l'agenda du téléphone : le jour de la sortie, avec un rappel la veille à 18 h. */
export function calendarFile(name: string, date: string, note: string) {
  const d = date.replace(/-/g, ''), n = new Date(date + 'T12:00:00Z'); n.setUTCDate(n.getUTCDate() + 1)
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cardora//Sorties//FR', 'BEGIN:VEVENT', `UID:${d}-${name.replace(/[^\w]/g, '').slice(0, 40)}@cardora`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${n.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${esc(name)}`, `DESCRIPTION:${esc(note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(name)}`, 'TRIGGER:-PT6H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
}
