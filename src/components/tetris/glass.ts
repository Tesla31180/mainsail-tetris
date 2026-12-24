/**
 * Tetris: molten matter drifting behind a satin glass (planches 18 and 19), under the canvas of dust.
 *
 * The matter is drawn small, blurred, then seen through the grain of the glass: a phone or an old graphics card
 * can follow. Without WebGL, or when only the processor could draw it, the page keeps its plain dark background.
 */
import { DROPS, Matter } from '@/components/tetris/matter'
import { clamp, mix } from '@/components/tetris/stage'

/** blur chosen on planche 19 */
const BLUR = 0.5
const HEIGHT = 180
const HEIGHT_LOW = 110
/** the matter moves slowly: 30 images per second are enough */
const FRAME = 30
/** darker behind the figures, less than the glass alone would need */
const SHADE = 0.62
/** the light let through while a page is open never goes over this */
const OPEN_LIGHT = 0.5

export type Tint = [number, number, number]

export interface GlassView {
    /** real pixels of the page */
    width: number
    height: number
    time: number
    tint: Tint
    /** opacity of the glass, 0 to 1: at 1 nothing is seen through it */
    opacity: number
    /** a page is open, 0 to 1 */
    open: number
    /** centres of the texts to keep readable, as fractions of the page, from its top left corner */
    shade: [number, number][]
    /** half size of these places, as fractions of the page */
    shadeSize: [number, number]
}

/** What the glass lets through, 1 being the bare matter */
export function lightThrough(opacity: number, open: number): number {
    const home = opacity >= 1 ? 0 : mix(1.45, 0.06, clamp(opacity, 0, 1))
    return mix(home, Math.min(home * 0.85, OPEN_LIGHT), open)
}

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}'
const HEAD = 'precision highp float;varying vec2 v;'

/** the matter: drops that melt together where they meet, and one that falls now and then along its thread */
const MATTER = `${HEAD}
uniform float aspect, t, size;
uniform vec3 tint, drops[${DROPS}];
uniform vec2 fall;
float em;

float merge(float a, float b, float k) {
    float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
    return mix(b, a, h) - k * h * (1. - h);
}

float thread(vec3 p, vec3 a, vec3 b, float w) {
    vec3 q = p - a, d = b - a;
    return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - w;
}

float map(vec3 p) {
    float d = 9.;
    em = 0.;
    for (int i = 0; i < ${DROPS}; i++) {
        float f = float(i);
        vec3 q = p - vec3(drops[i].xy, sin(t * .1 + f * 2.) * .25);
        d = merge(d, length(q) - drops[i].z * (1. + .12 * sin(f * 2.4 + t * .5)), .34);
        em += .0045 / (.03 + dot(q, q) * 1.6);
    }
    // the drop swells, falls and shrinks away: it never appears or disappears at once
    float g = fall.y;
    float there = smoothstep(0., .12, g) * (1. - smoothstep(.8, 1., g));
    vec3 q = vec3(fall.x + .06 * sin(t * .3), 1.25 - 1.5 * g * g, 0.);
    d = merge(d, length((p - q) * vec3(1., .72 - .2 * g, 1.)) - mix(-.25, .09, there), .22);
    d = merge(d, thread(p, vec3(q.x, 1.6, 0.), q, mix(-.12, .012, there)), .1);
    return d * .85 + .008 * sin(p.y * 34. + 3. * sin(p.x * 4. + t * .4));
}

void main() {
    vec2 u = (v * 2. - 1.) * vec2(aspect, 1.), w = u / size;
    vec3 c = tint * .03 * exp(-dot(u, u) * .35);
    // most of the screen is empty: nothing to look for there
    float near = fall.y > 0. ? abs(w.x - fall.x) : 9.;
    for (int i = 0; i < ${DROPS}; i++) near = min(near, length(w - drops[i].xy) - drops[i].z);
    if (near < .5) {
        vec3 ro = vec3(w * .86, 3.), rd = normalize(vec3(w * .05, -1.)), p = ro;
        float s = 2.2, glow = 0.;
        bool hit = false;
        for (int i = 0; i < 72; i++) {
            p = ro + rd * s;
            float d = map(p);
            glow += em * .021;
            if (d < .0018) { hit = true; break; }
            s += clamp(d, .004, .2);
            if (s > 3.8) break;
        }
        if (hit) {
            vec2 e = vec2(.003, 0.);
            float m = map(p);
            vec3 n = normalize(vec3(map(p + e.xyy) - m, map(p + e.yxy) - m, map(p + e.yyx) - m));
            map(p);
            float key = max(dot(n, normalize(vec3(-.6, .7, .35))), 0.);
            float below = max(dot(n, normalize(vec3(.7, -.5, .2))), 0.);
            float rim = pow(1. - max(n.z, 0.), 2.4);
            c = tint * (.05 + key * .42 + em * .22) + mix(tint, vec3(1., .9, .72), .35) * rim * .75;
            c += tint * vec3(.9, .45, .25) * below * .16;
        }
        c += mix(tint, vec3(1., .86, .6), .3) * min(glow, 1.4) * .8;
    }
    gl_FragColor = vec4(sqrt(clamp(c, 0., 1.)), 1.);
}`

const SOFTEN = `${HEAD}
uniform sampler2D s;
uniform vec2 d;
vec3 two(float k) { return texture2D(s, v + d * k).rgb + texture2D(s, v - d * k).rgb; }
void main() {
    gl_FragColor = vec4(texture2D(s, v).rgb * .196 + two(1.41) * .297 + two(3.29) * .0945 + two(5.18) * .0105, 1.);
}`

const SATIN = `${HEAD}
uniform sampler2D s;
uniform float light, shade;
uniform vec2 size, spots[6], spread;
float grain(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
void main() {
    vec2 g = floor(v * size), j = vec2(grain(g), grain(g + 57.)) - .5;
    vec3 c = texture2D(s, v + j * .007 * vec2(size.y / size.x, 1.) * 1.6).rgb;
    float dark = 0.;
    for (int i = 0; i < 6; i++) {
        vec2 d = (v - spots[i]) / spread;
        dark += exp(-dot(d, d));
    }
    c = c * c * light * (1. - shade * min(dark, 1.)) + vec3(.027, .019, .012);
    gl_FragColor = vec4(c + (grain(g + 13.) - .5) * .018, 1.);
}`

interface Program {
    program: WebGLProgram
    at: (name: string) => WebGLUniformLocation | null
}
interface Layer {
    texture: WebGLTexture | null
    buffer: WebGLFramebuffer | null
}

export class Glass {
    /** a computer that struggles gets a smaller image, then none */
    low = false
    private gl: WebGLRenderingContext | null = null
    private matter!: Program
    private soften!: Program
    private satin!: Program
    private layers: Layer[] = []
    private sizeKey = ''
    private drawnAt = -FRAME
    private light = -1
    private readonly moves = new Matter()
    private movedAt = -1

    constructor(private readonly canvas: HTMLCanvasElement) {
        canvas.addEventListener('webglcontextlost', this.lost)
        canvas.addEventListener('webglcontextrestored', this.build)
        this.build()
    }

    /** the canvas shows something: the page above can stay transparent */
    get visible(): boolean {
        return this.gl !== null && this.light !== 0
    }

    destroy(): void {
        this.canvas.removeEventListener('webglcontextlost', this.lost)
        this.canvas.removeEventListener('webglcontextrestored', this.build)
        // browsers keep only a few contexts alive, and Mainsail needs some for its viewers
        this.gl?.getExtension('WEBGL_lose_context')?.loseContext()
        this.gl = null
    }

    private readonly lost = (event: Event): void => {
        event.preventDefault()
        this.gl = null
    }

    private readonly build = (): void => {
        const gl = this.canvas.getContext('webgl', {
            alpha: false,
            antialias: false,
            powerPreference: 'low-power',
            failIfMajorPerformanceCaveat: true,
        })
        if (!gl || gl.isContextLost()) return
        try {
            this.matter = this.compile(gl, MATTER)
            this.soften = this.compile(gl, SOFTEN)
            this.satin = this.compile(gl, SATIN)
        } catch (e) {
            window.console.warn('[Tetris] No matter behind the glass', e)
            return
        }
        // one triangle that covers the whole image
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
        this.layers = [0, 1].map(() => ({ texture: gl.createTexture(), buffer: gl.createFramebuffer() }))
        this.sizeKey = ''
        this.drawnAt = -FRAME
        this.gl = gl
    }

    private compile(gl: WebGLRenderingContext, source: string): Program {
        const program = gl.createProgram() as WebGLProgram
        for (const [type, text] of [
            [gl.VERTEX_SHADER, VERTEX],
            [gl.FRAGMENT_SHADER, source],
        ] as [number, string][]) {
            const shader = gl.createShader(type) as WebGLShader
            gl.shaderSource(shader, text)
            gl.compileShader(shader)
            gl.attachShader(program, shader)
        }
        gl.bindAttribLocation(program, 0, 'a')
        gl.linkProgram(program)
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? '')

        const known: Record<string, WebGLUniformLocation | null> = {}
        return { program, at: (name) => (known[name] ??= gl.getUniformLocation(program, name)) }
    }

    private resize(gl: WebGLRenderingContext, view: GlassView, w: number, h: number): void {
        const width = Math.round(view.width)
        const height = Math.round(view.height)
        const key = `${width}x${height}/${h}`
        if (key === this.sizeKey) return

        this.sizeKey = key
        this.canvas.width = width
        this.canvas.height = height
        for (const { texture, buffer } of this.layers) {
            gl.bindTexture(gl.TEXTURE_2D, texture)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        }
    }

    draw(view: GlassView, force = false): void {
        const gl = this.gl
        if (!gl) return
        this.light = lightThrough(view.opacity, view.open)
        const now = performance.now()
        // a little under two images of the screen, so that one out of two is drawn at 60 Hz
        if (this.light === 0 || (!force && now - this.drawnAt < FRAME)) return
        this.drawnAt = now

        const aspect = view.width / view.height
        const h = this.low ? HEIGHT_LOW : HEIGHT
        const w = Math.max(1, Math.round(h * aspect))
        this.resize(gl, view, w, h)
        const pass = (p: Program, target: WebGLFramebuffer | null, set: () => void) => {
            gl.bindFramebuffer(gl.FRAMEBUFFER, target)
            gl.useProgram(p.program)
            set()
            gl.drawArrays(gl.TRIANGLES, 0, 3)
        }

        const [first, second] = this.layers
        // the first image shows the matter already spread, even when the animations are off
        if (this.movedAt < 0) for (let i = 0; i < 10; i++) this.moves.step(1, aspect)
        else this.moves.step(Math.max(0, view.time - this.movedAt), aspect)
        this.movedAt = view.time
        const near = 0.98 + 0.12 * Math.sin(view.time * 0.055)
        const size = near * clamp(aspect / 1.2, 0.6, 1)
        gl.viewport(0, 0, w, h)
        pass(this.matter, first.buffer, () => {
            gl.uniform1f(this.matter.at('aspect'), aspect)
            gl.uniform1f(this.matter.at('t'), view.time)
            gl.uniform1f(this.matter.at('size'), size)
            gl.uniform3fv(
                this.matter.at('drops'),
                this.moves.drops.flatMap((drop) => [drop.x / size, drop.y / size, drop.radius])
            )
            gl.uniform2f(this.matter.at('fall'), this.moves.fall.x / size, this.moves.fall.progress)
            gl.uniform3fv(this.matter.at('tint'), view.tint)
        })
        // the closer to the glass, the sharper
        const blur = ((BLUR * h) / HEIGHT) * (1.25 - (0.5 * (near - 0.6)) / 0.52)
        for (const wide of [1, 1.8]) {
            gl.bindTexture(gl.TEXTURE_2D, first.texture)
            pass(this.soften, second.buffer, () => gl.uniform2f(this.soften.at('d'), (blur * wide) / w, 0))
            gl.bindTexture(gl.TEXTURE_2D, second.texture)
            pass(this.soften, first.buffer, () => gl.uniform2f(this.soften.at('d'), 0, (blur * wide) / h))
        }
        gl.viewport(0, 0, this.canvas.width, this.canvas.height)
        gl.bindTexture(gl.TEXTURE_2D, first.texture)
        pass(this.satin, null, () => {
            const spots = Array.from({ length: 6 }, (_, i) => view.shade[i] ?? [-9, -9])
            gl.uniform1f(this.satin.at('light'), this.light)
            gl.uniform1f(this.satin.at('shade'), SHADE)
            gl.uniform2f(this.satin.at('size'), this.canvas.width, this.canvas.height)
            gl.uniform2fv(this.satin.at('spread'), view.shadeSize)
            gl.uniform2fv(
                this.satin.at('spots'),
                spots.flatMap(([x, y]) => [x, 1 - y])
            )
        })
    }
}
