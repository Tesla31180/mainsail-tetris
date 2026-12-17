<template>
    <div
        ref="stage"
        class="tetris-orbit"
        :class="{ 'tetris-orbit--card-focus': cardFocus, 'tetris-orbit--popped': pop !== null }"
        :style="stageStyle">
        <span class="tetris-orbit__cross" style="left: -4px; top: -4px" />
        <span class="tetris-orbit__cross" style="right: -4px; top: -4px" />
        <span class="tetris-orbit__cross" style="left: -4px; bottom: -4px" />
        <span class="tetris-orbit__cross" style="right: -4px; bottom: -4px" />

        <div class="tetris-orbit__core-visual" aria-hidden="true">
            <div
                class="tetris-orbit__sphere"
                data-obs="1"
                :class="`tetris-orbit__sphere--${sphereState}`"
                :style="{ background: sphereBackground }">
                <svg>
                    <filter id="tetrisGrainOrb">
                        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" stitchTiles="stitch" />
                        <feColorMatrix type="saturate" values="0" />
                    </filter>
                    <rect width="100%" height="100%" filter="url(#tetrisGrainOrb)" />
                </svg>
            </div>
            <svg class="tetris-orbit__ring" viewBox="0 0 480 480">
                <circle
                    cx="240"
                    cy="240"
                    :r="ringRadius"
                    fill="none"
                    stroke="rgba(243, 235, 221, .16)"
                    stroke-width="2"
                    stroke-dasharray="2 10" />
                <circle
                    cx="240"
                    cy="240"
                    :r="ringRadius"
                    fill="none"
                    :stroke="sphereFocus ? '#FFB01F' : 'transparent'"
                    stroke-width="10"
                    opacity=".22"
                    class="tetris-orbit__halo" />
                <circle
                    v-if="ringDash"
                    cx="240"
                    cy="240"
                    :r="ringRadius"
                    fill="none"
                    :stroke="ringColor"
                    stroke-width="4"
                    stroke-linecap="round"
                    :stroke-dasharray="ringDash"
                    transform="rotate(-90 240 240)"
                    class="tetris-orbit__arc"
                    :class="{ 'tetris-orbit__arc--pulse': sphereState === 'paused' }" />
                <circle v-if="showProgress" :cx="ringEnd.x" :cy="ringEnd.y" r="8" :fill="ringColor" />
            </svg>
        </div>

        <div
            class="tetris-orbit__center"
            :class="{ 'tetris-orbit__center--light': sphereState === 'idle' }"
            role="group"
            :aria-label="ringLabel"
            @mouseenter="enter('sphere')"
            @mouseleave="leave"
            @pointerdown="pressStart('sphere', $event)"
            @pointerup="pressEnd"
            @pointerleave="pressEnd">
            <template v-if="!klipperReadyForGui">
                <div class="mono tetris-orbit__label">Klipper</div>
                <div class="big tetris-orbit__word">{{ klipperWord }}</div>
                <div class="tetris-orbit__line tetris-orbit__message">{{ klipperMessage }}</div>
                <div v-if="klippyIsConnected" class="tetris-orbit__buttons">
                    <button class="tetris-orbit__btn" @click="restart('FIRMWARE_RESTART')">
                        Redémarrer le firmware
                    </button>
                    <button class="tetris-orbit__btn tetris-orbit__btn--ghost" @click="restart('RESTART')">
                        Relancer Klipper
                    </button>
                </div>
            </template>
            <template v-else-if="showProgress">
                <div class="mono tetris-orbit__label">{{ isPaused ? 'En pause' : 'Progression' }}</div>
                <div class="dot tetris-orbit__percent">{{ percentText }}</div>
                <div class="tetris-orbit__line">{{ layerText }}</div>
                <div class="tetris-orbit__subline">{{ timeText }}</div>
            </template>
            <template v-else>
                <div class="mono tetris-orbit__label">{{ idleLabel }}</div>
                <div class="big tetris-orbit__word">{{ idleWord }}</div>
                <div class="tetris-orbit__line tetris-orbit__message">{{ idleText }}</div>
            </template>
            <button
                class="mono tetris-orbit__more"
                :aria-expanded="String(owner === 'sphere')"
                aria-label="Commandes de la sphère : toolhead, extrudeur, vitesse, macros, entretien, machine, pause"
                @click="toggle('sphere')"
                @focus="enter('sphere')">
                {{ owner === 'sphere' ? '● commandes' : 'survoler · commandes' }}
            </button>
        </div>

        <div
            v-for="card in cards"
            :key="card.id"
            class="tetris-orbit__sat"
            :class="{ 'tetris-orbit__sat--on': owner === card.id }"
            :style="card.style"
            data-obs="1"
            @mouseenter="enter(card.id)"
            @mouseleave="leave"
            @pointerdown="pressStart(card.id, $event)"
            @pointerup="pressEnd"
            @pointerleave="pressEnd">
            <button
                class="tetris-orbit__pin"
                :aria-expanded="String(owner === card.id)"
                :aria-label="`Sous-menus ${card.label}`"
                :title="`Sous-menus ${card.label} (clic pour épingler)`"
                @click="toggle(card.id)"
                @focus="enter(card.id)">
                {{ owner === card.id ? '●' : '⋯' }}
            </button>
            <tetris-temp-card
                v-if="card.id === 'buse'"
                label="Buse"
                heater="extruder"
                :temperature="nozzle.temperature"
                :target="nozzle.target"
                :max-temp="nozzleMax"
                :expanded="owner === 'buse'" />
            <tetris-temp-card
                v-else-if="card.id === 'plateau'"
                label="Plateau"
                heater="heater_bed"
                :temperature="bed.temperature"
                :target="bed.target"
                :max-temp="bedMax"
                :expanded="owner === 'plateau'" />
            <tetris-tool-card v-else :tool="card.id === 't0' ? tools[0] : tools[1]" :buffer-found="bufferFound" />
        </div>

        <div class="tetris-orbit__veil" :class="{ 'tetris-orbit__veil--on': pop !== null }" @click="closePop" />

        <svg
            class="tetris-orbit__threads"
            :width="stageWidth"
            :height="stageHeight"
            :viewBox="`0 0 ${stageWidth} ${stageHeight}`"
            aria-hidden="true">
            <g v-for="thread in threads" :key="thread.key">
                <path
                    :d="thread.d"
                    pathLength="1"
                    class="tetris-orbit__thread"
                    :class="{ 'tetris-orbit__thread--sel': thread.sel, 'tetris-orbit__thread--dim': thread.dim }" />
                <path v-if="!thread.dim" :d="thread.d" class="tetris-orbit__flow" />
            </g>
        </svg>
        <span
            v-for="spark in sparks"
            :key="`spark:${spark.key}`"
            class="tetris-orbit__spark"
            :style="spark.style"
            aria-hidden="true" />

        <button
            v-for="petal in petals"
            :key="petal.key"
            class="tetris-petal"
            :class="petal.classes"
            :style="petal.style"
            :tabindex="petal.visible ? 0 : -1"
            :aria-hidden="String(!petal.visible)"
            :aria-pressed="String(petal.selected)"
            @mouseenter="enter(petal.owner)"
            @mouseleave="leave"
            @click="pick(petal)">
            <i aria-hidden="true" />
            {{ petal.label }}
        </button>

        <tetris-pop
            v-if="popRubrique && popSub"
            ref="pop"
            :key="pop ? `pop:${pop.key}` : 'pop'"
            :rubrique="popRubrique"
            :sub="popSub"
            :style="popStyle"
            @measure="measurePop"
            @big="onBig"
            @detach="onDetach"
            @close="closePop" />

        <tetris-fireflies class="tetris-orbit__fireflies" :style="firefliesStyle" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Vue, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisTempCard from '@/components/tetris/TetrisTempCard.vue'
import TetrisToolCard from '@/components/tetris/TetrisToolCard.vue'
import TetrisPop from '@/components/tetris/TetrisPop.vue'
import TetrisFireflies from '@/components/tetris/TetrisFireflies.vue'
import { readTool, TetrisTool, TOOLS } from '@/components/tetris/buffer'
import { formatClock, formatDuration, ORANGE, PAUSE_ORANGE, YELLOW } from '@/components/tetris/helpers'
import { findRubrique, findSub, TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import {
    BloomOwner,
    Box,
    curve,
    placePetals,
    PlacedPetal,
    popAttach,
    popPlacement,
    sphereCenter,
    STAGE_HEIGHT,
} from '@/components/tetris/organic'

const RING_RADIUS = 226
const DEFAULT_NOZZLE_MAX = 280
const DEFAULT_BED_MAX = 110
/** time to reach a petal after leaving a card, before the petals close */
const LEAVE_DELAY = 450
/** touch: a long press stands for the hover */
const LONG_PRESS = 450
const OWNERS: BloomOwner[] = ['buse', 'plateau', 't0', 't1', 'sphere']

type SphereState = 'offline' | 'error' | 'printing' | 'paused' | 'complete' | 'idle'

interface HeaterReading {
    temperature: number
    target: number
}

interface PetalView extends PlacedPetal {
    visible: boolean
    selected: boolean
    style: Record<string, string>
    classes: Record<string, boolean>
}

interface PopState {
    owner: BloomOwner
    key: string
    rubrique: string
    sub: string
}

/**
 * Home « orbit »: the sphere with the print progress and the four cards around it.
 * Hovering a card or the sphere makes its petals (sub-menus) rise from the background, linked by thin threads;
 * a petal opens its sub-menu next to it, which can be detached in the background or opened as a large panel.
 */
@Component({
    components: { TetrisTempCard, TetrisToolCard, TetrisPop, TetrisFireflies },
})
export default class TetrisOrbit extends Mixins(TetrisMixin) {
    /** Scale of the stage, smaller when a panel is open or the screen is short */
    @Prop({ type: Number, default: 1 }) readonly scale!: number
    @Prop({ type: Boolean, default: false }) readonly shrunk!: boolean

    @Ref('stage') readonly stage!: HTMLElement

    ringRadius = RING_RADIUS
    stageWidth = 1000
    stageHeight = STAGE_HEIGHT
    hover: BloomOwner | null = null
    pinned: BloomOwner | null = null
    pop: PopState | null = null
    popBox: Box | null = null
    /** counts the appearances: the threads and their spark of light are drawn again, once, at each one */
    seq = 0
    leaveTimer: ReturnType<typeof setTimeout> | null = null
    pressTimer: ReturnType<typeof setTimeout> | null = null
    observer: ResizeObserver | null = null

    get stageStyle(): Record<string, string> {
        return { transform: this.shrunk ? `scale(${this.scale})` : `scale(${this.scale}) translateY(40px)` }
    }

    get owner(): BloomOwner | null {
        if (this.shrunk) return null
        return this.pop?.owner ?? this.hover ?? this.pinned
    }

    get cardFocus(): boolean {
        return this.owner !== null && this.owner !== 'sphere'
    }

    get sphereFocus(): boolean {
        return this.owner === 'sphere'
    }

    // ── sphere ──

    get sphereState(): SphereState {
        if (!this.klipperReadyForGui) return this.klippyIsConnected ? 'error' : 'offline'
        if (this.printer_state === 'error') return 'error'
        if (this.printerIsPrinting) return this.isPaused ? 'paused' : 'printing'
        if (this.printer_state === 'complete') return 'complete'

        return 'idle'
    }

    get sphereBackground(): string {
        const gradients: Record<SphereState, string> = {
            printing: '#FFE9B8 0%,#F5C46A 26%,#C98A2E 56%,#6E4513 84%,#2A1907 100%',
            paused: '#E9C58C 0%,#B9864A 30%,#8A5A22 60%,#4A2C0C 86%,#1F1206 100%',
            complete: '#FFF1CF 0%,#FFD27A 28%,#F0A030 60%,#9A5A12 86%,#3A2208 100%',
            error: '#FFB59A 0%,#FF7A48 30%,#C8401A 60%,#7A1E06 86%,#2E0A02 100%',
            offline: '#FFB59A 0%,#FF7A48 30%,#C8401A 60%,#7A1E06 86%,#2E0A02 100%',
            idle: '#5A5348 0%,#3A332A 30%,#231E18 60%,#14110D 86%,#0B0907 100%',
        }

        return `radial-gradient(circle at 36% 30%,${gradients[this.sphereState]})`
    }

    get showProgress(): boolean {
        return this.sphereState === 'printing' || this.sphereState === 'paused'
    }

    get progress(): number {
        return Math.max(0, Math.min(1, this.$store.getters['printer/printPercent'] ?? 0))
    }

    get percentText(): string {
        return String(Math.floor(this.progress * 100))
    }

    get ringColor(): string {
        if (this.sphereState === 'paused') return PAUSE_ORANGE
        if (this.sphereState === 'error' || this.sphereState === 'offline') return ORANGE

        return YELLOW
    }

    get ringDash(): string {
        const circumference = 2 * Math.PI * RING_RADIUS
        if (this.showProgress) return `${(this.progress * circumference).toFixed(1)} ${circumference.toFixed(1)}`
        if (this.sphereState === 'complete') return `${circumference.toFixed(1)} 0`
        // broken ring when Klipper stops
        if (this.sphereState === 'error' || this.sphereState === 'offline') return '60 34'

        return ''
    }

    get ringEnd(): { x: number; y: number } {
        const angle = -Math.PI / 2 + this.progress * 2 * Math.PI
        return { x: 240 + RING_RADIUS * Math.cos(angle), y: 240 + RING_RADIUS * Math.sin(angle) }
    }

    get ringLabel(): string {
        const labels: Record<SphereState, string> = {
            printing: `Progression ${this.percentText} %`,
            paused: `En pause à ${this.percentText} %`,
            complete: 'Impression terminée',
            error: 'Klipper arrêté',
            offline: 'Klipper hors ligne',
            idle: 'Imprimante au repos',
        }

        return labels[this.sphereState]
    }

    get layerText(): string {
        const current: number = this.$store.getters['printer/printCurrentLayer'] ?? 0
        const total: number = this.$store.getters['printer/printMaxLayers'] ?? 0

        return total > 0 ? `% · couche ${current} / ${total}` : '%'
    }

    get timeText(): string {
        const remaining: number = this.$store.getters['printer/estimatedTimeAvg'] ?? 0
        const eta: number = this.$store.getters['printer/estimatedTimeEta'] ?? 0
        if (remaining <= 0) return 'estimation en cours…'

        const end = eta > 0 ? ` · fin ${formatClock(new Date(eta))}` : ''
        return `encore ${formatDuration(remaining)}${end}`
    }

    get klipperWord(): string {
        if (!this.klippyIsConnected) return 'HORS LIGNE'

        const words: Record<string, string> = { shutdown: 'ARRÊT', error: 'ERREUR', startup: 'DÉMARRAGE' }
        return words[this.klipperState] ?? this.klipperState.toUpperCase()
    }

    get klipperMessage(): string {
        if (!this.klippyIsConnected) return 'Moonraker ne joint pas Klipper.'

        const message: string = this.$store.state.server.klippy_message ?? ''
        const firstLine = message.split('\n').find((line) => line.trim() !== '') ?? ''
        return firstLine.length > 120 ? firstLine.slice(0, 117) + '…' : firstLine
    }

    get idleLabel(): string {
        return this.printer_state === 'complete' ? 'Dernière impression' : 'Imprimante'
    }

    get idleWord(): string {
        const words: Record<string, string> = { complete: 'TERMINÉE', cancelled: 'ANNULÉE', error: 'ERREUR' }
        return words[this.printer_state] ?? 'PRÊTE'
    }

    get idleText(): string {
        const message: string = this.$store.state.printer.display_status?.message ?? ''
        if (message) return message

        const file: string = this.$store.state.printer.print_stats?.filename ?? ''
        if (file && ['complete', 'cancelled', 'error'].includes(this.printer_state)) {
            return (
                file
                    .replace(/\.gcode$/i, '')
                    .split('/')
                    .pop() ?? ''
            )
        }

        return 'Fichiers pour lancer une impression'
    }

    // ── cards ──

    get cards(): { id: Exclude<BloomOwner, 'sphere'>; label: string; style: Record<string, string> }[] {
        const top = '36px'
        const bottom = '56px'
        return [
            { id: 'buse', label: 'Buse', style: { left: '0', top } },
            { id: 'plateau', label: 'Plateau', style: { left: '0', bottom } },
            { id: 't0', label: 'T0', style: { right: '0', top } },
            { id: 't1', label: 'T1', style: { right: '0', bottom } },
        ]
    }

    get nozzle(): HeaterReading {
        const extruder = this.$store.state.printer.extruder
        return { temperature: extruder?.temperature ?? 0, target: extruder?.target ?? 0 }
    }

    get bed(): HeaterReading {
        const bed = this.$store.state.printer.heater_bed
        return { temperature: bed?.temperature ?? 0, target: bed?.target ?? 0 }
    }

    get nozzleMax(): number {
        return this.$store.state.printer.configfile?.settings?.extruder?.max_temp ?? DEFAULT_NOZZLE_MAX
    }

    get bedMax(): number {
        return this.$store.state.printer.configfile?.settings?.heater_bed?.max_temp ?? DEFAULT_BED_MAX
    }

    get bufferFound(): boolean {
        return Object.keys(this.bufferSources.buffer).length > 0
    }

    get tools(): TetrisTool[] {
        return TOOLS.map((tool) => readTool(this.bufferSources, tool))
    }

    // ── petals, threads, sub-menu ──

    get placed(): PlacedPetal[] {
        return OWNERS.flatMap((owner) => placePetals(owner, this.stageWidth))
    }

    petalLabel(petal: PlacedPetal): string {
        if (petal.rubrique === 'impression' && petal.sub === 'etat') {
            if (!this.printerIsPrinting) return 'Impression'
            return this.isPaused ? 'Reprendre' : 'Pause'
        }

        return petal.label ?? findSub(petal.rubrique, petal.sub)?.label ?? petal.sub
    }

    get petals(): PetalView[] {
        const owner = this.owner
        const chosen = this.pop?.key ?? null
        const counters: Partial<Record<BloomOwner, number>> = {}

        return this.placed.map((petal) => {
            const index = (counters[petal.owner] = (counters[petal.owner] ?? -1) + 1)
            const visible = owner === petal.owner
            const selected = chosen === petal.key
            const dim = visible && chosen !== null && !selected
            // hidden, a petal waits behind the veil: blurred, dark and pulled back towards its card
            const back = `translate(${Math.round((petal.from.x - petal.at.x) * 0.55)}px, ${Math.round(
                (petal.from.y - petal.at.y) * 0.55
            )}px) scale(.55)`

            return {
                ...petal,
                label: this.petalLabel(petal),
                visible,
                selected,
                classes: { 'tetris-petal--on': selected, 'tetris-petal--dim': dim, 'tetris-petal--shown': visible },
                style: {
                    left: `${petal.at.x}px`,
                    top: `${petal.at.y}px`,
                    transform: visible ? 'translate(-50%, -50%)' : `translate(-50%, -50%) ${back}`,
                    transitionDelay: visible ? `${(index * 0.06).toFixed(2)}s` : '0s',
                },
            }
        })
    }

    get threads(): { key: string; d: string; sel: boolean; dim: boolean }[] {
        const owner = this.owner
        if (!owner) return []

        const chosen = this.pop?.key ?? null
        const out = this.placed
            .filter((petal) => petal.owner === owner)
            .map((petal) => ({
                key: `${this.seq}:${petal.key}`,
                d: curve(petal.from, petal.at),
                sel: chosen === petal.key,
                dim: chosen !== null && chosen !== petal.key,
            }))

        const from = this.popPetal
        if (from && this.popBox) {
            out.push({
                key: `${this.seq}:pop`,
                d: curve(from.at, popAttach(from.at, this.popBox)),
                sel: true,
                dim: false,
            })
        }

        return out
    }

    /** A spark of light runs once along each new thread */
    get sparks(): { key: string; style: Record<string, string> }[] {
        return this.threads
            .filter((thread) => !thread.dim && (this.pop === null || thread.key.endsWith(':pop')))
            .map((thread, index) => ({
                key: thread.key,
                style: { offsetPath: `path('${thread.d}')`, animationDelay: `${(0.15 + index * 0.08).toFixed(2)}s` },
            }))
    }

    get popPetal(): PlacedPetal | null {
        const pop = this.pop
        return pop ? (this.placed.find((petal) => petal.key === pop.key) ?? null) : null
    }

    get popRubrique(): TetrisRubrique | null {
        return this.pop ? (findRubrique(this.pop.rubrique) ?? null) : null
    }

    get popSub(): TetrisSub | null {
        return this.pop ? (findSub(this.pop.rubrique, this.pop.sub) ?? null) : null
    }

    get popStyle(): Record<string, string> {
        const petal = this.popPetal
        return petal ? popPlacement(petal, this.stageWidth) : {}
    }

    get firefliesStyle(): Record<string, string> {
        const center = sphereCenter(this.stageWidth)
        return { left: `${Math.round(center.x + 150)}px`, top: '70px' }
    }

    @Watch('owner')
    onOwnerChanged(owner: BloomOwner | null, previous: BloomOwner | null): void {
        if (owner && owner !== previous) this.seq++
    }

    @Watch('pop')
    onPopChanged(): void {
        this.popBox = null
        this.$emit('focus', this.pop !== null)
    }

    @Watch('shrunk')
    onShrunk(shrunk: boolean): void {
        if (!shrunk) return

        this.pop = null
        this.hover = null
        this.pinned = null
    }

    mounted(): void {
        this.observer = new ResizeObserver(() => this.measureStage())
        this.observer.observe(this.stage)
        this.measureStage()
        window.addEventListener('keydown', this.onKeydown)
    }

    beforeDestroy(): void {
        this.observer?.disconnect()
        window.removeEventListener('keydown', this.onKeydown)
        if (this.leaveTimer) clearTimeout(this.leaveTimer)
        if (this.pressTimer) clearTimeout(this.pressTimer)
    }

    measureStage(): void {
        if (this.stage.offsetWidth > 0) this.stageWidth = this.stage.offsetWidth
    }

    /** Sub-menu box in stage coordinates (the stage is scaled), for the end of its thread */
    measurePop(): void {
        this.$nextTick(() => {
            const popEl = (this.$refs.pop as Vue | undefined)?.$el as HTMLElement | undefined
            if (!popEl) return

            const stageRect = this.stage.getBoundingClientRect()
            const ratio = stageRect.width / (this.stage.offsetWidth || stageRect.width) || 1
            const rect = popEl.getBoundingClientRect()
            this.popBox = {
                x: (rect.left - stageRect.left) / ratio,
                y: (rect.top - stageRect.top) / ratio,
                w: rect.width / ratio,
                h: rect.height / ratio,
            }
        })
    }

    enter(owner: BloomOwner): void {
        if (this.shrunk) return
        if (this.leaveTimer) clearTimeout(this.leaveTimer)
        this.hover = owner
    }

    leave(): void {
        if (this.leaveTimer) clearTimeout(this.leaveTimer)
        this.leaveTimer = setTimeout(() => {
            if (!this.pop) this.hover = null
        }, LEAVE_DELAY)
    }

    toggle(owner: BloomOwner): void {
        if (this.shrunk) return

        this.pop = null
        this.pinned = this.pinned === owner ? null : owner
        this.hover = this.pinned
    }

    pressStart(owner: BloomOwner, event: PointerEvent): void {
        if (event.pointerType !== 'touch') return

        if (this.pressTimer) clearTimeout(this.pressTimer)
        this.pressTimer = setTimeout(() => this.toggle(owner), LONG_PRESS)
    }

    pressEnd(): void {
        if (this.pressTimer) clearTimeout(this.pressTimer)
        this.pressTimer = null
    }

    pick(petal: PlacedPetal): void {
        if (this.pop?.key === petal.key) {
            this.pop = null
            return
        }

        this.hover = petal.owner
        this.pop = { owner: petal.owner, key: petal.key, rubrique: petal.rubrique, sub: petal.sub }
    }

    closePop(): void {
        this.pop = null
        this.hover = null
        this.pinned = null
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || this.owner === null) return
        if (document.querySelector('.v-dialog--active, .tetris [role="dialog"]')) return

        if (this.pop) this.pop = null
        else this.closePop()
    }

    onBig(): void {
        if (!this.pop) return

        this.$emit('big', { rubrique: this.pop.rubrique, sub: this.pop.sub })
        this.closePop()
    }

    onDetach(rect: DOMRect): void {
        if (!this.pop) return

        this.$emit('detach', { rubrique: this.pop.rubrique, sub: this.pop.sub, rect })
        this.closePop()
    }

    restart(command: string): void {
        this.$store.dispatch('printer/sendGcode', command)
    }
}
</script>

<style scoped>
.tetris-orbit {
    position: relative;
    width: 100%;
    max-width: 1000px;
    height: 640px;
    margin: 22px auto 0;
    transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
    transform-origin: 50% 0;
}

.tetris-orbit__cross {
    position: absolute;
    width: 14px;
    height: 14px;
}

.tetris-orbit__cross::before,
.tetris-orbit__cross::after {
    content: '';
    position: absolute;
    background: #a89b85;
}

.tetris-orbit__cross::before {
    left: 6px;
    top: 0;
    width: 1px;
    height: 14px;
}

.tetris-orbit__cross::after {
    top: 6px;
    left: 0;
    width: 14px;
    height: 1px;
}

.tetris-orbit__core-visual {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transition:
        opacity 0.6s,
        filter 0.6s;
}

.tetris-orbit--card-focus .tetris-orbit__core-visual,
.tetris-orbit--card-focus .tetris-orbit__center {
    opacity: 0.5;
    filter: blur(2px);
}

.tetris-orbit__sphere {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 380px;
    height: 380px;
    margin: -190px 0 0 -190px;
    border-radius: 50%;
    overflow: hidden;
    box-shadow:
        inset -34px -46px 90px rgba(0, 0, 0, 0.55),
        inset 10px 14px 40px rgba(255, 255, 255, 0.1),
        0 30px 90px rgba(0, 0, 0, 0.5),
        0 0 120px rgba(255, 160, 20, 0.22);
    animation: tetris-breathe 9s ease-in-out infinite;
    transition:
        background 1s,
        box-shadow 1s;
}

.tetris-orbit__sphere--paused {
    animation: tetris-pause-breathe 3.6s ease-in-out infinite;
}

.tetris-orbit__sphere--complete {
    box-shadow:
        inset -34px -46px 90px rgba(0, 0, 0, 0.45),
        0 0 0 3px rgba(255, 176, 31, 0.5),
        0 0 140px rgba(255, 176, 31, 0.45);
}

.tetris-orbit__sphere--error,
.tetris-orbit__sphere--offline {
    box-shadow:
        inset -34px -46px 90px rgba(0, 0, 0, 0.55),
        0 0 120px rgba(255, 94, 26, 0.35);
}

.tetris-orbit__sphere--idle {
    box-shadow:
        inset -34px -46px 90px rgba(0, 0, 0, 0.6),
        inset 0 0 0 1px rgba(255, 176, 31, 0.18),
        0 30px 80px rgba(0, 0, 0, 0.5);
}

.tetris-orbit__sphere svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.5;
    mix-blend-mode: multiply;
}

.tetris-orbit__ring {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 480px;
    height: 480px;
    margin: -240px 0 0 -240px;
}

.tetris-orbit__halo {
    transition: stroke 0.6s;
}

.tetris-orbit__arc {
    transition:
        stroke-dasharray 1s,
        stroke 1s;
}

.tetris-orbit__arc--pulse {
    animation: tetris-pulse 3.6s ease-in-out infinite;
}

.tetris-orbit__center {
    position: absolute;
    z-index: 2;
    left: 50%;
    top: 50%;
    width: 380px;
    height: 380px;
    margin: -190px 0 0 -190px;
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    color: #1a1206;
    transition:
        opacity 0.6s,
        filter 0.6s;
}

.tetris-orbit--popped .tetris-orbit__center {
    opacity: 0.15;
}

.tetris-orbit__center--light {
    color: #f3ebdd;
}

.tetris-orbit__label {
    color: #4a3413 !important;
}

.tetris-orbit__center--light .tetris-orbit__label {
    color: #a89b85 !important;
}

.tetris-orbit__percent {
    font-size: 128px;
    margin-top: 6px;
}

.tetris-orbit__word {
    font-size: 64px;
    margin-top: 8px;
}

.tetris-orbit__line {
    font-size: 17px;
    font-weight: 600;
    margin-top: 6px;
    max-width: 280px;
}

.tetris-orbit__subline {
    font-size: 14px;
    color: #4a3413;
    margin-top: 3px;
}

.tetris-orbit__message {
    font-size: 14px;
    font-weight: 500;
}

.tetris-orbit__more {
    margin-top: 12px;
    border: none;
    background: transparent;
    padding: 4px 8px;
    border-radius: 8px;
    cursor: pointer;
    font-size: 9.5px !important;
    color: #2e1d06 !important;
}

.tetris-orbit__center--light .tetris-orbit__more {
    color: #a89b85 !important;
}

.tetris-orbit__more:focus-visible {
    box-shadow: 0 0 0 2px #ffb01f;
}

.tetris-orbit__buttons {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    margin-top: 12px;
}

.tetris-orbit__btn {
    height: 34px;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid #1a1206;
    background: #1a1206;
    color: #ffb01f !important;
    font:
        600 12px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
}

.tetris-orbit__btn--ghost {
    background: transparent;
    color: #1a1206 !important;
}

.tetris-orbit__sat {
    position: absolute;
    z-index: 3;
    width: 230px;
    box-sizing: border-box;
    padding: 16px 20px 14px;
    border-radius: 22px;
    background: rgba(22, 16, 8, 0.55);
    border: 1px solid rgba(243, 235, 221, 0.09);
    backdrop-filter: blur(16px);
    transition:
        transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1),
        border-color 0.4s,
        box-shadow 0.4s,
        background 0.4s;
}

.tetris-orbit__sat--on {
    z-index: 8;
    transform: translateY(-3px);
    background: rgba(30, 22, 10, 0.8);
    border-color: rgba(255, 176, 31, 0.5);
    box-shadow: 0 0 40px rgba(255, 176, 31, 0.18);
}

.tetris-orbit__pin {
    position: absolute;
    right: 10px;
    top: 8px;
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: #7d7262;
    cursor: pointer;
    font:
        600 13px 'Urbanist Variable',
        sans-serif;
}

.tetris-orbit__sat--on .tetris-orbit__pin {
    color: #ffb01f;
}

.tetris-orbit__pin:focus-visible {
    box-shadow: 0 0 0 2px #ffb01f;
}

.tetris-orbit__veil {
    position: absolute;
    inset: -400px -1200px;
    z-index: 5;
    background: rgba(8, 6, 3, 0.5);
    backdrop-filter: blur(5px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.6s;
}

.tetris-orbit__veil--on {
    opacity: 1;
    pointer-events: auto;
}

.tetris-orbit__threads {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 7;
    overflow: visible;
    pointer-events: none;
    filter: drop-shadow(0 0 2px rgba(255, 176, 31, 0.45));
}

.tetris-orbit__thread {
    fill: none;
    stroke: #ffb01f;
    stroke-width: 0.8;
    stroke-dasharray: 1;
    opacity: 0.55;
    animation: tetris-draw 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    transition: opacity 0.5s;
}

.tetris-orbit__thread--sel {
    stroke-width: 1.2;
    opacity: 0.75;
}

.tetris-orbit__thread--dim {
    opacity: 0.18;
}

.tetris-orbit__flow {
    fill: none;
    stroke: #ffe3a6;
    stroke-width: 0.6;
    stroke-dasharray: 1 7;
    opacity: 0.35;
    animation: tetris-flow 3s linear infinite;
}

.tetris-orbit__spark {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 7;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #ffe9c2;
    box-shadow: 0 0 8px 2px rgba(255, 176, 31, 0.8);
    offset-rotate: 0deg;
    offset-anchor: 50% 50%;
    opacity: 0;
    pointer-events: none;
    animation: tetris-spark 1.3s cubic-bezier(0.4, 0, 0.2, 1) 1 both;
}

.tetris-petal {
    position: absolute;
    z-index: 8;
    height: 38px;
    padding: 0 16px 0 12px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    gap: 9px;
    white-space: nowrap;
    font:
        600 13px 'Urbanist Variable',
        sans-serif;
    cursor: pointer;
    background: rgba(26, 19, 9, 0.8);
    color: #f3ebdd;
    border: 1px solid rgba(255, 176, 31, 0.35);
    backdrop-filter: blur(10px);
    opacity: 0;
    filter: blur(14px) brightness(0.35);
    pointer-events: none;
    transition:
        opacity 0.7s ease,
        filter 0.8s ease,
        transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1),
        background 0.3s,
        color 0.3s,
        box-shadow 0.3s;
}

.tetris-petal i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex: none;
    background: #ffb01f;
    box-shadow: 0 0 8px #ffb01f;
}

.tetris-petal--shown {
    opacity: 1;
    filter: none;
    pointer-events: auto;
}

.tetris-petal--dim {
    opacity: 0.55;
}

.tetris-petal--on {
    background: #ffb01f;
    color: #1a1206;
    border-color: #ffb01f;
}

.tetris-petal--on i {
    background: #1a1206;
}

.tetris-petal:hover,
.tetris-petal:focus-visible {
    box-shadow: 0 0 26px rgba(255, 176, 31, 0.45);
    outline: none;
}

.tetris-orbit__fireflies {
    position: absolute;
    z-index: 6;
}

/* touch screens: bigger petals */
@media (pointer: coarse) {
    .tetris-petal {
        height: 46px;
        padding: 0 20px 0 14px;
        font-size: 15px;
    }

    .tetris-orbit__pin {
        width: 36px;
        height: 36px;
    }
}

@keyframes tetris-breathe {
    0%,
    100% {
        transform: scale(1);
    }
    50% {
        transform: scale(1.015);
    }
}

@keyframes tetris-pause-breathe {
    0%,
    100% {
        transform: scale(1);
        filter: brightness(0.85);
    }
    50% {
        transform: scale(1.01);
        filter: brightness(1.05);
    }
}

@keyframes tetris-pulse {
    0%,
    100% {
        opacity: 0.55;
    }
    50% {
        opacity: 1;
    }
}

@keyframes tetris-draw {
    from {
        stroke-dashoffset: 1;
    }
    to {
        stroke-dashoffset: 0;
    }
}

@keyframes tetris-flow {
    to {
        stroke-dashoffset: -24;
    }
}

@keyframes tetris-spark {
    0% {
        offset-distance: 0%;
        opacity: 0;
    }
    10% {
        opacity: 1;
    }
    80% {
        opacity: 1;
    }
    100% {
        offset-distance: 100%;
        opacity: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .tetris-orbit__sphere,
    .tetris-orbit__arc--pulse,
    .tetris-orbit__flow,
    .tetris-orbit__thread {
        animation: none;
    }

    .tetris-orbit__spark {
        display: none;
    }

    .tetris-petal {
        transition: none;
    }
}
</style>
