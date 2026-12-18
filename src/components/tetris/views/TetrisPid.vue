<template>
    <div class="tetris-pid">
        <div class="mono">Température de calibration</div>
        <div class="t-row tetris-pid__chips" role="group" aria-label="Températures habituelles">
            <button
                v-for="preset in presets"
                :key="preset.temp"
                :class="{ chip: true, 'chip--on': target === preset.temp }"
                :aria-pressed="String(target === preset.temp)"
                @click="choose(preset.temp)">
                {{ preset.temp }} °C · {{ preset.label }}
            </button>
        </div>
        <label class="tetris-pid__free">
            <span class="mono">Autre</span>
            <input
                v-model.number="target"
                class="tetris-pid__input"
                type="number"
                inputmode="numeric"
                :min="minTemp"
                :max="maxTemp"
                step="5"
                aria-label="Température de calibration en °C"
                @input="armed = false" />
            <span class="mono">°C (max {{ maxTemp }})</span>
        </label>
        <div class="grid-actions">
            <button
                :class="{ act: true, 'act--primary': !armed, 'act--confirm': armed }"
                :disabled="!available || locked || !valid"
                :title="command"
                @click="run">
                {{ armed ? 'Confirmer ?' : `Calibrer à ${target} °C` }}
                <span class="mono">{{ armed ? 'cliquer encore' : 'PID_CALIBRATE' }}</span>
            </button>
        </div>
        <p class="note tetris-pid__note">{{ note }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'

const CONFIRM_TIMEOUT = 4000
const MIN_TEMP = 40

interface PidPreset {
    temp: number
    label: string
}

const PRESETS: Record<string, PidPreset[]> = {
    extruder: [
        { temp: 215, label: 'PLA' },
        { temp: 240, label: 'PETG' },
    ],
    heater_bed: [
        { temp: 60, label: 'PLA' },
        { temp: 80, label: 'PETG' },
    ],
}

/** Buse / Plateau › Calibrer PID: usual temperatures or a free one, second click to confirm, never during a print */
@Component
export default class TetrisPid extends Mixins(TetrisMixin) {
    /** 'extruder' or 'heater_bed' */
    @Prop({ type: String, default: 'extruder' }) declare readonly heater: string

    target = 0
    armed = false
    armTimer: ReturnType<typeof setTimeout> | null = null

    get presets(): PidPreset[] {
        return PRESETS[this.heater] ?? PRESETS.extruder
    }

    get maxTemp(): number {
        const max = this.$store.state.printer.configfile?.settings?.[this.heater]?.max_temp
        return typeof max === 'number' ? max : this.heater === 'heater_bed' ? 120 : 300
    }

    get minTemp(): number {
        return MIN_TEMP
    }

    get valid(): boolean {
        return Number.isFinite(this.target) && this.target >= MIN_TEMP && this.target <= this.maxTemp - 5
    }

    get command(): string {
        return `PID_CALIBRATE HEATER=${this.heater} TARGET=${Math.round(this.target)}`
    }

    get available(): boolean {
        return this.hasCommand(this.command)
    }

    get locked(): boolean {
        return this.isGuarded(this.command)
    }

    get note(): string {
        if (this.locked) return 'Refusé pendant l’impression.'
        if (!this.valid) return `Entre ${MIN_TEMP} et ${this.maxTemp - 5} °C (5 °C sous le maximum de la config).`

        return 'Une fois terminé, « Enregistrer la config » en haut à droite garde les nouvelles valeurs.'
    }

    @Watch('heater', { immediate: true })
    onHeater(): void {
        this.target = this.presets[0].temp
    }

    choose(temp: number): void {
        this.target = temp
        this.armed = false
    }

    run(): void {
        if (!this.armed) {
            this.armed = true
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = false), CONFIRM_TIMEOUT)
            return
        }

        this.armed = false
        this.sendGcode(this.command)
    }

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }
}
</script>

<style scoped>
.tetris-pid__chips {
    gap: 6px;
    flex-wrap: wrap;
    margin: 8px 0 12px;
}

.tetris-pid__free {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 14px;
}

.tetris-pid__input {
    width: 80px;
    height: 32px;
    border-radius: 8px;
    border: 1px solid rgba(255, 176, 31, 0.45);
    background: rgba(255, 176, 31, 0.06);
    color: #f3ebdd;
    font:
        500 14px 'JetBrains Mono Variable',
        monospace;
    padding: 0 8px;
    appearance: textfield;
    -moz-appearance: textfield;
}

.tetris-pid__input:focus-visible {
    outline: none !important;
    border-color: #ffb01f;
    box-shadow: 0 0 0 3px rgba(255, 176, 31, 0.18);
}

.tetris-pid__input::-webkit-inner-spin-button,
.tetris-pid__input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

.tetris-pid__note {
    margin: 12px 0 0;
}
</style>
