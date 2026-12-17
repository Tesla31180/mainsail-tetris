<template>
    <div class="tetris-history" :class="{ 'tetris-history--compact': compact }">
        <div v-if="!compact" class="tetris-history__totals">
            <div v-for="total in totals" :key="total.label" class="card">
                <div class="mono">{{ total.label }}</div>
                <div class="dot tetris-history__total">
                    {{ total.value }}
                    <span>{{ total.unit }}</span>
                </div>
            </div>
        </div>

        <div class="tetris-history__body">
            <div v-if="!compact" class="card tetris-history__chart">
                <div class="t-row tetris-history__chart-head">
                    <span class="mono">Impressions par semaine</span>
                    <span class="note">
                        <i class="tetris-history__key" />
                        réussies ·
                        <i class="tetris-history__key tetris-history__key--ko" />
                        ratées
                    </span>
                </div>
                <svg
                    viewBox="0 0 720 300"
                    role="img"
                    :aria-label="`Impressions des ${weeks.length} dernières semaines`">
                    <line x1="10" y1="270" x2="710" y2="270" stroke="rgba(243, 235, 221,.16)" />
                    <g v-for="(week, index) in weeks" :key="week.label">
                        <rect
                            :x="barX(index)"
                            :y="270 - barHeight(week.ok + week.ko)"
                            :width="barWidth"
                            :height="barHeight(week.ok)"
                            rx="4"
                            fill="#FFB01F">
                            <title>{{ week.label }} : {{ week.ok }} réussie(s), {{ week.ko }} ratée(s)</title>
                        </rect>
                        <rect
                            :x="barX(index)"
                            :y="270 - barHeight(week.ko)"
                            :width="barWidth"
                            :height="barHeight(week.ko)"
                            rx="2"
                            fill="#FF5E1A" />
                        <text
                            :x="barX(index) + barWidth / 2"
                            y="290"
                            fill="#7D7262"
                            font-size="10"
                            text-anchor="middle"
                            font-family="JetBrains Mono Variable, monospace">
                            {{ week.label }}
                        </text>
                    </g>
                </svg>
            </div>

            <div class="tetris-history__list">
                <div v-if="!compact" class="t-row">
                    <button
                        v-for="option in filters"
                        :key="option.id"
                        :class="{ chip: true, 'chip--on': filter === option.id }"
                        @click="filter = option.id">
                        {{ option.label }}
                    </button>
                    <span class="tetris-history__spacer" />
                    <button class="chip" @click="exportCsv">↓ Exporter CSV</button>
                </div>
                <div class="scroll tetris-history__rows">
                    <div v-for="job in shownJobs" :key="job.job_id" class="act tetris-history__row">
                        <span class="tetris-history__names">
                            <span>{{ jobName(job) }}</span>
                            <span class="mono tetris-history__hint">{{ jobHint(job) }}</span>
                        </span>
                        <span class="mono" :style="{ color: statusColor(job.status) }">
                            {{ statusText(job.status) }}
                        </span>
                        <button
                            v-if="!compact && job.exists && job.status !== 'in_progress'"
                            class="chip"
                            :disabled="printerIsPrinting"
                            @click="reprint(job)">
                            ↻ Relancer
                        </button>
                    </div>
                    <div v-if="!shownJobs.length" class="empty">Aucune impression dans l’historique.</div>
                </div>
            </div>
        </div>

        <tetris-start-dialog v-model="showStart" :file="startFile" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisStartDialog from '@/components/tetris/views/TetrisStartDialog.vue'
import { ServerHistoryStateJob } from '@/store/server/history/types'
import { FileStateGcodefile } from '@/store/files/types'
import { formatDuration, formatNumber, MUTED, ORANGE, YELLOW } from '@/components/tetris/helpers'

const WEEKS = 12
const WEEK = 7 * 24 * 3600 * 1000
const COMPACT_JOBS = 8
const OK_STATUSES = ['completed', 'in_progress']

type Filter = 'all' | 'ok' | 'ko'

/** A print that went wrong; a cancelled print was stopped on purpose and does not count */
function isFailed(status: string): boolean {
    return !OK_STATUSES.includes(status) && status !== 'cancelled'
}

/** Fichiers › Historique: totals, prints per week, the list of prints with « relancer » */
@Component({
    components: { TetrisStartDialog },
})
export default class TetrisHistory extends Mixins(TetrisMixin) {
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    filter: Filter = 'all'
    showStart = false
    startFile: FileStateGcodefile | null = null
    barWidth = 34

    filters: { id: Filter; label: string }[] = [
        { id: 'all', label: 'Toutes' },
        { id: 'ok', label: 'Terminées' },
        { id: 'ko', label: 'Ratées' },
    ]

    get jobs(): ServerHistoryStateJob[] {
        const jobs: ServerHistoryStateJob[] = this.$store.state.server.history?.jobs ?? []
        return [...jobs].sort((a, b) => b.start_time - a.start_time)
    }

    get shownJobs(): ServerHistoryStateJob[] {
        const jobs = this.jobs.filter((job) => {
            if (this.filter === 'ok') return job.status === 'completed'
            if (this.filter === 'ko') return isFailed(job.status)
            return true
        })

        return this.compact ? jobs.slice(0, COMPACT_JOBS) : jobs
    }

    get totals(): { label: string; value: string; unit: string }[] {
        const totals = this.$store.state.server.history?.job_totals
        const finished = this.jobs.filter((job) => job.status !== 'in_progress')
        const ok = finished.filter((job) => job.status === 'completed').length
        const failed = finished.filter((job) => isFailed(job.status)).length
        const rate = ok + failed ? Math.round((ok / (ok + failed)) * 100) : 0

        return [
            { label: 'Impressions', value: String(totals?.total_jobs ?? this.jobs.length), unit: '' },
            { label: 'Temps d’impression', value: formatNumber((totals?.total_print_time ?? 0) / 3600), unit: 'h' },
            { label: 'Filament', value: formatNumber((totals?.total_filament_used ?? 0) / 1e6, 1), unit: 'km' },
            { label: 'Réussite', value: String(rate), unit: '%' },
        ]
    }

    get weeks(): { label: string; ok: number; ko: number }[] {
        const now = Date.now()
        return Array.from({ length: WEEKS }, (_, index) => {
            const end = now - (WEEKS - 1 - index) * WEEK
            const start = end - WEEK
            const inWeek = this.jobs.filter((job) => job.start_time * 1000 >= start && job.start_time * 1000 < end)
            const label = new Date(start).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })

            return {
                label,
                ok: inWeek.filter((job) => OK_STATUSES.includes(job.status)).length,
                ko: inWeek.filter((job) => isFailed(job.status)).length,
            }
        })
    }

    get maxWeek(): number {
        return Math.max(1, ...this.weeks.map((week) => week.ok + week.ko))
    }

    barX(index: number): number {
        return 20 + index * 58
    }

    barHeight(count: number): number {
        return (count / this.maxWeek) * 240
    }

    jobName(job: ServerHistoryStateJob): string {
        return (
            job.filename
                .replace(/\.gcode$/i, '')
                .split('/')
                .pop() ?? job.filename
        )
    }

    jobHint(job: ServerHistoryStateJob): string {
        const start = new Date(job.start_time * 1000).toLocaleString('fr-FR', {
            dateStyle: 'short',
            timeStyle: 'short',
        })
        const duration = job.print_duration > 0 ? ` · ${formatDuration(job.print_duration)}` : ''
        const filament = job.filament_used > 0 ? ` · ${formatNumber(job.filament_used / 1000, 1)} m` : ''

        return `${start}${duration}${filament}`
    }

    statusText(status: string): string {
        const texts: Record<string, string> = {
            completed: 'terminé',
            cancelled: 'annulé',
            error: 'erreur',
            klippy_shutdown: 'arrêt klipper',
            klippy_disconnect: 'déconnexion',
            interrupted: 'interrompu',
            in_progress: 'en cours',
        }

        return texts[status] ?? status
    }

    statusColor(status: string): string {
        if (OK_STATUSES.includes(status)) return YELLOW
        if (status === 'cancelled') return MUTED

        return ORANGE
    }

    reprint(job: ServerHistoryStateJob): void {
        const file: FileStateGcodefile | null = this.$store.getters['files/getGcodeFile'](job.filename)
        if (!file) return

        this.startFile = file
        this.showStart = true
    }

    exportCsv(): void {
        const rows = [
            ['fichier', 'debut', 'duree_s', 'filament_mm', 'etat'],
            ...this.shownJobs.map((job) => [
                job.filename,
                new Date(job.start_time * 1000).toISOString(),
                String(Math.round(job.print_duration)),
                String(Math.round(job.filament_used)),
                job.status,
            ]),
        ]
        const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(';')).join('\n')
        const link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
        link.download = 'historique_impressions.csv'
        link.click()
        URL.revokeObjectURL(link.href)
    }
}
</script>

<style scoped>
.tetris-history {
    display: flex;
    flex-direction: column;
    gap: 14px;
    height: 100%;
    min-height: 0;
}

.tetris-history__totals {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
}

.tetris-history__totals .mono {
    font-size: 9.5px;
}

.tetris-history__total {
    font-size: 38px;
    margin-top: 6px;
}

.tetris-history__total span {
    font-size: 16px;
}

.tetris-history__body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    gap: 14px;
    flex: 1;
    min-height: 0;
}

.tetris-history--compact .tetris-history__body {
    grid-template-columns: minmax(0, 1fr);
}

.tetris-history__chart {
    align-self: start;
}

.tetris-history__chart-head {
    justify-content: space-between;
    margin-bottom: 8px;
}

.tetris-history__key {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 2px;
    background: #ffb01f;
}

.tetris-history__key--ko {
    background: #ff5e1a;
}

.tetris-history__list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
}

.tetris-history__spacer {
    flex: 1;
}

.tetris-history__rows {
    flex: 1;
    min-height: 0;
    max-height: 100%;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-right: 4px;
}

.tetris-history__row {
    flex: none;
    min-height: 52px;
    cursor: default;
}

.tetris-history__names {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;
}

.tetris-history__hint {
    font-size: 10px !important;
}
</style>
