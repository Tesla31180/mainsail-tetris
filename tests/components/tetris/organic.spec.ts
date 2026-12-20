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
    popSource,
    PETAL_ROOM,
    POP_ROOM,
    roomScale,
    sphereCenter,
    cardBox as box,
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

    it('sends the card petals outward, towards the screen edge, when there is room', () => {
        const buse = placePetals('buse', W, PETAL_ROOM)
        const t1 = placePetals('t1', W, PETAL_ROOM)
        buse.forEach((petal) => expect(petal.at.x).toBeLessThanOrEqual(-100))
        t1.forEach((petal) => expect(petal.at.x).toBeGreaterThanOrEqual(W + 100))
        // no room outside: inward, as before
        expect(placePetals('buse', W, 0)[0].at.x).toBeGreaterThan(0)
    })

    it('puts the sphere petals above and below the sphere', () => {
        const petals = placePetals('sphere', W)
        const center = sphereCenter(W)
        expect(petals[0].at.y).toBeLessThan(center.y)
        expect(petals[petals.length - 1].at.y).toBeGreaterThan(center.y)
    })

    it('keeps the sphere petals clear of the four cards', () => {
        const petals = placePetals('sphere', W)
        const cards = (['buse', 'plateau', 't0', 't1'] as const).map((id) => box(id, W))
        petals.forEach((petal) => {
            // a petal is about 140 px wide and 38 px high, centred on its point
            const rect = { x: petal.at.x - 70, y: petal.at.y - 19, w: 140, h: 38 }
            cards.forEach((card) =>
                expect(
                    rect.x < card.x + card.w &&
                        rect.x + rect.w > card.x &&
                        rect.y < card.y + card.h &&
                        rect.y + rect.h > card.y,
                    petal.key
                ).toBe(false)
            )
        })
    })

    it('opens the sub-menus outside the stage, on their side', () => {
        const [buse] = placePetals('buse', W, POP_ROOM)
        const [plateau] = placePetals('plateau', W, POP_ROOM)
        const [t1] = placePetals('t1', W, POP_ROOM)
        expect(popPlacement(buse, W).right).toBe(`${W + 60}px`)
        expect(popPlacement(plateau, W).bottom).toBeDefined()
        expect(popPlacement(t1, W).left).toBe(`${W + 60}px`)
        expect(popSource(buse, W).x).toBe(0)
    })

    it('makes the scene smaller when the screen is a little short, else asks for the large panel', () => {
        expect(roomScale(W, 1920)).toBe(1)
        expect(roomScale(W, 1440)).toBeGreaterThan(0.7)
        expect(roomScale(W, 900)).toBeNull()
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
