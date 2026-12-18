/** Helpers of the macro sheet (TetrisMacroForm.vue) */

/** A plain default (number or word) rather than an expression of the macro */
export function isLiteral(value: string): boolean {
    return /^-?\d+(\.\d+)?$/.test(value) || /^[A-Za-z0-9_\- ]*$/.test(value)
}

/** Writes a value the way Klipper's SET_GCODE_VARIABLE expects it (a Python literal) */
export function variableLiteral(text: string, previous: unknown): string {
    const value = text.trim()
    if (typeof previous === 'number' || /^-?\d+(\.\d+)?$/.test(value)) return value
    if (typeof previous === 'boolean') return /^(1|true|vrai|oui|on)$/i.test(value) ? 'True' : 'False'
    if (previous !== null && typeof previous === 'object') return value
    return `'"${value.replace(/"/g, '\\"')}"'`
}

/** Variables of the config macro that concern an axis: x_min, speed_xy… plus those that name no axis */
export function variableConcerns(name: string, axis: string): boolean {
    if (!axis) return true
    const axisTokens = name
        .toLowerCase()
        .split('_')
        .filter((token) => /^[xyz]+$/.test(token))
    return !axisTokens.length || axisTokens.some((token) => token.includes(axis.toLowerCase()))
}
