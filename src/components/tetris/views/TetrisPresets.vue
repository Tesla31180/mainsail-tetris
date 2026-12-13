<template>
    <div>
        <div class="grid-actions">
            <button
                v-for="(preset, index) in presets"
                :key="preset.id || preset.name"
                :class="{ act: true, 'act--primary': index === 0 }"
                @click="preheat(preset)">
                {{ preset.name }}
                <span class="mono">{{ presetHint(preset) }}</span>
            </button>
            <button :class="{ act: true, 'act--confirm': cooldownArmed }" @click="cooldown">
                {{ cooldownArmed ? 'Confirmer ?' : 'Tout couper' }}
                <span class="mono">{{ cooldownArmed ? 'cliquer encore' : 'OFF' }}</span>
            </button>
        </div>
        <p v-if="!presets.length" class="note tetris-presets__note">
            Aucun préréglage : ils se créent dans Mainsail classique › Réglages › Préréglages, et apparaissent ici.
        </p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { GuiPresetsStatePreset } from '@/store/gui/presets/types'

const CONFIRM_TIMEOUT = 4000

/** Chauffe › Préchauffe: the temperature presets of Mainsail and the cool-down */
@Component
export default class TetrisPresets extends Mixins(TetrisMixin) {
    cooldownArmed = false
    cooldownTimer: ReturnType<typeof setTimeout> | null = null

    get presets(): GuiPresetsStatePreset[] {
        return this.$store.getters['gui/presets/getPresets'] ?? []
    }

    get confirmOnCoolDown(): boolean {
        return this.$store.state.gui.uiSettings.confirmOnCoolDown ?? false
    }

    beforeDestroy(): void {
        if (this.cooldownTimer) clearTimeout(this.cooldownTimer)
    }

    presetHint(preset: GuiPresetsStatePreset): string {
        return Object.values(preset.values)
            .filter((value) => value.bool)
            .map((value) => value.value)
            .join(' / ')
    }

    preheat(preset: GuiPresetsStatePreset): void {
        for (const [name, attributes] of Object.entries(preset.values)) {
            if (!attributes.bool) continue

            const [object, objectName] = name.split(' ')
            const command =
                object === 'temperature_fan'
                    ? `SET_TEMPERATURE_FAN_TARGET TEMPERATURE_FAN=${objectName} TARGET=${attributes.value}`
                    : `SET_HEATER_TEMPERATURE HEATER=${objectName ?? object} TARGET=${attributes.value}`

            this.sendGcode(command)
        }

        if (preset.gcode !== '') this.sendGcode(preset.gcode)
    }

    cooldown(): void {
        if (this.confirmOnCoolDown && !this.cooldownArmed) {
            this.cooldownArmed = true
            this.cooldownTimer = setTimeout(() => (this.cooldownArmed = false), CONFIRM_TIMEOUT)
            return
        }

        this.cooldownArmed = false
        this.sendGcode(this.$store.getters['gui/presets/getCooldownGcode'] ?? 'TURN_OFF_HEATERS')
    }
}
</script>

<style scoped>
.tetris-presets__note {
    margin: 12px 0 0;
}
</style>
