/**
 * Tetris: reads the two tools (T0 / T1) from the filament buffer and the filament tracker.
 *
 * The exact field names of `rp2040_buffer` (Klipper module) and of the `_FT_STATE` macro (filled by the
 * Moonraker `filament_tracker` component) are not fixed: a new buffer firmware may add fields. So every
 * field is looked up by a list of candidate names, and every published field is also listed as is in
 * Outils & filament › Buffer.
 */

export type ToolName = 'T0' | 'T1'
export const TOOLS: ToolName[] = ['T0', 'T1']

export type PlainObject = Record<string, unknown>

export interface TetrisTool {
    tool: ToolName
    active: boolean
    /** true when the active tool is known (from the buffer, the tracker, saved variables or the servo angle) */
    known: boolean
    /** FEED / RETRACT / HOLD / … or null if unknown */
    mode: string | null
    /** true / false, null if unknown */
    filament: boolean | null
    jam: string | null
    material: string | null
    color: string | null
    /** Remaining weight in grams, only when the buffer itself publishes it */
    grams: number | null
    /** Initial weight in grams, to draw the gauge */
    gramsTotal: number | null
}

export function isPlainObject(value: unknown): value is PlainObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeTool(value: unknown): ToolName | null {
    if (typeof value === 'number') return value === 0 ? 'T0' : value === 1 ? 'T1' : null
    if (typeof value !== 'string') return null

    const text = value.trim().toUpperCase()
    if (text === '0' || text === 'T0' || text === 'TOOL_T0' || text === 'EXTRUDER') return 'T0'
    if (text === '1' || text === 'T1' || text === 'TOOL_T1' || text === 'EXTRUDER1') return 'T1'

    return null
}

/** Sub-object of a tool, e.g. `{ t0: { mode: 'FEED' } }` or `{ tools: { T0: {...} } }` */
function toolObject(source: PlainObject, tool: ToolName): PlainObject {
    const lower = tool.toLowerCase()
    const direct = source[tool] ?? source[lower] ?? source[`slot_${lower}`] ?? source[`tool_${lower}`]
    if (isPlainObject(direct)) return direct

    for (const container of ['tools', 'slots', 'spools', 'buffers']) {
        const value = source[container]
        if (isPlainObject(value)) {
            const sub = value[tool] ?? value[lower] ?? value[tool.slice(1)]
            if (isPlainObject(sub)) return sub
        }
        if (Array.isArray(value)) {
            const sub = value[Number(tool.slice(1))]
            if (isPlainObject(sub)) return sub
        }
    }

    return {}
}

/** Value of a field of a tool: in its sub-object, or flattened as `t0_mode`, `mode_t0`, `T0_MODE`… */
function toolField(source: PlainObject, tool: ToolName, names: string[]): unknown {
    const sub = toolObject(source, tool)
    const lower = tool.toLowerCase()
    const index = tool.slice(1)

    for (const name of names) {
        if (sub[name] !== undefined) return sub[name]

        const candidates = [
            `${lower}_${name}`,
            `${name}_${lower}`,
            `${tool}_${name.toUpperCase()}`,
            `${name}${index}`,
            `${name}_${index}`,
        ]
        for (const key of candidates) {
            if (source[key] !== undefined) return source[key]
        }
    }

    return undefined
}

function firstDefined(sources: PlainObject[], names: string[]): unknown {
    for (const source of sources) {
        for (const name of names) {
            if (source[name] !== undefined && source[name] !== null && source[name] !== '') return source[name]
        }
    }

    return undefined
}

function asText(value: unknown): string | null {
    if (typeof value === 'string' && value.trim() !== '' && value.trim() !== '-') return value.trim()
    if (typeof value === 'number') return String(value)

    return null
}

function asBool(value: unknown): boolean | null {
    if (typeof value === 'boolean') return value
    if (typeof value === 'number') return value !== 0
    if (typeof value === 'string') {
        const text = value.trim().toLowerCase()
        if (['1', 'true', 'yes', 'oui', 'on'].includes(text)) return true
        if (['0', 'false', 'no', 'non', 'off'].includes(text)) return false
    }

    return null
}

function asNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)

    return null
}

export interface BufferSources {
    buffer: PlainObject
    tracker: PlainObject
    saved: PlainObject
    /** tool selected by the servo angle, the fallback while the buffer publishes nothing */
    servoTool: ToolName | null
}

export function activeTool(sources: BufferSources): ToolName | null {
    const value = firstDefined(
        [sources.buffer, sources.tracker, sources.saved],
        ['active_tool', 'active_slot', 'current_tool', 'tool', 'slot', 'active', 'tool_state', 'outil']
    )

    return normalizeTool(value) ?? sources.servoTool
}

/** Servo angles of the two tools on this printer (T0 / T1 macros) */
export const SERVO_ANGLES: Record<ToolName, number> = { T0: 175, T1: 5 }

/** Klipper servo defaults ([servo] section) */
const SERVO_PERIOD = 0.02
const SERVO_MIN_WIDTH = 0.001
const SERVO_MAX_WIDTH = 0.002
const SERVO_MAX_ANGLE = 180

/**
 * Tool selected by the servo: Klipper publishes the PWM value of the servo (pulse width / 20 ms),
 * converted back to an angle with the servo settings, then the nearest tool angle wins.
 */
export function toolFromServo(status: PlainObject, settings: PlainObject): ToolName | null {
    const value = status.value
    if (typeof value !== 'number' || value <= 0) return null

    const minWidth = typeof settings.minimum_pulse_width === 'number' ? settings.minimum_pulse_width : SERVO_MIN_WIDTH
    const maxWidth = typeof settings.maximum_pulse_width === 'number' ? settings.maximum_pulse_width : SERVO_MAX_WIDTH
    const maxAngle = typeof settings.maximum_servo_angle === 'number' ? settings.maximum_servo_angle : SERVO_MAX_ANGLE
    if (maxWidth <= minWidth) return null

    const angle = ((value * SERVO_PERIOD - minWidth) / (maxWidth - minWidth)) * maxAngle

    return Math.abs(angle - SERVO_ANGLES.T0) <= Math.abs(angle - SERVO_ANGLES.T1) ? 'T0' : 'T1'
}

export function readTool(sources: BufferSources, tool: ToolName): TetrisTool {
    const { buffer, tracker } = sources
    const jam = asText(toolField(buffer, tool, ['jam', 'jammed']))

    const active = activeTool(sources)

    return {
        tool,
        active: active === tool,
        known: active !== null,
        mode: asText(toolField(buffer, tool, ['mode', 'state', 'wanted_mode']))?.toUpperCase() ?? null,
        filament: asBool(toolField(buffer, tool, ['filament', 'filament_present', 'filament_detected', 'loaded'])),
        jam: jam === '0' || jam?.toLowerCase() === 'none' ? null : jam,
        material:
            asText(toolField(tracker, tool, ['material', 'filament_type', 'type'])) ??
            asText(toolField(buffer, tool, ['material'])),
        color: asText(toolField(tracker, tool, ['color', 'colour'])) ?? asText(toolField(buffer, tool, ['color'])),
        // the remaining weight is only shown when the buffer firmware publishes it (decision of 13/12/2026)
        grams: asNumber(toolField(buffer, tool, ['remaining_g', 'remaining_weight', 'weight_remaining', 'grams'])),
        gramsTotal: asNumber(toolField(buffer, tool, ['spool_weight', 'initial_weight', 'weight', 'total_g'])),
    }
}

/** Flattened list of all published fields, for the auto-detected list in Outils & filament › Buffer */
export function flattenFields(source: PlainObject, prefix = ''): [string, unknown][] {
    const out: [string, unknown][] = []

    Object.entries(source).forEach(([key, value]) => {
        const name = prefix ? `${prefix} · ${key}` : key
        if (isPlainObject(value)) out.push(...flattenFields(value, name))
        else out.push([name, value])
    })

    return out
}

/** Swatch colour of a spool, from a hex code or a few common colour names */
const COLOR_NAMES: Record<string, string> = {
    noir: '#1A140B',
    black: '#1A140B',
    blanc: '#F4F2EA',
    white: '#F4F2EA',
    naturel: '#E9E1CF',
    natural: '#E9E1CF',
    gris: '#988B75',
    grey: '#988B75',
    gray: '#988B75',
    rouge: '#C8362D',
    red: '#C8362D',
    bleu: '#2F5FB8',
    blue: '#2F5FB8',
    vert: '#3E8E4F',
    green: '#3E8E4F',
    jaune: '#E8C620',
    yellow: '#E8C620',
    orange: '#E8771E',
    bois: '#A9784A',
    wood: '#A9784A',
}

export function swatchColor(color: string | null): string | null {
    if (!color) return null
    const text = color.trim()
    if (/^#?[0-9a-f]{6}$/i.test(text)) return text.startsWith('#') ? text : '#' + text

    return COLOR_NAMES[text.toLowerCase().split(/\s+/)[0]] ?? null
}
