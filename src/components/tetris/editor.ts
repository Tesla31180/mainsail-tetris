/** Fichiers › Configuration: small helpers of the file editor */

export interface OutlineItem {
    name: string
    /** from 1 */
    line: number
}

/** Sections of a Klipper file, macros under their own name */
export function outline(text: string): OutlineItem[] {
    return text.split('\n').flatMap((row, index) => {
        const match = /^\[([^\]]+)\]/.exec(row)
        return match ? [{ name: match[1].replace(/^gcode_macro\s+/i, ''), line: index + 1 }] : []
    })
}

/** Lines (from 1) that contain the words, whatever the capitals */
export function findLines(text: string, words: string): number[] {
    const wanted = words.trim().toLowerCase()
    if (!wanted) return []
    return text.split('\n').flatMap((row, index) => (row.toLowerCase().includes(wanted) ? [index + 1] : []))
}

export const BACKUP_DIR = 'sauvegardes'

/** « macros/outils.cfg » → « sauvegardes/macros-outils_20261222-143005.cfg » */
export function backupPath(path: string, date: Date): string {
    const two = (n: number) => String(n).padStart(2, '0')
    const stamp =
        `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}` +
        `-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`
    const flat = path.replace(/\//g, '-')
    const dot = flat.lastIndexOf('.')
    return dot > 0 ? `${BACKUP_DIR}/${flat.slice(0, dot)}_${stamp}${flat.slice(dot)}` : `${BACKUP_DIR}/${flat}_${stamp}`
}
