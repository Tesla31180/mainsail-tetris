<template>
    <header class="tetris-header">
        <div>
            <div class="tetris-header__logo">
                <span class="big tetris-header__title">TETRIS</span>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <circle cx="8" cy="8" r="6.5" fill="none" stroke="#D4FF00" stroke-width="3" />
                </svg>
            </div>
            <div class="tetris-header__meta">
                <svg width="74" height="14" viewBox="0 0 74 14" aria-hidden="true">
                    <g fill="#9C9B8C">
                        <rect v-for="(bar, index) in barcode" :key="index" :x="bar[0]" :width="bar[1]" height="14" />
                    </g>
                </svg>
                <span class="mono">{{ machineLabel }}</span>
                <span v-if="filename" class="mono tetris-header__file">« {{ filename }} »</span>
            </div>
        </div>
        <div class="tetris-header__right">
            <button
                v-if="showMini"
                class="tetris-header__mini"
                title="Revenir à l’accueil"
                aria-label="Revenir à l’accueil"
                @click="$emit('home')">
                <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
                    <circle cx="17" cy="17" r="13" :fill="isPaused ? '#E2C3A0' : '#CFCBB8'" />
                    <circle cx="17" cy="17" r="15" fill="none" stroke="rgba(240,238,227,.16)" stroke-width="2" />
                    <circle
                        cx="17"
                        cy="17"
                        r="15"
                        fill="none"
                        :stroke="isPaused ? '#FF8A3D' : '#D4FF00'"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        :stroke-dasharray="miniDash"
                        transform="rotate(-90 17 17)" />
                </svg>
                <span class="dot tetris-header__mini-pct">
                    {{ miniPercent }}
                    <span>%</span>
                </span>
                <span class="mono tetris-header__mini-text">{{ miniText }}</span>
            </button>
            <button
                v-if="saveConfigPending"
                class="chip tetris-header__save"
                :disabled="printerIsPrinting"
                title="Des réglages attendent SAVE_CONFIG (Klipper redémarre)"
                @click="saveConfig">
                Enregistrer la config
            </button>
            <span class="mono">{{ clock }}</span>
            <span class="tetris-header__state" :style="stateStyle">{{ stateLabel }}</span>
            <button class="tetris-header__stop" @click="btnEmergencyStop">ARRÊT D'URGENCE</button>
        </div>
        <emergency-stop-dialog v-model="showEmergencyStopDialog" />
    </header>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import EmergencyStopDialog from '@/components/dialogs/EmergencyStopDialog.vue'
import { formatClock, formatDuration, PAUSE_ORANGE, YELLOW } from '@/components/tetris/helpers'

const CLOCK_INTERVAL = 10 * 1000

@Component({
    components: { EmergencyStopDialog },
})
export default class TetrisHeader extends Mixins(TetrisMixin) {
    /** a large panel hides the sphere: its progress moves into the header */
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    barcode: [number, number][] = [
        [0, 2], [4, 1], [7, 3], [12, 1], [15, 2], [19, 1], [22, 4], [28, 1], [31, 2], [35, 1],
        [38, 3], [43, 1], [46, 2], [50, 1], [53, 4], [59, 1], [62, 2], [66, 1], [69, 3],
    ] // prettier-ignore

    showEmergencyStopDialog = false
    now = new Date()
    clockTimer: ReturnType<typeof setInterval> | null = null

    get showMini(): boolean {
        return this.compact && this.klipperReadyForGui && this.printerIsPrinting
    }

    get miniProgress(): number {
        return Math.max(0, Math.min(1, this.$store.getters['printer/printPercent'] ?? 0))
    }

    get miniPercent(): string {
        return String(Math.floor(this.miniProgress * 100))
    }

    get miniDash(): string {
        const circumference = 2 * Math.PI * 15
        return `${(this.miniProgress * circumference).toFixed(1)} ${circumference.toFixed(1)}`
    }

    get miniText(): string {
        const current: number = this.$store.getters['printer/printCurrentLayer'] ?? 0
        const total: number = this.$store.getters['printer/printMaxLayers'] ?? 0
        const remaining: number = this.$store.getters['printer/estimatedTimeAvg'] ?? 0
        const parts = [
            total > 0 ? `couche ${current}/${total}` : '',
            remaining > 0 ? `encore ${formatDuration(remaining)}` : '',
        ]
        if (this.isPaused) parts.unshift('en pause')

        return parts.filter(Boolean).join(' · ')
    }

    get clock(): string {
        return formatClock(this.now)
    }

    get machineLabel(): string {
        const version = (this.$store.state.printer.software_version ?? '').split('-').slice(0, 2).join('-')
        const max = this.$store.state.printer.toolhead?.axis_maximum ?? []
        const course = max.length >= 3 ? ` · ${Math.round(max[0])} × ${Math.round(max[1])}` : ''

        return `${this.klipperAppName} ${version}${course}`.trim()
    }

    get filename(): string {
        if (!this.printerIsPrinting) return ''

        const file: string = this.$store.state.printer.print_stats?.filename ?? ''
        return (
            file
                .replace(/\.gcode$/i, '')
                .split('/')
                .pop() ?? ''
        )
    }

    get saveConfigPending(): boolean {
        return this.$store.state.printer.configfile?.save_config_pending ?? false
    }

    get stateLabel(): string {
        if (!this.klipperReadyForGui) return `KLIPPER · ${this.klipperState.toUpperCase() || 'HORS LIGNE'}`

        const labels: Record<string, string> = {
            printing: 'EN IMPRESSION',
            paused: 'EN PAUSE',
            complete: 'TERMINÉ',
            cancelled: 'ANNULÉ',
            error: 'ERREUR',
            standby: 'PRÊTE',
            ready: 'PRÊTE',
            idle: 'PRÊTE',
        }

        return labels[this.printer_state] ?? this.printer_state.toUpperCase()
    }

    get stateStyle(): Record<string, string> {
        if (!this.klipperReadyForGui || this.printer_state === 'error')
            return { background: '#FF5A3C', color: '#1A0705' }
        if (this.printer_state === 'paused') return { background: PAUSE_ORANGE, color: '#1A0E05' }
        if (this.printer_state === 'printing') return { background: YELLOW, color: '#0E0F0A' }

        return { background: 'transparent', color: '#F0EEE3', boxShadow: 'inset 0 0 0 1px rgba(240,238,227,.25)' }
    }

    mounted(): void {
        this.clockTimer = setInterval(() => (this.now = new Date()), CLOCK_INTERVAL)
    }

    beforeDestroy(): void {
        if (this.clockTimer) clearInterval(this.clockTimer)
    }

    btnEmergencyStop(): void {
        if (this.$store.state.gui.uiSettings.confirmOnEmergencyStop) {
            this.showEmergencyStopDialog = true
            return
        }

        this.emergencyStop()
    }

    async emergencyStop(): Promise<void> {
        try {
            await this.$socket.request('printer.emergency_stop', undefined, { loading: 'topbarEmergencyStop' })
        } catch (e) {
            window.console.error('[Tetris] Failed to send the emergency stop', e)
        }
    }

    saveConfig(): void {
        this.sendGcode('SAVE_CONFIG')
    }
}
</script>

<style scoped>
.tetris-header {
    position: relative;
    z-index: 3;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    flex-wrap: wrap;
}

.tetris-header__logo {
    display: flex;
    align-items: flex-start;
    gap: 4px;
}

.tetris-header__logo svg {
    margin-top: 4px;
}

.tetris-header__title {
    font-size: 54px;
    letter-spacing: 0.02em;
    color: #f0eee3;
}

.tetris-header__meta {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 8px;
    flex-wrap: wrap;
}

.tetris-header__file {
    color: #d4ff00;
}

.tetris-header__right {
    display: flex;
    gap: 10px;
    align-items: center;
}

.tetris-header__mini {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 42px;
    padding: 0 14px 0 4px;
    border-radius: 999px;
    border: 1px solid rgba(240, 238, 227, 0.1);
    background: rgba(18, 19, 14, 0.55);
    cursor: pointer;
}

.tetris-header__mini-pct {
    font-size: 24px;
    color: #f0eee3;
}

.tetris-header__mini-pct span {
    font-size: 13px;
}

.tetris-header__mini-text {
    font-size: 10px !important;
}

.tetris-header__state {
    height: 30px;
    display: inline-flex;
    align-items: center;
    padding: 0 12px;
    border-radius: 999px;
    font:
        500 11px 'JetBrains Mono Variable',
        monospace;
    letter-spacing: 0.12em;
}

.tetris-header__save {
    height: 30px;
    border-color: rgba(212, 255, 0, 0.5);
    color: #d4ff00;
}

.tetris-header__stop {
    height: 42px;
    padding: 0 18px;
    border-radius: 999px;
    border: 1px solid #ff5a3c;
    background: rgba(255, 90, 60, 0.12);
    color: #ffb8a8 !important;
    font:
        600 12px 'JetBrains Mono Variable',
        monospace !important;
    letter-spacing: 0.12em !important;
    cursor: pointer;
    transition: background 0.25s;
}

.tetris-header__stop:hover {
    background: rgba(255, 90, 60, 0.28);
}
</style>
