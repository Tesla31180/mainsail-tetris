/**
 * Tetris: the sphere of dust, the filaments and the luminous outline of the pages (planches 12 to 17).
 *
 * One clock for everything that moves: the canvas drawing and the texts (moved with transforms) follow the same
 * critically damped springs, frame by frame. Nothing is read from the layout while an animation runs.
 */
import { Glass, Tint } from '@/components/tetris/glass'
import { clamp, Frame, mix, ReadoutId, StageGeometry, StageLayout, StageSize } from '@/components/tetris/stage'

export type DustMode = 'off' | 'err' | 'prep' | 'print' | 'pause' | 'done' | 'idle'

export interface DustScene {
    mode: DustMode
    /** solid part of the sphere, 0 to 1 */
    percent: number
    /** part fan speed, 0 to 1: it blows the dust away */
    fan: number
    /** preparation done, 0 to 1: the sphere fills up with heat */
    heat: number
    layout: StageLayout
    /** page asked for, and page still in the panel: they differ while the panel dissolves */
    open: string | null
    shown: string | null
    size: StageSize
    geometry: StageGeometry
    contentHeight: number
    /** how far the page comes down towards its sub-menu; null while the old page is still shown */
    drop: number | null
    activeSub: number
    /** windows kept on the home page */
    windows: Frame[]
    /** opacity of the glass in front of the molten matter, 0 to 1 */
    glass: number
    /** a file is dragged over the page */
    drag: boolean
}

type Point = [number, number]
type Outline = { points: [number, number, number, number][]; length: number }
interface Spring {
    p: number
    v: number
}
interface Moving {
    el: HTMLElement
    key: string
    sub: boolean
    width: number
    last: string
    x: number
    y: number
}
interface RopeOptions {
    seed: number
    amplitude: number
    width: number
    strands: number
    hairs: number
    alpha: number
    /** drawn part, 0 to 1 */
    end?: number
}

const TAU = Math.PI * 2
const GRAINS = 7600
const LAYERS = 54
/** one grain out of four leaves the sphere to draw the outline of a page */
const TRAVELLERS = 4
const SPRING = 9
const JUMP = 99
const SLOW_FRAME = 24
/** seconds before the speed is judged, and between two steps down */
const SETTLING = 6

/** light of the matter behind the glass */
const AMBER: Tint = [1, 0.6, 0.17]
const TINTS: Partial<Record<DustMode, Tint>> = {
    off: [0.55, 0.5, 0.42],
    err: [1, 0.27, 0.12],
    prep: [1, 0.42, 0.12],
    done: [0.5, 0.95, 0.5],
}

const SODIUM = [
    'rgba(196,104,18,.34)',
    'rgba(240,140,20,.52)',
    'rgba(255,176,31,.72)',
    'rgba(255,206,110,.88)',
    'rgba(255,240,205,1)',
]
const GREY = [
    'rgba(120,108,92,.3)',
    'rgba(142,128,108,.42)',
    'rgba(164,150,128,.55)',
    'rgba(190,176,154,.7)',
    'rgba(214,202,182,.8)',
]
const HOT = [
    'rgba(150,62,20,.45)',
    'rgba(224,92,26,.6)',
    'rgba(255,128,44,.78)',
    'rgba(255,178,98,.9)',
    'rgba(255,232,196,1)',
]
const RED = [
    'rgba(150,40,22,.4)',
    'rgba(214,60,34,.55)',
    'rgba(255,92,58,.75)',
    'rgba(255,150,120,.88)',
    'rgba(255,214,196,1)',
]
/** the outline: wide and faint, then thin and bright. Width, opacity, distance to the outside, colour */
const GLOW: [number, number, number, string][] = [
    [64, 0.018, 20, '240,120,20'],
    [52, 0.02, 16, '240,120,20'],
    [42, 0.024, 12, '240,120,20'],
    [33, 0.03, 9, '255,150,30'],
    [25, 0.04, 6.5, '255,150,30'],
    [18, 0.055, 4.5, '255,150,30'],
    [12, 0.08, 3, '255,200,96'],
    [7, 0.18, 1.5, '255,200,96'],
    [2.2, 0.95, 0, '255,244,214'],
]

/** same number for the same seed, 0 to 1 */
export function seeded(n: number): number {
    const x = Math.sin(n * 127.1) * 43758.5453
    return x - Math.floor(x)
}

/** slow, smooth noise, about -1 to 1 */
function noise(x: number, seed: number): number {
    return (
        (Math.sin(x * 1.7 + seed) + 0.5 * Math.sin(x * 3.9 + seed * 2.3) + 0.25 * Math.sin(x * 8.1 + seed * 5.1)) / 1.75
    )
}

const smooth = (k: number): number => k * k * (3 - 2 * k)

export class DustStage {
    private readonly g: CanvasRenderingContext2D
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    private readonly grains: number[][] = []
    private readonly travel = new Float32Array(GRAINS / TRAVELLERS)
    private readonly fade = new Float32Array(GRAINS / TRAVELLERS).fill(1)
    private readonly settled = new Uint8Array(GRAINS / TRAVELLERS)
    /** springs of the scene, and springs of the open page (dropped when it closes) */
    private readonly springs: Record<string, Spring> = {}
    private pageSprings: Record<string, Spring> = {}
    private moving: Moving[] = []
    private maskImage = ''

    private raf = 0
    private last = 0
    private stopped = false
    private time = 20
    private dt = JUMP
    private average = 16
    /** what a slow computer gives up: 1 grains, 2 sharpness of the matter, 3 the matter */
    private savings = 0
    private judgedAt = 20
    private glass: Glass | null
    private tint: Tint = AMBER
    private dirty = true
    private canvasKey = ''

    private x = 0
    private y = 0
    private r = 0
    private open = 0
    private large = 0
    private editor = 0
    private percent = 0
    private heat = 0
    private done = 0
    private burst = 0
    private frame: Frame = [0, 0, 1, 1]
    private spread = 0.9
    private anchor: Point | null = null
    private border = 0
    private navX = 0
    /** dissolution of the page, 0 hidden to 1 readable */
    private reveal = 0
    private maskAt = -1
    /** outline and filament of the page, 0 to 1 */
    private panelIn = 0
    private light = 0
    private flowOpen = false
    private flowTime = JUMP
    private previous: DustScene | null = null

    constructor(
        private readonly canvas: HTMLCanvasElement,
        glass: HTMLCanvasElement,
        private readonly root: HTMLElement,
        private readonly panel: HTMLElement,
        private readonly scene: () => DustScene,
        /** the old page has dissolved: the new one can take its place */
        private readonly swap: () => void,
        /** the page can be seen again: a hidden element cannot take the focus */
        private readonly appear: () => void
    ) {
        this.g = canvas.getContext('2d') as CanvasRenderingContext2D
        this.glass = new Glass(glass)
        for (let i = 0; i < GRAINS; i++) {
            const v = 1 - (2 * (i + 0.5)) / GRAINS
            const layer = Math.round(((1 - v) / 2) * LAYERS) / LAYERS
            const y = 1 - 2 * layer
            const ring = Math.sqrt(Math.max(0, 1 - y * y))
            const a = i * 2.39996
            this.grains.push([Math.cos(a) * ring, y, Math.sin(a) * ring, seeded(i + 1), seeded(i + 91), seeded(i + 37)])
        }
        this.prepareMask()
        this.reduced.addEventListener('change', this.start)
        document.addEventListener('visibilitychange', this.start)
        this.step(JUMP)
        this.start()
    }

    destroy(): void {
        this.stopped = true
        this.glass?.destroy()
        cancelAnimationFrame(this.raf)
        this.reduced.removeEventListener('change', this.start)
        document.removeEventListener('visibilitychange', this.start)
    }

    /** the page changed: positions and widths are read again before the next frame */
    refresh(): void {
        this.dirty = true
        if (this.reduced.matches && !this.stopped) this.still()
    }

    /** a finished print: a green halo for a few seconds */
    celebrate(): void {
        this.done = 1
    }

    /** the dust jumps, once */
    shake(): void {
        this.burst = 1
    }

    /** images per second, for the checks */
    get frameTime(): number {
        return this.average
    }

    private readonly start = (): void => {
        cancelAnimationFrame(this.raf)
        this.raf = 0
        if (this.stopped || document.hidden) return
        if (this.reduced.matches) {
            this.still()
            return
        }
        this.last = performance.now()
        this.raf = requestAnimationFrame(this.tick)
    }

    private readonly tick = (now: number): void => {
        if (this.stopped) return
        this.raf = requestAnimationFrame(this.tick)
        const elapsed = now - this.last
        if (elapsed < 12) return

        this.last = now
        this.average = mix(this.average, Math.min(elapsed, 100), 0.03)
        // a computer that cannot follow gets fewer grains and a lighter image, never a jerky one
        // a page may be slow for its own reasons (viewer, camera): only the home page tells if the drawing is
        if (this.open > 0.01) this.judgedAt = Math.max(this.judgedAt, this.time)
        else if (this.average > SLOW_FRAME && this.savings < 3 && this.time > this.judgedAt + SETTLING) this.save()
        this.step(Math.min(0.05, elapsed / 1000))
    }

    private save(): void {
        this.savings++
        this.judgedAt = this.time
        if (!this.glass) return
        if (this.savings === 2) this.glass.low = true
        if (this.savings === 3) {
            this.glass.destroy()
            this.glass = null
        }
    }

    /** « animations réduites » in the system: the final image at once, nothing moves */
    private still(): void {
        const s = this.scene()
        if (s.shown !== s.open) {
            this.swap()
            return
        }
        this.step(JUMP)
    }

    private step(dt: number): void {
        const s = this.scene()
        this.dt = dt
        const jump = dt >= JUMP
        if (!jump) {
            if (s.mode !== 'off') this.time += dt
            this.burst *= Math.pow(0.12, dt)
        }
        if (this.previous && (this.previous.open === null) !== (s.open === null)) this.burst = 1
        if (s.drag) this.burst = 0.5 + 0.12 * Math.sin(this.time * 2.2)
        this.previous = s

        const swapping = s.shown !== s.open
        const target = s.shown !== null && !swapping ? 1 : 0
        if (jump) this.reveal = this.panelIn = s.open ? 1 : 0
        else {
            if (target > this.reveal && this.flowTime > 0.4) this.reveal = Math.min(1, this.reveal + dt / 0.45)
            else if (target < this.reveal) this.reveal = Math.max(0, this.reveal - dt / 0.2)
            if (s.open) this.panelIn = Math.min(1, this.panelIn + dt / 0.7)
            else this.panelIn = Math.max(0, this.panelIn - dt / 0.4)
            if (swapping && this.reveal === 0) this.swap()
        }
        this.applyMask()
        this.resize(s)
        this.ease(s)
        this.place(s)
        this.draw(s)
    }

    private resize(s: DustScene): void {
        const density = this.savings ? 1 : Math.min(2, window.devicePixelRatio || 1)
        const k = s.size.scale * density
        const key = `${s.size.width}x${s.size.height}@${k}`
        if (key === this.canvasKey) return

        this.canvasKey = key
        this.canvas.width = Math.round(s.size.width * k)
        this.canvas.height = Math.round(s.size.height * k)
        this.g.setTransform(k, 0, 0, k, 0, 0)
    }

    /** Critically damped spring, exact whatever the frame rate: no overshoot, no jump when its target moves */
    private damp(key: string, target: number, springs = this.pageSprings): number {
        const spring = springs[key] ?? (springs[key] = { p: target, v: 0 })
        if (this.dt >= JUMP) {
            spring.p = target
            spring.v = 0
            return target
        }
        const e = Math.exp(-SPRING * this.dt)
        const c = spring.p - target
        const m = (spring.v + SPRING * c) * this.dt
        spring.v = (spring.v - SPRING * m) * e
        spring.p = target + (c + m) * e
        return spring.p
    }

    private ease(s: DustScene): void {
        if (s.open ? this.panelIn < 0.1 : this.panelIn <= 0) this.pageSprings = {}
        this.flow(s)
        if (this.dt < JUMP) this.done = Math.max(0, this.done - this.dt / 4)

        const g = s.geometry
        this.x = this.damp('cx', g.sphere.x, this.springs)
        this.y = this.damp('cy', g.sphere.y, this.springs)
        this.r = this.damp('cr', g.sphere.r, this.springs)
        this.open = this.damp('co', s.open ? 1 : 0, this.springs)
        this.large = this.damp('cl', s.layout === 'large' || s.layout === 'editor' ? 1 : 0, this.springs)
        this.editor = this.damp('ce', s.layout === 'editor' ? 1 : 0, this.springs)
        const k = this.dt >= JUMP ? 1 : 1 - Math.pow(0.05, this.dt)
        this.percent = mix(this.percent, s.drag ? 0 : s.percent, k)
        this.heat = mix(this.heat, s.heat, k)

        if (!s.open) return
        // while the old page dissolves the frame keeps its height, its place already moves
        const wanted = s.geometry.frame(s.shown === s.open ? s.contentHeight : this.frame[3] - 116)
        if (s.drop === null) wanted[1] = this.pageSprings.R1?.p ?? wanted[1]
        else wanted[1] += s.drop
        for (let i = 0; i < 4; i++) this.frame[i] = this.damp(`R${i}`, wanted[i])
        const thread = this.pageSprings.fx
        const over = thread && !s.size.phone ? thread.p + 20 - this.frame[0] : 0
        if (over > 0) {
            // the outline never runs over the name of the sub-menu
            this.frame[0] += over
            this.frame[2] -= over
            this.pageSprings.R0.p += over
            this.pageSprings.R2.p -= over
        }
    }

    /** Some grains leave the sphere, draw the outline, then only the light stays; the way back when it closes */
    private flow(s: DustScene): void {
        const open = s.open !== null
        const n = this.travel.length
        if (this.dt >= JUMP) {
            this.flowOpen = open
            this.flowTime = JUMP
            this.light = open ? 1 : 0
            this.travel.fill(0)
            this.fade.fill(1)
            this.settled.fill(open ? 1 : 0)
            return
        }
        if (open !== this.flowOpen) {
            this.flowOpen = open
            this.flowTime = 0
            if (!open) {
                for (let i = 0; i < n; i++) {
                    if (!this.settled[i]) continue
                    this.settled[i] = 0
                    this.travel[i] = 1
                    this.fade[i] = 0
                }
            }
        }
        this.flowTime += this.dt
        if (!open) this.light = Math.max(0, this.light - this.dt / 0.35)
        else if (this.flowTime > 0.5) this.light = Math.min(1, this.light + this.dt / 0.9)
        if (this.flowTime > 4) return

        for (let i = 0; i < n; i++) {
            const grain = this.grains[i * TRAVELLERS]
            if (!open) {
                this.fade[i] = Math.min(1, this.fade[i] + this.dt / 0.18)
                if (this.flowTime > 0.1 + grain[3] * 0.25) this.travel[i] = Math.max(0, this.travel[i] - this.dt / 0.65)
            } else if (this.settled[i]) this.fade[i] = Math.min(1, this.fade[i] + this.dt / 0.8)
            else {
                if (this.flowTime > grain[3] * 0.35) this.travel[i] = Math.min(1, this.travel[i] + this.dt / 0.7)
                if (this.travel[i] >= 1 && this.flowTime > 1.15 + grain[4] * 0.8) {
                    this.fade[i] -= this.dt / 0.55
                    if (this.fade[i] <= 0) {
                        this.fade[i] = 0
                        this.travel[i] = 0
                        this.settled[i] = 1
                    }
                }
            }
        }
    }

    /** Moves the texts: same springs as the drawing, transforms only */
    private place(s: DustScene): void {
        if (this.dirty) {
            this.dirty = false
            const before = new Map(this.moving.map((item) => [item.el, item]))
            this.moving = Array.from(this.root.querySelectorAll<HTMLElement>('[data-mv]')).map((el) => {
                const key = el.dataset.mv ?? ''
                const known = before.get(el)
                return {
                    el,
                    key,
                    sub: key.startsWith('m'),
                    width: el.offsetWidth,
                    last: known?.key === key ? known.last : '',
                    x: known?.x ?? 0,
                    y: known?.y ?? 0,
                }
            })
            const current = this.root.querySelector<HTMLElement>('.t-nav [aria-pressed="true"]')
            this.navX = current ? current.offsetLeft + current.offsetWidth / 2 : 0
        }

        const g = s.geometry
        for (const item of this.moving) {
            const spot = item.sub
                ? g.subs[Number(item.key.slice(1))]
                : item.key === 'pct'
                  ? g.percent
                  : item.key === 'rest'
                    ? g.rest
                    : g.readouts[item.key as ReadoutId]
            if (!spot) continue

            const springs = item.sub ? this.pageSprings : this.springs
            item.x = this.damp(`x${item.key}`, spot[0], springs)
            item.y = this.damp(`y${item.key}`, spot[1], springs)
            const zoom = this.damp(`z${item.key}`, spot[2], springs)
            const value =
                `translate3d(${item.x.toFixed(2)}px,${item.y.toFixed(2)}px,0)` +
                (Math.abs(zoom - 1) > 0.001 ? ` scale(${zoom.toFixed(4)})` : '')
            if (value === item.last) continue
            item.last = value
            item.el.style.transform = value
        }
    }

    /** A grainy gradient used as a mask: the page dissolves without any filter to compute at each frame */
    private prepareMask(): void {
        const canvas = document.createElement('canvas')
        const W = (canvas.width = 1024)
        const H = (canvas.height = 256)
        const context = canvas.getContext('2d') as CanvasRenderingContext2D
        const image = context.createImageData(W, H)
        const at = (i: number, j: number, q: number) => seeded(i * 7.13 + j * 113.7 + q)
        const cloud = (a: number, b: number, q: number) => {
            const X = Math.floor(a / q)
            const Y = Math.floor(b / q)
            const f = a / q - X
            return mix(mix(at(X, Y, q), at(X + 1, Y, q), f), mix(at(X, Y + 1, q), at(X + 1, Y + 1, q), f), b / q - Y)
        }
        for (let j = 0; j < H; j++) {
            for (let i = 0; i < W; i++) {
                const u = (i / W - 0.34) / 0.32
                const v = 0.5 * cloud(i, j, 14) + 0.3 * cloud(i, j, 5) + 0.2 * seeded(i + j * W)
                image.data[(j * W + i) * 4 + 3] = 255 * clamp((v - u) * 9 + 0.5, 0, 1)
            }
        }
        context.putImageData(image, 0, 0)
        this.maskImage = `url(${canvas.toDataURL()})`
        this.panel.style.setProperty('mask-size', '300% 100%')
        this.panel.style.setProperty('-webkit-mask-size', '300% 100%')
    }

    private applyMask(): void {
        const k = this.reveal
        if (k === this.maskAt) return

        const style = this.panel.style
        style.visibility = k <= 0 ? 'hidden' : 'visible'
        style.opacity = k <= 0 ? '0' : '1'
        const image = k >= 1 ? 'none' : this.maskImage
        if (k >= 1 || !(this.maskAt < 1) || this.maskAt < 0) {
            style.setProperty('mask-image', image)
            style.setProperty('-webkit-mask-image', image)
        }
        const position = `${((1 - smooth(k)) * 100).toFixed(2)}% 0`
        style.setProperty('mask-position', position)
        style.setProperty('-webkit-mask-position', position)
        const appears = this.maskAt <= 0 && k > 0
        this.maskAt = k
        if (appears) this.appear()
    }

    // ── drawing ──

    /** The matter behind the glass, darker where a text passes over it */
    private drawGlass(s: DustScene): void {
        if (!this.glass) return
        const { width, height, scale } = s.size
        const wanted = TINTS[s.mode] ?? AMBER
        const k = this.dt >= JUMP ? 1 : 1 - Math.pow(0.08, this.dt)
        this.tint = this.tint.map((value, i) => mix(value, wanted[i], k)) as Tint
        const shade = this.moving
            .filter((item) => !item.sub && item.key !== 'rest')
            .map((item): Point => [(item.x + item.width / 2) / width, (item.y + 60) / height])
        shade.push([0.5, (s.geometry.navY + 20) / height])
        this.glass.draw(
            {
                width: width * scale,
                height: height * scale,
                time: this.time,
                tint: this.tint,
                opacity: s.glass,
                open: this.open,
                shade,
                shadeSize: [150 / width, 110 / height],
            },
            this.dt >= JUMP
        )
    }

    private background(x: number, y: number, radius: number, alpha: number, s: DustScene): void {
        const g = this.g
        const { width, height } = s.size
        g.globalCompositeOperation = 'source-over'
        const glass = this.glass?.visible
        if (glass) g.clearRect(0, 0, width, height)
        else {
            g.fillStyle = '#070503'
            g.fillRect(0, 0, width, height)
        }
        // the matter brings its own light
        if (glass) alpha *= 0.55
        const q = g.createRadialGradient(x, y, 0, x, y, radius)
        q.addColorStop(0, `rgba(150,78,10,${alpha})`)
        q.addColorStop(0.45, `rgba(84,40,6,${alpha * 0.6})`)
        q.addColorStop(1, 'rgba(20,9,2,0)')
        g.fillStyle = q
        g.fillRect(0, 0, width, height)
    }

    /** A filament: a few strands around a curve through the points, with fine hairs */
    private rope(P: Point[], o: RopeOptions): void {
        const g = this.g
        const t = this.time
        const n = 70
        const end = o.end ?? 1
        if (end <= 0) return

        const curve = (u: number): Point => {
            const m = P.length - 1
            const x = u * m
            const i = Math.min(m - 1, Math.floor(x))
            const f = x - i
            const [a, b, c, d] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(m, i + 2)]]
            const at = (j: 0 | 1) =>
                0.5 *
                (2 * b[j] +
                    (c[j] - a[j]) * f +
                    (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f +
                    (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f)
            return [at(0), at(1)]
        }
        const line: number[][] = []
        for (let i = 0; i <= n; i++) {
            const u = i / n
            const p = curve(u)
            const q = curve(Math.min(1, u + 0.01))
            const r = curve(Math.max(0, u - 0.01))
            const dx = q[0] - r[0]
            const dy = q[1] - r[1]
            const L = Math.hypot(dx, dy) || 1
            const slack = Math.pow(Math.sin(Math.PI * u), 0.7)
            const h = noise(u * 2.6 + t * 0.22, o.seed) * o.amplitude * slack
            line.push([p[0] - (dy / L) * h, p[1] + (dx / L) * h, -dy / L, dx / L, u, slack])
        }
        for (let strand = 0; strand < o.strands; strand++) {
            const phase = (strand / o.strands) * TAU + o.seed
            let drawing = false
            g.beginPath()
            for (const b of line) {
                if (b[4] > end) break
                const h =
                    (Math.sin(b[4] * 9 + phase + t * 0.352) * o.width +
                        noise(b[4] * 7 + t * 0.22 + strand * 3, o.seed + strand) * o.width * 0.7) *
                    b[5]
                if (drawing) g.lineTo(b[0] + b[2] * h, b[1] + b[3] * h)
                else g.moveTo(b[0] + b[2] * h, b[1] + b[3] * h)
                drawing = true
            }
            g.strokeStyle = `rgba(255,176,31,${(o.alpha * (strand === 0 ? 1 : 0.55 - 0.08 * strand)).toFixed(3)})`
            g.lineWidth = strand === 0 ? 1.1 : 0.7
            g.stroke()
        }
        for (let hair = 0; hair < o.hairs; hair++) {
            const b = line[Math.floor((0.12 + 0.76 * seeded(hair + o.seed * 7)) * n)]
            if (b[4] > end) continue
            const side = seeded(hair * 3 + o.seed) > 0.5 ? 1 : -1
            const length = 16 + 44 * seeded(hair * 5 + o.seed)
            let [x, y] = b
            let a = Math.atan2(b[3] * side, b[2] * side)
            g.beginPath()
            g.moveTo(x, y)
            for (let q = 0; q < 9; q++) {
                a += noise(q * 0.5 + t * 0.3 + hair, o.seed + hair) * 0.5
                x += (Math.cos(a) * length) / 9
                y += (Math.sin(a) * length) / 9
                g.lineTo(x, y)
            }
            g.strokeStyle = `rgba(255,176,31,${(o.alpha * 0.35).toFixed(3)})`
            g.lineWidth = 0.6
            g.stroke()
        }
    }

    /** Outline without any corner, slowly breathing: evenly spaced points with their outside direction */
    private outline(R: Frame, roundness: number): Outline {
        const M = 320
        const N = 240
        const t = this.time
        const cx = R[0] + R[2] / 2
        const cy = R[1] + R[3] / 2
        const a = R[2] / 2
        const b = R[3] / 2
        const breath = Math.min(9, b * 0.07)
        const bend = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / roundness)
        const raw: Point[] = []
        for (let i = 0; i <= M; i++) {
            const u = Math.PI + (i / M) * TAU
            const w =
                breath *
                (0.6 * Math.sin(2 * u + t * 0.33) +
                    0.4 * Math.sin(3 * u - t * 0.24 + 1) +
                    0.3 * Math.sin(5 * u + t * 0.2))
            const c = Math.cos(u)
            const s = Math.sin(u)
            raw.push([cx + bend(c) * a + c * w, cy + bend(s) * b + s * w])
        }
        const lengths = [0]
        for (let i = 1; i <= M; i++) {
            lengths.push(lengths[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]))
        }
        const points: Outline['points'] = []
        let j = 0
        for (let i = 0; i < N; i++) {
            const d = (i / N) * lengths[M]
            while (lengths[j + 1] < d) j++
            const f = (d - lengths[j]) / (lengths[j + 1] - lengths[j] || 1)
            points.push([mix(raw[j][0], raw[j + 1][0], f), mix(raw[j][1], raw[j + 1][1], f), 0, 0])
        }
        for (let i = 0; i < N; i++) {
            const p = points[(i + N - 2) % N]
            const q = points[(i + 2) % N]
            const dx = q[0] - p[0]
            const dy = q[1] - p[1]
            const l = Math.hypot(dx, dy) || 1
            points[i][2] = dy / l
            points[i][3] = -dx / l
        }
        return { points, length: lengths[M] }
    }

    private onOutline(o: Outline, u: number, distance: number): Point {
        const N = o.points.length
        const w = (((u % 1) + 1) % 1) * N
        const i = Math.floor(w) % N
        const f = w - Math.floor(w)
        const a = o.points[i]
        const b = o.points[(i + 1) % N]
        return [mix(a[0], b[0], f) + mix(a[2], b[2], f) * distance, mix(a[1], b[1], f) + mix(a[3], b[3], f) * distance]
    }

    /** Low-angle light on the outline, brightest where the filament arrives, gone on the other side */
    private backlight(o: Outline, R: Frame, amount: number, from: number): void {
        const g = this.g
        const size = Math.min(1, o.length / 1500) * this.spread
        const e = smooth(amount)

        g.save()
        g.translate(R[0] + R[2] / 2, R[1] + R[3] / 2)
        g.scale(R[2] / 2 + 40, R[3] / 2 + 40)
        const q = g.createRadialGradient(0, 0, 0, 0, 0, 1)
        q.addColorStop(0, `rgba(120,62,12,${0.1 * e})`)
        q.addColorStop(0.6, `rgba(90,44,8,${0.06 * e})`)
        q.addColorStop(1, 'rgba(40,18,2,0)')
        g.fillStyle = q
        g.fillRect(-1, -1, 2, 2)
        g.restore()

        GLOW.forEach(([width, alpha, outside, color], index) => {
            const reach = (0.4 - index * 0.007) * (0.15 + 0.85 * e)
            const n = Math.ceil(reach * 2 * 220)
            const S = 6
            for (let i = 0; i < n; i += S) {
                const m = (i + S / 2) / n
                const a = alpha * Math.pow(Math.max(0, 1 - Math.abs(m - 0.5) * 2), 1.5) * Math.min(1, e * 1.6)
                if (a <= 0.012) continue
                g.beginPath()
                for (let j = i; j <= Math.min(n, i + S); j++) {
                    const p = this.onOutline(o, mix(from - reach, from + reach, j / n), -outside * size)
                    if (j === i) g.moveTo(p[0], p[1])
                    else g.lineTo(p[0], p[1])
                }
                g.strokeStyle = `rgba(${color},${a.toFixed(3)})`
                g.lineWidth = width * size
                g.stroke()
            }
        })
    }

    private halo(x: number, y: number, inner: number, outer: number, stops: [number, string][]): void {
        const g = this.g
        const q = g.createRadialGradient(x, y, inner, x, y, outer)
        stops.forEach(([at, color]) => q.addColorStop(at, color))
        g.fillStyle = q
        g.fillRect(x - outer, y - outer, 2 * outer, 2 * outer)
    }

    /** Filaments from the sphere to the four figures */
    private drawReadoutThreads(): void {
        const { x, y, r } = this
        const alpha = 0.4 * (1 - this.large) * (this.open > 0.5 ? 0.7 : 1)
        const list: [ReadoutId, number, number][] = [
            ['noz', -1, -0.55],
            ['bed', -1, 0.55],
            ['fan', 1, -0.55],
            ['spd', 1, 0.55],
        ]
        list.forEach(([id, side, height], i) => {
            const spot = this.springs[`x${id}`]
            if (!spot) return
            const px = spot.p + this.damp(`d${i}`, this.open > 0.5 ? 178 : side < 0 ? 182 : -14, this.springs)
            const py = this.springs[`y${id}`].p + 44
            const oy = [-0.72, -0.2, 0.3, 0.76][i]
            const ox = x - r * Math.sqrt(1 - oy * oy)
            const P: Point[] =
                this.open > 0.5
                    ? [
                          [ox, y + oy * r],
                          [mix(ox, px, 0.4), mix(y + oy * r, py, 0.2)],
                          [mix(ox, px, 0.75), mix(y + oy * r, py, 0.9)],
                          [px, py],
                      ]
                    : [
                          [x + side * r * 0.86, y + height * r * 0.92],
                          [mix(x + side * r * 0.86, px, 0.35), y + height * r * 0.92 + 30 * Math.sign(height)],
                          [mix(x + side * r * 0.86, px, 0.72), py - 26 * height],
                          [px, py],
                      ]
            this.rope(P, {
                seed: i * 2.7 + 1,
                amplitude: this.open > 0.5 ? 12 : 20,
                width: 6,
                strands: 3,
                hairs: 4,
                alpha,
            })
        })
    }

    /** Filaments from the sphere to the sub-menus, then one from the current sub-menu to its page */
    private drawPageThreads(s: DustScene, outline: Outline): void {
        const { x, y, r, frame: R } = this
        const navY = s.geometry.navY
        if (s.size.phone) {
            this.border = 0.165
            const end = this.onOutline(outline, this.border, 0)
            this.rope(
                [
                    [x - 3, y + r + 2],
                    [28, 90],
                    [11, 112],
                    [14, 132],
                    [end[0], end[1]],
                ],
                { seed: 9, amplitude: 4, width: 3, strands: 4, hairs: 2, alpha: 0.9, end: this.panelIn }
            )
            return
        }

        if (s.open && this.navX && this.large < 0.5) {
            const nx = this.damp('nx', this.navX)
            this.rope(
                [
                    [nx, navY - 2],
                    [mix(nx, x, 0.3), navY - 34],
                    [mix(nx, x, 0.85), navY - 56],
                    [x + 10, mix(y + r, navY - 56, 0.6)],
                    [x, y + r],
                ],
                {
                    seed: 3,
                    amplitude: 16,
                    width: 6,
                    strands: 3,
                    hairs: 5,
                    alpha: 0.42 * this.panelIn * (1 - 2 * this.large),
                }
            )
        }

        let current: Point | null = null
        const l = smooth(clamp(this.large, 0, 1))
        this.moving
            .filter((item) => item.sub)
            .forEach((item, i) => {
                const bx = item.x - 12
                const by = item.y + 22
                const on = this.damp(`w${i}`, i === s.activeSub ? 1 : 0)
                const ay = clamp(((by - y) / r) * 0.55, -0.8, 0.8)
                const ax = x + r * Math.sqrt(1 - ay * ay)
                const a = y + ay * r
                const beside: Point[] = [
                    [ax, a],
                    [mix(ax, bx, 0.35), mix(a, by, 0.28)],
                    [mix(ax, bx, 0.65), mix(a, by, 0.8)],
                    [mix(ax, bx, 0.85), mix(a, by, 0.98)],
                    [bx, by],
                ]
                const below: Point[] = [
                    [x - r * 0.8, y + r * 0.6],
                    [bx - 8, y + r + 18],
                    [bx - 15, mix(y + r, by, 0.72)],
                    [bx - 9, by - 8],
                    [bx, by],
                ]
                this.rope(
                    beside.map((p, n): Point => [mix(p[0], below[n][0], l), mix(p[1], below[n][1], l)]),
                    {
                        seed: i * 1.7 + 4,
                        amplitude: mix(14, 5, l),
                        width: 4 + 3 * on,
                        strands: 4,
                        hairs: 3,
                        alpha: 0.3 + 0.65 * on,
                        end: clamp(this.panelIn * 1.5 - i * 0.08, 0, 1),
                    }
                )
                if (i === s.activeSub) current = [item.x + item.width + 10, by]
            })
        if (s.layout === 'editor') current = [x, y + r + 2]
        if (current) this.anchor = current
        if (!this.anchor || this.panelIn <= 0 || (!current && s.open && s.activeSub >= 0)) return
        // a page without a sub-menu of its own (search): the filament comes from the sphere
        const from: Point = current ?? (s.open ? [x + r + 4, y] : this.anchor)

        const fx = this.damp('fx', from[0])
        const fy = this.damp('fy', from[1])
        this.border = this.leftBorder(outline, R, clamp(fy, R[1] + R[3] * 0.24, R[1] + R[3] * 0.76))
        const end = this.onOutline(outline, this.border, 0)
        if (end[0] - fx > 6) {
            this.rope([[fx, fy], [mix(fx, end[0], 0.4), mix(fy, end[1], 0.2)], [mix(fx, end[0], 0.75), end[1]], end], {
                seed: 9,
                amplitude: 9,
                width: 6,
                strands: 4,
                hairs: 3,
                alpha: 0.95,
                end: this.panelIn,
            })
        }
    }

    /** Where the left side of the outline crosses a height, continuously (never from one point to the next) */
    private leftBorder(o: Outline, R: Frame, height: number): number {
        const N = o.points.length
        const middle = R[0] + R[2] / 2
        for (let n = 0; n < N; n++) {
            const p = o.points[n]
            const q = o.points[(n + 1) % N]
            const d = q[1] - p[1]
            if (p[0] < middle && d && (height - p[1]) * (height - q[1]) <= 0) {
                const u = (n + (height - p[1]) / d) / N
                return u > 0.5 ? u - 1 : u
            }
        }
        return 0
    }

    private drawSphere(s: DustScene, outline: Outline | null): void {
        const g = this.g
        const { x: cx, y: cy, r, time: t, percent, burst, heat } = this
        const running = s.mode === 'print' || s.mode === 'pause'
        const wind = running ? s.fan : 0
        const turn = t * 0.09
        const cr = Math.cos(turn)
        const sr = Math.sin(turn)
        const ct = Math.cos(0.32)
        const st = Math.sin(0.32)
        const mag = r / 212
        const batches: number[][] = [[], [], [], [], []]

        for (let i = 0; i < GRAINS; i++) {
            const grain = this.grains[i]
            const traveller = i % TRAVELLERS === 0
            const small = r < 80
            if (!traveller && ((small && i % 2) || (r < 40 && i % 8 > 1) || (this.savings && i % 4 === 3))) continue

            const X = grain[0] * cr + grain[2] * sr
            const Z = -grain[0] * sr + grain[2] * cr
            const Y = -grain[1]
            const h = (1 - grain[1]) / 2
            const yy = Y * ct - Z * st
            const zz = Y * st + Z * ct
            let sx = cx + X * r
            let sy = cy + yy * r
            let alpha: number
            let size = 1.15
            if (percent > 0.005 && h >= 1 - percent) {
                const light = clamp(0.34 - 0.55 * X - 0.45 * yy + 0.75 * zz, 0, 1.25)
                alpha = zz < -0.15 ? 0.1 : 0.16 + 0.72 * light
                if (h - (1 - percent) < 0.02 && s.mode !== 'done') {
                    alpha = 1
                    size = 1.6
                }
                if (s.mode === 'done') {
                    // the word stays readable over the solid sphere
                    const ex = (sx - cx) / (r * 0.8)
                    const ey = (sy - (cy - r * 0.22)) / (r * 0.42)
                    const m = ex * ex + ey * ey
                    if (m < 1) alpha *= 0.12 + 0.88 * m
                }
            } else {
                const life = (t * (0.05 + 0.05 * grain[3]) + grain[4]) % 1
                const u = 1 - life
                const lift = u * u * (running ? 1 : 0.35)
                const drift = noise(grain[3] * 9 + t * 0.35, i % 13)
                sx +=
                    (grain[3] - 0.5) * r * 1.5 * lift +
                    wind * lift * r * (1.15 + grain[4] * 1.4) * (1 - this.open * 0.7) +
                    drift * 16 * u * (0.4 + wind) * mag
                sy +=
                    -lift * r * 0.5 * grain[4] +
                    noise(grain[4] * 8 + t * 0.5, i % 7) * 20 * u * mag +
                    wind * lift * 30 * noise(sx * 0.012 + t, 2) * mag
                alpha = Math.sin(Math.PI * life) * (0.26 + 0.3 * grain[5]) * (zz < 0 ? 0.55 : 1)
                size = 0.9 + grain[5] * 0.5
                const ex = (sx - cx) / (r * 0.72)
                const ey = (sy - (cy - r * (running ? 0.26 : 0.12))) / (r * 0.5)
                const m = ex * ex + ey * ey
                if (m < 1) alpha *= 0.1 + 0.9 * m
            }
            if (s.mode === 'prep') {
                const hot = h > 1 - heat
                alpha *= hot ? 2.1 : 0.6
                if (hot) size *= 1.25
            }
            if (outline && traveller) {
                const j = i / TRAVELLERS
                if (this.travel[j] > 0) {
                    const reach = (grain[3] < 0.5 ? -1 : 1) * Math.pow(grain[4], 0.95) * 0.4
                    const far = Math.abs(reach) / 0.4
                    const sc = Math.min(1, outline.length / 1500) * this.spread
                    const p = this.onOutline(outline, this.border + reach, (Math.pow(grain[5], 3) * 30 - 2) * sc)
                    const e = smooth(this.travel[j])
                    const arc = Math.sin(Math.PI * e)
                    sx = mix(sx, p[0], e) + arc * noise(grain[4] * 6 + t, 4) * 60
                    sy = mix(sy, p[1], e) - arc * (60 + 90 * grain[5]) * (grain[4] > 0.5 ? 1 : -1)
                    alpha = mix(alpha, (0.95 - 0.6 * far) * (0.55 + 0.45 * grain[3]), e)
                    size = mix(size, 1.3 - 0.4 * far, e)
                }
                alpha *= this.fade[j]
            }
            if (burst > 0.02 && i % 3 === 1) {
                sx += X * burst * 70 * grain[3] * Math.min(1, mag * 1.5)
                sy += yy * burst * 70 * grain[4] * Math.min(1, mag * 1.5)
            }
            if (alpha < 0.02) continue
            batches[Math.min(4, Math.floor(alpha * 5))].push(sx, sy, size)
        }

        const colors = { off: GREY, err: RED, prep: HOT, print: SODIUM, pause: SODIUM, done: SODIUM, idle: SODIUM }
        batches.forEach((batch, i) => {
            g.fillStyle = colors[s.mode][i]
            for (let j = 0; j < batch.length; j += 3) g.fillRect(batch[j], batch[j + 1], batch[j + 2], batch[j + 2])
        })

        if (running && percent > 0.02) {
            // the point of light that lays the current layer; it stops with the print
            const level = 1 - 2 * percent
            const ring = Math.sqrt(Math.max(0, 1 - level * level))
            const a = s.mode === 'pause' ? 0.6 : t * 1.1
            const px = cx + Math.cos(a) * ring * r
            const py = cy + (level * ct - Math.sin(a) * ring * st) * r
            this.halo(px, py, 0, mix(12, 26, mag), [
                [0, 'rgba(255,245,215,1)'],
                [0.2, 'rgba(255,190,70,.7)'],
                [1, 'rgba(255,140,20,0)'],
            ])
        }
    }

    private draw(s: DustScene): void {
        const g = this.g
        this.drawGlass(s)
        this.background(this.x, this.y + 60, Math.min(620, s.size.width), s.mode === 'off' ? 0.1 : 0.34, s)
        g.globalCompositeOperation = 'lighter'

        const outline =
            this.panelIn > 0 || this.flowTime < 1.3
                ? this.outline(this.frame, s.size.phone ? 6 : 3.4 + this.large + 1.8 * this.editor)
                : null
        if (!s.size.phone && this.large < 0.9) this.drawReadoutThreads()
        if (outline) {
            this.drawPageThreads(s, outline)
            this.spread = mix(0.9, 0.5, this.large)
            if (this.light > 0) this.backlight(outline, this.frame, this.light, this.border)
        }

        const windowLight = this.damp('wl', s.open ? 0 : 1, this.springs)
        if (windowLight > 0.02) {
            this.spread = 0.42
            s.windows.forEach((w) => this.backlight(this.outline(w, 3.4), w, windowLight, 0))
        }
        if (s.drag) {
            this.spread = s.size.phone ? 0.5 : 0.9
            const W: Frame = [
                s.size.phone ? 8 : 34,
                s.size.phone ? 76 : 92,
                s.size.width - (s.size.phone ? 16 : 68),
                s.geometry.navY - (s.size.phone ? 84 : 110),
            ]
            const around = this.outline(W, 5)
            this.backlight(around, W, 1, 0)
            this.backlight(around, W, 1, 0.5)
        }
        this.spread = mix(0.9, 0.5, this.large)
        if (this.done > 0) {
            this.halo(this.x, this.y, this.r * 0.6, this.r * 1.9, [
                [0, `rgba(110,220,130,${(0.34 * this.done).toFixed(3)})`],
                [1, 'rgba(60,160,90,0)'],
            ])
        }
        this.drawSphere(s, outline)
        g.globalCompositeOperation = 'source-over'
    }
}
