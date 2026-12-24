import { describe, expect, it } from 'vitest'
import { lightThrough } from '@/components/tetris/glass'
import { Matter } from '@/components/tetris/matter'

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

    it('splits in one to four pieces, in any order, and visits the whole screen without leaving it', () => {
        for (const aspect of [1920 / 953, 390 / 844]) {
            const matter = new Matter()
            const counts = new Set<number>()
            let left = 0
            let right = 0
            let high = 0
            for (let i = 0; i < 30 * 60 * 30; i++) {
                matter.step(1 / 30, aspect)
                counts.add(matter.pieces.length)
                for (const drop of matter.drops) {
                    high = Math.max(high, Math.abs(drop.y))
                    left = Math.min(left, drop.x)
                    right = Math.max(right, drop.x)
                }
            }
            expect(Math.max(-left, right)).toBeLessThan(aspect * 0.9 + 0.7)
            expect(high).toBeLessThan(1.5)
            expect([...counts].sort()).toEqual([1, 2, 3, 4])
            expect(left).toBeLessThan(-aspect * 0.8)
            expect(right).toBeGreaterThan(aspect * 0.8)
        }
    })

    it('is never twice the same', () => {
        const [a, b] = [new Matter(), new Matter()]
        for (let i = 0; i < 300; i++) [a, b].forEach((matter) => matter.step(0.1, 2))
        expect(a.drops.map((d) => d.x)).not.toEqual(b.drops.map((d) => d.x))
    })
})
