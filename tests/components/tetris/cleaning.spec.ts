import { describe, expect, it } from 'vitest'
import {
    cleaningCommand,
    configLine,
    duration,
    effective,
    formatDuration,
    readSettings,
    saveCommand,
} from '@/components/tetris/cleaning'

const X = { n: 5, min: 5, max: 428, v: 100 }
const LIMITS = { start: 5, end: 428.5, vmax: 200 }

describe('nettoyage des axes', () => {
    it('reads the dictionary of _NETTOYAGE_CONFIG', () => {
        expect(readSettings(X)).toEqual(X)
        expect(readSettings({ n: 5 })).toBeNull()
        expect(readSettings(undefined)).toBeNull()
    })

    it('sends only the values changed for this run', () => {
        expect(cleaningCommand('x', X, X)).toBe('NETTOYAGE_X')
        expect(cleaningCommand('y', { ...X, n: 4, v: 60 }, X)).toBe('NETTOYAGE_Y N=4 V=60')
        expect(cleaningCommand('x', { ...X, max: 200 }, X)).toBe('NETTOYAGE_X MAX=200')
    })

    it('clamps like _NETTOYAGE_AXE', () => {
        expect(effective({ n: 2, min: 0, max: 500, v: 300 }, LIMITS)).toEqual({ n: 2, min: 5, max: 428.5, v: 200 })
    })

    it('estimates the time', () => {
        expect(formatDuration(duration(X))).toBe('≈ 60 s')
        expect(formatDuration(duration({ n: 5, min: 10, max: 300, v: 20 }))).toBe('≈ 3 min')
    })

    it('keeps the defaults in a form Klipper accepts', () => {
        expect(saveCommand('z', { n: 3, min: 10, max: 300, v: 20 })).toBe(
            `SET_GCODE_VARIABLE MACRO=_NETTOYAGE_CONFIG VARIABLE=z VALUE='{"n": 3, "min": 10, "max": 300, "v": 20}'`
        )
        expect(configLine('x', X)).toBe('variable_x: {"n": 5, "min": 5, "max": 428, "v": 100}')
    })
})
