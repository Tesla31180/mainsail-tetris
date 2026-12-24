/**
 * Tetris: where everything stands on the « Poussière » home page (planches 16 and 17).
 * Pure geometry, in stage units: the stage is at least 1440 wide on a computer and is scaled to the window,
 * on a phone one unit is one pixel.
 */

export type StageLayout = 'home' | 'small' | 'large' | 'editor'
export type ReadoutId = 'noz' | 'bed' | 'fan' | 'spd'

/** position of a text block and its scale (from the middle of its top edge) */
export type Spot = [number, number, number]
/** x, y, width, height */
export type Frame = [number, number, number, number]

export interface StageSize {
    width: number
    height: number
    scale: number
    phone: boolean
}

export interface StageGeometry {
    sphere: { x: number; y: number; r: number }
    percent: Spot
    rest: Spot
    readouts: Record<ReadoutId, Spot>
    readoutWidth: number
    /** sub-menus, one under the other (on a phone they are a strip that scrolls, laid out by the page) */
    subs: Spot[]
    /** content of the open page */
    content: { x: number; y: number; width: number; maxHeight: number }
    /** luminous outline around the content, for a content of the given height */
    frame: (contentHeight: number) => Frame
    /** top of the bottom menu */
    navY: number
}

export const PHONE_MAX = 900
const DESIGN_WIDTH = 1440
const MIN_HEIGHT = 700
const DESIGN_HEIGHT = 900
const MAX_SCALE = 1.5
/** width of the blocks that hold the percentage and the remaining time */
const TEXT_WIDTH = 300

export function clamp(value: number, lo: number, hi: number): number {
    return Math.max(lo, Math.min(hi, value))
}

export function mix(a: number, b: number, k: number): number {
    return a + (b - a) * k
}

/** Size of the stage for a window: phones keep real pixels, computers see the whole design */
export function stageSize(windowWidth: number, windowHeight: number): StageSize {
    if (windowWidth < PHONE_MAX) return { width: windowWidth, height: windowHeight, scale: 1, phone: true }

    // a window of ordinary height shows the design at 900; a low one squeezes the spaces before the texts
    const byWidth = windowWidth / DESIGN_WIDTH
    const scale = Math.min(byWidth, Math.max(windowHeight / DESIGN_HEIGHT, Math.min(1, windowHeight / MIN_HEIGHT)))
    const fitted = clamp(scale, 0.5, MAX_SCALE)

    return { width: windowWidth / fitted, height: windowHeight / fitted, scale: fitted, phone: false }
}

function phoneGeometry(layout: StageLayout, W: number, H: number): StageGeometry {
    const navY = H - 66
    const gridTop = navY - 262
    const middle = (74 + gridTop) / 2
    const r = clamp((gridTop - 74) / 2.5, 54, 128)
    const open = layout !== 'home'
    const column = (W - 86) / 2
    const zoom = open ? 0.26 : clamp(r / 175, 0.34, 0.72)
    const x = (W - TEXT_WIDTH) / 2

    return {
        sphere: open ? { x: 46, y: 44, r: 18 } : { x: W / 2, y: middle, r },
        percent: open ? [76 - 111, 31, zoom] : [x, middle - 168 * zoom, zoom],
        rest: open ? [146, 34, 1] : [x, middle - 52 * zoom, 1],
        readouts: {
            noz: [28, gridTop, 1],
            bed: [W / 2 + 15, gridTop, 1],
            fan: [28, gridTop + 128, 1],
            spd: [W / 2 + 15, gridTop + 128, 1],
        },
        readoutWidth: column,
        subs: [],
        content: { x: 30, y: 168, width: W - 60, maxHeight: Math.max(120, navY - 168 - 18) },
        frame: (height) => [6, 138, W - 12, clamp(height + 66, 260, navY - 138 - 4)],
        navY,
    }
}

/**
 * Everything the page and the drawing need to know about positions.
 * withWindows: the scene goes up as far as the windows kept under it need.
 */
export function geometry(layout: StageLayout, size: StageSize, subCount: number, withWindows = false): StageGeometry {
    const { width: W, height: H } = size
    if (size.phone) return phoneGeometry(layout, W, H)

    const navY = H - 74
    // the design is 1440 wide: a wider window centres it, and the large pages take part of the room
    const shift = (W - DESIGN_WIDTH) / 2
    const extra = Math.min(shift, 220)
    const left = 48 + shift * 0.35

    if (layout === 'home') {
        const q = clamp((H - 90) / 810, 0.6, 1.15)
        const r = (withWindows ? 225 : 255) * q
        const x = W / 2
        const low = navY - WINDOW_HEIGHT - 30 - Math.max(r, 100 * q + 118)
        const y = withWindows ? Math.min(H * 0.465, low) : H * 0.465
        // near the edges, but on a very wide screen the figures stay within sight of the sphere
        const edge = Math.max(90, x - 1000)
        const high = y - r * 0.83
        return {
            sphere: { x, y, r },
            percent: [x - TEXT_WIDTH / 2, high, 0.85 * q],
            rest: [x - TEXT_WIDTH / 2, high + 96 * q, 1],
            readouts: {
                noz: [edge, y - 210 * q, 1],
                bed: [edge, y + 100 * q, 1],
                fan: [W - edge - 180, y - 210 * q, 1],
                spd: [W - edge - 180, y + 100 * q, 1],
            },
            readoutWidth: 180,
            subs: [],
            content: { x: 862 + shift, y: 148, width: 474, maxHeight: H - 300 },
            frame: (height) => [808 + shift, 90, 582, height + 116],
            navY,
        }
    }

    const gap = clamp((navY - 110 - 118 - 14) / 3, 118, 150)
    const top = Math.max(108, (navY - gap * 3 - 118) / 2 + 24)
    const readouts: Record<ReadoutId, Spot> = {
        noz: [left, top, 1],
        bed: [left, top + gap, 1],
        fan: [left, top + gap * 2, 1],
        spd: [left, top + gap * 3, 1],
    }

    if (layout === 'small') {
        const x = 400 + shift
        const y = H * 0.478
        const step = Math.min(66, (H - 240) / Math.max(1, subCount))
        return {
            sphere: { x, y, r: 132 },
            percent: [x - TEXT_WIDTH / 2, y - 140, 0.712],
            rest: [x - TEXT_WIDTH / 2, y - 64, 1],
            readouts,
            readoutWidth: 180,
            subs: Array.from({ length: subCount }, (_, i) => [
                606 + shift,
                y - 22 + (i - (subCount - 1) / 2) * step,
                1,
            ]),
            content: { x: 862 + shift, y: 148, width: 474, maxHeight: H - 300 },
            frame: (height) => [808 + shift, 90, 582, height + 116],
            navY,
        }
    }

    const x = 346 + shift - extra * 0.5
    const step = Math.min(58, (navY - 300) / Math.max(1, subCount))
    const wide = 782 + extra * 1.2
    if (layout === 'large') {
        return {
            sphere: { x, y: 172, r: 62 },
            percent: [x - TEXT_WIDTH / 2, 126, 0.404],
            rest: [x - TEXT_WIDTH / 2, 246, 1],
            readouts,
            readoutWidth: 180,
            subs: Array.from({ length: subCount }, (_, i) => [x - 76, 292 + i * step, 1]),
            content: { x: x + 196, y: 142, width: wide, maxHeight: H - 302 },
            frame: (height) => [x + 108, 90, wide + 176, clamp(height + 122, 420, H - 180)],
            navY,
        }
    }

    // a file open in the editor: the page takes the place of the sub-menus, the sphere waits in the header
    const ex = left + 220
    return {
        sphere: { x: ex - 62, y: 56, r: 24 },
        percent: [ex - 132, 38, 0.3],
        rest: [ex - 26, 40, 0.92],
        readouts,
        readoutWidth: 180,
        subs: [],
        content: { x: ex + 50, y: 128, width: W - ex - 50 - 86, maxHeight: H - 270 },
        frame: () => [ex - 22, 84, W - ex - 26, H - 168],
        navY,
    }
}

/**
 * A short page comes down towards its sub-menu, so the filament between them stays short.
 * Returns how far, 0 when the page is already beside it.
 */
export function pageDrop(g: StageGeometry, sub: number, contentHeight: number): number {
    const spot = g.subs[sub]
    if (!spot) return 0
    const [, top, , height] = g.frame(contentHeight)
    return Math.round(clamp(spot[1] + 22 - top - height * 0.72, 0, Math.max(0, g.navY - 16 - top - height)))
}

/**
 * A page with several views keeps its place, so its tabs do not move under the mouse: its outline is stretched
 * down to its sub-menu instead. Returns the height of content that outline is drawn for.
 */
export function pageStretch(g: StageGeometry, sub: number, contentHeight: number): number {
    const spot = g.subs[sub]
    if (!spot) return contentHeight
    const [, top, , height] = g.frame(contentHeight)
    return contentHeight + Math.max(0, (spot[1] + 22 - top) / 0.74 - height)
}

/** A window kept on the home page, in stage units */
export const WINDOW_WIDTH = 330
export const WINDOW_HEIGHT = 150

/** true when a window at x, y covers neither the sphere, a figure, the menu nor another window */
export function windowFits(x: number, y: number, size: StageSize, others: { x: number; y: number }[]): boolean {
    const g = geometry('home', size, 0, true)
    if (x < 12 || y < 84 || x + WINDOW_WIDTH > size.width - 12 || y + WINDOW_HEIGHT > g.navY) return false

    const zones: Frame[] = [
        ...Object.values(g.readouts).map((spot): Frame => [spot[0] - 10, spot[1] - 10, 200, 128]),
        [g.sphere.x - g.sphere.r - 8, g.sphere.y - g.sphere.r - 8, g.sphere.r * 2 + 16, g.sphere.r * 2 + 16],
        ...others.map((other): Frame => [other.x - 30, other.y - 8, WINDOW_WIDTH + 60, WINDOW_HEIGHT + 10]),
    ]

    return !zones.some((z) => x < z[0] + z[2] && x + WINDOW_WIDTH > z[0] && y < z[1] + z[3] && y + WINDOW_HEIGHT > z[1])
}

/** Where the three windows stand at first: side by side under the scene */
export function defaultWindow(index: number, size: StageSize): { x: number; y: number } {
    const g = geometry('home', size, 0, true)
    const y = g.navY - WINDOW_HEIGHT - 14
    const gap = (size.width - 3 * WINDOW_WIDTH) / 4

    return { x: gap + index * (WINDOW_WIDTH + gap), y }
}
