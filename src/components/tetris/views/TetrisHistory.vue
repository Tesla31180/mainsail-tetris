<template>
    <div>
        <div class="scroll tetris-history__list">
            <div v-for="job in jobs" :key="job.job_id" class="act tetris-history__row">
                <span class="tetris-history__names">
                    <span>{{ jobName(job) }}</span>
                    <span class="mono tetris-history__hint">{{ jobHint(job) }}</span>
                </span>
                <span class="mono" :style="{ color: statusColor(job.status) }">{{ statusText(job.status) }}</span>
            </div>
            <div v-if="!jobs.length" class="empty">Aucune impression dans l’historique.</div>
        </div>
        <button class="act tetris-history__all" @click="$router.push('/history')">
            Tout l’historique et les statistiques
            <span class="mono">Mainsail</span>
        </button>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { ServerHistoryStateJob } from '@/store/server/history/types'
import { formatDuration, MUTED, ORANGE, YELLOW } from '@/components/tetris/helpers'

const MAX_JOBS = 20

/** Fichiers › Historique: the last prints */
@Component
export default class TetrisHistory extends Mixins(TetrisMixin) {
    get jobs(): ServerHistoryStateJob[] {
        const jobs: ServerHistoryStateJob[] = this.$store.state.server.history?.jobs ?? []

        return [...jobs].sort((a, b) => b.start_time - a.start_time).slice(0, MAX_JOBS)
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

        return `${start}${duration}`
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
        if (status === 'completed' || status === 'in_progress') return YELLOW
        if (status === 'cancelled') return MUTED

        return ORANGE
    }
}
</script>

<style scoped>
.tetris-history__list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 290px;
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
}

.tetris-history__hint {
    font-size: 10px;
}

.tetris-history__all {
    width: 100%;
    margin-top: 10px;
}
</style>
