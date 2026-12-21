/** Plateau card (planche 11 · B): babystep Z and vacuum pump */

/** one notch of the ruler, in mm */
export const BABYSTEP = 0.005
/** output_pin of the vacuum pump, as in pins_skr.cfg */
export const VACUUM_PIN = 'ssr_vacuum'

export function babystepCommand(notches: number): string {
    const mm = Math.round(notches * BABYSTEP * 1000) / 1000
    return `SET_GCODE_OFFSET Z_ADJUST=${mm} MOVE=1`
}

/** +0,025 / −0,010 / 0,000 */
export function formatOffset(mm: number): string {
    const rounded = Math.round(mm * 1000) / 1000
    const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
    return sign + Math.abs(rounded).toFixed(3).replace('.', ',')
}
