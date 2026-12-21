import { describe, expect, it } from 'vitest'
import { isSecret } from './secret'

describe('cartes secrètes', () => {
  it('au-delà du nombre officiel', () => {
    expect(isSecret('166', 165)).toBe(true)
    expect(isSecret('207', 165)).toBe(true)
    expect(isSecret('165', 165)).toBe(false)
    expect(isSecret('001', 165)).toBe(false)
  })
  it('jamais sans nombre officiel ni pour un numéro qui n’en est pas un', () => {
    expect(isSecret('200', 0)).toBe(false)
    expect(isSecret('TG05', 30)).toBe(false)
    expect(isSecret('SV120', 100)).toBe(false)
  })
})
