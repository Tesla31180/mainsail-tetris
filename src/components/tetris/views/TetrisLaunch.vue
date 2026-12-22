<template>
    <div v-if="file" class="t-two t-launch">
        <div class="t-launch__image">
            <img v-if="thumbnail" :src="thumbnail" :alt="`Aperçu de ${name}`" />
            <p v-else class="note">Pas d’aperçu dans ce G-code. Dans OrcaSlicer : Imprimante › Vignettes du G-code.</p>
        </div>
        <div class="t-col">
            <h3 class="t-launch__name">{{ name }}</h3>
            <dl class="t-facts">
                <template v-for="fact in facts">
                    <dt :key="`t${fact[0]}`">{{ fact[0] }}</dt>
                    <dd :key="`d${fact[0]}`">{{ fact[1] }}</dd>
                </template>
            </dl>
            <div class="t-match" :class="`t-match--${match}`">
                <dl class="t-facts">
                    <dt>La pièce demande</dt>
                    <dd>{{ wanted || 'non précisé' }}</dd>
                    <dt>{{ tool }} contient</dt>
                    <dd>{{ loaded || 'à indiquer' }}</dd>
                </dl>
                <p>{{ matchText }}</p>
                <button class="t-link" @click="openPage('matiere/bobines')">
                    {{ loaded ? 'Changer de bobine' : 'Indiquer la bobine' }}
                </button>
            </div>
            <label v-if="hasTimelapse" class="t-check">
                <input type="checkbox" :checked="timelapse" @change="toggleTimelapse" />
                Filmer un timelapse
            </label>
            <p class="note">Avant de lancer : le plateau est vide et propre ? {{ waitText }}</p>
            <div class="t-row">
                <button
                    class="act"
                    :class="{ 'act--primary': match !== 'bad' }"
                    :disabled="printerIsPrinting || !klipperReadyForGui || starting"
                    @click="start">
                    {{ match === 'bad' ? 'Imprimer quand même' : 'Imprimer' }}
                </button>
                <button class="act" @click="openPage('fichiers/a-imprimer')">Retour</button>
            </div>
            <p v-if="printerIsPrinting" class="note">Possible quand l’impression en cours sera finie.</p>
        </div>
    </div>
    <p v-else class="empty">Choisis d’abord une pièce dans « À imprimer ».</p>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { escapePath } from '@/plugins/helpers'
import { formatDuration, formatNumber } from '@/components/tetris/helpers'
import { readStartLine, sameMaterial, soakMinutes, StartLine } from '@/components/tetris/launch'
import { tetrisBus } from '@/components/tetris/layout'
import type { FileStateGcodefile } from '@/store/files/types'

const BIG_THUMBNAIL = 100

/** Fichiers › Lancer: the part, what it asks for, what the tool holds, then print */
@Component
export default class TetrisLaunch extends Mixins(TetrisMixin) {
    startLine: StartLine | null = null
    reading: AbortController | null = null
    starting = false

    /** the file as the store knows it now: its metadata may arrive later */
    get file(): FileStateGcodefile | null {
        const file = tetrisBus.launchFile
        return file ? (this.$store.getters['files/getGcodeFile'](file.full_filename) ?? file) : null
    }

    get path(): string {
        return this.file?.full_filename ?? ''
    }

    get name(): string {
        return (this.file?.filename ?? '').replace(/\.gcode$/i, '')
    }

    get thumbnail(): string {
        const file = this.file
        const sorted = [...(file?.thumbnails ?? [])].sort((a, b) => b.width - a.width)
        const thumb = sorted.find((item) => item.width >= BIG_THUMBNAIL) ?? sorted[0]
        if (!file || !thumb?.relative_path) return ''

        const dir = this.path.slice(0, this.path.lastIndexOf('/') + 1)
        return `${this.apiUrl}/server/files/gcodes/${escapePath(dir + thumb.relative_path)}?timestamp=${file.modified.getTime()}`
    }

    get facts(): [string, string][] {
        const file = this.file
        const nozzle = this.startLine?.nozzle ?? file?.first_layer_extr_temp
        const bed = this.bedTarget
        const length = file?.filament_total ? `${formatNumber(file.filament_total / 1000)} m` : ''
        const weight = file?.filament_weight_total ? `${formatNumber(file.filament_weight_total)} g` : ''
        const heat = [nozzle ? `buse ${Math.round(nozzle)}°` : '', bed ? `plateau ${Math.round(bed)}°` : '']
        const list: [string, string][] = [
            ['Durée', file?.estimated_time ? formatDuration(file.estimated_time) : ''],
            ['Filament', [length, weight].filter(Boolean).join(', ')],
            ['Chauffe', heat.filter(Boolean).join(', ')],
        ]
        return list.filter(([, value]) => value)
    }

    get bedTarget(): number {
        return this.startLine?.bed ?? this.file?.first_layer_bed_temp ?? 0
    }

    /** the tool comes from the G-code: without it, the one in use */
    get tool(): string {
        return this.startLine?.tool ?? this.tools.find((item) => item.active)?.tool ?? 'T0'
    }

    get wanted(): string {
        return this.startLine?.material ?? this.file?.filament_type?.split(';')[0] ?? ''
    }

    get loaded(): string {
        return this.tools.find((item) => item.tool === this.tool)?.material ?? ''
    }

    get match(): 'ok' | 'bad' | 'unknown' {
        if (!this.wanted || !this.loaded) return 'unknown'
        return sameMaterial(this.wanted, this.loaded) ? 'ok' : 'bad'
    }

    get matchText(): string {
        if (this.match === 'ok') return 'C’est la bonne matière.'
        if (this.match === 'bad') return 'Ce n’est pas la bonne matière. La pièce risque de rater.'
        return this.loaded ? 'Vérifie toi-même la bobine.' : `Tetris ne sait pas ce que contient ${this.tool}.`
    }

    get waitText(): string {
        const macro = this.$store.state.printer.configfile?.settings?.['gcode_macro start_print']?.gcode ?? ''
        const minutes = soakMinutes(macro, this.$store.state.printer.heater_bed?.temperature ?? 0, this.bedTarget)
        // the wait, plus heating, homing, probing and the purge
        return minutes === null ? '' : `Compte ${Math.round(minutes + 4)} minutes environ avant la première couche.`
    }

    get hasTimelapse(): boolean {
        return this.$store.state.server.components.includes('timelapse')
    }

    get timelapse(): boolean {
        return this.$store.state.server.timelapse?.settings?.enabled ?? false
    }

    @Watch('path', { immediate: true })
    async onPath(path: string): Promise<void> {
        this.reading?.abort()
        this.startLine = null
        if (!path) return

        if (!this.file?.hasMetadata) this.$store.dispatch('files/fetchMetadata', path)
        const reading = (this.reading = new AbortController())
        try {
            const line = await readStartLine(`${this.apiUrl}/server/files/gcodes/${escapePath(path)}`, reading.signal)
            if (!reading.signal.aborted) this.startLine = line
        } catch (e) {
            // the metadata of Moonraker are used instead
            if (!reading.signal.aborted) window.console.warn('[Tetris] START_PRINT not read', e)
        }
    }

    beforeDestroy(): void {
        this.reading?.abort()
    }

    toggleTimelapse(): void {
        this.$store.dispatch('server/timelapse/saveSettings', { enabled: !this.timelapse })
    }

    async start(): Promise<void> {
        const question = `${this.tool} contient ${this.loaded}. Appuie encore pour lancer quand même.`
        if (this.match === 'bad' && !this.confirmed('launch', question)) return

        this.starting = true
        try {
            await this.$socket.request('printer.print.start', { filename: this.path })
            this.say(`${this.name} : la machine se prépare.`)
            this.openPage('impression/en-cours')
        } catch (e) {
            window.console.error(`[Tetris] Failed to start "${this.path}"`, e)
            this.say('L’impression n’a pas démarré. Regarde la console.')
        } finally {
            this.starting = false
        }
    }
}
</script>
