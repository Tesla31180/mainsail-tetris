<template>
    <section class="t-window" :aria-label="title" :style="{ transform: `translate(${x}px, ${y}px)` }">
        <button
            class="t-window__grip"
            :aria-label="`Déplacer ${title.toLowerCase()} : glisser, ou flèches du clavier`"
            title="Glisser pour déplacer, double-clic pour ouvrir en grand"
            @pointerdown.prevent="$emit('grab', $event)"
            @dblclick="open"
            @keydown="onKey">
            {{ title }}
        </button>
        <button class="t-close" :aria-label="`Retirer ${title.toLowerCase()} de l’accueil`" @click="$emit('remove')">
            ×
        </button>
        <div v-if="id === 'console'" class="t-window__log">
            <div v-for="(line, index) in lines" :key="index">{{ line }}</div>
        </div>
        <div v-else-if="id === 'camera'" class="t-window__cam">
            <webcam-wrapper v-if="camera" :webcam="camera" page="dashboard" />
            <span v-else class="note">Aucune caméra activée.</span>
        </div>
        <svg v-else viewBox="0 0 330 100" class="t-window__chart" role="img" :aria-label="curveLabel">
            <path v-for="curve in curves" :key="curve.key" :d="curve.path" :class="`t-window__${curve.key}`" />
            <text v-for="curve in curves" :key="`t${curve.key}`" x="330" :y="curve.y" text-anchor="end">
                {{ curve.label }}
            </text>
        </svg>
    </section>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import WebcamWrapper from '@/components/webcams/WebcamWrapper.vue'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'
import { ServerStateEvent } from '@/store/server/types'
import { PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'
import type { WindowId } from '@/components/tetris/layout'

const STEP = 20
const MINUTES = 10
const TITLES: Record<WindowId, string> = { console: 'Console', camera: 'Caméra', courbes: 'Courbes' }
const PAGES: Record<WindowId, string> = {
    console: 'machine/console',
    camera: 'impression/camera',
    courbes: 'impression/courbes',
}

/** Console, camera or curves kept on the home page: moved with the mouse or the arrow keys */
@Component({ components: { WebcamWrapper } })
export default class TetrisWindow extends Mixins(TetrisMixin) {
    @Prop({ type: String, required: true }) readonly id!: WindowId
    @Prop({ type: Number, required: true }) readonly x!: number
    @Prop({ type: Number, required: true }) readonly y!: number

    get title(): string {
        return TITLES[this.id]
    }

    get lines(): string[] {
        const events: ServerStateEvent[] = this.$store.getters['server/getConsoleEvents'](true, 4) ?? []
        return events.slice(0, 4).map((event) => event.message.replace(/<[^>]+>/g, '').replace(/^\/\/\s*/, ''))
    }

    get camera(): GuiWebcamStateWebcam | null {
        return this.$store.getters['gui/webcams/getWebcams']?.[0] ?? null
    }

    get curves(): { key: string; path: string; label: string; y: number }[] {
        const since = Date.now() - MINUTES * 60000
        const source: PrinterTempHistoryStateSourceEntry[] = this.$store.state.printer.tempHistory?.source ?? []
        const entries = source.filter((entry) => entry.date.getTime() >= since)
        const list: [string, string, number][] = [
            ['extruder', 'Buse', 18],
            ['heater_bed', 'Plateau', 68],
        ]
        return list.map(([key, name, top]) => {
            const values = entries.map((entry) => Number(entry[`${key}-temperature`] ?? 0))
            const lo = Math.min(...values) - 2
            const hi = Math.max(...values) + 2
            const path = values
                .map((v, i) => {
                    const x = (i / Math.max(1, values.length - 1)) * 330
                    const y = top + 24 - ((v - lo) / (hi - lo)) * 22
                    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
                })
                .join('')
            const now = Math.round(values[values.length - 1] ?? 0)
            return { key, path, label: `${name}, ${now} °C`, y: top - 4 }
        })
    }

    get curveLabel(): string {
        return this.curves.map((curve) => curve.label).join(', ')
    }

    open(): void {
        this.openPage(PAGES[this.id])
    }

    onKey(event: KeyboardEvent): void {
        const moves: Record<string, [number, number]> = {
            ArrowLeft: [-STEP, 0],
            ArrowRight: [STEP, 0],
            ArrowUp: [0, -STEP],
            ArrowDown: [0, STEP],
        }
        const move = moves[event.key]
        if (!move) return

        event.preventDefault()
        this.$emit('nudge', move)
    }
}
</script>
