import { expect, it } from 'vitest'
import { readChats, readMsg, readPage } from './chat'
import { calendarFile } from './waiting'
const U = '00000000-0000-4000-8000-000000000001', ok = { id: 3, who: U, mine: true, kind: 'text', body: 'Salut', at: '2026-12-22T10:00:00Z', likes: [{ f: 'feu', mine: true }, { f: 'constructor' }, null] }
it('garde un message correct, sans réaction inconnue', () => expect(readMsg(ok)).toMatchObject({ id: 3, body: 'Salut', likes: [{ f: 'feu', mine: true }] }))
it('refuse ce qui n’est pas un message', () => { for (const x of [null, 'x', { ...ok, id: 'a' }, { ...ok, who: 'moi' }, { ...ok, kind: 'virus' }, { ...ok, kind: 'card', data: { name: 'x' } }]) expect(readMsg(x)).toBeNull() })
it('une sortie : jamais d’image venue d’ailleurs', () => {
  const s = { game: 'pokemon', id: '24688', name: 'Flowing Fists', date: '2027-02-06', pic: 'https://mechant.example/x.jpg' }
  expect(readMsg({ ...ok, kind: 'set', data: s })?.set?.pic).toBe('')
  expect(readMsg({ ...ok, kind: 'set', data: { ...s, id: '../compte' } })).toBeNull()
})
it('une liste abîmée ne casse rien', () => { expect(readChats([{ room: U, new: 2, last: ok }, { room: U }, 5])).toHaveLength(1); expect(readPage(undefined)).toEqual({ list: [], seen: 0 }) })
it('le rendez-vous couvre le bon jour', () => { const f = calendarFile('Foudre, noire', '2027-01-31', 'x'); expect(f).toContain('DTSTART;VALUE=DATE:20270131'); expect(f).toContain('DTEND;VALUE=DATE:20270201'); expect(f).toContain('SUMMARY:Foudre\\, noire') })
