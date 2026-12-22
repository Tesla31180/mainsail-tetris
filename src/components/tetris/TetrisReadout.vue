<template>
    <div class="t-readout" :style="{ width: `${width}px` }">
        <button class="t-readout__open" :title="`Ouvrir ${page}`" @click="$emit('open')">
            <span>{{ label }}</span>
            <span class="dot t-readout__value">
                {{ draft === null ? value : draft }}
                <span class="t-unit">{{ unit }}</span>
            </span>
        </button>
        <input
            type="range"
            :min="min"
            :max="max"
            :step="step"
            :value="draft === null ? setting : draft"
            :disabled="disabled"
            :aria-label="`Régler ${label.toLowerCase()}`"
            :style="{ '--fill': fill }"
            @input="draft = Number($event.target.value)"
            @change="commit(Number($event.target.value))" />
        <span class="soft t-readout__sub">{{ sub }}</span>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue, Watch } from 'vue-property-decorator'
import { pct } from '@/components/tetris/helpers'

const SETTLE = 2000

/** One of the four figures always on screen: what is measured, the slider for what is wanted */
@Component
export default class TetrisReadout extends Vue {
    @Prop({ type: String, required: true }) readonly label!: string
    /** measured value */
    @Prop({ type: Number, required: true }) readonly value!: number
    /** wanted value, on the slider */
    @Prop({ type: Number, required: true }) readonly setting!: number
    @Prop({ type: String, required: true }) readonly unit!: string
    @Prop({ type: String, default: '' }) readonly sub!: string
    @Prop({ type: String, required: true }) readonly page!: string
    @Prop({ type: Number, default: 0 }) readonly min!: number
    @Prop({ type: Number, required: true }) readonly max!: number
    @Prop({ type: Number, default: 1 }) readonly step!: number
    @Prop({ type: Number, required: true }) readonly width!: number
    @Prop({ type: Boolean, default: false }) readonly disabled!: boolean

    draft: number | null = null
    timer: ReturnType<typeof setTimeout> | null = null

    get fill(): string {
        return pct(this.draft ?? this.setting, this.min, this.max)
    }

    @Watch('setting')
    onSetting(): void {
        if (this.timer) this.draft = null
    }

    beforeDestroy(): void {
        if (this.timer) clearTimeout(this.timer)
    }

    commit(value: number): void {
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
