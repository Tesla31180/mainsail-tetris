<template>
    <div class="tetris-ext">
        <div class="mono">Longueur</div>
        <div class="t-row tetris-ext__chips" role="group" aria-label="Longueur">
            <button
                v-for="option in lengths"
                :key="option"
                :class="{ chip: true, 'chip--on': length === option }"
                :aria-pressed="String(length === option)"
                @click="length = option">
                {{ option }} mm
            </button>
        </div>
        <div class="mono">Vitesse</div>
        <div class="t-row tetris-ext__chips" role="group" aria-label="Vitesse">
            <button
                v-for="option in speeds"
                :key="option"
                :class="{ chip: true, 'chip--on': speed === option }"
                :aria-pressed="String(speed === option)"
                @click="speed = option">
                {{ option }} mm/s
            </button>
        </div>
        <div class="grid-actions">
            <button class="act act--primary" :disabled="locked" @click="move(1)">
                Extruder
                <span class="mono">+{{ length }} mm</span>
            </button>
            <button class="act" :disabled="locked" @click="move(-1)">
                Rétracter
                <span class="mono">−{{ length }} mm</span>
            </button>
        </div>
        <p class="note tetris-ext__note">{{ note }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'

const DEFAULT_MIN_EXTRUDE_TEMP = 170

/** Tête › Extrudeur: push or pull the filament of the active tool (hot nozzle only, not during a print) */
@Component
export default class TetrisExtrude extends Mixins(TetrisMixin) {
    lengths = [5, 10, 25, 50]
    speeds = [2, 5, 10]
    length = 10
    speed = 5

    get temperature(): number {
        return this.$store.state.printer.extruder?.temperature ?? 0
    }

    get minTemp(): number {
        return this.$store.state.printer.configfile?.settings?.extruder?.min_extrude_temp ?? DEFAULT_MIN_EXTRUDE_TEMP
    }

    get tooCold(): boolean {
        return this.temperature < this.minTemp
    }

    get locked(): boolean {
        return !this.klipperReadyForGui || this.printerIsPrinting || this.tooCold
    }

    get note(): string {
        if (this.printerIsPrinting) return 'Bloqué pendant l’impression.'
        if (this.tooCold)
            return `Buse trop froide : ${Math.round(this.temperature)} °C, il faut ${this.minTemp} °C au moins.`

        const tool = this.servoTool ? `outil actif ${this.servoTool} · ` : ''
        return `${tool}buse à ${Math.round(this.temperature)} °C`
    }

    move(direction: number): void {
        if (this.locked) return

        this.sendGcode(`M83\nG1 E${direction * this.length} F${this.speed * 60}`)
    }
}
</script>

<style scoped>
.tetris-ext__chips {
    margin: 8px 0 14px;
}

.tetris-ext__note {
    margin-top: 10px;
}
</style>
