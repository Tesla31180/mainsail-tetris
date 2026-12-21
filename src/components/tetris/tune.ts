/**
 * Fiches de réglage (planche 11 · C, tableau config / en cours / nouveau):
 * Machine › Mouvement and Tête › Réglages extrudeur. Everything is applied live with Klipper's SET_ commands,
 * until Klipper restarts (or, for the extruder, until START_PRINT reapplies _MATERIAUX).
 */

export interface TuneRow {
    key: string
    label: string
    sub: string
    /** value of the config file (or of the material table) */
    config: number | null
    /** value Klipper uses now */
    current: number | null
    /** G-code command and its parameter */
    command: string
    param: string
    step: number
    decimals: number
    /** refused while printing */
    idleOnly?: boolean
}

export interface Material {
    pa: number
    ret: number
    rspd: number
    uspd: number
}

type Settings = Record<string, Record<string, unknown> | undefined>
type Status = Record<string, Record<string, unknown> | undefined>

const num = (value: unknown): number | null => {
    const n = typeof value === 'string' ? parseFloat(value) : Number(value)
    return value === undefined || value === null || !Number.isFinite(n) ? null : n
}

export function motionRows(settings: Settings, status: Status): TuneRow[] {
    const printer = settings.printer ?? {}
    const shaper = settings.input_shaper ?? {}
    const toolhead = status.toolhead ?? {}
    const liveShaper = status.input_shaper ?? {}
    const row = (
        key: string,
        label: string,
        sub: string,
        config: unknown,
        current: unknown,
        command: string,
        param: string,
        step: number,
        decimals: number
    ): TuneRow => ({
        key,
        label,
        sub,
        config: num(config),
        current: num(current) ?? num(config),
        command,
        param,
        step,
        decimals,
    })

    return [
        row(
            'velocity',
            'Vitesse max',
            'max_velocity · mm/s',
            printer.max_velocity,
            toolhead.max_velocity,
            'SET_VELOCITY_LIMIT',
            'VELOCITY',
            10,
            0
        ),
        row(
            'accel',
            'Accélération',
            'max_accel · mm/s²',
            printer.max_accel,
            toolhead.max_accel,
            'SET_VELOCITY_LIMIT',
            'ACCEL',
            100,
            0
        ),
        row(
            'scv',
            'Square corner velocity',
            'mm/s',
            printer.square_corner_velocity ?? 5,
            toolhead.square_corner_velocity,
            'SET_VELOCITY_LIMIT',
            'SQUARE_CORNER_VELOCITY',
            0.5,
            1
        ),
        row(
            'mcr',
            'Minimum cruise ratio',
            '0 à 1',
            printer.minimum_cruise_ratio ?? 0.5,
            toolhead.minimum_cruise_ratio,
            'SET_VELOCITY_LIMIT',
            'MINIMUM_CRUISE_RATIO',
            0.05,
            2
        ),
        row(
            'shaper_x',
            `Input shaper X`,
            `${String(shaper.shaper_type_x ?? shaper.shaper_type ?? 'mzv')} · Hz`,
            shaper.shaper_freq_x,
            liveShaper.shaper_freq_x,
            'SET_INPUT_SHAPER',
            'SHAPER_FREQ_X',
            0.5,
            2
        ),
        row(
            'shaper_y',
            `Input shaper Y`,
            `${String(shaper.shaper_type_y ?? shaper.shaper_type ?? 'mzv')} · Hz`,
            shaper.shaper_freq_y,
            liveShaper.shaper_freq_y,
            'SET_INPUT_SHAPER',
            'SHAPER_FREQ_Y',
            0.5,
            2
        ),
    ].filter((r) => r.config !== null || r.current !== null)
}

/** _MATERIAUX.table, as Klipper gives it (already a dict, or its text) */
export function readMaterials(table: unknown): Record<string, Material> {
    let value = table
    if (typeof value === 'string') {
        try {
            value = JSON.parse(value)
        } catch {
            return {}
        }
    }
    if (!value || typeof value !== 'object') return {}

    const out: Record<string, Material> = {}
    Object.entries(value as Record<string, unknown>).forEach(([name, entry]) => {
        const record = (entry ?? {}) as Record<string, unknown>
        const pa = num(record.pa)
        if (pa === null) return
        out[name] = { pa, ret: num(record.ret) ?? 0, rspd: num(record.rspd) ?? 0, uspd: num(record.uspd) ?? 0 }
    })
    return out
}

export function extruderRows(settings: Settings, status: Status, material: Material | null): TuneRow[] {
    const extruder = settings.extruder ?? {}
    const live = status.extruder ?? {}
    const retraction = status.firmware_retraction ?? {}
    const retractionConfig = settings.firmware_retraction ?? {}
    const row = (
        key: string,
        label: string,
        sub: string,
        config: unknown,
        current: unknown,
        command: string,
        param: string,
        step: number,
        decimals: number,
        idleOnly = false
    ): TuneRow => ({
        key,
        label,
        sub,
        config: num(config),
        current: num(current) ?? num(config),
        command,
        param,
        step,
        decimals,
        idleOnly,
    })

    return [
        row(
            'pa',
            'Pressure advance',
            'ADVANCE',
            material?.pa ?? extruder.pressure_advance,
            live.pressure_advance,
            'SET_PRESSURE_ADVANCE',
            'ADVANCE',
            0.002,
            3
        ),
        row(
            'smooth',
            'Smooth time',
            's',
            extruder.pressure_advance_smooth_time ?? 0.04,
            live.smooth_time,
            'SET_PRESSURE_ADVANCE',
            'SMOOTH_TIME',
            0.005,
            3
        ),
        row(
            'ret',
            'Rétraction',
            'longueur · mm',
            material?.ret ?? retractionConfig.retract_length,
            retraction.retract_length,
            'SET_RETRACTION',
            'RETRACT_LENGTH',
            0.1,
            2
        ),
        row(
            'rspd',
            'Vitesse rétraction',
            'mm/s',
            material?.rspd ?? retractionConfig.retract_speed,
            retraction.retract_speed,
            'SET_RETRACTION',
            'RETRACT_SPEED',
            5,
            0
        ),
        row(
            'uspd',
            'Vitesse retour',
            'mm/s',
            material?.uspd ?? retractionConfig.unretract_speed,
            retraction.unretract_speed,
            'SET_RETRACTION',
            'UNRETRACT_SPEED',
            5,
            0
        ),
        row(
            'rot',
            'Rotation distance',
            'mm / tour',
            extruder.rotation_distance,
            extruder.rotation_distance,
            'SET_EXTRUDER_ROTATION_DISTANCE EXTRUDER=extruder',
            'DISTANCE',
            0.01,
            3,
            true
        ),
    ].filter((r) => r.config !== null || r.current !== null)
}

/** One command per G-code, with only the changed values: SET_VELOCITY_LIMIT ACCEL=2500 */
export function tuneCommands(
    rows: TuneRow[],
    values: Record<string, number>,
    base: 'current' | 'config' = 'current'
): string[] {
    const byCommand = new Map<string, string[]>()
    rows.forEach((row) => {
        const value = values[row.key]
        const reference = base === 'current' ? row.current : row.config
        if (value === undefined || !Number.isFinite(value) || value === reference) return
        const args = byCommand.get(row.command) ?? []
        args.push(`${row.param}=${round(value, row.decimals)}`)
        byCommand.set(row.command, args)
    })
    return [...byCommand.entries()].map(([command, args]) => `${command} ${args.join(' ')}`)
}

/** The commands that put back what Klipper uses now (for « Annuler ») */
export function undoCommands(rows: TuneRow[], values: Record<string, number>): string[] {
    const back: Record<string, number> = {}
    rows.forEach((row) => {
        if (row.current !== null && values[row.key] !== row.current) back[row.key] = row.current
    })
    const asNew = rows.map((row) => ({ ...row, current: values[row.key] ?? row.current }))
    return tuneCommands(asNew, back)
}

export function round(value: number, decimals: number): number {
    const f = 10 ** decimals
    return Math.round(value * f) / f
}

/** Line to paste into printer.cfg ([printer], [input_shaper]) for the changed motion values */
export function motionConfigLines(rows: TuneRow[], values: Record<string, number>): string[] {
    const names: Record<string, string> = {
        velocity: 'max_velocity',
        accel: 'max_accel',
        scv: 'square_corner_velocity',
        mcr: 'minimum_cruise_ratio',
        shaper_x: 'shaper_freq_x',
        shaper_y: 'shaper_freq_y',
    }
    return rows
        .filter((row) => values[row.key] !== undefined && values[row.key] !== row.config)
        .map((row) => `${names[row.key]}: ${round(values[row.key], row.decimals)}`)
}

/** Line of macros/impression.cfg › _MATERIAUX for this material */
export function materialLine(name: string, values: Record<string, number>, material: Material): string {
    const pa = values.pa ?? material.pa
    const ret = values.ret ?? material.ret
    const rspd = values.rspd ?? material.rspd
    const uspd = values.uspd ?? material.uspd
    return `"${name}": {"pa": ${round(pa, 3).toFixed(3)}, "ret": ${ret}, "rspd": ${rspd}, "uspd": ${uspd}},`
}
