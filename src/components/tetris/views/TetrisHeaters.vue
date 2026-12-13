<template>
    <div class="tetris-heaters">
        <tetris-slider
            v-for="heater in heaters"
            :key="heater.key"
            :label="heater.label"
            kind="temp"
            unit=" °C"
            :value="heater.target"
            :actual="heater.temperature"
            :min="0"
            :max="heater.max"
            :fine="5"
            :color-high="heater.max"
            @change="setTarget(heater.key, $event)" />
        <div v-if="sensors.length" class="tetris-heaters__sensors">
            <tetris-slider
                v-for="sensor in sensors"
                :key="sensor.key"
                :label="sensor.label"
                sub="lecture seule"
                kind="temp"
                readonly
                :value="sensor.temperature"
                :actual="sensor.temperature"
                :min="20"
                :max="80" />
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisSlider from '@/components/tetris/TetrisSlider.vue'
import { humanize } from '@/components/tetris/helpers'

const DEFAULT_MAX_TEMP = 280

interface HeaterRow {
    key: string
    label: string
    temperature: number
    target: number
    max: number
}

/** Chauffe › Températures: nozzle and bed targets, the boards' temperatures read only */
@Component({
    components: { TetrisSlider },
})
export default class TetrisHeaters extends Mixins(TetrisMixin) {
    get heaters(): HeaterRow[] {
        const heaters: string[] = this.$store.state.printer.heaters?.available_heaters ?? []
        const settings = (this.$store.state.printer.configfile?.settings ?? {}) as Record<string, { max_temp?: number }>
        const order = (key: string): number => (key === 'extruder' ? 0 : key === 'heater_bed' ? 1 : 2)

        return [...heaters]
            .sort((a, b) => order(a) - order(b))
            .map((key) => {
                const object = this.printerObject(key)
                return {
                    key,
                    label: this.heaterLabel(key),
                    temperature: typeof object.temperature === 'number' ? object.temperature : 0,
                    target: typeof object.target === 'number' ? object.target : 0,
                    max: Math.round(settings[key.toLowerCase()]?.max_temp ?? DEFAULT_MAX_TEMP),
                }
            })
    }

    get sensors() {
        return this.boardSensors
    }

    heaterLabel(key: string): string {
        if (key === 'extruder') return 'Buse'
        if (key === 'heater_bed') return 'Plateau'

        return humanize(key.slice(key.indexOf(' ') + 1))
    }

    setTarget(key: string, value: number): void {
        let gcode = `SET_HEATER_TEMPERATURE HEATER=${key.slice(key.indexOf(' ') + 1)} TARGET=${value}`
        if (key === 'extruder') gcode = `M104 S${value}`
        else if (key === 'heater_bed') gcode = `M140 S${value}`

        this.sendGcode(gcode)
    }
}
</script>

<style scoped>
.tetris-heaters {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.tetris-heaters__sensors {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px;
}
</style>
