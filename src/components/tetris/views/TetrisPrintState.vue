<template>
    <div class="tetris-pstate">
        <p class="note tetris-pstate__file">{{ fileText }}</p>
        <div class="grid-actions">
            <button class="act act--primary" :disabled="!printerIsPrinting" @click="togglePause">
                {{ isPaused ? 'Reprendre' : 'Pause' }}
                <span class="mono">{{ isPaused ? 'RESUME' : 'PAUSE' }}</span>
            </button>
            <button
                :class="{ act: true, 'act--confirm': cancelArmed }"
                :disabled="!printerIsPrinting"
                @click="cancelPrint">
                {{ cancelArmed ? 'Annuler l’impression' : 'Annuler…' }}
                <span class="mono">{{ cancelArmed ? 'irréversible' : 'CANCEL_PRINT' }}</span>
            </button>
            <button v-if="cancelArmed" class="act" @click="cancelArmed = false">
                Continuer
                <span class="mono">garder l’impression</span>
            </button>
            <button class="act" @click="openPauseLayer">
                Pause à la couche…
                <span class="mono">{{ pauseLayerText }}</span>
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'

const CONFIRM_TIMEOUT = 4000

/** Impression › Pause: pause / resume, cancel (two clicks) and a shortcut to « Pause à la couche » */
@Component
export default class TetrisPrintState extends Mixins(TetrisMixin) {
    cancelArmed = false
    cancelTimer: ReturnType<typeof setTimeout> | null = null

    get fileText(): string {
        if (!this.printerIsPrinting) return 'Aucune impression en cours.'

        const file: string = this.$store.state.printer.print_stats?.filename ?? ''
        const name =
            file
                .replace(/\.gcode$/i, '')
                .split('/')
                .pop() ?? file
        const current: number = this.$store.getters['printer/printCurrentLayer'] ?? 0
        const total: number = this.$store.getters['printer/printMaxLayers'] ?? 0
        const layer = total > 0 ? ` · couche ${current} / ${total}` : ''

        return `« ${name} »${layer}${this.isPaused ? ' · en pause' : ''}`
    }

    get pauseLayerText(): string {
        const macro = this.$store.state.printer['gcode_macro SET_PRINT_STATS_INFO'] ?? {}
        if (macro.pause_next_layer?.enable === true) return 'couche suivante'
        if (macro.pause_at_layer?.enable === true && typeof macro.pause_at_layer.layer === 'number') {
            return `couche ${macro.pause_at_layer.layer}`
        }

        return 'prévoir'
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

    openPauseLayer(): void {
        this.$root.$emit('tetris-open', { rubrique: 'impression', sub: 'couche' })
    }
}
</script>

<style scoped>
.tetris-pstate__file {
    margin: 0 0 12px;
}
</style>
