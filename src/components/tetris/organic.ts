/**
 * Tetris: geometry of the organic home page (planche 10).
 * Around the sphere, each card (Buse, Plateau, T0, T1) and the sphere itself open « petals » on hover:
 * the sub-menus, linked to their card by a thin luminous thread. Everything is in stage coordinates
 * (the stage is the 640 px high block that holds the sphere and the four cards).
 */

export type BloomOwner = 'buse' | 'plateau' | 't0' | 't1' | 'sphere'

export interface Point {
    x: number
    y: number
}

export interface Box {
    x: number
    y: number
    w: number
    h: number
}

export interface PetalDef {
    rubrique: string
    sub: string
    /** label shown on the petal; the sub-menu label when absent */
    label?: string
}

export interface PlacedPetal extends PetalDef {
    owner: BloomOwner
    key: string
    at: Point
    from: Point
}

export const STAGE_HEIGHT = 640
export const CARD_WIDTH = 230
export const CARD_HEIGHT = 168
const CARD_TOP = 36
const CARD_BOTTOM = 56
export const SPHERE_RADIUS = 190
/** the sphere petals sit on its orbit */
export const NODE_RADIUS = 240
export const POP_WIDTH = 360
/** gap between the petals and the sub-menu they open */
const POP_GAP = 210

export const BLOOMS: Record<BloomOwner, PetalDef[]> = {
    buse: [
        { rubrique: 'buse', sub: 'prechauffe' },
        { rubrique: 'buse', sub: 'extrudeur' },
        { rubrique: 'buse', sub: 'pid' },
        { rubrique: 'buse', sub: 'eteindre' },
    ],
    plateau: [
        { rubrique: 'plateau', sub: 'maillage' },
        { rubrique: 'plateau', sub: 'maillage3d' },
        { rubrique: 'plateau', sub: 'calibration' },
        { rubrique: 'plateau', sub: 'zoffset' },
        { rubrique: 'plateau', sub: 'prechauffe' },
    ],
    t0: [
        { rubrique: 't0', sub: 'activer' },
        { rubrique: 't0', sub: 'decharger' },
        { rubrique: 't0', sub: 'buffer' },
        { rubrique: 't0', sub: 'bobines' },
    ],
    t1: [
        { rubrique: 't1', sub: 'activer' },
        { rubrique: 't1', sub: 'decharger' },
        { rubrique: 't1', sub: 'buffer' },
        { rubrique: 't1', sub: 'bobines' },
    ],
    sphere: [
        { rubrique: 'impression', sub: 'etat', label: 'Pause' },
        { rubrique: 'impression', sub: 'controle', label: 'Vitesse & débit' },
        { rubrique: 'tete', sub: 'extrudeur', label: 'Extrudeur' },
        { rubrique: 'macros', sub: 'favoris', label: 'Macros' },
        { rubrique: 'entretien', sub: 'nettoyage', label: 'Entretien' },
        { rubrique: 'machine', sub: 'systeme', label: 'Machine' },
        { rubrique: 'tete', sub: 'deplacer', label: 'Toolhead' },
    ],
}

/** Petal offsets from the anchor of the top-left card; mirrored for the other cards */
const PETAL_OFFSETS: [number, number][] = [
    [90, -82],
    [124, -16],
    [116, 50],
    [64, 112],
    [-34, 154],
]

const isRight = (owner: BloomOwner) => owner === 't0' || owner === 't1'
const isBottom = (owner: BloomOwner) => owner === 'plateau' || owner === 't1'

export function cardBox(owner: Exclude<BloomOwner, 'sphere'>, stageWidth: number): Box {
    return {
        x: isRight(owner) ? stageWidth - CARD_WIDTH : 0,
        y: isBottom(owner) ? STAGE_HEIGHT - CARD_BOTTOM - CARD_HEIGHT : CARD_TOP,
        w: CARD_WIDTH,
        h: CARD_HEIGHT,
    }
}

export function sphereCenter(stageWidth: number): Point {
    return { x: stageWidth / 2, y: STAGE_HEIGHT / 2 }
}

/** Point of the card the threads leave from: its inner edge, a little above the middle */
export function cardAnchor(owner: Exclude<BloomOwner, 'sphere'>, stageWidth: number): Point {
    const box = cardBox(owner, stageWidth)
    return { x: isRight(owner) ? box.x : box.x + box.w, y: box.y + Math.round(box.h * 0.45) }
}

export function placePetals(owner: BloomOwner, stageWidth: number): PlacedPetal[] {
    const defs = BLOOMS[owner]

    if (owner === 'sphere') {
        const center = sphereCenter(stageWidth)
        return defs.map((def, index) => {
            const angle = ((-90 + (index * 360) / defs.length) * Math.PI) / 180
            const cos = Math.cos(angle)
            const sin = Math.sin(angle)
            return {
                ...def,
                owner,
                key: `${owner}:${def.rubrique}/${def.sub}`,
                at: { x: Math.round(center.x + NODE_RADIUS * cos), y: Math.round(center.y + NODE_RADIUS * sin) },
                from: {
                    x: Math.round(center.x + SPHERE_RADIUS * cos),
                    y: Math.round(center.y + SPHERE_RADIUS * sin),
                },
            }
        })
    }

    const anchor = cardAnchor(owner, stageWidth)
    const sx = isRight(owner) ? -1 : 1
    const sy = isBottom(owner) ? -1 : 1

    return defs.map((def, index) => {
        const [dx, dy] = PETAL_OFFSETS[index % PETAL_OFFSETS.length]
        return {
            ...def,
            owner,
            key: `${owner}:${def.rubrique}/${def.sub}`,
            at: { x: anchor.x + sx * dx, y: anchor.y + sy * dy },
            from: anchor,
        }
    })
}

/** Soft cubic curve between two points, as an SVG path */
export function curve(a: Point, b: Point): string {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const c1 = { x: a.x + dx * 0.55, y: a.y + dy * 0.05 }
    const c2 = { x: b.x - dx * 0.35, y: b.y - dy * 0.45 }

    return `M ${r(a.x)} ${r(a.y)} C ${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(b.x)} ${r(b.y)}`
}

const r = (n: number) => Math.round(n * 10) / 10

/** Where the sub-menu opened from a petal goes, as CSS offsets inside the stage */
export function popPlacement(petal: PlacedPetal, stageWidth: number): Record<string, string> {
    const px = (n: number) => `${Math.round(n)}px`

    if (petal.owner === 'sphere') {
        const center = sphereCenter(stageWidth)
        const shift = petal.at.x < center.x - 20 ? 70 : petal.at.x > center.x + 20 ? -70 : 0
        const left = center.x - POP_WIDTH / 2 + shift
        return petal.at.y < center.y
            ? { left: px(left), top: px(petal.at.y + 34) }
            : { left: px(left), bottom: px(STAGE_HEIGHT - petal.at.y + 34) }
    }

    const owner = petal.owner
    const box = cardBox(owner, stageWidth)
    const anchor = cardAnchor(owner, stageWidth)
    const placement: Record<string, string> = {}
    if (isRight(owner)) placement.right = px(stageWidth - anchor.x + POP_GAP)
    else placement.left = px(anchor.x + POP_GAP)
    if (isBottom(owner)) placement.bottom = px(STAGE_HEIGHT - box.y - box.h - 10)
    else placement.top = px(Math.max(0, box.y - 10))

    return placement
}

/** End of the thread on the sub-menu: the closest vertical edge, at the petal height when possible */
export function popAttach(from: Point, pop: Box): Point {
    const toLeft = from.x <= pop.x + pop.w / 2
    const y = Math.max(pop.y + 24, Math.min(pop.y + pop.h - 24, from.y))

    return { x: toLeft ? pop.x : pop.x + pop.w, y }
}
