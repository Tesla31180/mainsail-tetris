<template>
    <div>
        <div v-if="!hasPauseAtLayer && !hasPauseNextLayer" class="empty">
            Les macros SET_PAUSE_AT_LAYER / SET_PAUSE_NEXT_LAYER n'existent pas (fichier mainsail.cfg non inclus).
        </div>
        <template v-else>
            <div class="mono">{{ statusText }}</div>
            <div class="tetris-layer__row">
                <input
                    v-model.number="layer"
                    class="field tetris-layer__input"
                    type="number"
                    min="1"
                    :max="maxLayer || undefined"
                    aria-label="Numéro de couche"
                    @keyup.enter="pauseAt" />
                <button class="act act--primary" :disabled="!hasPauseAtLayer || !validLayer" @click="pauseAt">
                    Pause à la couche {{ validLayer ? layer : '…' }}
                    <span class="mono">LAYER={{ validLayer ? layer : '?' }}</span>
                </button>
            </div>
            <div class="grid-actions tetris-layer__more">
                <button class="act" :disabled="!hasPauseNextLayer" @click="pauseNext">
                    Pause à la couche suivante
                    <span class="mono">NEXT</span>
                </button>
                <button class="act" :disabled="!hasPauseAtLayer" @click="cancelPauses">
                    Annuler les pauses prévues
                    <span class="mono">OFF</span>
                </button>
            </div>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { isPlainObject } from '@/components/tetris/buffer'

/** Impression › Pause à la couche (macros of mainsail.cfg) */
@Component
export default class TetrisPauseLayer extends Mixins(TetrisMixin) {
    layer: number | null = null

    get hasPauseAtLayer(): boolean {
        return this.hasCommand('SET_PAUSE_AT_LAYER')
    }

    get hasPauseNextLayer(): boolean {
        return this.hasCommand('SET_PAUSE_NEXT_LAYER')
    }

    get currentLayer(): number {
        return this.$store.getters['printer/printCurrentLayer'] ?? 0
    }

    get maxLayer(): number {
        return this.$store.getters['printer/printMaxLayers'] ?? 0
    }

    get validLayer(): boolean {
        return typeof this.layer === 'number' && Number.isInteger(this.layer) && this.layer > 0
    }

    get statusText(): string {
        // mainsail.cfg stores the planned pauses in the variables of SET_PRINT_STATS_INFO
        const variables = this.printerObject('gcode_macro SET_PRINT_STATS_INFO')
        const atLayer = isPlainObject(variables.pause_at_layer) ? variables.pause_at_layer : {}
        const nextLayer = isPlainObject(variables.pause_next_layer) ? variables.pause_next_layer : {}
        const position = this.maxLayer > 0 ? ` · couche ${this.currentLayer} / ${this.maxLayer}` : ''

        if (nextLayer.enable === true) return `Pause prévue à la couche suivante${position}`
        if (atLayer.enable === true && typeof atLayer.layer === 'number') {
            return `Pause prévue à la couche ${atLayer.layer}${position}`
        }

        return `Aucune pause prévue${position}`
    }

    @Watch('currentLayer', { immediate: true })
    onCurrentLayerChanged(value: number): void {
        if (this.layer === null && value > 0) this.layer = value + 1
    }

    pauseAt(): void {
        if (!this.validLayer) return
        this.sendGcode(`SET_PAUSE_AT_LAYER ENABLE=1 LAYER=${this.layer}`)
    }

    pauseNext(): void {
        this.sendGcode('SET_PAUSE_NEXT_LAYER ENABLE=1')
    }

    cancelPauses(): void {
        this.sendGcode('SET_PAUSE_AT_LAYER ENABLE=0')
        if (this.hasPauseNextLayer) this.sendGcode('SET_PAUSE_NEXT_LAYER ENABLE=0')
    }
}
</script>

<style scoped>
.tetris-layer__row {
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr);
    gap: 8px;
    margin-top: 10px;
}

.tetris-layer__input {
    width: 100%;
}

.tetris-layer__more {
    margin-top: 8px;
}
</style>
