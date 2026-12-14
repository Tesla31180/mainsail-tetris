import { describe, expect, it } from 'vitest'
import { findFreeSpot, nextFreeSpot, overlaps, placeAll, Rect } from '@/components/tetris/placement'

const bounds: Rect = { x: 0, y: 0, w: 1000, h: 800 }

describe('Tetris placement', () => {
    it('detects overlapping blocks, including the gap', () => {
        expect(overlaps({ x: 0, y: 0, w: 100, h: 100 }, { x: 105, y: 0, w: 50, h: 50 })).toBe(true)
        expect(overlaps({ x: 0, y: 0, w: 100, h: 100 }, { x: 200, y: 0, w: 50, h: 50 })).toBe(false)
    })

    it('keeps a free position as it is', () => {
        const wanted = { x: 50, y: 50, w: 200, h: 100 }
        expect(findFreeSpot(wanted, [], bounds)).toEqual(wanted)
    })

    it('moves a block off an obstacle to the nearest free spot', () => {
        const obstacle = { x: 400, y: 300, w: 200, h: 200 }
        const spot = findFreeSpot({ x: 420, y: 320, w: 150, h: 100 }, [obstacle], bounds)

        expect(spot).not.toBeNull()
        expect(overlaps(spot as Rect, obstacle)).toBe(false)
        // nearest: it should not jump to the other side of the page
        expect(Math.hypot((spot as Rect).x - 420, (spot as Rect).y - 320)).toBeLessThan(250)
    })

    it('keeps blocks inside the bounds', () => {
        const spot = findFreeSpot({ x: 950, y: 780, w: 200, h: 100 }, [], bounds) as Rect
        expect(spot.x + spot.w).toBeLessThanOrEqual(1000)
        expect(spot.y + spot.h).toBeLessThanOrEqual(800)
    })

    it('never overlaps blocks placed together', () => {
        const wanted = Array.from({ length: 6 }, () => ({ x: 300, y: 300, w: 220, h: 140 }))
        const placed = placeAll(wanted, [{ x: 0, y: 0, w: 1000, h: 80 }], bounds)

        for (let i = 0; i < placed.length; i++) {
            for (let j = i + 1; j < placed.length; j++) expect(overlaps(placed[i], placed[j])).toBe(false)
        }
    })

    it('finds the next free spot in reading order', () => {
        const current = { x: 0, y: 100, w: 200, h: 100 }
        const next = nextFreeSpot(current, [current], bounds) as Rect

        expect(next).not.toBeNull()
        expect(overlaps(next, current)).toBe(false)
    })
})
