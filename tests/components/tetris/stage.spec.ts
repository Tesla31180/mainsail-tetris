import { describe, expect, it } from 'vitest'
import {
    defaultWindow,
    geometry,
    pageDrop,
    pageStretch,
    StageLayout,
    stageSize,
    windowFits,
} from '@/components/tetris/stage'

/** usual windows: laptops, desktops, a wide screen */
const WINDOWS = [
    [1280, 640],
    [1366, 657],
    [1440, 900],
    [1920, 969],
    [2560, 1300],
    [3440, 1300],
]
const LAYOUTS: StageLayout[] = ['home', 'small', 'large', 'editor']

describe('stage', () => {
    it.each(WINDOWS)('keeps everything inside a %i × %i window', (w, h) => {
        const size = stageSize(w, h)
        expect(size.width).toBeGreaterThanOrEqual(1439)
        for (const layout of LAYOUTS) {
            const g = geometry(layout, size, 6)
            const [x, y, width, height] = g.frame(5000)
            for (const [left, top] of Object.values(g.readouts)) {
                expect(left).toBeGreaterThan(0)
                expect(top + 118, `${layout} readout`).toBeLessThanOrEqual(g.navY + 2)
            }
            if (layout !== 'home') {
                expect(x + width, `${layout} frame`).toBeLessThanOrEqual(size.width)
                expect(g.content.x).toBeGreaterThan(x)
                expect(g.content.x + g.content.width).toBeLessThan(x + width)
                expect(g.content.y + g.content.maxHeight, `${layout} content`).toBeLessThan(g.navY)
            }
            for (const sub of g.subs) expect(sub[1] + 44, `${layout} sub-menu`).toBeLessThan(g.navY)
            expect(y + Math.min(height, g.content.maxHeight)).toBeLessThan(size.height)
        }
    })

    it('gives phones real pixels', () => {
        const size = stageSize(390, 760)
        expect(size).toMatchObject({ phone: true, scale: 1, width: 390 })
        const home = geometry('home', size, 0)
        expect(home.sphere.y + home.sphere.r).toBeLessThan(home.readouts.noz[1])
        expect(home.readouts.spd[1] + 118).toBeLessThan(home.navY)
    })

    it('never lets a window cover the sphere, a figure or another window', () => {
        const size = stageSize(1440, 900)
        const spots = [0, 1, 2].map((i) => defaultWindow(i, size))
        spots.forEach((spot, i) =>
            expect(
                windowFits(
                    spot.x,
                    spot.y,
                    size,
                    spots.filter((_, j) => j !== i)
                )
            ).toBe(true)
        )
        expect(windowFits(620, 300, size, [])).toBe(false)
        expect(windowFits(160, 200, size, [])).toBe(false)
        expect(windowFits(spots[0].x + 40, spots[0].y, size, [spots[0]])).toBe(false)
        expect(windowFits(1200, spots[0].y, size, [])).toBe(false)
    })

    it('brings a short page near its sub-menu without reaching the menu', () => {
        const g = geometry('small', stageSize(1440, 900), 6)
        const last = g.subs.length - 1
        for (const height of [60, 200, 5000]) {
            const [, top, , frame] = g.frame(height)
            expect(pageDrop(g, last, height)).toBeGreaterThanOrEqual(0)
            expect(top + pageDrop(g, last, height) + Math.min(frame, g.navY - 16 - top)).toBeLessThanOrEqual(g.navY)
        }
        expect(pageDrop(g, last, 60)).toBeGreaterThan(pageDrop(g, 0, 60))
        expect(pageStretch(g, last, 60)).toBeGreaterThan(60)
        expect(pageStretch(g, last, 5000)).toBe(5000)
        expect(pageDrop(g, 99, 60)).toBe(0)
    })
})
