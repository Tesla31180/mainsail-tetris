<template>
    <div>
        <div class="mono">{{ label }}</div>
        <div class="dot tetris-temp__value" :style="{ color }">{{ valueText }}</div>
        <div class="tetris-temp__track" :style="{ background: gradient }">
            <span class="tetris-temp__mark" :style="{ left: position }" />
            <span v-if="target > 0" class="tetris-temp__target" :style="{ left: targetPosition }" />
        </div>
        <div class="mono tetris-temp__sub">{{ sub }}</div>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { HEAT_GRADIENT, heat, pct } from '@/components/tetris/helpers'

/** Temperature tolerance (°C) under which a heater is considered stable */
const STABLE_TOLERANCE = 2
const ROOM_TEMPERATURE = 20

/** Temperature card around the sphere (nozzle, bed) */
@Component
export default class TetrisTempCard extends Vue {
    @Prop({ type: String, required: true }) readonly label!: string
    @Prop({ type: Number, default: 0 }) readonly temperature!: number
    @Prop({ type: Number, default: 0 }) readonly target!: number
    @Prop({ type: Number, required: true }) readonly maxTemp!: number

    gradient = HEAT_GRADIENT

    get valueText(): string {
        return `${Math.round(this.temperature)}°`
    }

    get color(): string {
        return heat((this.temperature - ROOM_TEMPERATURE) / (this.maxTemp - ROOM_TEMPERATURE))
    }

    get position(): string {
        return pct(this.temperature, 0, this.maxTemp)
    }

    get targetPosition(): string {
        return pct(this.target, 0, this.maxTemp)
    }

    get sub(): string {
        if (this.target <= 0) return 'éteint'

        const base = `visée ${Math.round(this.target)} °C`
        if (this.target > this.temperature + STABLE_TOLERANCE) return `${base} · chauffe`
        if (this.target < this.temperature - STABLE_TOLERANCE) return `${base} · refroidit`

        return `${base} · stable`
    }
}
</script>

<style scoped>
.tetris-temp__value {
    font-size: 50px;
    margin-top: 8px;
    transition: color 1s;
}

.tetris-temp__track {
    position: relative;
    height: 5px;
    border-radius: 5px;
    margin-top: 10px;
}

.tetris-temp__mark {
    position: absolute;
    top: -4px;
    width: 3px;
    height: 13px;
    margin-left: -1px;
    border-radius: 2px;
    background: #f0eee3;
    transition: left 0.6s;
}

.tetris-temp__target {
    position: absolute;
    top: -6px;
    width: 0;
    height: 0;
    margin-left: -4px;
    border-left: 4px solid transparent;
    border-right: 4px solid transparent;
    border-top: 5px solid #f0eee3;
    opacity: 0.6;
}

.tetris-temp__sub {
    margin-top: 8px;
}
</style>
