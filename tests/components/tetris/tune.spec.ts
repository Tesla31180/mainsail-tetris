import { describe, expect, it } from 'vitest'
import { babystepCommand, formatOffset } from '@/components/tetris/bed'
import {
    extruderRows,
    materialLine,
    motionConfigLines,
    motionRows,
    readMaterials,
    tuneCommands,
    undoCommands,
} from '@/components/tetris/tune'

const SETTINGS = {
    printer: { max_velocity: 200, max_accel: 3000, square_corner_velocity: 5, minimum_cruise_ratio: 0.5 },
    input_shaper: { shaper_type_x: 'mzv', shaper_freq_x: 41.61, shaper_type_y: 'mzv', shaper_freq_y: 45.94 },
    extruder: { rotation_distance: 22.67, pressure_advance_smooth_time: 0.04 },
}
const STATUS = {
    toolhead: { max_velocity: 200, max_accel: 3000, square_corner_velocity: 5, minimum_cruise_ratio: 0.5 },
    extruder: { pressure_advance: 0.05, smooth_time: 0.04 },
    firmware_retraction: { retract_length: 0.8, retract_speed: 35, unretract_speed: 35 },
}
const TABLE = {
    PLA: { pa: 0.05, ret: 0.8, rspd: 35, uspd: 35 },
    PETG: { pa: 0.045, ret: 1.0, rspd: 40, uspd: 30 },
}

describe('fiches de réglage', () => {
    it('sends only what changed, one command per G-code', () => {
        const rows = motionRows(SETTINGS, STATUS)
        const values = { velocity: 200, accel: 2500, scv: 5, mcr: 0.5, shaper_x: 41.61, shaper_y: 44 }
        expect(tuneCommands(rows, values)).toEqual([
            'SET_VELOCITY_LIMIT ACCEL=2500',
            'SET_INPUT_SHAPER SHAPER_FREQ_Y=44',
        ])
        expect(undoCommands(rows, values)).toEqual([
            'SET_VELOCITY_LIMIT ACCEL=3000',
            'SET_INPUT_SHAPER SHAPER_FREQ_Y=45.94',
        ])
        expect(motionConfigLines(rows, values)).toEqual(['max_accel: 2500', 'shaper_freq_y: 44'])
    })

    it('reads _MATERIAUX and gives the line to keep', () => {
        const materials = readMaterials(JSON.stringify(TABLE))
        expect(materials.PETG.rspd).toBe(40)
        const rows = extruderRows(SETTINGS, STATUS, materials.PLA)
        expect(rows.find((row) => row.key === 'rot')?.idleOnly).toBe(true)
        const values = { pa: 0.046, smooth: 0.04, ret: 0.8, rspd: 35, uspd: 35, rot: 22.67 }
        expect(tuneCommands(rows, values)).toEqual(['SET_PRESSURE_ADVANCE ADVANCE=0.046'])
        expect(materialLine('PLA', values, materials.PLA)).toBe(
            '"PLA": {"pa": 0.046, "ret": 0.8, "rspd": 35, "uspd": 35},'
        )
    })

    it('babysteps by notches of 0,005 mm', () => {
        expect(babystepCommand(1)).toBe('SET_GCODE_OFFSET Z_ADJUST=0.005 MOVE=1')
        expect(babystepCommand(-3)).toBe('SET_GCODE_OFFSET Z_ADJUST=-0.015 MOVE=1')
        expect(babystepCommand(1, 0.05)).toBe('SET_GCODE_OFFSET Z_ADJUST=0.05 MOVE=1')
        expect(babystepCommand(-2, 0.01)).toBe('SET_GCODE_OFFSET Z_ADJUST=-0.02 MOVE=1')
        expect(formatOffset(0.025)).toBe('+0,025')
        expect(formatOffset(-0.01)).toBe('−0,010')
        expect(formatOffset(0)).toBe('0,000')
    })
})

describe('repères des courbes', () => {
    const at = (s: number, t: number, g: number) => ({ date: new Date(s * 1000), 'b-temperature': t, 'b-target': g })

    it('marks a drift of more than 8 °C for more than 10 s, once the target was reached', async () => {
        const { findMarks } = await import('@/components/tetris/chartMarks')
        const heatUp = [at(0, 20, 215), at(5, 120, 215), at(10, 214, 215)]
        const drift = [at(15, 205, 215), at(20, 201, 215), at(26, 203, 215), at(30, 214, 215)]
        const marks = findMarks([...heatUp, ...drift], 'b-temperature', 'b-target')
        expect(marks).toHaveLength(1)
        expect(Math.round(marks[0].deviation)).toBe(-14)
        // the heat-up itself is not a drift, nor a short dip
        expect(findMarks([...heatUp, at(15, 205, 215), at(18, 214, 215)], 'b-temperature', 'b-target')).toHaveLength(0)
        // a new target (change of material) starts over
        expect(findMarks([...heatUp, at(15, 214, 240), at(30, 225, 240)], 'b-temperature', 'b-target')).toHaveLength(0)
    })
})
