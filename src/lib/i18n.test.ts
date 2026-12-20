import { expect, it } from 'vitest'
import en from '../i18n/en'
import es from '../i18n/es'
import { UPDATES } from './news'

const files = import.meta.glob('../{components,pages,lib}/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** Les textes donnés à tr('…') ou t('…'), y compris dans tr(a ? 'x' : 'y'). */
function used() {
  const out = new Map<string, string>()
  for (const [f, src] of Object.entries(files)) {
    if (f.endsWith('.test.ts')) continue
    for (const call of src.matchAll(/\btr?\(((?:[^()'"`]|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")*)/g)) {
      const arg = call[1].replace(/\{[\s\S]*$/, m => (/^\{[^'"]*$/.test(m) ? '' : m)).split(/,\s*\{/)[0]
      for (const s of arg.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
        const before = arg.slice(0, s.index).trimEnd()
        if (before === '' || /[?:]$/.test(before)) out.set((s[1] ?? s[2]).replace(/\\(['"])/g, '$1'), f)
      }
    }
  }
  // La page Nouveautés
  for (const u of UPDATES) for (const s of [u.date, ...u.parts.flatMap(p => [p.title, ...p.items])]) out.set(s, 'news.ts')
  return out
}
it.each([['anglais', en], ['espagnol', es]])('tous les textes de l’appli sont traduits en %s', (_, d) => {
  expect([...used()].filter(([s]) => s && !(s in d)).map(([s, f]) => `${f} : ${s}`)).toEqual([])
})
