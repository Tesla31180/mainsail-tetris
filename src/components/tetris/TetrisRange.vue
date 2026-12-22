<template>
    <div class="t-range">
        <span :id="labelId">{{ label }}</span>
        <input
            type="range"
            :min="min"
            :max="max"
            :step="step"
            :value="shown"
            :disabled="disabled"
            :aria-labelledby="labelId"
            :style="{ '--fill': fill }"
            @input="draft = Number($event.target.value)"
            @change="commit(Number($event.target.value))" />
        <span class="t-range__out">
            <input
                type="number"
                inputmode="decimal"
                :min="min"
                :max="max"
                :step="step"
                :value="shown"
                :disabled="disabled"
                :aria-labelledby="labelId"
                @change="commit(Number($event.target.value))" />
            {{ unit }}
        </span>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue, Watch } from 'vue-property-decorator'
import { clamp } from '@/components/tetris/stage'
import { pct } from '@/components/tetris/helpers'

/** the value sent stays shown until Klipper publishes it, at most this long */
const SETTLE = 2000
let count = 0

/** A setting: a slider and its value, which can also be typed. « change » is emitted once, on release. */
@Component
export default class TetrisRange extends Vue {
    @Prop({ type: String, required: true }) readonly label!: string
    @Prop({ type: Number, required: true }) readonly value!: number
    @Prop({ type: Number, default: 0 }) readonly min!: number
    @Prop({ type: Number, default: 100 }) readonly max!: number
    @Prop({ type: Number, default: 1 }) readonly step!: number
    @Prop({ type: String, default: '' }) readonly unit!: string
    @Prop({ type: Boolean, default: false }) readonly disabled!: boolean

    labelId = `t-range-${++count}`
    draft: number | null = null
    timer: ReturnType<typeof setTimeout> | null = null

    get shown(): number {
        return this.draft ?? this.value
    }

    get fill(): string {
        return pct(this.shown, this.min, this.max)
    }

    @Watch('value')
    onValue(): void {
        if (this.timer) this.draft = null
    }

    beforeDestroy(): void {
        if (this.timer) clearTimeout(this.timer)
    }

    commit(raw: number): void {
        if (!Number.isFinite(raw)) return

        const value = clamp(raw, this.min, this.max)
        this.draft = value
        if (this.timer) clearTimeout(this.timer)
        this.timer = setTimeout(() => {
            this.draft = null
            this.timer = null
        }, SETTLE)
        this.$emit('change', value)
    }
}
</script>
