import { describe, expect, it } from 'vitest'
import { drift, lightThrough } from '@/components/tetris/glass'

describe('glass', () => {
    it('lets less light through when it is more opaque, and none at 100 %', () => {
        expect(lightThrough(0.75, 0)).toBeCloseTo(0.41, 2)
        expect(lightThrough(0.2, 0)).toBeGreaterThan(lightThrough(0.75, 0))
        expect(lightThrough(1, 0)).toBe(0)
        expect(lightThrough(1, 1)).toBe(0)
    })

    it('hardly darkens a discreet matter behind an open page, and holds back a bright one', () => {
        expect(lightThrough(0.75, 1)).toBeGreaterThan(0.8 * lightThrough(0.75, 0))
        expect(lightThrough(0, 1)).toBeLessThanOrEqual(0.5)
    })

    it('keeps the centre of the matter on the page, on a computer as on a phone', () => {
        for (const aspect of [1366 / 657, 1.6, 390 / 844]) {
            for (let time = 0; time < 2000; time += 7) {
                const [x, y] = drift(time, aspect)
                expect(Math.abs(x)).toBeLessThan(aspect)
                expect(Math.abs(y)).toBeLessThan(1)
            }
        }
    })
})
