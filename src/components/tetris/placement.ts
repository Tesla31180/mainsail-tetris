/**
 * Tetris: placement of the detached sections in the background, without ever overlapping.
 * All values are in pixels, relative to the Tetris page.
 */

export interface Rect {
    x: number
    y: number
    w: number
    h: number
}

/** Space kept between two blocks */
export const PLACEMENT_GAP = 14
const SEARCH_STEP = 16
const MAX_RINGS = 120

export function overlaps(a: Rect, b: Rect, gap = PLACEMENT_GAP): boolean {
    return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap
}

export function clampToBounds(rect: Rect, bounds: Rect): Rect {
    const maxX = bounds.x + Math.max(0, bounds.w - rect.w)
    const maxY = bounds.y + Math.max(0, bounds.h - rect.h)

    return {
        ...rect,
        x: Math.min(Math.max(rect.x, bounds.x), maxX),
        y: Math.min(Math.max(rect.y, bounds.y), maxY),
    }
}

function isFree(rect: Rect, obstacles: Rect[], bounds: Rect): boolean {
    const inside =
        rect.x >= bounds.x &&
        rect.y >= bounds.y &&
        rect.x + rect.w <= bounds.x + bounds.w &&
        rect.y + rect.h <= bounds.y + bounds.h

    return inside && obstacles.every((obstacle) => !overlaps(rect, obstacle))
}

/**
 * Nearest free position to `wanted` (searched on square rings around it).
 * Returns null when there is no free room at all.
 */
export function findFreeSpot(wanted: Rect, obstacles: Rect[], bounds: Rect): Rect | null {
    const start = clampToBounds(wanted, bounds)
    if (isFree(start, obstacles, bounds)) return start

    let best: Rect | null = null
    let bestDistance = Infinity

    for (let ring = 1; ring <= MAX_RINGS; ring++) {
        const d = ring * SEARCH_STEP
        for (let i = -ring; i <= ring; i++) {
            const offsets: [number, number][] = [
                [i * SEARCH_STEP, -d],
                [i * SEARCH_STEP, d],
                [-d, i * SEARCH_STEP],
                [d, i * SEARCH_STEP],
            ]
            for (const [dx, dy] of offsets) {
                const candidate = { ...start, x: start.x + dx, y: start.y + dy }
                if (!isFree(candidate, obstacles, bounds)) continue

                const distance = Math.hypot(dx, dy)
                if (distance < bestDistance) {
                    best = candidate
                    bestDistance = distance
                }
            }
        }
        // a spot found on this ring is closer than anything on the next rings
        if (best && bestDistance <= d) return best
    }

    return best
}

/**
 * Places blocks one after the other: each keeps its wanted position if it is free,
 * otherwise it moves to the nearest free spot (the first blocks have priority).
 */
export function placeAll(wanted: Rect[], obstacles: Rect[], bounds: Rect): Rect[] {
    const placed: Rect[] = []

    wanted.forEach((rect) => {
        const spot = findFreeSpot(rect, [...obstacles, ...placed], bounds) ?? clampToBounds(rect, bounds)
        placed.push(spot)
    })

    return placed
}

/** The next free spot after the current one, reading order (left to right, top to bottom) */
export function nextFreeSpot(current: Rect, obstacles: Rect[], bounds: Rect): Rect | null {
    const step = SEARCH_STEP * 4
    const startY = current.y
    let x = current.x + current.w + PLACEMENT_GAP

    for (let y = startY; y <= bounds.y + bounds.h - current.h; y += step) {
        for (; x <= bounds.x + bounds.w - current.w; x += step) {
            const candidate = { ...current, x, y }
            if (isFree(candidate, obstacles, bounds)) return candidate
        }
        x = bounds.x
    }

    for (let y = bounds.y; y < startY; y += step) {
        for (x = bounds.x; x <= bounds.x + bounds.w - current.w; x += step) {
            const candidate = { ...current, x, y }
            if (isFree(candidate, obstacles, bounds)) return candidate
        }
    }

    return null
}

export const SNAP_DISTANCE = 12

export interface Snapped {
    x: number
    y: number
    /** guide lines to draw: vertical lines at these x, horizontal lines at these y */
    guidesX: number[]
    guidesY: number[]
}

/**
 * Magnet for the detached sections: while dragged, a section sticks to the window edges and to the other
 * sections (edges aligned, or side by side with the usual gap) when it comes within SNAP_DISTANCE.
 */
export function snapRect(rect: Rect, others: Rect[], bounds: Rect, distance = SNAP_DISTANCE): Snapped {
    const xs: { at: number; guide: number }[] = [
        { at: bounds.x, guide: bounds.x },
        { at: bounds.x + bounds.w - rect.w, guide: bounds.x + bounds.w },
    ]
    const ys: { at: number; guide: number }[] = [
        { at: bounds.y, guide: bounds.y },
        { at: bounds.y + bounds.h - rect.h, guide: bounds.y + bounds.h },
    ]

    others.forEach((o) => {
        xs.push(
            { at: o.x, guide: o.x },
            { at: o.x + o.w - rect.w, guide: o.x + o.w },
            { at: o.x + o.w + PLACEMENT_GAP, guide: o.x + o.w + PLACEMENT_GAP / 2 },
            { at: o.x - rect.w - PLACEMENT_GAP, guide: o.x - PLACEMENT_GAP / 2 }
        )
        ys.push(
            { at: o.y, guide: o.y },
            { at: o.y + o.h - rect.h, guide: o.y + o.h },
            { at: o.y + o.h + PLACEMENT_GAP, guide: o.y + o.h + PLACEMENT_GAP / 2 },
            { at: o.y - rect.h - PLACEMENT_GAP, guide: o.y - PLACEMENT_GAP / 2 }
        )
    })

    const nearest = (value: number, options: { at: number; guide: number }[]) =>
        options
            .map((option) => ({ ...option, d: Math.abs(option.at - value) }))
            .filter((option) => option.d <= distance)
            .sort((a, b) => a.d - b.d)[0]

    const sx = nearest(rect.x, xs)
    const sy = nearest(rect.y, ys)

    return {
        x: sx ? sx.at : rect.x,
        y: sy ? sy.at : rect.y,
        guidesX: sx ? [sx.guide] : [],
        guidesY: sy ? [sy.guide] : [],
    }
}
