/**
 * Tetris: how the molten matter behind the glass moves. Nothing is written in advance: every few seconds chance
 * decides in how many pieces it splits, where they go, and whether they get there at once or take their time.
 */
import { clamp } from '@/components/tetris/stage'

/** also written in the drawing (glass.ts) */
export const DROPS = 8
const PIECES_MAX = 4
/** centres go this far towards the edges, 1 being the edge: the matter itself touches them */
const REACH_X = 0.9
const REACH_Y = 0.78
/** seconds between two decisions */
const PATIENCE: [number, number] = [5, 14]
/** seconds between two drops falling from the top, and length of a fall */
const FALLS: [number, number] = [12, 40]
const FALL = 12
const STEP = 1 / 30

interface Drop {
    x: number
    y: number
    vx: number
    vy: number
    radius: number
    /** which piece it belongs to */
    piece: number
    /** its own small orbit inside the piece */
    phase: number
    turn: number
    orbit: number
}

interface Piece {
    x: number
    y: number
    /** how fast its drops join it: low is lazy, high is sudden */
    pull: number
}

export class Matter {
    drops: Drop[]
    pieces: Piece[] = []
    fall = { x: 0, progress: 0 }
    private time = 0
    private nextChange = 0
    private nextFall: number

    constructor(private readonly random: () => number = Math.random) {
        this.drops = Array.from({ length: DROPS }, () => ({
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            radius: this.between(0.17, 0.33),
            piece: 0,
            phase: this.between(0, Math.PI * 2),
            turn: this.between(0.15, 0.45) * (random() < 0.5 ? -1 : 1),
            orbit: this.between(0.1, 0.3),
        }))
        this.nextFall = this.between(...FALLS) / 2
    }

    private between(lo: number, hi: number): number {
        return lo + (hi - lo) * this.random()
    }

    /** The matter splits, gathers or moves on */
    private decide(aspect: number): void {
        const count = 1 + Math.floor(this.random() * PIECES_MAX)
        // the best of a few places, so that the pieces really part
        const pieces: Piece[] = []
        while (pieces.length < count) {
            const places = Array.from({ length: 8 }, () => ({
                x: this.between(-1, 1) * aspect * REACH_X,
                y: this.between(-1, 1) * REACH_Y,
            }))
            const room = (p: { x: number; y: number }) =>
                Math.min(...pieces.map((other) => Math.hypot(p.x - other.x, p.y - other.y)))
            const place = pieces.length ? places.reduce((a, b) => (room(b) > room(a) ? b : a)) : places[0]
            pieces.push({ ...place, pull: this.random() < 0.3 ? this.between(1.6, 2.6) : this.between(0.12, 0.6) })
        }
        this.pieces = pieces

        // every piece gets a drop, the others go where chance sends them
        const order = this.drops.map((drop) => ({ drop, key: this.random() })).sort((a, b) => a.key - b.key)
        order.forEach(({ drop }, i) => (drop.piece = i < count ? i : Math.floor(this.random() * count)))
        this.nextChange = this.time + this.between(...PATIENCE)
    }

    step(seconds: number, aspect: number): void {
        for (let left = Math.min(seconds, 1); left > 0; left -= STEP) this.advance(Math.min(left, STEP), aspect)
    }

    private advance(dt: number, aspect: number): void {
        this.time += dt
        if (this.time >= this.nextChange) this.decide(aspect)

        // gathered, the matter stirs more, or it would end as a plain ball
        const stir = 1 + (PIECES_MAX - this.pieces.length) * 0.4
        for (const drop of this.drops) {
            const piece = this.pieces[drop.piece]
            const angle = drop.phase + this.time * drop.turn
            // a window made narrower must not leave a piece outside
            const x = clamp(piece.x, -aspect * REACH_X, aspect * REACH_X) + Math.cos(angle) * drop.orbit * stir
            const y = piece.y + Math.sin(angle * 1.3) * drop.orbit * stir
            // a damped spring: it arrives without bouncing
            const brake = 2 * Math.sqrt(piece.pull)
            drop.vx += ((x - drop.x) * piece.pull - drop.vx * brake) * dt
            drop.vy += ((y - drop.y) * piece.pull - drop.vy * brake) * dt
            drop.x += drop.vx * dt
            drop.y += drop.vy * dt
        }

        if (this.fall.progress > 0) {
            this.fall.progress += dt / FALL
            if (this.fall.progress >= 1) {
                this.fall.progress = 0
                this.nextFall = this.time + this.between(...FALLS)
            }
        } else if (this.time >= this.nextFall) this.fall = { x: this.between(-0.8, 0.8) * aspect, progress: 0.001 }
    }
}
