<template>
    <div class="tetris-bed">
        <div class="tetris-bed__z">
            <span class="mono tetris-bed__label">Z</span>
            <button
                class="tetris-bed__step"
                aria-label="Buse plus bas, un cran"
                title="Buse plus bas"
                @click="nudge(-1)">
                ↓
            </button>
            <div
                class="tetris-bed__ruler"
                role="slider"
                tabindex="0"
                aria-label="Babystep Z : glisser, molette ou flèches ; double-clic pour remettre à zéro"
                :aria-valuenow="shown"
                :aria-valuetext="`${offsetText} mm`"
                :style="{ backgroundPositionY: `${rulerShift}px` }"
                @pointerdown.stop="dragStart"
                @pointermove="dragMove"
                @pointerup="dragEnd"
                @pointercancel="dragEnd"
                @wheel.prevent="onWheel"
                @keydown.up.prevent="nudge(1)"
                @keydown.down.prevent="nudge(-1)"
                @dblclick="reset">
                <span class="dot tetris-bed__value" :class="{ 'tetris-bed__value--set': shown !== 0 }">
                    {{ offsetText }}
                </span>
            </div>
            <button
                class="tetris-bed__step"
                aria-label="Buse plus haut, un cran"
                title="Buse plus haut"
                @click="nudge(1)">
                ↑
            </button>
            <button
                class="mono tetris-bed__size"
                :title="`Cran de ${stepText} mm : clic pour changer`"
                :aria-label="`Taille du cran : ${stepText} mm, clic pour changer`"
                @click="nextStep">
                {{ stepText }}
            </button>
        </div>

        <div class="tetris-bed__vac">
            <button
                v-if="vacuumFound"
                class="tetris-bed__pill"
                :class="{ 'tetris-bed__pill--on': vacuumOn }"
                :aria-pressed="vacuumOn ? 'true' : 'false'"
                @click="toggleVacuum">
                <i aria-hidden="true" />
                {{ vacuumOn ? 'Vide en marche' : 'Vide arrêté' }}
            </button>
            <span v-if="hint" class="mono tetris-bed__hint">{{ hint }}</span>
            <span v-if="vacuumOn" class="tetris-bed__grains" aria-hidden="true">
                <span v-for="n in 6" :key="n" :style="{ '--i': n }" />
            </span>
        </div>

        <div
            v-if="askVacuumOff"
            class="tetris-bed__ask"
            role="alertdialog"
            aria-label="Couper le vide pendant l'impression">
            <span>Couper le vide pendant l’impression ? La pièce peut se décoller.</span>
            <div class="tetris-bed__ask-actions">
                <button class="act tetris-bed__danger" @click="setVacuum(false)">Couper quand même</button>
                <button class="act" @click="askVacuumOff = false">Laisser</button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import ZoffsetMixin from '@/components/mixins/zoffset'
import { babystepCommand, BABYSTEP, BABYSTEPS, formatOffset, VACUUM_PIN } from '@/components/tetris/bed'

const STEP_KEY = 'tetris.babystep'

function savedStep(): number {
    try {
        const value = Number(localStorage.getItem(STEP_KEY))
        return BABYSTEPS.includes(value) ? value : BABYSTEP
    } catch {
        return BABYSTEP
    }
}

/** one notch of the ruler for this many pixels of drag */
const PX_PER_NOTCH = 12

/**
 * Plateau card, planche 11 · B: babystep Z as a ruler (drag, wheel, ↑ ↓, double-click = 0)
 * and the vacuum pump (output_pin ssr_vacuum).
 */
@Component
export default class TetrisBedExtras extends Mixins(TetrisMixin, ZoffsetMixin) {
    /** notches dragged but not sent yet */
    pending = 0
    dragY: number | null = null
    askVacuumOff = false
    /** size of one notch, in mm, remembered in this browser */
    step = savedStep()

    get stepText(): string {
        return String(this.step).replace('.', ',')
    }

    nextStep(): void {
        this.step = BABYSTEPS[(BABYSTEPS.indexOf(this.step) + 1) % BABYSTEPS.length]
        try {
            localStorage.setItem(STEP_KEY, String(this.step))
        } catch {
            // private browsing: the choice is just not remembered
        }
    }

    get shown(): number {
        return Math.round((this.z_gcode_offset + this.pending * this.step) * 1000) / 1000
    }

    get offsetText(): string {
        return formatOffset(this.shown)
    }

    get rulerShift(): number {
        return Math.round((this.shown / this.step) * 6) % 12
    }

    get vacuumFound(): boolean {
        return `output_pin ${VACUUM_PIN}` in (this.$store.state.printer ?? {})
    }

    get vacuumOn(): boolean {
        return Number(this.printerObject(`output_pin ${VACUUM_PIN}`).value ?? 0) > 0
    }

    get hint(): string {
        if (this.dragY !== null)
            return `${this.pending > 0 ? '+' : ''}${this.pending} cran${Math.abs(this.pending) > 1 ? 's' : ''}`
        return ''
    }

    send(notches: number): void {
        if (!notches) return
        const command = babystepCommand(notches, this.step)
        this.sendGcode(command)
        this.$root.$emit('tetris-undo', {
            text: `Babystep Z → ${formatOffset(this.z_gcode_offset + notches * this.step)}`,
            undo: babystepCommand(-notches, this.step),
        })
    }

    nudge(notches: number): void {
        this.send(notches)
    }

    onWheel(event: WheelEvent): void {
        this.send(event.deltaY < 0 ? 1 : -1)
    }

    dragStart(event: PointerEvent): void {
        this.dragY = event.clientY
        this.pending = 0
        ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    }

    dragMove(event: PointerEvent): void {
        if (this.dragY === null) return
        // up = nozzle higher (+), like the ruler moving under the finger
        this.pending = Math.round((this.dragY - event.clientY) / PX_PER_NOTCH)
    }

    dragEnd(): void {
        if (this.dragY === null) return
        const notches = this.pending
        this.dragY = null
        this.pending = 0
        this.send(notches)
    }

    reset(): void {
        if (this.z_gcode_offset === 0) return
        const before = this.z_gcode_offset
        this.sendGcode('SET_GCODE_OFFSET Z=0 MOVE=1')
        this.$root.$emit('tetris-undo', {
            text: 'Babystep Z → 0',
            undo: `SET_GCODE_OFFSET Z=${before} MOVE=1`,
        })
    }

    toggleVacuum(): void {
        if (this.vacuumOn && this.printing) {
            this.askVacuumOff = true
            return
        }
        this.setVacuum(!this.vacuumOn)
    }

    setVacuum(on: boolean): void {
        this.askVacuumOff = false
        const was = this.vacuumOn
        this.sendGcode(`SET_PIN PIN=${VACUUM_PIN} VALUE=${on ? 1 : 0}`)
        if (!this.printing) {
            this.$root.$emit('tetris-undo', {
                text: `Vide → ${on ? 'en marche' : 'arrêté'}`,
                undo: `SET_PIN PIN=${VACUUM_PIN} VALUE=${was ? 1 : 0}`,
            })
        }
    }

    get printing(): boolean {
        return ['printing', 'paused'].includes(this.$store.state.printer.print_stats?.state ?? '')
    }
}
</script>

<style scoped>
.tetris-bed {
    position: relative;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid rgba(243, 235, 221, 0.08);
}

.tetris-bed__z {
    display: flex;
    align-items: center;
    gap: 4px;
}

.tetris-bed__label {
    width: 10px;
}

.tetris-bed__step {
    width: 26px;
    height: 30px;
    flex: none;
    border-radius: 9px;
    border: 1px solid rgba(243, 235, 221, 0.14);
    background: rgba(243, 235, 221, 0.04);
    color: #f3ebdd;
    cursor: pointer;
}

.tetris-bed__size {
    flex: none;
    width: 38px;
    padding: 0;
    height: 30px;
    border-radius: 9px;
    border: 1px solid rgba(255, 176, 31, 0.35);
    background: transparent;
    color: #ffd27a;
    font-size: 10px;
    letter-spacing: 0.02em;
    cursor: pointer;
}

.tetris-bed__ruler {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    height: 34px;
    border-radius: 9px;
    border: 1px solid rgba(255, 176, 31, 0.32);
    background-color: rgba(0, 0, 0, 0.22);
    background-image: repeating-linear-gradient(180deg, transparent 0 11px, rgba(255, 176, 31, 0.28) 11px 12px);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: ns-resize;
    touch-action: none;
    user-select: none;
}

.tetris-bed__value {
    font-size: 16px;
    white-space: nowrap;
    color: #f3ebdd;
    background: rgba(20, 14, 6, 0.85);
    padding: 0 6px;
    border-radius: 6px;
}

.tetris-bed__value--set {
    color: #ffd27a;
}

.tetris-bed__vac {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
}

.tetris-bed__pill {
    height: 28px;
    padding: 0 11px;
    border-radius: 999px;
    border: 1px solid rgba(243, 235, 221, 0.16);
    background: transparent;
    color: #d8cdb9;
    font-size: 12px;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
}

.tetris-bed__pill i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: rgba(243, 235, 221, 0.25);
}

.tetris-bed__pill--on {
    border-color: #ffb01f;
    background: rgba(255, 176, 31, 0.14);
    color: #ffd27a;
}

.tetris-bed__pill--on i {
    background: #ffb01f;
    box-shadow: 0 0 8px #ffb01f;
}

.tetris-bed__hint {
    font-size: 9px;
    white-space: nowrap;
}

/* the pump is running: grains of light drawn in towards the card */
.tetris-bed__grains span {
    position: absolute;
    left: calc(var(--i) * 16%);
    bottom: -18px;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: #ffd27a;
    opacity: 0;
    animation: tetris-grain 2.4s ease-in infinite;
    animation-delay: calc(var(--i) * 0.38s);
    pointer-events: none;
}

@keyframes tetris-grain {
    0% {
        opacity: 0;
        transform: translateY(14px);
    }
    25% {
        opacity: 0.9;
    }
    100% {
        opacity: 0;
        transform: translateY(-14px);
    }
}

.tetris-bed__ask {
    margin-top: 10px;
    padding: 10px;
    border-radius: 12px;
    border: 1px solid rgba(255, 94, 26, 0.45);
    background: rgba(30, 14, 6, 0.9);
    font-size: 12.5px;
    color: #f3ebdd;
}

.tetris-bed__ask-actions {
    display: flex;
    gap: 6px;
    margin-top: 8px;
}

.tetris-bed__ask .act {
    flex: 1;
    min-height: 32px;
    padding: 4px 8px;
    font-size: 12px;
}

.tetris-bed__danger {
    border-color: #ff5e1a;
    color: #ff8a3d;
}

@media (pointer: coarse) {
    .tetris-bed__step,
    .tetris-bed__ruler {
        height: 44px;
    }

    .tetris-bed__step {
        width: 44px;
    }

    .tetris-bed__size {
        height: 44px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .tetris-bed__grains {
        display: none;
    }
}
</style>
