/**
 * Entretien › Nettoyage des axes, following macros/entretien.cfg:
 * _NETTOYAGE_CONFIG holds one dictionary per axis { n, min, max, v } and
 * NETTOYAGE_X / Y / Z accept N=, MIN=, MAX=, V= for a single run.
 * The macro keeps 5 mm from each end of the travel and never exceeds the axis maximum speed.
 */

export type CleaningAxis = 'x' | 'y' | 'z'

export interface CleaningSettings {
    n: number
    min: number
    max: number
    v: number
}

export interface CleaningLimits {
    start: number
    end: number
    vmax: number
}

export const CLEANING_MARGIN = 5
/** homing before the first back-and-forth, rough */
export const HOMING_SECONDS = 20

export const CLEANING_KEYS: (keyof CleaningSettings)[] = ['n', 'min', 'max', 'v']

export function readSettings(source: unknown): CleaningSettings | null {
    if (!source || typeof source !== 'object') return null
    const record = source as Record<string, unknown>
    const values = CLEANING_KEYS.map((key) => Number(record[key]))
    if (values.some((value) => !Number.isFinite(value))) return null

    const [n, min, max, v] = values
    return { n, min, max, v }
}

/** What the macro will really do with these values (clamped like _NETTOYAGE_AXE) */
export function effective(settings: CleaningSettings, limits: CleaningLimits): CleaningSettings {
    const clamp = (value: number) => Math.min(Math.max(value, limits.start), limits.end)
    return {
        n: Math.max(0, Math.round(settings.n)),
        min: clamp(settings.min),
        max: clamp(settings.max),
        v: Math.round(Math.min(settings.v, limits.vmax) * 10) / 10,
    }
}

/** Seconds: homing + n back-and-forths (acceleration ignored) */
export function duration(settings: CleaningSettings): number {
    if (settings.v <= 0 || settings.max <= settings.min) return HOMING_SECONDS
    return HOMING_SECONDS + (2 * settings.n * (settings.max - settings.min)) / settings.v
}

export function formatDuration(seconds: number): string {
    if (seconds < 90) return `≈ ${Math.round(seconds / 5) * 5} s`
    return `≈ ${Math.round(seconds / 60)} min`
}

/** NETTOYAGE_X with only the values that differ from the saved settings */
export function cleaningCommand(axis: CleaningAxis, values: CleaningSettings, saved: CleaningSettings | null): string {
    const args = CLEANING_KEYS.filter((key) => !saved || values[key] !== saved[key]).map(
        (key) => `${key.toUpperCase()}=${values[key]}`
    )
    return [`NETTOYAGE_${axis.toUpperCase()}`, ...args].join(' ')
}

/** Keeps the values as the axis defaults until Klipper restarts */
export function saveCommand(axis: CleaningAxis, values: CleaningSettings): string {
    const dict = `{"n": ${values.n}, "min": ${values.min}, "max": ${values.max}, "v": ${values.v}}`
    return `SET_GCODE_VARIABLE MACRO=_NETTOYAGE_CONFIG VARIABLE=${axis} VALUE='${dict}'`
}

/** Line to copy into macros/entretien.cfg to keep the values for good */
export function configLine(axis: CleaningAxis, values: CleaningSettings): string {
    return `variable_${axis}: {"n": ${values.n}, "min": ${values.min}, "max": ${values.max}, "v": ${values.v}}`
}
