/**
 * Tetris: shared constants and small helpers.
 * Tetris is a French-only skin of Mainsail (see tetris/README.md), its texts are written in French.
 */

/** Accent: the D line of a low-pressure sodium lamp (589 nm) */
export const YELLOW = '#FFB01F'
export const SODIUM_CORE = '#FFD27A'
export const AMBER = '#F08A00'
export const ORANGE = '#FF5E1A'
export const PAUSE_ORANGE = '#FF8A3D'
export const OFF_WHITE = '#F3EBDD'
export const MUTED = '#A89B85'
export const INK = '#1A1206'
export const SERIE_BLUE = '#9AA9FF'

/** Temperature gradient: slate (cold) → warm grey → sodium → ember (very hot) */
const HEAT_STOPS: [number, [number, number, number]][] = [
    [0, [91, 107, 140]],
    [0.45, [154, 143, 120]],
    [0.75, [255, 176, 31]],
    [1, [255, 94, 26]],
]
export const HEAT_GRADIENT = 'linear-gradient(90deg,#5B6B8C 0%,#9A8F78 45%,#FFB01F 75%,#FF5E1A 100%)'

export function heat(t: number): string {
    const k0 = Math.max(0, Math.min(1, t))
    for (let i = 1; i < HEAT_STOPS.length; i++) {
        if (k0 > HEAT_STOPS[i][0]) continue

        const [a, ca] = HEAT_STOPS[i - 1]
        const [b, cb] = HEAT_STOPS[i]
        const k = (k0 - a) / (b - a)
        return 'rgb(' + ca.map((v, j) => Math.round(v + (cb[j] - v) * k)).join(',') + ')'
    }

    return 'rgb(255,94,26)'
}

/** Position of a value between lo and hi, as a CSS percentage */
export function pct(value: number, lo: number, hi: number): string {
    if (hi <= lo) return '0%'
    return Math.max(0, Math.min(100, ((value - lo) / (hi - lo)) * 100)).toFixed(1) + '%'
}

/** Commands refused while a print is running (buttons are greyed out, the console refuses them) */
export const PRINT_GUARD =
    /^(FLASH_|FIRMWARE_RESTART|RESTART|SHUTDOWN|G28|BED_MESH_CALIBRATE|PROBE|NETTOYAGE_|UNLOAD_|CLEAN_NOZZLE|AXIS_TWIST_COMPENSATION|SAVE_CONFIG|SCREWS_TILT|Z_TILT|QUAD_GANTRY|DELTA_CALIBRATE|SHAPER_CALIBRATE|TEST_RESONANCES|PID_CALIBRATE|SHAKE_Z|T0$|T1$|TOOL_T|RP2040_LOAD|RP2040_UNLOAD)/

export function commandName(script: string): string {
    return script.trim().split(/\s+/)[0]?.toUpperCase() ?? ''
}

export function formatDuration(seconds: number): string {
    const s = Math.max(0, Math.round(seconds))
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    if (h > 0) return `${h} h ${String(m).padStart(2, '0')}`
    return `${m} min`
}

export function formatClock(date: Date): string {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

export function formatNumber(value: number, decimals = 0): string {
    return value.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** Readable value of an unknown printer field (used for the auto-detected buffer and tracker fields) */
export function formatValue(value: unknown): string {
    if (value === null || value === undefined) return '—'
    if (typeof value === 'boolean') return value ? 'oui' : 'non'
    if (typeof value === 'number') return Number.isInteger(value) ? String(value) : formatNumber(value, 2)
    if (typeof value === 'string') return value === '' ? '—' : value
    if (Array.isArray(value)) return value.map((v) => formatValue(v)).join(' · ')

    return JSON.stringify(value)
}

/** "nettoyage_x" / "activeTool" → "Nettoyage x" / "Active tool" */
export function humanize(key: string): string {
    const text = key
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .trim()
        .toLowerCase()

    return text.charAt(0).toUpperCase() + text.slice(1)
}
