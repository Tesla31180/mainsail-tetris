/**
 * Tetris: the customised layout (hidden and detached sections, chosen sub-menus, favourite macros).
 * Stored on the printer, in the Moonraker database (namespace "tetris", key "layout"), so it is the same on
 * every computer and survives updates of Tetris.
 */
import Vue from 'vue'

export type WidgetSize = 's' | 'm' | 'l'

export const WIDGET_WIDTHS: Record<WidgetSize, number> = { s: 320, m: 400, l: 560 }

export interface TetrisWidgetLayout {
    /** id of the section (rubrique) */
    id: string
    /** id of the sub-menu shown */
    sub: string
    /** top-left corner, as a fraction of the page width / height, so it follows window resizes */
    x: number
    y: number
    size: WidgetSize
}

export interface TetrisLayout {
    version: 1
    hidden: string[]
    detached: TetrisWidgetLayout[]
    subs: Record<string, string>
    favorites: string[]
}

export const DB_NAMESPACE = 'tetris'
export const DB_KEY = 'layout'
const SAVE_DELAY = 800

/** Layout of the validated mock-up: Chauffe and Console detached on the right */
export function defaultLayout(): TetrisLayout {
    return {
        version: 1,
        hidden: [],
        detached: [
            { id: 'chauffe', sub: 'temps', x: 0.74, y: 0.15, size: 's' },
            { id: 'console', sub: 'journal', x: 0.74, y: 0.52, size: 's' },
        ],
        subs: {},
        favorites: ['START_PRINT', 'CLEAN_NOZZLE'],
    }
}

function isLayout(value: unknown): value is TetrisLayout {
    if (typeof value !== 'object' || value === null) return false
    const layout = value as Partial<TetrisLayout>

    return Array.isArray(layout.hidden) && Array.isArray(layout.detached) && typeof layout.subs === 'object'
}

/** Keeps only valid entries, so an old or hand-edited layout never breaks the page */
export function sanitizeLayout(value: unknown, knownIds: string[]): TetrisLayout {
    if (!isLayout(value)) return defaultLayout()

    const clamp = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(Math.max(n, 0), 0.98) : 0)
    const detached = value.detached
        .filter((w) => w && knownIds.includes(w.id))
        .filter((w, i, all) => all.findIndex((o) => o.id === w.id) === i)
        .map((w) => ({
            id: w.id,
            sub: typeof w.sub === 'string' ? w.sub : '',
            x: clamp(w.x),
            y: clamp(w.y),
            size: (['s', 'm', 'l'] as WidgetSize[]).includes(w.size) ? w.size : 's',
        }))

    return {
        version: 1,
        hidden: value.hidden.filter((id) => knownIds.includes(id)),
        detached,
        subs: { ...(value.subs ?? {}) },
        favorites: Array.isArray(value.favorites) ? value.favorites.filter((f) => typeof f === 'string') : [],
    }
}

interface LayoutStore {
    loaded: boolean
    layout: TetrisLayout
}

export const tetrisLayout = Vue.observable<LayoutStore>({ loaded: false, layout: defaultLayout() })

let saveTimer: ReturnType<typeof setTimeout> | null = null

export async function loadLayout(knownIds: string[]): Promise<void> {
    try {
        const result = await Vue.$socket.request('server.database.get_item', { namespace: DB_NAMESPACE, key: DB_KEY })
        tetrisLayout.layout = sanitizeLayout(result.value, knownIds)
    } catch {
        // nothing saved yet (or no database): the default layout stays
        tetrisLayout.layout = defaultLayout()
    }
    tetrisLayout.loaded = true
}

export function saveLayout(): void {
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

export function updateLayout(change: (layout: TetrisLayout) => void): void {
    const copy: TetrisLayout = JSON.parse(JSON.stringify(tetrisLayout.layout))
    change(copy)
    tetrisLayout.layout = copy
    saveLayout()
}

/**
 * Small shared bus: a command picked in Console › Aide goes into the console input,
 * a file sent to the viewer from Fichiers is loaded by Fichiers › Visionneuse.
 */
export const tetrisBus = Vue.observable<{ consoleDraft: string; viewerFile: string }>({
    consoleDraft: '',
    viewerFile: '',
})
