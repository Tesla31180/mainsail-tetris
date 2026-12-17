<template>
    <div class="tetris-head">
        <div class="tetris-head__pads">
            <div class="tetris-head__xy" role="group" aria-label="Déplacer en X et Y">
                <span />
                <button class="tetris-head__pad" :disabled="locked" aria-label="Y plus" @click="jog('Y', 1)">Y+</button>
                <span />
                <button class="tetris-head__pad" :disabled="locked" aria-label="X moins" @click="jog('X', -1)">
                    X−
                </button>
                <button
                    class="tetris-head__pad"
                    :disabled="locked"
                    aria-label="Origine X et Y"
                    title="Origine X et Y (G28 X Y)"
                    @click="home('X Y')">
                    ⌂
                </button>
                <button class="tetris-head__pad" :disabled="locked" aria-label="X plus" @click="jog('X', 1)">X+</button>
                <span />
                <button class="tetris-head__pad" :disabled="locked" aria-label="Y moins" @click="jog('Y', -1)">
                    Y−
                </button>
                <span />
            </div>
            <div class="tetris-head__z" role="group" aria-label="Déplacer en Z">
                <button class="tetris-head__pad" :disabled="locked" aria-label="Z plus" @click="jog('Z', 1)">Z+</button>
                <button
                    class="tetris-head__pad"
                    :disabled="locked"
                    aria-label="Origine Z"
                    title="Origine Z (G28 Z)"
                    @click="home('Z')">
                    ⌂Z
                </button>
                <button class="tetris-head__pad" :disabled="locked" aria-label="Z moins" @click="jog('Z', -1)">
                    Z−
                </button>
            </div>
            <div class="tetris-head__side">
                <div class="dot tetris-head__pos">
                    <span>X {{ position[0] }}</span>
                    <span>Y {{ position[1] }}</span>
                    <span>Z {{ position[2] }}</span>
                </div>
                <div class="mono tetris-head__homed">{{ homedText }}</div>
                <div class="t-row" role="group" aria-label="Pas">
                    <button
                        v-for="option in steps"
                        :key="option"
                        :class="{ chip: true, 'chip--on': step === option }"
                        :aria-pressed="String(step === option)"
                        @click="step = option">
                        {{ formatStep(option) }} mm
                    </button>
                </div>
            </div>
        </div>
        <div class="grid-actions tetris-head__actions">
            <button class="act" :disabled="locked" @click="home('')">
                Tout à l’origine
                <span class="mono">G28</span>
            </button>
            <button class="act" :disabled="locked || !hasCommand('M84')" @click="sendGcode('M84')">
                Libérer les moteurs
                <span class="mono">M84</span>
            </button>
        </div>
        <p v-if="locked" class="note">{{ lockedText }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { formatNumber } from '@/components/tetris/helpers'

const XY_FEED = 6000
const Z_FEED = 600

/** Tête › Toolhead: jog the head, home, free the motors. Locked while a print runs. */
@Component
export default class TetrisToolhead extends Mixins(TetrisMixin) {
    steps = [0.1, 1, 10, 50]
    step = 10

    get locked(): boolean {
        return !this.klipperReadyForGui || this.printerIsPrinting
    }

    get lockedText(): string {
        return this.printerIsPrinting ? 'Bloqué pendant l’impression.' : 'Klipper n’est pas prêt.'
    }

    get position(): string[] {
        const pos: number[] = this.$store.state.printer.gcode_move?.gcode_position ?? [0, 0, 0]
        return [formatNumber(pos[0] ?? 0, 1), formatNumber(pos[1] ?? 0, 1), formatNumber(pos[2] ?? 0, 2)]
    }

    get homedAxes(): string {
        return this.$store.state.printer.toolhead?.homed_axes ?? ''
    }

    get homedText(): string {
        if (this.homedAxes === 'xyz') return 'origine faite'
        if (!this.homedAxes) return 'origine à faire'

        return `origine faite : ${this.homedAxes.toUpperCase().split('').join(', ')}`
    }

    formatStep(value: number): string {
        return formatNumber(value, value < 1 ? 1 : 0)
    }

    jog(axis: 'X' | 'Y' | 'Z', direction: number): void {
        if (this.locked) return

        const feed = axis === 'Z' ? Z_FEED : XY_FEED
        this.sendGcode(`G91\nG1 ${axis}${direction * this.step} F${feed}\nG90`)
    }

    home(axes: string): void {
        if (this.locked) return

        this.sendGcode(axes ? `G28 ${axes}` : 'G28')
    }
}
</script>

<style scoped>
.tetris-head__pads {
    display: flex;
    gap: 14px;
    align-items: flex-start;
    flex-wrap: wrap;
}

.tetris-head__xy {
    display: grid;
    grid-template-columns: repeat(3, 46px);
    gap: 6px;
}

.tetris-head__z {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.tetris-head__pad {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    border: 1px solid rgba(243, 235, 221, 0.12);
    background: rgba(243, 235, 221, 0.05);
    color: #f3ebdd;
    font:
        600 14px 'Urbanist Variable',
        sans-serif;
    cursor: pointer;
    transition: all 0.2s;
}

.tetris-head__pad:hover:not(:disabled) {
    border-color: #ffb01f;
    color: #ffb01f;
    background: rgba(255, 176, 31, 0.08);
}

.tetris-head__pad:disabled {
    opacity: 0.35;
    cursor: not-allowed;
}

.tetris-head__side {
    flex: 1 1 130px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.tetris-head__pos {
    display: flex;
    flex-direction: column;
    font-size: 18px;
    line-height: 1.35;
    color: #f3ebdd;
}

.tetris-head__homed {
    font-size: 10px !important;
}

.tetris-head__actions {
    margin-top: 12px;
}
</style>
