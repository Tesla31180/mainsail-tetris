<template>
    <div
        v-if="value && file"
        class="tetris-start"
        role="dialog"
        aria-modal="true"
        aria-label="Lancer une impression"
        @click.self="close">
        <div class="tetris-start__box">
            <div class="tetris-start__body">
                <div class="tetris-start__thumb">
                    <img v-if="thumbnail" :src="thumbnail" alt="" />
                    <span v-else class="mono">pas d’aperçu</span>
                </div>
                <div class="tetris-start__info">
                    <div class="mono tetris-start__kicker">Lancer une impression</div>
                    <div class="big tetris-start__name">{{ name }}</div>
                    <div class="tetris-start__stats">
                        <span v-if="duration">
                            <span class="dot">{{ duration }}</span>
                            <span class="mono">durée estimée</span>
                        </span>
                        <span v-if="filament">
                            <span class="dot">{{ filament }}</span>
                            <span class="mono">{{ filamentHint }}</span>
                        </span>
                        <span v-if="layerHeight">
                            <span class="dot">{{ layerHeight }}</span>
                            <span class="mono">mm par couche</span>
                        </span>
                    </div>
                    <div class="note">{{ bedNote }}</div>
                    <label v-if="hasTimelapse" class="tetris-start__option">
                        <button
                            type="button"
                            class="tetris-toggle"
                            :class="{ 'tetris-toggle--on': timelapse }"
                            role="switch"
                            :aria-checked="timelapse ? 'true' : 'false'"
                            @click="toggleTimelapse">
                            <i />
                        </button>
                        <span>
                            <b>Timelapse</b>
                            <span class="note">enregistrer cette impression</span>
                        </span>
                    </label>
                </div>
            </div>
            <div class="tetris-start__actions">
                <button class="act" @click="close">
                    Annuler
                    <span class="mono">Échap</span>
                </button>
                <button ref="start" class="act act--primary" :disabled="printerIsPrinting" @click="start">
                    Imprimer
                    <span class="mono">Entrée</span>
                </button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { FileStateGcodefile } from '@/store/files/types'
import { escapePath } from '@/plugins/helpers'
import { formatDuration, formatNumber } from '@/components/tetris/helpers'

const BIG_THUMBNAIL = 100

/** « Lancer une impression », in the Tetris style */
@Component
export default class TetrisStartDialog extends Mixins(TetrisMixin) {
    @Prop({ type: Boolean, default: false }) readonly value!: boolean
    @Prop({ type: Object, default: null }) readonly file!: FileStateGcodefile | null

    /** The file as the store knows it now: the metadata may arrive after the dialog opened */
    get current(): FileStateGcodefile | null {
        if (!this.file) return null

        return this.$store.getters['files/getGcodeFile'](this.file.full_filename) ?? this.file
    }

    @Ref('start') readonly startButton!: HTMLButtonElement

    get name(): string {
        return (this.current?.filename ?? '').replace(/\.gcode$/i, '')
    }

    get thumbnail(): string {
        const file = this.current
        const thumbnails = file?.thumbnails ?? []
        const thumb =
            [...thumbnails].sort((a, b) => b.width - a.width).find((t) => t.width >= BIG_THUMBNAIL) ?? thumbnails[0]
        if (!file || !thumb?.relative_path) return ''

        const dir = file.full_filename.includes('/')
            ? file.full_filename.slice(0, file.full_filename.lastIndexOf('/') + 1)
            : ''
        return `${this.apiUrl}/server/files/gcodes/${escapePath(dir + thumb.relative_path)}?timestamp=${file.modified.getTime()}`
    }

    get duration(): string {
        return this.current?.estimated_time ? formatDuration(this.current.estimated_time) : ''
    }

    get filament(): string {
        const grams = this.current?.filament_weight_total
        if (grams) return `${formatNumber(grams)} g`

        const length = this.current?.filament_total
        return length ? `${formatNumber(length / 1000, 1)} m` : ''
    }

    get filamentHint(): string {
        return (this.current?.filament_type ?? 'filament').split(';')[0]
    }

    get layerHeight(): string {
        return this.current?.layer_height ? formatNumber(this.current.layer_height, 2) : ''
    }

    get bedNote(): string {
        const bed = this.$store.state.printer.heater_bed?.temperature
        if (typeof bed !== 'number') return ''

        return `Plateau à ${Math.round(bed)} °C au lancement (START_PRINT choisit la durée du soak).`
    }

    get hasTimelapse(): boolean {
        return this.$store.state.server.components.includes('timelapse')
    }

    get timelapse(): boolean {
        return this.$store.state.server.timelapse?.settings?.enabled ?? false
    }

    @Watch('value')
    onValueChanged(open: boolean): void {
        if (!open) return

        if (this.file && !this.file.hasMetadata) this.$store.dispatch('files/fetchMetadata', this.file.full_filename)
        window.addEventListener('keydown', this.onKeydown)
        this.$nextTick(() => this.startButton?.focus())
    }

    beforeDestroy(): void {
        window.removeEventListener('keydown', this.onKeydown)
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape') this.close()
    }

    close(): void {
        window.removeEventListener('keydown', this.onKeydown)
        this.$emit('input', false)
    }

    toggleTimelapse(): void {
        this.$store.dispatch('server/timelapse/saveSettings', { enabled: !this.timelapse })
    }

    async start(): Promise<void> {
        const filename = this.current?.full_filename
        this.close()
        if (!filename) return

        try {
            await this.$socket.request('printer.print.start', { filename })
            this.$emit('started')
        } catch (e) {
            window.console.error(`[Tetris] Failed to start "${filename}"`, e)
        }
    }
}
</script>

<style scoped>
.tetris-start {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 4, 2, 0.62);
    backdrop-filter: blur(6px);
}

.tetris-start__box {
    width: min(640px, 92vw);
    border-radius: 28px;
    background: rgba(22, 16, 8, 0.96);
    border: 1px solid rgba(255, 176, 31, 0.3);
    overflow: hidden;
    box-shadow: 0 40px 120px rgba(0, 0, 0, 0.6);
    animation: tetris-sheet 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.tetris-start__body {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
}

.tetris-start__thumb {
    min-height: 280px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 50% 40%, rgba(255, 176, 31, 0.1), rgba(5, 4, 2, 0.7));
}

.tetris-start__thumb img {
    max-width: 90%;
    max-height: 240px;
}

.tetris-start__info {
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.tetris-start__kicker {
    color: #ffb01f !important;
}

.tetris-start__name {
    font-size: 30px;
    text-transform: uppercase;
    word-break: break-word;
}

.tetris-start__stats {
    display: flex;
    gap: 18px;
    flex-wrap: wrap;
}

.tetris-start__stats > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.tetris-start__stats .dot {
    font-size: 26px;
}

.tetris-start__stats .mono {
    font-size: 9.5px;
}

.tetris-start__option {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-top: 6px;
    border-top: 1px solid rgba(243, 235, 221, 0.07);
}

.tetris-start__option b {
    display: block;
    font-weight: 600;
}

.tetris-start__actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 14px 18px;
    border-top: 1px solid rgba(243, 235, 221, 0.07);
}

.tetris-start__actions .act {
    min-width: 160px;
}
</style>
