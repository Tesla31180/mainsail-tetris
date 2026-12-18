import { describe, expect, it } from 'vitest'
import { variableConcerns, variableLiteral } from '@/components/tetris/macroForm'

describe('fiche de macro', () => {
    it('keeps the settings of the chosen axis and the shared ones', () => {
        expect(variableConcerns('x_min', 'x')).toBe(true)
        expect(variableConcerns('speed_xy', 'y')).toBe(true)
        expect(variableConcerns('y_max', 'x')).toBe(false)
        expect(variableConcerns('speed_z', 'x')).toBe(false)
        expect(variableConcerns('passes', 'z')).toBe(true)
        expect(variableConcerns('max_y', 'y')).toBe(true)
    })

    it('writes values as Klipper expects them', () => {
        expect(variableLiteral('12', 5)).toBe('12')
        expect(variableLiteral('2.5', 1)).toBe('2.5')
        expect(variableLiteral('oui', false)).toBe('True')
        expect(variableLiteral('non', true)).toBe('False')
        expect(variableLiteral('PLA', 'PETG')).toBe(`'"PLA"'`)
    })
})
