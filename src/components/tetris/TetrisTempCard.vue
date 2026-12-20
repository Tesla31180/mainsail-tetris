<template>
    <div class="tetris-temp" :class="{ 'tetris-temp--open': expanded }">
        <div class="mono">{{ label }}</div>
        <div class="tetris-temp__values">
            <span
                class="dot tetris-temp__value"
                :style="{ color }"
                title="Double-clic pour taper une température visée"
                @dblclick="startEdit">
                {{ valueText }}
            </span>
            <input
                v-if="editing"
                ref="input"
                v-model.number="draft"
                class="tetris-temp__input"
                type="number"
                inputmode="numeric"
                min="0"
                :max="maxTemp"
                :aria-label="`Température visée ${label.toLowerCase()}, en °C`"
                @keydown.enter.prevent="commitEdit"
                @keydown.esc.prevent="editing = false"
                @blur="commitEdit" />
            <button
                v-else
                class="mono tetris-temp__target"
                :title="`Taper une température visée pour ${label.toLowerCase()}`"
                @click="startEdit">
                → {{ shownTarget }}°
            </button>
        </div>
        <div
            ref="track"
            class="tetris-temp__track"
            role="slider"
            tabindex="0"
            :aria-label="`Température visée ${label.toLowerCase()}`"
            aria-valuemin="0"
            :aria-valuemax="maxTemp"
            :aria-valuenow="shownTarget"
            :aria-valuetext="`${shownTarget} °C`"
            @pointerdown.stop="grab"
            @pointermove="move"
            @pointerup="release"
            @pointercancel="cancelDrag"
            @click.stop
            @keydown="onKey">
            <span class="tetris-temp__rail" :style="{ background: gradient }" />
            <span class="tetris-temp__mark" :style="{ left: position }" />
            <span class="tetris-temp__thumb" :style="{ left: thumbPosition }" />
        </div>
        <div class="mono tetris-temp__sub">{{ sub }}</div>
        <svg
            v-if="expanded && spark.path"
            class="tetris-temp__spark"
            viewBox="0 0 200 40"
            preserveAspectRatio="none"
            role="img"
            :aria-label="`${label} : courbe des dix dernières minutes`">
            <path v-if="spark.target" :d="spark.target" class="tetris-temp__spark-target" />
            <path :d="spark.path" class="tetris-temp__spark-line" />
        </svg>
        <div v-if="expanded && spark.path" class="mono tetris-temp__spark-label">10 dernières minutes</div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { HEAT_GRADIENT, heat, pct } from '@/components/tetris/helpers'
import { PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'

/** Temperature tolerance (°C) under which a heater is considered stable */
const STABLE_TOLERANCE = 2
const ROOM_TEMPERATURE = 20
const KEY_STEP = 5
const KEY_SEND_DELAY = 700
const SPARK_MINUTES = 10

/**
 * Temperature card around the sphere (nozzle, bed): the target is set by sliding on the bar,
 * with the arrow keys, or by double-clicking the value to type it. On hover it shows its last 10 minutes.
 */
/** same as the « Annuler » luciole */
const UNDO_WINDOW = 5000

@Component
export default class TetrisTempCard extends Mixins(TetrisMixin) {
    @Prop({ type: String, required: true }) readonly label!: string

    undoFrom: number | null = null
    undoTimer: ReturnType<typeof setTimeout> | null = null
    /** Klipper heater: extruder, heater_bed */
    @Prop({ type: String, required: true }) readonly heater!: string
    @Prop({ type: Number, default: 0 }) readonly temperature!: number
    @Prop({ type: Number, default: 0 }) readonly target!: number
    @Prop({ type: Number, required: true }) readonly maxTemp!: number
    /** the card is hovered or its petals are open: the small curve is shown */
    @Prop({ type: Boolean, default: false }) readonly expanded!: boolean

    @Ref('track') readonly track!: HTMLElement
    @Ref('input') readonly input!: HTMLInputElement

    gradient = HEAT_GRADIENT
    dragValue: number | null = null
    pendingValue: number | null = null
    keyTimer: ReturnType<typeof setTimeout> | null = null
    editing = false
    draft: number | null = null

    get shownTarget(): number {
        return Math.round(this.dragValue ?? this.pendingValue ?? this.target)
    }

    get valueText(): string {
        return `${Math.round(this.temperature)}°`
    }

    get color(): string {
        return heat((this.temperature - ROOM_TEMPERATURE) / (this.maxTemp - ROOM_TEMPERATURE))
    }

    get position(): string {
        return pct(this.temperature, 0, this.maxTemp)
    }

    get thumbPosition(): string {
        return pct(this.shownTarget, 0, this.maxTemp)
    }

    get sub(): string {
        const target = this.shownTarget
        if (target <= 0) return 'éteint · glisser pour chauffer'
        if (target > this.temperature + STABLE_TOLERANCE) return 'chauffe · glisser pour régler'
        if (target < this.temperature - STABLE_TOLERANCE) return 'refroidit · glisser pour régler'

        return 'stable · glisser pour régler'
    }

    get spark(): { path: string; target: string } {
        const source: PrinterTempHistoryStateSourceEntry[] = this.$store.state.printer.tempHistory?.source ?? []
        const since = Date.now() - SPARK_MINUTES * 60 * 1000
        const entries = source.filter((entry) => entry.date.getTime() >= since)
        const values = entries.map((entry) => entry[`${this.heater}-temperature`])
        const targets = entries.map((entry) => entry[`${this.heater}-target`])
        if (entries.length < 2) return { path: '', target: '' }

        const numbers = [...values, ...targets].filter((v): v is number => typeof v === 'number')
        const lo = Math.min(...numbers) - 2
        const hi = Math.max(...numbers) + 2
        const line = (series: unknown[]) =>
            series
                .map((v, i) => {
                    if (typeof v !== 'number') return null
                    const x = (i / (series.length - 1)) * 200
                    const y = 38 - ((v - lo) / (hi - lo || 1)) * 36
                    return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
                })
                .filter(Boolean)
                .join(' ')

        const hasTarget = targets.some((v) => typeof v === 'number' && v > 0)
        return { path: line(values), target: hasTarget ? line(targets) : '' }
    }

    beforeDestroy(): void {
        if (this.keyTimer) clearTimeout(this.keyTimer)
        if (this.undoTimer) clearTimeout(this.undoTimer)
    }

    valueAt(clientX: number): number {
        const rect = this.track.getBoundingClientRect()
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
        return Math.round((ratio * this.maxTemp) / KEY_STEP) * KEY_STEP
    }

    grab(event: PointerEvent): void {
        if (!this.klipperReadyForGui) return

        this.track.setPointerCapture?.(event.pointerId)
        this.dragValue = this.valueAt(event.clientX)
    }

    move(event: PointerEvent): void {
        if (this.dragValue === null) return
        this.dragValue = this.valueAt(event.clientX)
    }

    release(): void {
        if (this.dragValue === null) return

        const value = this.dragValue
        this.dragValue = null
        this.setTarget(value)
    }

    cancelDrag(): void {
        this.dragValue = null
    }

    onKey(event: KeyboardEvent): void {
        const steps: Record<string, number> = {
            ArrowRight: KEY_STEP,
            ArrowUp: KEY_STEP,
            ArrowLeft: -KEY_STEP,
            ArrowDown: -KEY_STEP,
        }
        const step = steps[event.key]
        if (step === undefined) return

        event.preventDefault()
        this.pendingValue = Math.max(0, Math.min(this.maxTemp, this.shownTarget + step))
        if (this.keyTimer) clearTimeout(this.keyTimer)
        this.keyTimer = setTimeout(() => {
            const value = this.pendingValue
            this.pendingValue = null
            if (value !== null) this.setTarget(value)
        }, KEY_SEND_DELAY)
    }

    startEdit(): void {
        this.draft = Math.round(this.target)
        this.editing = true
        this.$nextTick(() => {
            this.input?.focus()
            this.input?.select()
        })
    }

    commitEdit(): void {
        if (!this.editing) return

        this.editing = false
        const value = Number(this.draft)
        if (Number.isFinite(value) && value >= 0 && Math.round(value) !== Math.round(this.target)) {
            this.setTarget(Math.min(this.maxTemp, Math.round(value)))
        }
    }

    setTarget(value: number): void {
        // successive changes within the undo window go back to the value before the first one
        if (this.undoFrom === null) this.undoFrom = Math.round(this.target)
        if (this.undoTimer) clearTimeout(this.undoTimer)
        this.undoTimer = setTimeout(() => (this.undoFrom = null), UNDO_WINDOW)
        const previous = this.undoFrom
        this.sendGcode(`SET_HEATER_TEMPERATURE HEATER=${this.heater} TARGET=${Math.round(value)}`)
        // done at once, undoable a few seconds (planche 11 · F, idée 1)
        this.$root.$emit('tetris-undo', {
            text: `${this.label} → ${Math.round(value)} °C`,
            undo: `SET_HEATER_TEMPERATURE HEATER=${this.heater} TARGET=${previous}`,
        })
    }
}
</script>

<style scoped>
.tetris-temp__values {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-top: 8px;
}

.tetris-temp__value {
    font-size: 50px;
    transition: color 1s;
    cursor: text;
    user-select: none;
}

.tetris-temp__target {
    border: none;
    background: transparent;
    padding: 2px 4px;
    border-radius: 6px;
    color: #d8cdb9 !important;
    cursor: pointer;
}

.tetris-temp__target:hover,
.tetris-temp__target:focus-visible {
    color: #ffb01f !important;
}

.tetris-temp__input {
    width: 70px;
    height: 30px;
    border-radius: 8px;
    border: 1px solid #ffb01f;
    background: rgba(255, 176, 31, 0.08);
    color: #f3ebdd;
    font:
        500 14px 'JetBrains Mono Variable',
        monospace;
    padding: 0 8px;
    outline: none;
    appearance: textfield;
    -moz-appearance: textfield;
}

.tetris-temp__input:focus-visible {
    outline: none !important;
    box-shadow: 0 0 0 3px rgba(255, 176, 31, 0.18);
}

.tetris-temp__input::-webkit-inner-spin-button,
.tetris-temp__input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

.tetris-temp__track {
    position: relative;
    height: 26px;
    margin-top: 4px;
    cursor: ew-resize;
    touch-action: none;
    outline: none;
}

.tetris-temp__track:focus-visible {
    box-shadow: 0 0 0 2px rgba(255, 176, 31, 0.55);
    border-radius: 8px;
}

.tetris-temp__rail {
    position: absolute;
    left: 0;
    right: 0;
    top: 11px;
    height: 5px;
    border-radius: 5px;
    opacity: 0.9;
}

.tetris-temp__mark {
    position: absolute;
    top: 7px;
    width: 2px;
    height: 13px;
    margin-left: -1px;
    border-radius: 2px;
    background: #f3ebdd;
    opacity: 0.6;
    transition: left 0.6s;
}

.tetris-temp__thumb {
    position: absolute;
    top: 4px;
    width: 18px;
    height: 18px;
    margin-left: -9px;
    border-radius: 50%;
    background: #ffe3a6;
    box-shadow:
        0 0 0 4px rgba(255, 176, 31, 0.25),
        0 0 16px rgba(255, 176, 31, 0.7);
    pointer-events: none;
}

.tetris-temp__sub {
    margin-top: 4px;
    font-size: 10px !important;
}

.tetris-temp__spark {
    display: block;
    width: 100%;
    height: 40px;
    margin-top: 10px;
    animation: tetris-temp-in 0.4s ease both;
}

.tetris-temp__spark-line {
    fill: none;
    stroke: #ffb01f;
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
}

.tetris-temp__spark-target {
    fill: none;
    stroke: rgba(243, 235, 221, 0.3);
    stroke-width: 1;
    stroke-dasharray: 3 4;
    vector-effect: non-scaling-stroke;
}

.tetris-temp__spark-label {
    font-size: 9px !important;
    margin-top: 2px;
}

@keyframes tetris-temp-in {
    from {
        opacity: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .tetris-temp__spark {
        animation: none;
    }
}
</style>
