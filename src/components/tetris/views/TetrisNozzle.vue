<template>
    <div class="t-col">
        <tetris-range label="Buse" :value="target" :max="max" :step="5" unit="°C" @change="heat" />
        <p class="note">Mesurée : {{ Math.round(temperature) }} °C.</p>
        <tetris-preheat />
        <div class="t-row">
            <button
                v-if="hasCommand('CLEAN_NOZZLE')"
                class="act"
                :disabled="isGuarded('CLEAN_NOZZLE')"
                @click="sendGcode('CLEAN_NOZZLE')">
                Nettoyer la buse
            </button>
            <button class="act" :disabled="printerIsPrinting || target === 0" @click="heat(0)">Éteindre la buse</button>
            <button class="act" :disabled="printerIsPrinting" @click="coolDown">Tout éteindre</button>
        </div>
        <p v-if="printerIsPrinting" class="note">Les boutons grisés attendent la fin de l’impression.</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisPreheat from '@/components/tetris/TetrisPreheat.vue'
import TetrisRange from '@/components/tetris/TetrisRange.vue'

/** Matière › Buse */
@Component({ components: { TetrisPreheat, TetrisRange } })
export default class TetrisNozzle extends Mixins(TetrisMixin) {
    get temperature(): number {
        return this.$store.state.printer.extruder?.temperature ?? 0
    }

    get target(): number {
        return Math.round(this.$store.state.printer.extruder?.target ?? 0)
    }

    get max(): number {
        return this.$store.state.printer.configfile?.settings?.extruder?.max_temp ?? 280
    }

    heat(value: number): void {
        const command = (target: number) => `SET_HEATER_TEMPERATURE HEATER=extruder TARGET=${target}`
        const before = this.target
        this.sendGcode(command(value))
        this.say(value > 0 ? `Buse : ${value} °C.` : 'Buse éteinte.', command(before))
    }

    coolDown(): void {
        this.sendGcode(this.$store.getters['gui/presets/getCooldownGcode'] || 'TURN_OFF_HEATERS')
        this.say('Buse et plateau éteints.')
    }
}
</script>
