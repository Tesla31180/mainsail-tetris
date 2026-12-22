<template>
    <div>
        <div class="grid-stats">
            <div v-for="board in boards" :key="board.key" class="card">
                <div class="mono">{{ board.label }}</div>
                <div class="dot tetris-boards__value">{{ board.value }}</div>
                <div class="tetris-boards__note" :style="{ color: board.noteColor }">{{ board.note }}</div>
            </div>
        </div>
        <div class="t-row tetris-boards__foot">
            <button v-if="hasCommand('MCU_VERSIONS')" class="act" @click="versions">Comparer les versions</button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { PrinterStateMcu } from '@/store/printer/types'
import { MUTED, ORANGE, YELLOW } from '@/components/tetris/helpers'

const LOAD_WARNING = 60

interface BoardCard {
    key: string
    label: string
    value: string
    note: string
    noteColor: string
}

/** Machine › Cartes: the Klipper MCUs, the buffer XIAO and the Raspberry Pi */
@Component
export default class TetrisBoards extends Mixins(TetrisMixin) {
    get mcus(): PrinterStateMcu[] {
        return this.$store.getters['printer/mcus'] ?? []
    }

    get boards(): BoardCard[] {
        const cards: BoardCard[] = this.mcus.map((mcu) => {
            const temperature = mcu.tempSensor ? ` · ${mcu.tempSensor.temperature} °C` : ''
            const version = mcu.version.replace(/^v/, '').split('-').slice(0, 2).join('-')
            return {
                key: mcu.name,
                label:
                    mcu.name === 'mcu' ? `mcu · ${mcu.chip ?? 'carte principale'}` : `${mcu.name} · ${mcu.chip ?? ''}`,
                value: 'v' + version.split('.').slice(0, 2).join('.'),
                note: `${version} · charge ${mcu.loadPercent} %${temperature}`,
                noteColor: mcu.loadPercent > LOAD_WARNING ? ORANGE : YELLOW,
            }
        })

        const xiaoVersion = this.xiaoVersion
        if (Object.keys(this.bufferSources.buffer).length) {
            cards.push({
                key: 'xiao',
                label: 'XIAO RP2040 · buffer',
                value: xiaoVersion ?? '?',
                note: xiaoVersion ? 'version publiée par le buffer' : 'version : MCU_VERSIONS',
                noteColor: xiaoVersion ? YELLOW : MUTED,
            })
        }

        const cpuTemp: number | null = this.$store.state.server.cpu_temp ?? null
        const cpu: number | null = this.$store.state.server.system_cpu_usage?.cpu ?? null
        cards.push({
            key: 'pi',
            label: 'Raspberry Pi',
            value: cpuTemp !== null ? `${Math.round(cpuTemp)}°` : '—',
            note: cpu !== null ? `${Math.round(cpu)} % CPU` : 'hôte Moonraker',
            noteColor: MUTED,
        })

        return cards
    }

    versions(): void {
        this.sendGcode('MCU_VERSIONS')
        this.say('La réponse arrive dans la console.')
    }

    /** Firmware version of the buffer, if the Klipper module publishes it */
    get xiaoVersion(): string | null {
        const buffer = this.bufferSources.buffer
        const key = Object.keys(buffer).find((name) => /(fw|firmware)?_?version|^fw$/i.test(name))
        const value = key ? buffer[key] : null

        return typeof value === 'string' || typeof value === 'number' ? String(value) : null
    }
}
</script>

<style scoped>
.tetris-boards__value {
    font-size: 34px;
    margin-top: 8px;
}

.tetris-boards__note {
    font-size: var(--t-small);
    margin-top: 6px;
}

.tetris-boards__foot {
    margin: 12px 0 0;
}
</style>
