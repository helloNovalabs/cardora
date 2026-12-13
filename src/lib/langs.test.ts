import { describe, expect, it } from 'vitest'
import { langFor } from './store'
import type { Card } from './types'

const card = (langs?: string[]): Card => ({ key: 'pokemon:svp-085', game: 'pokemon', id: 'svp-085', setId: 'svp', number: '085', name: 'Pikachu', image: '', ...(langs ? { langs } : {}) })

describe('langue proposée pour une carte', () => {
  it('une carte sortie seulement en anglais est ajoutée en anglais', () => {
    expect(langFor(card(['en']))).toBe('en')
  })
  it('sinon la langue du jeu', () => {
    expect(langFor(card())).toBe('fr')
  })
})
