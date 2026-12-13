<template>
    <div class="tetris-z">
        <div>
            <div class="mono">Décalage Z en cours</div>
            <div class="dot tetris-z__value">
                {{ offsetText }}
                <span>mm</span>
            </div>
            <div class="note tetris-z__note">{{ note }}</div>
            <div class="mono tetris-z__label">Pas</div>
            <div class="tetris-z__steps">
                <button
                    v-for="step in steps"
                    :key="step"
                    :class="{ chip: true, 'chip--on': step === zStep }"
                    :aria-pressed="step === zStep ? 'true' : 'false'"
                    @click="zStep = step">
                    {{ formatStep(step) }}
                </button>
            </div>
        </div>
        <div class="tetris-z__actions">
            <button class="act" @click="adjust(zStep)">
                Buse plus haut
                <span class="mono">+{{ formatStep(zStep) }}</span>
            </button>
            <button class="act" @click="adjust(-zStep)">
                Buse plus bas
                <span class="mono">−{{ formatStep(zStep) }}</span>
            </button>
            <button class="act" :disabled="z_gcode_offset === 0" @click="reset">
                Remettre à zéro
                <span class="mono">Z=0</span>
            </button>
            <button class="act act--primary" :disabled="!canSave" :title="saveTitle" @click="save">
                Garder pour les prochaines
                <span class="mono">{{ isEndstopProbe ? 'probe' : 'endstop' }}</span>
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import ZoffsetMixin from '@/components/mixins/zoffset'

/** Impression › Décalage Z: live baby-stepping during the first layers */
@Component
export default class TetrisZOffset extends Mixins(TetrisMixin, ZoffsetMixin) {
    steps = [0.005, 0.01, 0.025, 0.05]
    zStep = 0.01

    get offsetText(): string {
        const z = this.z_gcode_offset
        return (z >= 0 ? '+' : '−') + Math.abs(z).toFixed(3).replace('.', ',')
    }

    get note(): string {
        if (this.z_gcode_offset === 0) return 'aucun ajustement en cours'

        return 'appliqué en direct · pas encore enregistré'
    }

    get canSave(): boolean {
        return this.showSaveButton
    }

    get saveTitle(): string {
        return `${this.autoSaveZOffsetOption} — enregistré au prochain SAVE_CONFIG`
    }

    formatStep(step: number): string {
        return String(step).replace('.', ',')
    }

    adjust(delta: number): void {
        const sign = delta >= 0 ? '+' : '-'
        this.sendGcode(`SET_GCODE_OFFSET Z_ADJUST=${sign}${Math.abs(delta)} MOVE=1`)
    }

    reset(): void {
        this.sendGcode('SET_GCODE_OFFSET Z=0 MOVE=1')
    }

    save(): void {
        this.sendGcode(this.autoSaveZOffsetOption)
    }
}
</script>

<style scoped>
.tetris-z {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 16px;
    align-items: start;
}

.tetris-z__value {
    font-size: 50px;
    margin-top: 8px;
}

.tetris-z__value span {
    font-size: 20px;
}

.tetris-z__note {
    margin-top: 4px;
}

.tetris-z__label {
    margin-top: 14px;
}

.tetris-z__steps {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 8px;
}

.tetris-z__actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
</style>
