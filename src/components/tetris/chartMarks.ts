/**
 * Courbes avec repères (planche 11 · F, idée 5): a heater that drifts away from its target
 * after having reached it. Thresholds chosen to avoid false alarms on a preheat or a change of material.
 */

/** °C away from the target */
export const MARK_DEVIATION = 8
/** for at least this long */
export const MARK_DURATION = 10_000
/** the target counts as reached within this many °C */
const REACHED = 2

export interface ChartMark {
    date: Date
    temperature: number
    target: number
    /** temperature − target, signed */
    deviation: number
}

export function findMarks(
    entries: { date: Date; [key: string]: unknown }[],
    temperatureKey: string,
    targetKey: string
): ChartMark[] {
    const marks: ChartMark[] = []
    let target: number | null = null
    let reached = false
    let start: number | null = null
    let worst: ChartMark | null = null

    const close = (end: number) => {
        if (start !== null && worst && end - start >= MARK_DURATION) marks.push(worst)
        start = null
        worst = null
    }

    entries.forEach((entry) => {
        const temperature = entry[temperatureKey]
        const goal = entry[targetKey]
        if (typeof temperature !== 'number' || typeof goal !== 'number') return
        const time = entry.date.getTime()

        // a new target (preheat, change of material, heater off): wait until it is reached again
        if (goal !== target) {
            close(time)
            target = goal
            reached = false
        }
        if (goal <= 0) return
        if (!reached) {
            reached = Math.abs(temperature - goal) <= REACHED
            return
        }

        const deviation = temperature - goal
        if (Math.abs(deviation) <= MARK_DEVIATION) {
            close(time)
            return
        }
        if (start === null) start = time
        if (!worst || Math.abs(deviation) > Math.abs(worst.deviation)) {
            worst = { date: entry.date, temperature, target: goal, deviation }
        }
    })

    const last = entries.at(-1)
    if (last) close(last.date.getTime())

    return marks
}
