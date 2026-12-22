<template>
    <div class="t-col">
        <tetris-range label="Plateau" :value="target" :max="max" :step="5" unit="°C" @change="heat" />

        <div class="t-z">
            <span>Hauteur Z</span>
            <button class="t-round" aria-label="Descendre la buse d’un cran" @click="nudge(-1)">−</button>
            <span class="dot t-z__value" aria-live="polite">{{ offsetText }}</span>
            <button class="t-round" aria-label="Monter la buse d’un cran" @click="nudge(1)">+</button>
        </div>
        <input
            class="t-ruler"
            type="range"
            min="-0.2"
            max="0.2"
            :step="step"
            :value="shown"
            aria-label="Hauteur Z, règle à glisser"
            @input="draft = Number($event.target.value)"
            @change="slide(Number($event.target.value))" />
        <div class="t-row" role="group" aria-label="Taille du cran">
            <span class="soft">Cran</span>
            <button
                v-for="size in steps"
                :key="size"
                class="t-tab"
                :aria-pressed="step === size ? 'true' : 'false'"
                @click="pickStep(size)">
                {{ String(size).replace('.', ',') }} mm
            </button>
        </div>
        <p class="note">Première couche trop écrasée ? Monte la buse d’un cran.</p>

        <div class="t-row">
            <button v-if="vacuumFound" class="act" :class="{ 'act--primary': vacuumOn }" @click="toggleVacuum">
                {{ confirming === 'vacuum' ? 'Couper quand même' : vacuumOn ? 'Vide en marche' : 'Vide arrêté' }}
            </button>
            <button class="act" :disabled="z_gcode_offset === 0" @click="move(-z_gcode_offset)">
                Remettre Z à zéro
            </button>
            <button v-if="showSaveButton" class="act" :disabled="printerIsPrinting" @click="keep">
                Garder cette hauteur
            </button>
        </div>
        <p v-if="z_gcode_offset !== 0" class="note">{{ keepNote }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import ZoffsetMixin from '@/components/mixins/zoffset'
import TetrisRange from '@/components/tetris/TetrisRange.vue'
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

/** Plateau › Chaleur et Z: temperature, live height of the nozzle, vacuum pump */
@Component({ components: { TetrisRange } })
export default class TetrisBed extends Mixins(TetrisMixin, ZoffsetMixin) {
    steps = BABYSTEPS
    /** size of one notch, in mm, remembered in this browser */
    step = savedStep()
    draft: number | null = null

    get target(): number {
        return Math.round(this.$store.state.printer.heater_bed?.target ?? 0)
    }

    get max(): number {
        return this.$store.state.printer.configfile?.settings?.heater_bed?.max_temp ?? 110
    }

    get shown(): number {
        return this.draft ?? this.z_gcode_offset
    }

    get offsetText(): string {
        return formatOffset(this.shown)
    }

    get vacuumFound(): boolean {
        return `output_pin ${VACUUM_PIN}` in (this.$store.state.printer ?? {})
    }

    get vacuumOn(): boolean {
        return Number(this.printerObject(`output_pin ${VACUUM_PIN}`).value ?? 0) > 0
    }

    get keepNote(): string {
        return this.printerIsPrinting
            ? 'Cette hauteur vaut pour cette pièce. Pour la garder ensuite, attends la fin de l’impression.'
            : '« Garder » l’ajoute au palpeur : il faudra ensuite « Enregistrer la config », en haut.'
    }

    heat(value: number): void {
        const command = (target: number) => `SET_HEATER_TEMPERATURE HEATER=heater_bed TARGET=${target}`
        const before = this.target
        this.sendGcode(command(value))
        this.say(value > 0 ? `Plateau : ${value} °C.` : 'Plateau éteint.', command(before))
    }

    pickStep(size: number): void {
        this.step = size
        try {
            localStorage.setItem(STEP_KEY, String(size))
        } catch {
            // private browsing: the choice is just not remembered
        }
    }

    nudge(notches: number): void {
        this.move(notches * this.step)
    }

    slide(value: number): void {
        this.draft = null
        this.move(value - this.z_gcode_offset)
    }

    /** Sends the difference, never the total: an offset changed meanwhile is kept */
    move(mm: number): void {
        const delta = Math.round(mm * 1000) / 1000
        if (!delta) return
        this.sendGcode(babystepCommand(1, delta))
        this.say(`Hauteur Z : ${formatOffset(this.z_gcode_offset + delta)} mm.`, babystepCommand(-1, delta))
    }

    keep(): void {
        this.sendGcode(this.autoSaveZOffsetOption)
        this.say('Hauteur gardée. « Enregistrer la config » la rend définitive.')
    }

    toggleVacuum(): void {
        const on = this.vacuumOn
        if (
            on &&
            this.printerIsPrinting &&
            !this.confirmed('vacuum', 'La pièce peut se décoller. Touche encore pour couper.')
        )
            return
        const command = (value: boolean) => `SET_PIN PIN=${VACUUM_PIN} VALUE=${value ? 1 : 0}`
        this.sendGcode(command(!on))
        this.say(on ? 'Vide coupé.' : 'Vide en marche.', command(on))
    }
}
</script>
