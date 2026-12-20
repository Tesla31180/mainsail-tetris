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
export const POP_WIDTH = 360
/** gap between the petals and the sub-menu they open */

export const BLOOMS: Record<BloomOwner, PetalDef[]> = {
    buse: [
        { rubrique: 'buse', sub: 'prechauffe' },
        { rubrique: 'buse', sub: 'nettoyer' },
        { rubrique: 'buse', sub: 'pid' },
        { rubrique: 'buse', sub: 'eteindre' },
    ],
    plateau: [
        { rubrique: 'plateau', sub: 'maillage' },
        { rubrique: 'plateau', sub: 'maillage3d' },
        { rubrique: 'plateau', sub: 'calibration' },
        { rubrique: 'plateau', sub: 'pid' },
    ],
    t0: [
        { rubrique: 't0', sub: 'activer' },
        { rubrique: 't0', sub: 'decharger' },
        { rubrique: 't0', sub: 'bobine' },
    ],
    t1: [
        { rubrique: 't1', sub: 'activer' },
        { rubrique: 't1', sub: 'decharger' },
        { rubrique: 't1', sub: 'bobine' },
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

/** Petal offsets from the anchor of the top-left card, inward: only when the screen has no room outside */
const PETAL_OFFSETS: [number, number][] = [
    [90, -82],
    [124, -16],
    [116, 50],
    [64, 112],
    [-34, 154],
]

/**
 * Règle d'espace (planche 11.E): nothing is laid over the sphere, a card or another menu.
 * Card petals leave from the card's outer edge towards the screen edge, at least this far;
 * the sub-menu opens beyond them, against the screen edge, linked by a thread.
 */
export const PETAL_REACH = 110
/** room needed outside the stage for a column of petals (label centred on PETAL_REACH) */
export const PETAL_ROOM = 210
/** gap between a card (or the sphere) and the sub-menu it opens */
export const POP_GAP = 60
/** room needed outside the stage for a sub-menu */
export const POP_ROOM = POP_GAP + POP_WIDTH + 24
const PETAL_STEP = 56
/** sphere petals: two arcs above and below the sphere, clear of the four cards */
const SPHERE_PETAL_RADIUS = 250
const SPHERE_ARC_TOP = [-130, -105, -75, -50]
const SPHERE_ARC_BOTTOM = [50, 90, 130]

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

/** Middle of the card's outer edge, the side facing the screen edge */
export function cardOuter(owner: Exclude<BloomOwner, 'sphere'>, stageWidth: number): Point {
    const box = cardBox(owner, stageWidth)
    return { x: isRight(owner) ? box.x + box.w : box.x, y: box.y + Math.round(box.h / 2) }
}

/**
 * @param outside room left and right of the stage, in stage pixels (screen wider than the stage)
 */
export function placePetals(owner: BloomOwner, stageWidth: number, outside = 0): PlacedPetal[] {
    const defs = BLOOMS[owner]
    const key = (def: PetalDef) => `${owner}:${def.rubrique}/${def.sub}`

    if (owner === 'sphere') {
        const center = sphereCenter(stageWidth)
        const angles = [...SPHERE_ARC_TOP, ...SPHERE_ARC_BOTTOM]
        return defs.map((def, index) => {
            const angle = ((angles[index % angles.length] ?? 0) * Math.PI) / 180
            const cos = Math.cos(angle)
            const sin = Math.sin(angle)
            return {
                ...def,
                owner,
                key: key(def),
                at: {
                    x: Math.round(center.x + SPHERE_PETAL_RADIUS * cos),
                    y: Math.round(center.y + SPHERE_PETAL_RADIUS * sin),
                },
                from: {
                    x: Math.round(center.x + SPHERE_RADIUS * cos),
                    y: Math.round(center.y + SPHERE_RADIUS * sin),
                },
            }
        })
    }

    if (outside >= PETAL_ROOM) {
        const from = cardOuter(owner, stageWidth)
        const side = isRight(owner) ? 1 : -1
        const middle = (defs.length - 1) / 2
        return defs.map((def, index) => {
            const t = index - middle
            // a soft arc: the middle petals stand a little further out
            const reach = PETAL_REACH + Math.round(16 * (1 - Math.abs(t) / Math.max(middle, 1)))
            return {
                ...def,
                owner,
                key: key(def),
                at: { x: from.x + side * reach, y: from.y + Math.round(t * PETAL_STEP) },
                from,
            }
        })
    }

    // shortcut: narrow screen, the petals go inward as before (they may cross the sphere's halo)
    const anchor = cardAnchor(owner, stageWidth)
    const sx = isRight(owner) ? -1 : 1
    const sy = isBottom(owner) ? -1 : 1

    return defs.map((def, index) => {
        const [dx, dy] = PETAL_OFFSETS[index % PETAL_OFFSETS.length]
        return {
            ...def,
            owner,
            key: key(def),
            at: { x: anchor.x + sx * dx, y: anchor.y + sy * dy },
            from: anchor,
        }
    })
}

/** Side of the screen a sub-menu opens on: the card's side, or the side of the sphere petal */
export function popSide(petal: PlacedPetal, stageWidth: number): 'left' | 'right' {
    if (petal.owner !== 'sphere') return isRight(petal.owner) ? 'right' : 'left'
    return petal.at.x < sphereCenter(stageWidth).x ? 'left' : 'right'
}

/** Where the thread to the sub-menu leaves from: the card's outer edge, or the sphere edge */
export function popSource(petal: PlacedPetal, stageWidth: number): Point {
    if (petal.owner !== 'sphere') return cardOuter(petal.owner, stageWidth)

    // the side of the sphere at mid height: the thread passes between the cards, over none of them
    const center = sphereCenter(stageWidth)
    const side = popSide(petal, stageWidth) === 'left' ? -1 : 1
    return { x: center.x + side * SPHERE_RADIUS, y: center.y }
}

/**
 * Scale of the stage while a sub-menu is open, so that it fits outside the stage (the scene makes room);
 * null when even that is not enough: the sub-menu then opens as a large panel.
 * @param viewport screen width, in stage pixels at scale 1
 */
export function roomScale(stageWidth: number, viewport: number): number | null {
    const scale = Math.min(1, viewport / (stageWidth + 2 * POP_ROOM))
    return scale >= MIN_ROOM_SCALE ? scale : null
}

export const MIN_ROOM_SCALE = 0.62

/** Soft cubic curve between two points, as an SVG path */
export function curve(a: Point, b: Point): string {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const c1 = { x: a.x + dx * 0.55, y: a.y + dy * 0.05 }
    const c2 = { x: b.x - dx * 0.35, y: b.y - dy * 0.45 }

    return `M ${r(a.x)} ${r(a.y)} C ${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(b.x)} ${r(b.y)}`
}

const r = (n: number) => Math.round(n * 10) / 10

/** Where the sub-menu opened from a petal goes: outside the stage, against the screen edge on its side */
export function popPlacement(petal: PlacedPetal, stageWidth: number): Record<string, string> {
    const px = (n: number) => `${Math.round(n)}px`
    const placement: Record<string, string> =
        popSide(petal, stageWidth) === 'left' ? { right: px(stageWidth + POP_GAP) } : { left: px(stageWidth + POP_GAP) }

    if (petal.owner === 'sphere' || !isBottom(petal.owner)) {
        const top = petal.owner === 'sphere' ? CARD_TOP : cardBox(petal.owner, stageWidth).y - 10
        placement.top = px(top)
    } else {
        const box = cardBox(petal.owner, stageWidth)
        placement.bottom = px(STAGE_HEIGHT - box.y - box.h - 10)
    }

    return placement
}

/** Where the live figures of the print (planche 11 · F) stand: right of the stage, level with the sphere */
export function livePlacement(stageWidth: number): Point {
    return { x: stageWidth + POP_GAP, y: STAGE_HEIGHT / 2 }
}

/** End of the thread on the sub-menu: the closest vertical edge, at the petal height when possible */
export function popAttach(from: Point, pop: Box): Point {
    const toLeft = from.x <= pop.x + pop.w / 2
    const y = Math.max(pop.y + 24, Math.min(pop.y + pop.h - 24, from.y))

    return { x: toLeft ? pop.x : pop.x + pop.w, y }
}
