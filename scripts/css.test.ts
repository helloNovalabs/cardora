import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Les feuilles sont mises bout à bout en ligne : une accolade oubliée dans l'une efface toutes les suivantes (arrivé le 23/12/2026, invisible en local)
const open = (css: string) => { const s = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"]*"|'[^']*'/g, ''); return s.split('{').length - s.split('}').length }

it('chaque feuille de style ferme toutes ses accolades', () => {
  expect(open('@media print { .a { color: red }')).toBe(1)
  const files = readdirSync('src').filter(f => f.endsWith('.css'))
  expect(files.length).toBeGreaterThan(5)
  expect(files.filter(f => open(readFileSync('src/' + f, 'utf8')) !== 0)).toEqual([])
})
