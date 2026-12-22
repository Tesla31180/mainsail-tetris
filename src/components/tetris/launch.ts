/** Fichiers › Lancer: what a G-code asks for, read from its START_PRINT line */

export interface StartLine {
    tool: 'T0' | 'T1' | null
    material: string | null
    nozzle: number | null
    bed: number | null
}

/** enough for the thumbnails that slicers write before the first command */
const MAX_BYTES = 3 * 1024 * 1024

export function parseStartLine(line: string): StartLine {
    const param = (name: string): string | null => {
        const match = new RegExp(`\\b${name}=(?:"([^"]*)"|(\\S+))`, 'i').exec(line)
        return match ? (match[1] ?? match[2]).trim() || null : null
    }
    const number = (name: string): number | null => {
        const value = param(name)
        return value !== null && Number.isFinite(Number(value)) ? Math.round(Number(value)) : null
    }
    const tool = number('TOOL')

    return {
        tool: tool === 0 ? 'T0' : tool === 1 ? 'T1' : null,
        material: param('FILAMENT'),
        nozzle: number('EXTRUDER_TEMP'),
        bed: number('BED_TEMP'),
    }
}

/** Reads a G-code only as far as its START_PRINT line; null when it has none */
export async function readStartLine(url: string, signal: AbortSignal): Promise<StartLine | null> {
    const response = await fetch(url, { signal })
    if (!response.ok || !response.body) return null

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let rest = ''
    let size = 0
    try {
        while (size < MAX_BYTES) {
            const { done, value } = await reader.read()
            if (value) {
                size += value.length
                rest += decoder.decode(value, { stream: true })
            }
            const lines = rest.split('\n')
            // the last line may still be incomplete
            rest = done ? '' : (lines.pop() ?? '')
            const line = lines.find((item) => /^\s*START_PRINT\b/i.test(item))
            if (line) return parseStartLine(line)
            if (done) break
        }
    } finally {
        reader.cancel().catch(() => undefined)
    }

    return null
}

/** Same writing as START_PRINT: no space, no quote, capitals */
function material(name: string): string {
    return name.replace(/["\s]/g, '').toUpperCase()
}

/** « PLA » and « PLANATURAL » go together, « PLA » and « PETG » do not */
export function sameMaterial(a: string, b: string): boolean {
    const [x, y] = [material(a), material(b)]
    return x.startsWith(y) || y.startsWith(x)
}

/** Minutes of START_PRINT's wait for this bed, read in the macro itself; null when it does not wait */
export function soakMinutes(macro: string, bedNow: number, bedTarget: number): number | null {
    const read = (name: string) => Number(new RegExp(`set\\s+${name}\\s*=\\s*([\\d.]+)`).exec(macro)?.[1] ?? NaN)
    const minutes = bedNow < bedTarget - 10 ? read('soak_froid') : read('soak_chaud')
    return Number.isFinite(minutes) ? minutes : null
}
