<template>
    <div class="tetris-orbit" :style="stageStyle">
        <span class="tetris-orbit__cross" style="left: -4px; top: -4px" />
        <span class="tetris-orbit__cross" style="right: -4px; top: -4px" />
        <span class="tetris-orbit__cross" style="left: -4px; bottom: -4px" />
        <span class="tetris-orbit__cross" style="right: -4px; bottom: -4px" />

        <div class="tetris-orbit__sphere" data-obs="1" :style="{ background: sphereBackground }" aria-hidden="true">
            <svg>
                <filter id="tetrisGrainOrb">
                    <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" stitchTiles="stitch" />
                    <feColorMatrix type="saturate" values="0" />
                </filter>
                <rect width="100%" height="100%" filter="url(#tetrisGrainOrb)" />
            </svg>
        </div>

        <svg class="tetris-orbit__ring" viewBox="0 0 480 480" role="img" :aria-label="ringLabel">
            <circle
                cx="240"
                cy="240"
                :r="radius"
                fill="none"
                stroke="rgba(240,238,227,.16)"
                stroke-width="2"
                stroke-dasharray="2 10" />
            <circle
                v-if="showProgress && progress > 0"
                cx="240"
                cy="240"
                :r="radius"
                fill="none"
                :stroke="ringColor"
                stroke-width="4"
                stroke-linecap="round"
                :stroke-dasharray="ringDash"
                transform="rotate(-90 240 240)"
                class="tetris-orbit__arc" />
            <circle v-if="showProgress" :cx="ringEnd.x" :cy="ringEnd.y" r="8" :fill="ringColor" />
        </svg>

        <div class="tetris-orbit__center">
            <template v-if="!klipperReadyForGui">
                <div class="mono tetris-orbit__label">Klipper</div>
                <div class="big tetris-orbit__word">{{ klipperWord }}</div>
                <div class="tetris-orbit__line tetris-orbit__message">{{ klipperMessage }}</div>
                <div v-if="klippyIsConnected" class="tetris-orbit__buttons">
                    <button class="tetris-orbit__btn" @click="restart('FIRMWARE_RESTART')">
                        Redémarrer le firmware
                    </button>
                    <button class="tetris-orbit__btn tetris-orbit__btn--ghost" @click="restart('RESTART')">
                        Relancer Klipper
                    </button>
                </div>
            </template>
            <template v-else-if="showProgress">
                <div class="mono tetris-orbit__label">Progression</div>
                <div class="dot tetris-orbit__percent">{{ percentText }}</div>
                <div class="tetris-orbit__line">{{ layerText }}</div>
                <div class="tetris-orbit__subline">{{ timeText }}</div>
            </template>
            <template v-else>
                <div class="mono tetris-orbit__label">{{ idleLabel }}</div>
                <div class="big tetris-orbit__word">{{ idleWord }}</div>
                <div class="tetris-orbit__line tetris-orbit__message">{{ idleText }}</div>
            </template>
        </div>

        <div class="tetris-orbit__sat" data-obs="1" style="left: 0; top: 36px">
            <tetris-temp-card
                label="Buse"
                :temperature="nozzle.temperature"
                :target="nozzle.target"
                :max-temp="nozzleMax" />
        </div>
        <div class="tetris-orbit__sat" data-obs="1" style="left: 0; bottom: 56px">
            <tetris-temp-card label="Plateau" :temperature="bed.temperature" :target="bed.target" :max-temp="bedMax" />
        </div>
        <div class="tetris-orbit__sat" data-obs="1" style="right: 0; top: 36px">
            <tetris-tool-card :tool="tools[0]" :buffer-found="bufferFound" />
        </div>
        <div class="tetris-orbit__sat" data-obs="1" style="right: 0; bottom: 56px">
            <tetris-tool-card :tool="tools[1]" :buffer-found="bufferFound" />
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisTempCard from '@/components/tetris/TetrisTempCard.vue'
import TetrisToolCard from '@/components/tetris/TetrisToolCard.vue'
import { readTool, TetrisTool, TOOLS } from '@/components/tetris/buffer'
import { formatClock, formatDuration, PAUSE_ORANGE, YELLOW } from '@/components/tetris/helpers'

const RING_RADIUS = 226
const DEFAULT_NOZZLE_MAX = 280
const DEFAULT_BED_MAX = 110

interface HeaterReading {
    temperature: number
    target: number
}

/** Home "orbit": the sphere with the print progress and the four cards around it */
@Component({
    components: { TetrisTempCard, TetrisToolCard },
})
export default class TetrisOrbit extends Mixins(TetrisMixin) {
    /** Scale of the stage, smaller when a panel is open or the screen is short */
    @Prop({ type: Number, default: 1 }) readonly scale!: number
    @Prop({ type: Boolean, default: false }) readonly shrunk!: boolean

    radius = RING_RADIUS

    get stageStyle(): Record<string, string> {
        return { transform: this.shrunk ? `scale(${this.scale})` : `scale(${this.scale}) translateY(40px)` }
    }

    get showProgress(): boolean {
        return this.klipperReadyForGui && this.printerIsPrinting
    }

    get progress(): number {
        return Math.max(0, Math.min(1, this.$store.getters['printer/printPercent'] ?? 0))
    }

    get percentText(): string {
        return String(Math.floor(this.progress * 100))
    }

    get ringColor(): string {
        return this.isPaused ? PAUSE_ORANGE : YELLOW
    }

    get ringDash(): string {
        const circumference = 2 * Math.PI * RING_RADIUS
        return `${(this.progress * circumference).toFixed(1)} ${circumference.toFixed(1)}`
    }

    get ringEnd(): { x: number; y: number } {
        const angle = -Math.PI / 2 + this.progress * 2 * Math.PI
        return { x: 240 + RING_RADIUS * Math.cos(angle), y: 240 + RING_RADIUS * Math.sin(angle) }
    }

    get ringLabel(): string {
        return this.showProgress ? `Progression ${this.percentText} %` : 'Imprimante au repos'
    }

    get sphereBackground(): string {
        if (this.showProgress && this.isPaused) {
            return 'radial-gradient(circle at 36% 30%,#F6E6D2 0%,#E2C3A0 28%,#B88B62 58%,#6E4B31 84%,#3A2617 100%)'
        }
        if (!this.klipperReadyForGui || this.printer_state === 'error') {
            return 'radial-gradient(circle at 36% 30%,#F3DED6 0%,#DDB3A6 28%,#B47D6C 58%,#6B4237 84%,#38221B 100%)'
        }

        return 'radial-gradient(circle at 36% 30%,#F2F0E6 0%,#DAD7C7 28%,#AEAB98 58%,#706E5E 84%,#3B3A30 100%)'
    }

    get layerText(): string {
        const current: number = this.$store.getters['printer/printCurrentLayer'] ?? 0
        const total: number = this.$store.getters['printer/printMaxLayers'] ?? 0
        if (this.isPaused) return total > 0 ? `% · en pause · couche ${current} / ${total}` : '% · en pause'

        return total > 0 ? `% · couche ${current} / ${total}` : '%'
    }

    get timeText(): string {
        const remaining: number = this.$store.getters['printer/estimatedTimeAvg'] ?? 0
        const eta: number = this.$store.getters['printer/estimatedTimeEta'] ?? 0
        if (remaining <= 0) return 'estimation en cours…'

        const end = eta > 0 ? ` · fin ${formatClock(new Date(eta))}` : ''
        return `encore ${formatDuration(remaining)}${end}`
    }

    get klipperWord(): string {
        if (!this.klippyIsConnected) return 'HORS LIGNE'

        const words: Record<string, string> = { shutdown: 'ARRÊT', error: 'ERREUR', startup: 'DÉMARRAGE' }
        return words[this.klipperState] ?? this.klipperState.toUpperCase()
    }

    get klipperMessage(): string {
        if (!this.klippyIsConnected) return 'Moonraker ne joint pas Klipper.'

        const message: string = this.$store.state.server.klippy_message ?? ''
        const firstLine = message.split('\n').find((line) => line.trim() !== '') ?? ''
        return firstLine.length > 120 ? firstLine.slice(0, 117) + '…' : firstLine
    }

    get idleLabel(): string {
        return this.printer_state === 'complete' ? 'Dernière impression' : 'Imprimante'
    }

    get idleWord(): string {
        const words: Record<string, string> = { complete: 'TERMINÉ', cancelled: 'ANNULÉ', error: 'ERREUR' }
        return words[this.printer_state] ?? 'PRÊTE'
    }

    get idleText(): string {
        const message: string = this.$store.state.printer.display_status?.message ?? ''
        if (message) return message

        const file: string = this.$store.state.printer.print_stats?.filename ?? ''
        if (file && ['complete', 'cancelled', 'error'].includes(this.printer_state)) {
            return (
                file
                    .replace(/\.gcode$/i, '')
                    .split('/')
                    .pop() ?? ''
            )
        }

        return 'Fichiers › G-codes pour lancer une impression'
    }

    get nozzle(): HeaterReading {
        const extruder = this.$store.state.printer.extruder
        return { temperature: extruder?.temperature ?? 0, target: extruder?.target ?? 0 }
    }

    get bed(): HeaterReading {
        const bed = this.$store.state.printer.heater_bed
        return { temperature: bed?.temperature ?? 0, target: bed?.target ?? 0 }
    }

    get nozzleMax(): number {
        return this.$store.state.printer.configfile?.settings?.extruder?.max_temp ?? DEFAULT_NOZZLE_MAX
    }

    get bedMax(): number {
        return this.$store.state.printer.configfile?.settings?.heater_bed?.max_temp ?? DEFAULT_BED_MAX
    }

    get bufferFound(): boolean {
        return Object.keys(this.bufferSources.buffer).length > 0
    }

    get tools(): TetrisTool[] {
        return TOOLS.map((tool) => readTool(this.bufferSources, tool))
    }

    restart(command: string): void {
        this.$store.dispatch('printer/sendGcode', command)
    }
}
</script>

<style scoped>
.tetris-orbit {
    position: relative;
    width: 100%;
    max-width: 1000px;
    height: 640px;
    margin: 22px auto 0;
    transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
    transform-origin: 50% 0;
}

.tetris-orbit__cross {
    position: absolute;
    width: 14px;
    height: 14px;
}

.tetris-orbit__cross::before,
.tetris-orbit__cross::after {
    content: '';
    position: absolute;
    background: #9c9b8c;
}

.tetris-orbit__cross::before {
    left: 6px;
    top: 0;
    width: 1px;
    height: 14px;
}

.tetris-orbit__cross::after {
    top: 6px;
    left: 0;
    width: 14px;
    height: 1px;
}

.tetris-orbit__sphere {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 380px;
    height: 380px;
    margin: -190px 0 0 -190px;
    border-radius: 50%;
    overflow: hidden;
    box-shadow:
        inset -34px -46px 90px rgba(0, 0, 0, 0.55),
        inset 10px 14px 40px rgba(255, 255, 255, 0.08),
        0 30px 80px rgba(0, 0, 0, 0.45);
    animation: tetris-breathe 9s ease-in-out infinite;
    transition: background 1s;
}

.tetris-orbit__sphere svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0.5;
    mix-blend-mode: multiply;
}

.tetris-orbit__ring {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 480px;
    height: 480px;
    margin: -240px 0 0 -240px;
}

.tetris-orbit__arc {
    transition:
        stroke-dasharray 1s,
        stroke 1s;
}

.tetris-orbit__center {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 300px;
    transform: translate(-50%, -50%);
    text-align: center;
    color: #0e0f0a;
}

.tetris-orbit__label {
    color: #3a392f !important;
}

.tetris-orbit__percent {
    font-size: 128px;
    margin-top: 6px;
}

.tetris-orbit__word {
    font-size: 64px;
    margin-top: 8px;
}

.tetris-orbit__line {
    font-size: 17px;
    font-weight: 600;
    margin-top: 6px;
}

.tetris-orbit__subline {
    font-size: 14px;
    color: #3a392f;
    margin-top: 3px;
}

.tetris-orbit__message {
    font-size: 14px;
    font-weight: 500;
    color: #2a2920;
}

.tetris-orbit__buttons {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    margin-top: 12px;
}

.tetris-orbit__btn {
    height: 34px;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid #0e0f0a;
    background: #0e0f0a;
    color: #d4ff00 !important;
    font:
        600 12px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
}

.tetris-orbit__btn--ghost {
    background: transparent;
    color: #0e0f0a !important;
}

.tetris-orbit__sat {
    position: absolute;
    min-width: 200px;
    padding: 16px 20px;
    border-radius: 22px;
    background: rgba(18, 19, 14, 0.55);
    border: 1px solid rgba(240, 238, 227, 0.09);
    backdrop-filter: blur(16px);
    transition:
        transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1),
        border-color 0.4s;
}

.tetris-orbit__sat:hover {
    transform: translateY(-4px);
    border-color: rgba(212, 255, 0, 0.35);
}

@keyframes tetris-breathe {
    0%,
    100% {
        transform: scale(1);
    }
    50% {
        transform: scale(1.015);
    }
}
</style>
