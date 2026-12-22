<template>
    <div class="tetris-system tetris-system--full">
        <div class="tetris-system__col">
            <section>
                <div class="mono tetris-system__title">Raspberry Pi · {{ hostName }}</div>
                <div class="tetris-system__stats">
                    <div v-for="stat in hostStats" :key="stat.label" class="card">
                        <div class="mono">{{ stat.label }}</div>
                        <div class="dot tetris-system__stat">
                            {{ stat.value }}
                            <span>{{ stat.unit }}</span>
                        </div>
                        <div class="bar"><i :style="{ width: stat.percent + '%', background: stat.color }" /></div>
                        <div class="note">{{ stat.hint }}</div>
                    </div>
                </div>
            </section>

            <section>
                <div class="mono tetris-system__title">Services</div>
                <div class="tetris-system__services">
                    <div v-for="service in services" :key="service.name" class="tetris-system__service">
                        <span class="tetris-system__led" :style="{ background: service.color }" />
                        <span class="tetris-system__service-name">{{ service.name }}</span>
                        <span class="mono">{{ service.state }}</span>
                        <span class="t-row">
                            <button
                                class="chip"
                                :class="{ 'chip--danger': armed === `restart:${service.name}` }"
                                :disabled="printerIsPrinting"
                                @click="serviceAction('restart', service.name)">
                                {{ armed === `restart:${service.name}` ? 'Confirmer ?' : '↻' }}
                            </button>
                            <button
                                v-if="service.stoppable"
                                class="chip"
                                :class="{
                                    'chip--danger': armed === `${service.active ? 'stop' : 'start'}:${service.name}`,
                                }"
                                :disabled="printerIsPrinting"
                                @click="serviceAction(service.active ? 'stop' : 'start', service.name)">
                                {{
                                    armed === `${service.active ? 'stop' : 'start'}:${service.name}`
                                        ? 'Confirmer ?'
                                        : service.active
                                          ? '■'
                                          : '▶'
                                }}
                            </button>
                        </span>
                    </div>
                    <div v-if="!services.length" class="empty">Liste des services indisponible.</div>
                </div>
            </section>
        </div>

        <div class="tetris-system__col">
            <section>
                <div class="mono tetris-system__title">Journaux</div>
                <div class="t-row">
                    <a
                        v-for="log in logs"
                        :key="log"
                        class="chip tetris-system__log"
                        :href="logUrl(log)"
                        target="_blank"
                        rel="noopener">
                        ↓ {{ log }}.log
                    </a>
                </div>
            </section>

            <section>
                <div class="mono tetris-system__title">Raspberry Pi</div>
                <div class="grid-actions">
                    <button
                        v-for="action in hostActions"
                        :key="action.id"
                        :class="{ act: true, 'act--confirm': armed === action.id }"
                        :disabled="printerIsPrinting"
                        @click="runHost(action.id)">
                        {{ armed === action.id ? 'Confirmer ?' : action.label }}
                    </button>
                </div>
            </section>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { formatFilesize } from '@/plugins/helpers'
import { MUTED, ORANGE, YELLOW } from '@/components/tetris/helpers'

const CONFIRM_TIMEOUT = 4000
/** Services that would cut the connection of this page if stopped */
const NOT_STOPPABLE = ['moonraker']
const LOGS = ['klippy', 'moonraker', 'crowsnest', 'sonar']

type HostAction = 'reboot' | 'shutdown'
type ServiceAction = 'restart' | 'stop' | 'start'

/** Fill colour of a usage bar: yellow while comfortable, orange when high */
function usageColor(percent: number): string {
    return percent >= 85 ? ORANGE : YELLOW
}

/** Machine › Système › Raspberry Pi: its load, its services, the logs, restart or shut down */
@Component
export default class TetrisSystem extends Mixins(TetrisMixin) {
    logs = LOGS
    armed: string | null = null
    armTimer: ReturnType<typeof setTimeout> | null = null

    hostActions: { id: HostAction; label: string }[] = [
        { id: 'reboot', label: 'Redémarrer le Pi' },
        { id: 'shutdown', label: 'Éteindre le Pi' },
    ]

    get hostName(): string {
        return this.$store.state.server.system_info?.distribution?.name ?? 'hôte'
    }

    get hostStats(): { label: string; value: string; unit: string; percent: number; color: string; hint: string }[] {
        const server = this.$store.state.server
        const printer = this.$store.state.printer
        const cpuInfo = server.system_info?.cpu_info

        const cpu = Math.round(server.system_cpu_usage?.cpu ?? 0)
        const load = Math.round((printer.system_stats?.sysload ?? 0) * 100) / 100

        const memTotal = (cpuInfo?.total_memory ?? 0) * 1024
        const memAvail = (printer.system_stats?.memavail ?? 0) * 1024
        const memUsed = memTotal > 0 && memAvail > 0 ? memTotal - memAvail : 0
        const memPercent = memTotal > 0 ? Math.round((memUsed / memTotal) * 100) : 0

        const disk = this.$store.getters['files/getDirectory']('gcodes')?.disk_usage ?? { used: 0, total: 0, free: 0 }
        const diskPercent = disk.total > 0 ? Math.round((disk.used / disk.total) * 100) : 0

        const sensor = this.$store.getters['printer/hostTempSensor']
        const temp = Math.round(Number(sensor?.temperature ?? server.cpu_temp ?? 0))

        return [
            {
                label: 'Processeur',
                value: String(cpu),
                unit: '%',
                percent: cpu,
                color: usageColor(cpu),
                hint: `charge ${load}`,
            },
            {
                label: 'Mémoire',
                value: String(memPercent),
                unit: '%',
                percent: memPercent,
                color: usageColor(memPercent),
                hint: memTotal ? `${formatFilesize(memUsed)} / ${formatFilesize(memTotal)}` : '—',
            },
            {
                label: 'Disque',
                value: String(diskPercent),
                unit: '%',
                percent: diskPercent,
                color: usageColor(diskPercent),
                hint: disk.total ? `${formatFilesize(disk.free)} libres` : '—',
            },
            {
                label: 'Température',
                value: temp ? String(temp) : '—',
                unit: '°C',
                percent: Math.min(100, (temp / 85) * 100),
                color: temp >= 70 ? ORANGE : YELLOW,
                hint: temp >= 70 ? 'chaud, vérifier la ventilation' : 'processeur du Pi',
            },
        ]
    }

    get services(): { name: string; state: string; active: boolean; color: string; stoppable: boolean }[] {
        const info = this.$store.state.server.system_info
        const available: string[] = info?.available_services ?? []
        const states: Record<string, { active_state: string; sub_state: string }> = info?.service_state ?? {}

        return available.map((name) => {
            const state = states[name]
            const active = state?.active_state === 'active'
            return {
                name,
                state: state ? `${state.active_state} · ${state.sub_state}` : 'inconnu',
                active,
                color: active ? YELLOW : state ? ORANGE : MUTED,
                stoppable: !NOT_STOPPABLE.includes(name),
            }
        })
    }

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }

    logUrl(name: string): string {
        const path = ['klippy', 'moonraker'].includes(name) ? '/server/files/' : '/server/files/logs/'
        return `${this.apiUrl}${path}${name}.log`
    }

    /** First click arms the action, the second one (within 4 s) runs it */
    arm(id: string): boolean {
        if (this.armed === id) {
            this.armed = null
            return true
        }

        this.armed = id
        if (this.armTimer) clearTimeout(this.armTimer)
        this.armTimer = setTimeout(() => (this.armed = null), CONFIRM_TIMEOUT)
        return false
    }

    async serviceAction(action: ServiceAction, service: string): Promise<void> {
        if (!this.arm(`${action}:${service}`)) return

        try {
            await this.$socket.request(`machine.services.${action}`, { service })
        } catch (e) {
            window.console.error(`[Tetris] machine.services.${action} ${service} failed`, e)
        }
    }

    async runHost(action: HostAction): Promise<void> {
        if (!this.arm(action)) return

        try {
            await this.$socket.request(action === 'reboot' ? 'machine.reboot' : 'machine.shutdown')
        } catch (e) {
            window.console.error(`[Tetris] machine.${action} failed`, e)
        }
    }
}
</script>

<style scoped>
.tetris-system {
    display: flex;
    flex-direction: column;
    gap: 18px;
}

.tetris-system--full {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 26px;
    align-items: start;
}

.tetris-system__col {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
}

.tetris-system__title {
    margin-bottom: 8px;
    color: #ffb01f !important;
}

.tetris-system__title-row {
    justify-content: space-between;
    margin-bottom: 8px;
}

.tetris-system__title-row .tetris-system__title {
    margin-bottom: 0;
}

.tetris-system__stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
}

.tetris-system__stat {
    font-size: 32px;
    margin: 4px 0 6px;
}

.tetris-system__stat span {
    font-size: var(--t-small);
}

.tetris-system__services {
    display: flex;
    flex-direction: column;
}

.tetris-system__service,
.tetris-system__limit {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid rgba(243, 235, 221, 0.06);
}

.tetris-system__limit {
    justify-content: space-between;
}

.tetris-system__limit .note {
    display: block;
}

.tetris-system__led {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
}

.tetris-system__service-name {
    flex: 1;
    min-width: 0;
}

.tetris-system__limit-value {
    min-width: 58px;
    text-align: right;
    font-size: 22px;
}

.tetris-system__endstops {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: 8px;
}

.tetris-system__wide {
    grid-column: 1 / -1;
}

.tetris-system__endstop {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.tetris-system__log {
    text-decoration: none;
    display: inline-flex;
    align-items: center;
}

.tetris-system__links {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tetris-system__links .chip {
    height: 32px;
    font-size: var(--t-small);
}
</style>
