<template>
    <div class="t-col">
        <template v-if="mode === 'off'">
            <p>Les chiffres à gauche datent du moment où la connexion s’est coupée.</p>
            <ul class="t-list">
                <li>
                    <b>C’est souvent le Wi-Fi.</b>
                    L’impression continue alors sans toi, rien n’est perdu.
                </li>
                <li>
                    <b>Si le Raspberry Pi s’est arrêté,</b>
                    les cartes coupent la chauffe toutes seules.
                </li>
                <li>
                    <b>Va voir la machine.</b>
                    Sans connexion, l’arrêt d’urgence d’ici ne marche pas : coupe le courant s’il le faut.
                </li>
            </ul>
            <div class="t-row">
                <button class="act act--primary" @click="$socket.reconnect()">Réessayer maintenant</button>
            </div>
            <p class="note">Tetris réessaie aussi tout seul, toutes les 5 secondes.</p>
        </template>

        <template v-else-if="mode === 'err'">
            <p v-if="status.reason">{{ status.reason }}</p>
            <p v-if="status.raw" class="note">Message de Klipper : « {{ status.raw }} »</p>
            <div class="t-row">
                <button class="act act--primary" @click="openPage('machine/console')">Voir la console</button>
                <button class="act" @click="restart('RESTART')">
                    {{ confirming === 'RESTART' ? 'Confirmer' : 'Redémarrer Klipper' }}
                </button>
                <button class="act" @click="restart('FIRMWARE_RESTART')">
                    {{ confirming === 'FIRMWARE_RESTART' ? 'Confirmer' : 'Redémarrer le firmware' }}
                </button>
            </div>
            <p class="note">Après un arrêt d’urgence, c’est le firmware qu’il faut redémarrer.</p>
        </template>

        <template v-else-if="mode === 'prep'">
            <p class="note">{{ prepText }}</p>
            <ol class="t-steps">
                <li v-for="step in status.steps" :key="step.label" :class="`t-steps__${step.state}`">
                    <span>{{ step.label }}</span>
                    <span class="soft">{{ step.detail }}</span>
                </li>
            </ol>
            <p v-if="status.deaf" class="note">
                Pendant la préparation, Klipper n’écoute aucun autre ordre. Pour tout arrêter maintenant, il n’y a que
                l’arrêt d’urgence.
            </p>
            <div class="t-row">
                <button class="act" :disabled="cancelling" @click="cancel">{{ cancelText }}</button>
            </div>
        </template>

        <template v-else-if="mode === 'print' || mode === 'pause'">
            <p class="note">{{ fileText }}</p>
            <tetris-range v-if="fan !== null" label="Ventilateur" :value="fan" :step="5" unit="%" @change="setFan" />
            <tetris-range label="Vitesse" :value="speed" :min="10" :max="200" :step="5" unit="%" @change="setSpeed" />
            <tetris-range label="Débit" :value="flow" :min="80" :max="120" unit="%" @change="setFlow" />
            <div class="t-row">
                <button class="act act--primary" @click="togglePause">
                    {{ isPaused ? 'Reprendre' : 'Mettre en pause' }}
                </button>
                <button class="act" @click="cancel">{{ cancelText }}</button>
            </div>
        </template>

        <template v-else>
            <p>{{ calmText }}</p>
            <div class="t-row">
                <button v-if="lastFile" class="act act--primary" @click="openLaunch(lastFile)">
                    Refaire {{ name(lastFile) }}
                </button>
                <button class="act" @click="openPage('fichiers/a-imprimer')">Choisir une autre pièce</button>
            </div>
            <tetris-preheat>Ou chauffe d’abord :</tetris-preheat>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisPreheat from '@/components/tetris/TetrisPreheat.vue'
import TetrisRange from '@/components/tetris/TetrisRange.vue'
import { formatNumber } from '@/components/tetris/helpers'
import { tetrisBus } from '@/components/tetris/layout'
import type { DustMode } from '@/components/tetris/dust'
import type { MachineStatus } from '@/components/tetris/status'
import type { FileStateGcodefile } from '@/store/files/types'

/** Impression › En cours: what the machine is doing, and what can be done about it */
@Component({ components: { TetrisPreheat, TetrisRange } })
export default class TetrisNow extends Mixins(TetrisMixin) {
    cancelling = false

    get status(): MachineStatus {
        return tetrisBus.status as MachineStatus
    }

    get mode(): DustMode {
        return this.status.mode
    }

    get prepText(): string {
        const { waiting, soakMinutes } = this.status
        if (waiting > 0)
            return `Le plateau est à température. Ta macro attend ${formatNumber(soakMinutes)} minutes que le plateau arrête de bouger, pour une première couche régulière.`
        return this.status.steps[0]?.state === 'now'
            ? soakMinutes > 0
                ? `La machine chauffe d’abord. Une fois à température, ta macro attendra ${formatNumber(soakMinutes)} minutes que le plateau arrête de bouger.`
                : 'La machine chauffe avant la première couche.'
            : 'On y est presque.'
    }

    get cancelText(): string {
        if (this.cancelling) return 'S’annulera après la préparation'
        if (this.confirming === 'cancel') return 'Confirmer'
        return this.status.deaf ? 'Annuler après la préparation' : 'Annuler l’impression'
    }

    get fileText(): string {
        const stats = this.$store.state.printer.print_stats ?? {}
        const getters = this.$store.getters
        const file = String(stats.filename ?? '')
        const layers: number = getters['printer/printMaxLayers'] ?? 0
        const used = Number(stats.filament_used ?? 0) / 1000
        const total = Number(this.$store.state.printer.current_file?.filament_total ?? 0) / 1000
        return [
            file
                .split('/')
                .pop()
                ?.replace(/\.gcode$/i, ''),
            layers > 0 ? `couche ${getters['printer/printCurrentLayer'] ?? 0} sur ${layers}` : '',
            total > 0 ? `${formatNumber(used)} m de filament sur ${formatNumber(total)} m` : '',
        ]
            .filter(Boolean)
            .join(', ')
            .concat('.')
    }

    get speed(): number {
        return Math.round((this.$store.state.printer.gcode_move?.speed_factor ?? 1) * 100)
    }

    get flow(): number {
        return Math.round((this.$store.state.printer.gcode_move?.extrude_factor ?? 1) * 100)
    }

    get fan(): number | null {
        const fan = this.$store.state.printer.fan
        return fan === undefined ? null : Math.round((fan.speed ?? 0) * 100)
    }

    get lastFile(): FileStateGcodefile | null {
        const last =
            this.$store.state.printer.print_stats?.filename || this.$store.state.server.history?.jobs?.[0]?.filename
        return last ? (this.$store.getters['files/getGcodeFile'](last) ?? null) : null
    }

    get calmText(): string {
        if (this.mode !== 'done') return 'Rien n’imprime.'
        const name = this.lastFile ? this.name(this.lastFile) : 'La pièce'
        return this.status.cooling
            ? `${name} est terminée. Le plateau refroidit encore, attends pour la décoller.`
            : `${name} est terminée, et le plateau est froid : tu peux la retirer.`
    }

    name(file: FileStateGcodefile): string {
        return file.filename.replace(/\.gcode$/i, '')
    }

    setSpeed(value: number): void {
        this.sendGcode(`M220 S${value}`)
    }

    setFlow(value: number): void {
        this.sendGcode(`M221 S${value}`)
    }

    setFan(value: number): void {
        this.sendGcode(`M106 S${Math.round((value / 100) * 255)}`)
    }

    togglePause(): void {
        this.sendGcode(this.isPaused ? 'RESUME' : 'PAUSE')
    }

    async cancel(): Promise<void> {
        if (!this.confirmed('cancel', 'L’impression sera perdue. Touche encore pour confirmer.')) return

        // during the wait of START_PRINT the answer only comes once Klipper listens again
        this.cancelling = this.status.deaf
        try {
            await this.sendGcode('CANCEL_PRINT')
        } finally {
            this.cancelling = false
        }
    }

    restart(command: string): void {
        if (this.confirmed(command)) this.$store.dispatch('printer/sendGcode', command)
    }
}
</script>
