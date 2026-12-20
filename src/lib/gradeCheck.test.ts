import { describe, expect, it } from 'vitest'
import { neededGrade, outcomes, probableGrade } from './gradeCheck'

describe('note probable', () => {
  const all = (centering: 0 | 1 | 2 | 3, corners: 0 | 1 | 2 | 3, edges: 0 | 1 | 2 | 3, surface: 0 | 1 | 2 | 3) => probableGrade({ centering, corners, edges, surface })?.likely
  it('rien tant que les 4 points ne sont pas regardés', () => { expect(probableGrade({ corners: 0 })).toBeNull() })
  it('le pire défaut décide', () => {
    expect(all(0, 0, 0, 0)).toBe('10'); expect(all(1, 0, 0, 0)).toBe('9'); expect(all(1, 1, 1, 0)).toBe('8')
    expect(all(0, 0, 2, 0)).toBe('7'); expect(all(0, 3, 0, 0)).toBe('5')
  })
})
describe('gain selon la note', () => {
  const sales = { 'PSA 10': { median: 200, count: 9 }, 'PSA 9': { median: 90, count: 9 } }
  const l = outcomes(50, 'PSA', 45, sales, 1, ['10', '9'])
  it('prix de vente moins la carte et la gradation', () => { expect(l.map(o => o.net)).toEqual([105, -5]) })
  it('la note minimum pour gagner', () => {
    expect(neededGrade(l)).toBe('10')
    expect(neededGrade(outcomes(50, 'PSA', 30, sales, 1, ['10', '9']))).toBe('9')
    expect(neededGrade(outcomes(50, 'PSA', 500, sales, 1, ['10', '9']))).toBeNull()
  })
})
