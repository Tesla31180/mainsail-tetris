<template>
    <div class="card tetris-slider">
        <div class="tetris-slider__head">
            <span class="tetris-slider__titles">
                <span class="tetris-slider__label">{{ label }}</span>
                <span class="mono tetris-slider__sub">{{ subText }}</span>
            </span>
            <span class="dot tetris-slider__value" :style="{ color: valueColor }">{{ valueText }}</span>
        </div>
        <div class="tetris-slider__row">
            <button
                v-if="!readonly"
                class="step"
                :disabled="disabled"
                :aria-label="`${label} moins ${fine}${unit}`"
                @click="nudge(-fine)">
                −
            </button>
            <div
                ref="track"
                class="tetris-slider__track"
                :class="{ 'tetris-slider__track--edit': !readonly && !disabled }"
                role="slider"
                :aria-label="label"
                :aria-valuemin="min"
                :aria-valuemax="max"
                :aria-valuenow="shownValue"
                :aria-readonly="readonly"
                :tabindex="readonly || disabled ? -1 : 0"
                @pointerdown="onPointerDown"
                @keydown="onKeydown">
                <span class="tetris-slider__rail" :style="railStyle" />
                <span v-if="kind !== 'temp'" class="tetris-slider__fill" :style="{ width: thumbLeft }" />
                <span v-if="kind === 'temp'" class="tetris-slider__mark" :style="{ left: actualLeft }" />
                <span v-if="!readonly" class="tetris-slider__thumb" :style="{ left: thumbLeft }" />
            </div>
            <button
                v-if="!readonly"
                class="step"
                :disabled="disabled"
                :aria-label="`${label} plus ${fine}${unit}`"
                @click="nudge(fine)">
                +
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Ref, Vue } from 'vue-property-decorator'
import { HEAT_GRADIENT, heat, OFF_WHITE, pct } from '@/components/tetris/helpers'

const STABLE_TOLERANCE = 2

/**
 * Slider of Tetris: drag the track, or fine-tune with − / +.
 * The new value is emitted once (on release), so only one G-code command is sent per change.
 */
@Component
export default class TetrisSlider extends Vue {
    @Prop({ type: String, required: true }) readonly label!: string
    @Prop({ type: String, default: '' }) readonly sub!: string
    @Prop({ type: Number, required: true }) readonly value!: number
    @Prop({ type: Number, default: 0 }) readonly min!: number
    @Prop({ type: Number, default: 100 }) readonly max!: number
    @Prop({ type: Number, default: 1 }) readonly fine!: number
    @Prop({ type: String, default: '' }) readonly unit!: string
    /** 'temp': the thumb is the target, the white mark is the measured temperature */
    @Prop({ type: String, default: 'value' }) readonly kind!: 'value' | 'temp'
    @Prop({ type: Number, default: 0 }) readonly actual!: number
    @Prop({ type: Number, default: 20 }) readonly colorLow!: number
    @Prop({ type: Number, default: 280 }) readonly colorHigh!: number
    @Prop({ type: Boolean, default: false }) readonly readonly!: boolean
    @Prop({ type: Boolean, default: false }) readonly disabled!: boolean

    @Ref('track') readonly track!: HTMLDivElement

    dragValue: number | null = null

    get shownValue(): number {
        return this.dragValue ?? this.value
    }

    get thumbLeft(): string {
        return pct(this.shownValue, this.min, this.max)
    }

    get actualLeft(): string {
        return pct(this.actual, this.min, this.max)
    }

    get railStyle(): Record<string, string> {
        if (this.kind === 'temp') return { background: HEAT_GRADIENT, opacity: this.readonly ? '.6' : '1' }

        return { background: 'rgba(243, 235, 221,.12)' }
    }

    get valueText(): string {
        if (this.kind === 'temp') return `${Math.round(this.actual)}°`

        return `${Math.round(this.shownValue)}${this.unit}`
    }

    get valueColor(): string {
        if (this.kind !== 'temp') return OFF_WHITE

        return heat((this.actual - this.colorLow) / (this.colorHigh - this.colorLow))
    }

    get subText(): string {
        if (this.kind !== 'temp' || this.readonly) return this.sub

        const target = Math.round(this.shownValue)
        if (target <= 0) return 'éteint'

        let trend = 'stable'
        if (target > this.actual + STABLE_TOLERANCE) trend = 'chauffe'
        else if (target < this.actual - STABLE_TOLERANCE) trend = 'refroidit'

        return `visée ${target} °C · ${trend}`
    }

    beforeDestroy(): void {
        this.stopDrag()
    }

    clamp(value: number): number {
        return Math.max(this.min, Math.min(this.max, Math.round(value)))
    }

    valueAt(clientX: number): number {
        const rect = this.track.getBoundingClientRect()
        const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0

        return this.clamp(this.min + ratio * (this.max - this.min))
    }

    onPointerDown(event: PointerEvent): void {
        if (this.readonly || this.disabled) return

        event.preventDefault()
        this.dragValue = this.valueAt(event.clientX)
        window.addEventListener('pointermove', this.onPointerMove)
        window.addEventListener('pointerup', this.onPointerUp)
    }

    onPointerMove(event: PointerEvent): void {
        this.dragValue = this.valueAt(event.clientX)
    }

    onPointerUp(): void {
        const value = this.dragValue
        this.stopDrag()
        if (value !== null && value !== Math.round(this.value)) this.$emit('change', value)
    }

    stopDrag(): void {
        window.removeEventListener('pointermove', this.onPointerMove)
        window.removeEventListener('pointerup', this.onPointerUp)
        this.dragValue = null
    }

    onKeydown(event: KeyboardEvent): void {
        if (this.readonly || this.disabled) return
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') this.nudge(-this.fine)
        else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') this.nudge(this.fine)
        else return

        event.preventDefault()
    }

    nudge(delta: number): void {
        const value = this.clamp(Math.round(this.value) + delta)
        if (value !== Math.round(this.value)) this.$emit('change', value)
    }
}
</script>

<style scoped>
.tetris-slider {
    padding: 12px 14px;
    background: rgba(243, 235, 221, 0.04);
    border-color: rgba(243, 235, 221, 0.06);
}

.tetris-slider__head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 10px;
}

.tetris-slider__titles {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.tetris-slider__label {
    font-weight: 600;
    font-size: 15px;
}

.tetris-slider__sub {
    font-size: 10px;
}

.tetris-slider__value {
    font-size: 30px;
    transition: color 0.6s;
}

.tetris-slider__row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 8px;
}

.tetris-slider__track {
    position: relative;
    flex: 1;
    height: 28px;
    touch-action: none;
    outline: none;
}

.tetris-slider__track--edit {
    cursor: pointer;
}

.tetris-slider__rail,
.tetris-slider__fill {
    position: absolute;
    left: 0;
    top: 11px;
    height: 6px;
    border-radius: 6px;
}

.tetris-slider__rail {
    right: 0;
}

.tetris-slider__fill {
    background: #ffb01f;
}

.tetris-slider__mark {
    position: absolute;
    top: 5px;
    width: 2px;
    height: 18px;
    margin-left: -1px;
    border-radius: 1px;
    background: #f3ebdd;
    opacity: 0.75;
    transition: left 0.6s;
}

.tetris-slider__thumb {
    position: absolute;
    top: 5px;
    width: 18px;
    height: 18px;
    margin-left: -9px;
    border-radius: 50%;
    background: #f3ebdd;
    border: 3px solid #1a1206;
    box-shadow: 0 0 0 2px #ffb01f;
    pointer-events: none;
}

.tetris-slider__track:focus-visible .tetris-slider__thumb {
    box-shadow:
        0 0 0 2px #ffb01f,
        0 0 0 6px rgba(255, 176, 31, 0.3);
}
</style>
