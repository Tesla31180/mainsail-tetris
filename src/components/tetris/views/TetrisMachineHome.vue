<template>
    <div class="t-two t-two--even">
        <div class="t-col">
            <h3>Cartes</h3>
            <div v-for="board in boards" :key="board.name" class="t-line">
                <span>
                    <b>{{ board.name }}</b>
                    <span class="soft">{{ board.state }}</span>
                </span>
                <button
                    v-if="board.flash && hasCommand(board.flash)"
                    class="act"
                    :disabled="isGuarded(board.flash)"
                    @click="flash(board)">
                    {{ confirming === board.flash ? 'Confirmer' : 'Flasher' }}
                </button>
            </div>
            <h3>Fins de course</h3>
            <div class="t-line">
                <span>
                    <b>X, Y et Z</b>
                    <span class="soft">{{ endstops }}</span>
                </span>
                <button class="act" :disabled="!klipperReadyForGui" @click="$store.dispatch('printer/queryEndstops')">
                    Relire
                </button>
            </div>
            <h3>Verre du fond</h3>
            <tetris-range label="Opacité" unit="%" :value="glass" :step="5" @change="setGlass" />
            <p class="note">Plus haut, la matière du fond s’efface. À 100, elle disparaît.</p>
            <router-link class="t-link" to="/dashboard">Ouvrir Mainsail classique</router-link>
        </div>
        <div class="t-col">
            <h3>Logiciels</h3>
            <div class="t-line">
                <span>
                    <b>Mises à jour</b>
                    <span class="soft">{{ updates }}</span>
                </span>
                <button class="act" @click="openPage('machine/systeme', 'maj')">Voir</button>
            </div>
            <h3>Redémarrer</h3>
            <div v-for="action in restarts" :key="action.gcode" class="t-line">
                <span>
                    <b>{{ action.label.replace('Redémarrer ', '').replace(/^le /, '') }}</b>
                    <span class="soft">{{ action.hint }}</span>
                </span>
                <button class="act" :disabled="isGuarded(action.gcode)" @click="restart(action.gcode)">
                    {{ confirming === action.gcode ? 'Confirmer' : 'Redémarrer' }}
                </button>
            </div>
            <div class="t-line">
                <span>
                    <b>Journaux</b>
                    <span class="soft">pour demander de l’aide</span>
                </span>
                <a class="act" :href="`${apiUrl}/server/files/klippy.log`" download="klippy.log">Télécharger</a>
            </div>
            <div class="t-line">
                <span>
                    <b>Prévenir à la fin</b>
                    <span class="soft">un son, et le titre de l’onglet</span>
                </span>
                <button class="act" :class="{ 'act--primary': sound }" @click="toggleSound">
                    {{ sound ? 'Activé' : 'Coupé' }}
                </button>
            </div>
            <p v-if="printerIsPrinting" class="note">Les boutons grisés attendent la fin de l’impression.</p>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisRange from '@/components/tetris/TetrisRange.vue'
import { tetrisLayout, updateLayout } from '@/components/tetris/layout'
import { KLIPPER_ACTIONS } from '@/components/tetris/rubriques'
import type { PrinterStateMcu } from '@/store/printer/types'

interface Board {
    name: string
    state: string
    flash: string
}

/** Machine › Système: what is needed most, the rest is in the other views of the page */
@Component({ components: { TetrisRange } })
export default class TetrisMachineHome extends Mixins(TetrisMixin) {
    restarts = KLIPPER_ACTIONS

    get boards(): Board[] {
        const mcus: PrinterStateMcu[] = this.$store.getters['printer/mcus'] ?? []
        const boards = mcus.map((mcu) => ({
            name: mcu.name === 'mcu' ? 'SKR 1.4' : mcu.name,
            state: [mcu.tempSensor ? `${mcu.tempSensor.temperature} °C` : '', `charge ${mcu.loadPercent} %`]
                .filter(Boolean)
                .join(', '),
            flash: mcu.name === 'mcu' ? 'FLASH_SKR' : '',
        }))
        if (!mcus.some((mcu) => /xiao|rp2040|buffer/i.test(mcu.name)))
            boards.push({ name: 'XIAO RP2040', state: 'buffer de filament', flash: 'FLASH_XIAO' })

        const server = this.$store.state.server
        const temp = this.$store.getters['printer/hostTempSensor']?.temperature ?? server.cpu_temp
        boards.push({
            name: 'Raspberry Pi',
            state: `${temp ? `${Math.round(Number(temp))} °C, ` : ''}charge ${Math.round(server.system_cpu_usage?.cpu ?? 0)} %`,
            flash: '',
        })
        return boards
    }

    get endstops(): string {
        const endstops = Object.entries((this.$store.state.printer.endstops ?? {}) as Record<string, string>)
        if (!endstops.length) return 'pas encore lues'

        const pressed = endstops.filter(([, value]) => value === 'TRIGGERED').map(([name]) => name.toUpperCase())
        return pressed.length ? `${pressed.join(', ')} enfoncée` : 'libres'
    }

    get updates(): string {
        const count = (this.$store.getters['server/updateManager/updatableSoftware'] ?? []).length
        return count === 0 ? 'tout est à jour' : count === 1 ? 'une version t’attend' : `${count} versions t’attendent`
    }

    get sound(): boolean {
        return tetrisLayout.layout.sound
    }

    get glass(): number {
        return tetrisLayout.layout.glass
    }

    setGlass(value: number): void {
        updateLayout((layout) => (layout.glass = value))
    }

    toggleSound(): void {
        updateLayout((layout) => (layout.sound = !layout.sound))
        if (this.sound) this.$root.$emit('tetris-chime')
    }

    flash(board: Board): void {
        if (this.confirmed(board.flash, `Mettre à jour la carte ${board.name} ? Touche encore pour confirmer.`))
            this.sendGcode(board.flash)
    }

    restart(command: string): void {
        if (this.confirmed(command)) this.sendGcode(command)
    }
}
</script>
