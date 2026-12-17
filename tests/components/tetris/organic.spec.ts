import { describe, expect, it } from 'vitest'
import { snapRect } from '@/components/tetris/placement'
import {
    BLOOMS,
    cardAnchor,
    cardBox,
    curve,
    placePetals,
    popAttach,
    popPlacement,
    sphereCenter,
} from '@/components/tetris/organic'
import { findSub } from '@/components/tetris/rubriques'

const W = 1000

describe('Tetris organic home', () => {
    it('opens existing sub-menus only', () => {
        Object.values(BLOOMS)
            .flat()
            .forEach((petal) =>
                expect(findSub(petal.rubrique, petal.sub), `${petal.rubrique}/${petal.sub}`).toBeTruthy()
            )
    })

    it('places the cards in the four corners and anchors the threads on their inner edge', () => {
        expect(cardBox('buse', W).x).toBe(0)
        expect(cardBox('t0', W).x).toBe(W - 230)
        expect(cardBox('plateau', W).y).toBeGreaterThan(cardBox('buse', W).y)
        expect(cardAnchor('buse', W).x).toBe(230)
        expect(cardAnchor('t1', W).x).toBe(W - 230)
    })

    it('mirrors the petals of the right and bottom cards', () => {
        const buse = placePetals('buse', W)
        const t0 = placePetals('t0', W)
        const plateau = placePetals('plateau', W)
        expect(buse[0].at.x - buse[0].from.x).toBe(-(t0[0].at.x - t0[0].from.x))
        expect(buse[0].at.y - buse[0].from.y).toBe(-(plateau[0].at.y - plateau[0].from.y))
    })

    it('puts the sphere petals on its orbit, the first one at the top', () => {
        const petals = placePetals('sphere', W)
        const center = sphereCenter(W)
        expect(petals[0].at.x).toBe(center.x)
        expect(petals[0].at.y).toBeLessThan(center.y)
        petals.forEach((petal) =>
            expect(Math.abs(Math.hypot(petal.at.x - center.x, petal.at.y - center.y) - 240)).toBeLessThan(1)
        )
    })

    it('opens the sub-menu of a left card on its right, and of a bottom card upwards', () => {
        const [buse] = placePetals('buse', W)
        const [plateau] = placePetals('plateau', W)
        const [t1] = placePetals('t1', W)
        expect(popPlacement(buse, W).left).toBeDefined()
        expect(popPlacement(plateau, W).bottom).toBeDefined()
        expect(popPlacement(t1, W).right).toBeDefined()
    })

    it('draws a curve from point to point and attaches it to the nearest edge', () => {
        expect(curve({ x: 0, y: 0 }, { x: 100, y: 50 })).toMatch(/^M 0 0 C .* 100 50$/)
        const pop = { x: 400, y: 100, w: 360, h: 300 }
        expect(popAttach({ x: 300, y: 200 }, pop)).toEqual({ x: 400, y: 200 })
        expect(popAttach({ x: 900, y: 50 }, pop)).toEqual({ x: 760, y: 124 })
    })
})

describe('Tetris magnet', () => {
    const bounds = { x: 0, y: 0, w: 1000, h: 800 }

    it('sticks to the window edge when close enough', () => {
        const snapped = snapRect({ x: 8, y: 300, w: 200, h: 100 }, [], bounds)
        expect(snapped.x).toBe(0)
        expect(snapped.guidesX).toEqual([0])
        expect(snapped.y).toBe(300)
    })

    it('aligns with another section, and leaves free positions alone', () => {
        const other = { x: 400, y: 200, w: 300, h: 200 }
        expect(snapRect({ x: 406, y: 500, w: 200, h: 100 }, [other], bounds).x).toBe(400)
        const free = snapRect({ x: 150, y: 600, w: 100, h: 50 }, [other], bounds)
        expect(free).toEqual({ x: 150, y: 600, guidesX: [], guidesY: [] })
    })
})
