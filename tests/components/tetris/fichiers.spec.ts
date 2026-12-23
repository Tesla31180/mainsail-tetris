import { describe, expect, it } from 'vitest'
import { backupPath, findLines, outline } from '@/components/tetris/editor'
import { parseStartLine, sameMaterial, soakMinutes } from '@/components/tetris/launch'
import { sanitizeLayout } from '@/components/tetris/layout'
import { heightAt } from '@/components/tetris/relief'

describe('launch', () => {
    it('reads the START_PRINT line of OrcaSlicer', () => {
        expect(parseStartLine('START_PRINT BED_TEMP=60 EXTRUDER_TEMP=215 TOOL=1 FILAMENT="PLA NATURAL"')).toEqual({
            tool: 'T1',
            material: 'PLA NATURAL',
            nozzle: 215,
            bed: 60,
        })
        expect(parseStartLine('START_PRINT')).toEqual({ tool: null, material: null, nozzle: null, bed: null })
        expect(parseStartLine('START_PRINT TOOL=3 FILAMENT=""')).toMatchObject({ tool: null, material: null })
    })

    it('compares materials like START_PRINT writes them', () => {
        expect(sameMaterial('PLA Natural', 'PLANATURAL')).toBe(true)
        expect(sameMaterial('PLA', 'PLANATURAL')).toBe(true)
        expect(sameMaterial('PLA', 'PETG')).toBe(false)
    })

    it('reads the wait in the macro', () => {
        const macro = '{% set soak_froid = 12 %}\n{% set soak_chaud = 5 %}'
        expect(soakMinutes(macro, 22, 60)).toBe(12)
        expect(soakMinutes(macro, 55, 60)).toBe(5)
        expect(soakMinutes('G28', 22, 60)).toBeNull()
    })
})

describe('editor', () => {
    const text = '[printer]\nmax_accel: 3000\n# [not a section]\n[gcode_macro START_PRINT]\ngcode:\n  M140\n'

    it('lists the sections and finds words', () => {
        expect(outline(text)).toEqual([
            { name: 'printer', line: 1 },
            { name: 'START_PRINT', line: 4 },
        ])
        expect(findLines(text, 'ACCEL')).toEqual([2])
        expect(findLines(text, ' ')).toEqual([])
    })

    it('names a copy after its file and its time', () => {
        expect(backupPath('macros/outils.cfg', new Date(2026, 11, 22, 9, 5, 3))).toBe(
            'sauvegardes/macros-outils_20261222-090503.cfg'
        )
    })
})

describe('layout', () => {
    it('drops what is not valid', () => {
        const layout = sanitizeLayout({
            windows: { console: { x: 0.1, y: 0.7 }, camera: { x: 'a', y: 2 }, autre: { x: 0, y: 0 } },
            favorites: ['T0', 3],
            materials: { T0: 'PETG', T9: 'PLA' },
            sound: false,
            glass: 140,
        })
        expect(layout).toEqual({
            windows: { console: { x: 0.1, y: 0.7 } },
            favorites: ['T0'],
            materials: { T0: 'PETG' },
            sound: false,
            glass: 75,
        })
        expect(sanitizeLayout({ glass: 0 }).glass).toBe(0)
        expect(sanitizeLayout(null).sound).toBe(true)
    })
})

describe('relief', () => {
    it('reads heights between the probed points', () => {
        const matrix = [
            [0, 1],
            [1, 2],
        ]
        expect(heightAt(matrix, 0, 0)).toBe(0)
        expect(heightAt(matrix, 1, 1)).toBe(1)
        expect(heightAt(matrix, 0.5, 0.5)).toBeCloseTo(0.5)
    })
})
