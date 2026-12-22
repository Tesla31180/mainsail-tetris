<template>
    <div class="t-col">
        <p class="note"><slot>Chauffer pour :</slot></p>
        <div class="t-row">
            <button
                v-for="preset in presets"
                :key="preset.name"
                class="act"
                :disabled="printerIsPrinting"
                :title="preset.hint"
                @click="preheat(preset)">
                {{ preset.name }}
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { GuiPresetsStatePreset } from '@/store/gui/presets/types'

interface Preset {
    name: string
    hint: string
    commands: string[]
}

/** usual temperatures (nozzle, bed), offered until presets are created in Mainsail */
const USUAL: [string, number, number][] = [
    ['PLA', 215, 60],
    ['PETG', 240, 80],
    ['ABS', 250, 100],
]

function heat(heater: string, target: number): string {
    return `SET_HEATER_TEMPERATURE HEATER=${heater} TARGET=${target}`
}

/** Preheat buttons: the presets of Mainsail, or the usual temperatures */
@Component
export default class TetrisPreheat extends Mixins(TetrisMixin) {
    get presets(): Preset[] {
        const presets: GuiPresetsStatePreset[] = this.$store.getters['gui/presets/getPresets'] ?? []
        if (!presets.length) {
            return USUAL.map(([name, nozzle, bed]) => ({
                name,
                hint: `buse ${nozzle}°, plateau ${bed}°`,
                commands: [heat('extruder', nozzle), heat('heater_bed', bed)],
            }))
        }

        return presets.map((preset) => {
            const values = Object.entries(preset.values).filter(([, value]) => value.bool)
            const commands = values.map(([name, { value }]) => {
                const [object, objectName] = name.split(' ')
                return object === 'temperature_fan'
                    ? `SET_TEMPERATURE_FAN_TARGET TEMPERATURE_FAN=${objectName} TARGET=${value}`
                    : heat(objectName ?? object, Number(value))
            })
            if (preset.gcode !== '') commands.push(preset.gcode)
            return { name: preset.name, hint: values.map(([, { value }]) => `${value}°`).join(', '), commands }
        })
    }

    preheat(preset: Preset): void {
        const printer = this.$store.state.printer
        const before = ['extruder', 'heater_bed']
            .filter((name) => printer[name])
            .map((name) => heat(name, Math.round(printer[name].target ?? 0)))
        preset.commands.forEach((command) => this.sendGcode(command))
        this.say(`Chauffe pour ${preset.name} : ${preset.hint}.`, before.join('\n'))
    }
}
</script>
