/** Plateau card (planche 11 · B): babystep Z and vacuum pump */

/** one notch of the ruler, in mm (default) */
export const BABYSTEP = 0.005
/** notch sizes offered on the card, in mm */
export const BABYSTEPS = [0.005, 0.01, 0.05]
/** output_pin of the vacuum pump, as in pins_skr.cfg */
export const VACUUM_PIN = 'ssr_vacuum'

export function babystepCommand(notches: number, step = BABYSTEP): string {
    const mm = Math.round(notches * step * 1000) / 1000
    return `SET_GCODE_OFFSET Z_ADJUST=${mm} MOVE=1`
}

/** +0,025 / −0,010 / 0,000 */
export function formatOffset(mm: number): string {
    const rounded = Math.round(mm * 1000) / 1000
    const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : ''
    return sign + Math.abs(rounded).toFixed(3).replace('.', ',')
}
