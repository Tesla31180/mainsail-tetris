<template>
    <div>
        <div class="tetris-print__top">
            <button class="act act--primary" :disabled="!printerIsPrinting" @click="togglePause">
                {{ isPaused ? 'Reprendre' : 'Pause' }}
                <span class="mono">{{ isPaused ? 'RESUME' : 'PAUSE' }}</span>
            </button>
            <button
                :class="{ act: true, 'act--confirm': cancelArmed }"
                :disabled="!printerIsPrinting"
                @click="cancelPrint">
                {{ cancelArmed ? 'Confirmer ?' : "Annuler l'impression" }}
                <span class="mono">{{ cancelArmed ? 'cliquer encore' : 'CANCEL_PRINT' }}</span>
            </button>
        </div>
        <div class="tetris-print__rows">
            <tetris-slider
                label="Vitesse"
                sub="M220 · facteur de vitesse"
                unit=" %"
                :value="speed"
                :min="10"
                :max="200"
                :fine="5"
                @change="setSpeed" />
            <tetris-slider
                label="Débit"
                sub="M221 · facteur d’extrusion"
                unit=" %"
                :value="flow"
                :min="80"
                :max="120"
                :fine="1"
                @change="setFlow" />
            <tetris-slider
                v-if="hasFan"
                label="Ventilateur pièce"
                sub="M106 · refroidissement"
                unit=" %"
                :value="fan"
                :min="0"
                :max="100"
                :fine="5"
                @change="setFan" />
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisSlider from '@/components/tetris/TetrisSlider.vue'

const CONFIRM_TIMEOUT = 4000
const FAN_PWM_MAX = 255

/** Impression › Contrôles: pause / cancel, speed, flow and part fan */
@Component({
    components: { TetrisSlider },
})
export default class TetrisPrintControls extends Mixins(TetrisMixin) {
    cancelArmed = false
    cancelTimer: ReturnType<typeof setTimeout> | null = null

    get speed(): number {
        return Math.round((this.$store.state.printer.gcode_move?.speed_factor ?? 1) * 100)
    }

    get flow(): number {
        return Math.round((this.$store.state.printer.gcode_move?.extrude_factor ?? 1) * 100)
    }

    get hasFan(): boolean {
        return this.$store.state.printer.fan !== undefined
    }

    get fan(): number {
        return Math.round((this.$store.state.printer.fan?.speed ?? 0) * 100)
    }

    beforeDestroy(): void {
        if (this.cancelTimer) clearTimeout(this.cancelTimer)
    }

    togglePause(): void {
        this.sendGcode(this.isPaused ? 'RESUME' : 'PAUSE')
    }

    cancelPrint(): void {
        if (!this.cancelArmed) {
            this.cancelArmed = true
            this.cancelTimer = setTimeout(() => (this.cancelArmed = false), CONFIRM_TIMEOUT)
            return
        }

        this.cancelArmed = false
        this.sendGcode('CANCEL_PRINT')
    }

    setSpeed(value: number): void {
        this.sendGcode(`M220 S${value}`)
    }

    setFlow(value: number): void {
        this.sendGcode(`M221 S${value}`)
    }

    setFan(value: number): void {
        this.sendGcode(`M106 S${Math.round((value / 100) * FAN_PWM_MAX)}`)
    }
}
</script>

<style scoped>
.tetris-print__top {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 12px;
}

.tetris-print__rows {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
</style>
