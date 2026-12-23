/**
 * Tetris: what is remembered for the home page (windows kept, favourite macros, spools, sound).
 * Stored on the printer, in the Moonraker database (namespace "tetris", key "accueil"), so it is the same on
 * every computer and survives updates. The former key "layout" is left alone: going back to
 * 2.20.0-tetris.8 or older finds its arrangement untouched.
 */
import Vue from 'vue'
import type { FileStateGcodefile } from '@/store/files/types'
import type { MachineStatus } from '@/components/tetris/status'
import { isPlainObject, ToolName, TOOLS } from '@/components/tetris/buffer'

export type WindowId = 'console' | 'camera' | 'courbes'
export const WINDOWS: WindowId[] = ['console', 'camera', 'courbes']

export interface TetrisLayout {
    /** windows kept on the home page: top-left corner, as fractions of the stage */
    windows: Partial<Record<WindowId, { x: number; y: number }>>
    favorites: string[]
    /** material declared for each tool, used while the buffer does not publish it */
    materials: Partial<Record<ToolName, string>>
    /** a sound when a print ends or fails */
    sound: boolean
    /** opacity of the glass in front of the molten matter, in percent */
    glass: number
}

const DB_NAMESPACE = 'tetris'
const DB_KEY = 'accueil'
const LEGACY_KEY = 'layout'
const SAVE_DELAY = 800

export function defaultLayout(): TetrisLayout {
    return { windows: {}, favorites: ['START_PRINT', 'CLEAN_NOZZLE'], materials: {}, sound: true, glass: 75 }
}

/** Keeps only valid entries, so an old or hand-edited value never breaks the page */
export function sanitizeLayout(value: unknown): TetrisLayout {
    const layout = defaultLayout()
    if (!isPlainObject(value)) return layout

    const windows = isPlainObject(value.windows) ? value.windows : {}
    for (const id of WINDOWS) {
        const at = windows[id]
        if (!isPlainObject(at)) continue
        const [x, y] = [Number(at.x), Number(at.y)]
        if (x >= 0 && x < 1 && y >= 0 && y < 1) layout.windows[id] = { x, y }
    }
    if (Array.isArray(value.favorites)) {
        layout.favorites = value.favorites.filter((name): name is string => typeof name === 'string')
    }
    const materials = isPlainObject(value.materials) ? value.materials : {}
    for (const tool of TOOLS) {
        const name = materials[tool]
        if (typeof name === 'string' && name) layout.materials[tool] = name
    }
    if (typeof value.sound === 'boolean') layout.sound = value.sound
    if (typeof value.glass === 'number' && value.glass >= 0 && value.glass <= 100) layout.glass = value.glass

    return layout
}

export const tetrisLayout = Vue.observable<{ layout: TetrisLayout }>({ layout: defaultLayout() })

let saveTimer: ReturnType<typeof setTimeout> | null = null

async function read(key: string): Promise<unknown> {
    const result = await Vue.$socket.request('server.database.get_item', { namespace: DB_NAMESPACE, key })
    return result.value
}

export async function loadLayout(): Promise<void> {
    try {
        tetrisLayout.layout = sanitizeLayout(await read(DB_KEY))
        return
    } catch {
        // first time with this version: only the favourite macros of the former home page are taken over
    }
    try {
        const former = await read(LEGACY_KEY)
        tetrisLayout.layout = sanitizeLayout({ favorites: isPlainObject(former) ? former.favorites : undefined })
    } catch {
        tetrisLayout.layout = defaultLayout()
    }
}

export function updateLayout(change: (layout: TetrisLayout) => void): void {
    const copy: TetrisLayout = JSON.parse(JSON.stringify(tetrisLayout.layout))
    change(copy)
    tetrisLayout.layout = copy

    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(async () => {
        saveTimer = null
        try {
            await Vue.$socket.request('server.database.post_item', {
                namespace: DB_NAMESPACE,
                key: DB_KEY,
                value: JSON.parse(JSON.stringify(tetrisLayout.layout)),
            })
        } catch (e) {
            window.console.error('[Tetris] Failed to save the layout', e)
        }
    }, SAVE_DELAY)
}

/**
 * Small shared bus between pages: a command picked in Console › Aide goes into the console input, a file sent
 * to the viewer is loaded by Visionneuse, the file to launch is shown by Lancer. The title is the browser tab.
 */
export const tetrisBus = Vue.observable<{
    consoleDraft: string
    viewerFile: string
    launchFile: FileStateGcodefile | null
    /** what the machine is doing, computed once by the page */
    status: MachineStatus | null
    title: string
    /** a file is open in the editor, which takes the whole width; and it was changed */
    editing: boolean
    unsaved: boolean
}>({
    consoleDraft: '',
    viewerFile: '',
    launchFile: null,
    status: null,
    title: '',
    editing: false,
    unsaved: false,
})
