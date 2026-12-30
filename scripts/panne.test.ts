import { afterEach, expect, it, vi } from 'vitest'
import { POST } from '../api/panne'
import { cleanDevice, cleanMessage, cleanPage, cleanPanne, cleanStack } from '../src/lib/panneClean'
import { isLoadError } from '../src/lib/panne'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it('garde le message utile et retire ce qui vient de la personne', () => {
  expect(cleanMessage("TypeError: Cannot read properties of undefined (reading 'price')")).toBe("TypeError: Cannot read properties of undefined (reading 'price')")
  const m = cleanMessage('Unexpected token, "{"nom":"Dupont" ... jean.dupont@mail.fr https://x.fr/amis/abc?i=1 123e4567-e89b-12d3-a456-426614174000 0612345678')
  for (const s of ['Dupont', '@', 'x.fr', '123e4567', '0612']) expect(m).not.toContain(s)
})
it('garde l’endroit du code, pas l’adresse', () => {
  expect(cleanStack('Error: x\n at a (https://cardora.app/assets/CardPage-x_1.js:2:4510)\nb@https://cardora.app/assets/full-9.js?v=1:3:7')).toBe('CardPage-x_1.js:2:4510 < full-9.js:3:7')
})
it('coupe la page : ni ami, ni carte, ni recherche', () => {
  expect(['/', '/amis/lea?i=2', '/carte/pokemon/sv1/sv1-1', '/stats', '/lea@mail.fr'].map(cleanPage)).toEqual(['/', '/amis/…', '/carte/…', '/stats', '/autre'])
})
it('ne garde que le genre d’appareil', () => {
  expect(cleanDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 Version/19.1 Mobile/15E148 Safari/604.1')).toBe('iPhone, Safari')
  expect(cleanDevice('Mozilla/5.0 (Linux; Android 16; SM-S921B) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36')).toBe('Android, Chrome')
})
it('jette tout champ en plus ou inventé', () => {
  expect(cleanPanne({ message: 'x', email: 'a@b.fr', device: 'moi', lang: 'zz', build: 'non' })).toEqual({ message: 'x', at: '', page: '/', device: 'Autre, Autre', lang: 'fr', build: '' })
  expect(cleanPanne(null)).toBeNull()
  expect(cleanPanne({ message: '' })).toBeNull()
})
it('reconnaît un fichier qui manque (Chrome, Safari, Firefox)', () => {
  for (const s of ['Failed to fetch dynamically imported module: https://x/assets/a.js', 'Importing a module script failed.', 'error loading dynamically imported module: x']) expect(isLoadError(new TypeError(s))).toBe(true)
  expect(isLoadError(new TypeError('x is not a function'))).toBe(false)
})

const ask = (body: string, origin = 'https://cardora.app') => POST(new Request('https://cardora.app/api/panne', { method: 'POST', headers: { origin }, body }))
it('le serveur refuse un autre site, un texte trop long ou illisible', async () => {
  expect((await ask('{"message":"x"}', 'https://ailleurs.fr')).status).toBe(403)
  expect((await ask(JSON.stringify({ message: 'x'.repeat(5000) }))).status).toBe(413)
  expect((await ask('{')).status).toBe(400)
})
it('le serveur range la panne nettoyée ; sans la table, il l’écrit dans le journal', async () => {
  vi.stubEnv('SUPABASE_SECRET_KEY', 'essai')
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const f = vi.fn(async (_u: string, _o: RequestInit) => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', f)
  expect((await ask('{"message":"x a@b.fr","page":"/amis/lea"}')).status).toBe(204)
  expect(JSON.parse(String(f.mock.calls[0][1].body))).toMatchObject({ p_message: 'x (e-mail)', p_page: '/amis/…' })
  expect(log).not.toHaveBeenCalled()
  f.mockResolvedValueOnce(new Response('{}', { status: 404 }))
  expect((await ask('{"message":"y"}')).status).toBe(204)
  expect(log).toHaveBeenCalledOnce()
})
