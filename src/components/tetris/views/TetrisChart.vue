<template>
    <div>
        <div class="tetris-chart__bar">
            <div class="tetris-chart__legend">
                <button
                    v-for="serie in series"
                    :key="serie.key"
                    class="chip"
                    :class="{ 'tetris-chart__off': hidden.includes(serie.key) }"
                    :aria-pressed="hidden.includes(serie.key) ? 'false' : 'true'"
                    @click="toggle(serie.key)">
                    <span class="tetris-chart__dot" :style="{ background: serie.color }" />
                    {{ serie.label }}
                    <span class="dot tetris-chart__live">{{ liveValue(serie) }}</span>
                </button>
            </div>
            <div class="tetris-chart__ranges" role="group" aria-label="Période">
                <button
                    v-for="option in ranges"
                    :key="option.id"
                    :class="{ chip: true, 'chip--on': option.id === range }"
                    :aria-pressed="option.id === range ? 'true' : 'false'"
                    @click="range = option.id">
                    {{ option.label }}
                </button>
                <button
                    class="chip"
                    :class="{ 'chip--on': frozen !== null }"
                    :aria-pressed="frozen !== null ? 'true' : 'false'"
                    :title="frozen ? 'Reprendre le direct' : 'Figer la courbe pour la lire'"
                    @click="togglePause">
                    {{ frozen ? '▶ Reprendre' : '❚❚ Pause' }}
                </button>
            </div>
        </div>

        <div
            ref="box"
            class="tetris-chart__box"
            role="img"
            :aria-label="ariaLabel"
            @pointermove="onPointerMove"
            @pointerleave="hover = null">
            <div v-for="tick in ticks" :key="tick" class="tetris-chart__grid" :style="gridStyle(tick)">
                <span class="mono">{{ tick }}°</span>
            </div>
            <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" class="tetris-chart__svg">
                <path
                    v-for="serie in targetSeries"
                    :key="serie.key + '-target'"
                    :d="targetPath(serie)"
                    fill="none"
                    :stroke="serie.color"
                    stroke-width="1"
                    stroke-dasharray="5 5"
                    opacity=".5"
                    vector-effect="non-scaling-stroke" />
                <path v-if="firstVisible" :d="areaPath(firstVisible)" :fill="firstVisible.color" opacity=".07" />
                <path
                    v-for="serie in visibleSeries"
                    :key="serie.key"
                    :d="linePath(serie)"
                    fill="none"
                    :stroke="serie.color"
                    stroke-width="2"
                    stroke-linejoin="round"
                    vector-effect="non-scaling-stroke" />
            </svg>
            <div v-for="end in ends" :key="end.key" class="tetris-chart__end" :style="{ top: end.top }">
                <span class="tetris-chart__dot" :style="{ background: end.color }" />
                {{ end.label }}
            </div>
            <template v-if="hoverPoint">
                <div class="tetris-chart__cross" :style="{ left: hoverPoint.left }" />
                <span
                    v-for="dot in hoverPoint.dots"
                    :key="dot.key"
                    class="tetris-chart__hover-dot"
                    :style="{ left: hoverPoint.left, top: dot.top, background: dot.color }" />
                <div class="tetris-chart__tip" :style="hoverPoint.tipStyle">
                    <div class="mono tetris-chart__tip-time">{{ hoverPoint.time }}</div>
                    <div v-for="line in hoverPoint.lines" :key="line.key" class="tetris-chart__tip-line">
                        <span class="tetris-chart__dot" :style="{ background: line.color }" />
                        {{ line.label }}
                        <span class="dot tetris-chart__tip-value">{{ line.value }}</span>
                    </div>
                </div>
            </template>
            <span
                v-for="mark in marks"
                :key="mark.key"
                class="tetris-chart__mark"
                :style="{ left: mark.left, top: mark.top }"
                :title="mark.text"
                role="img"
                :aria-label="mark.text" />
            <div v-if="!points.length" class="tetris-chart__empty mono">Pas encore de relevés</div>
        </div>
        <div class="tetris-chart__axis">
            <span v-for="(label, index) in xLabels" :key="index" class="mono">{{ label }}</span>
        </div>
        <p v-if="shortNote" class="note tetris-chart__note">{{ shortNote }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'
import { formatClock, formatNumber, ORANGE, CREAM, YELLOW } from '@/components/tetris/helpers'
import { findMarks } from '@/components/tetris/chartMarks'

const MAX_POINTS = 300
const MINUTE = 60 * 1000
const SERIE_COLORS = [YELLOW, CREAM, '#9A8F78', ORANGE]

type RangeId = '10' | '30' | '60' | 'all'

interface ChartSerie {
    key: string
    label: string
    color: string
    targetKey: string | null
}

interface ChartPoint {
    date: Date
    values: Record<string, number | null>
}

/** Courbes: nozzle & bed (with their targets dashed) or the boards, over a selectable period */
@Component
export default class TetrisChart extends Mixins(TetrisMixin) {
    @Prop({ type: String, default: 'main' }) readonly kind!: 'main' | 'boards'

    @Ref('box') readonly box!: HTMLDivElement

    range: RangeId = '30'
    hidden: string[] = []
    hover: number | null = null
    /** Pause: the curve stops scrolling so it can be read */
    frozen: PrinterTempHistoryStateSourceEntry[] | null = null

    /**
     * Plain copy of the history. The store tracks every reading on its own: used directly, each value drawn
     * would subscribe to all of them again, and 20 minutes of readings freeze the page several times a second.
     */
    entries: readonly PrinterTempHistoryStateSourceEntry[] = []

    ranges: { id: RangeId; label: string }[] = [
        { id: '10', label: '10 min' },
        { id: '30', label: '30 min' },
        { id: '60', label: '1 h' },
        { id: 'all', label: 'Depuis le début' },
    ]

    get series(): ChartSerie[] {
        if (this.kind === 'main') {
            return [
                { key: 'extruder', label: 'Buse', color: YELLOW, targetKey: 'extruder-target' },
                { key: 'heater_bed', label: 'Plateau', color: CREAM, targetKey: 'heater_bed-target' },
            ].filter((serie) => this.printerObject(serie.key).temperature !== undefined)
        }

        return this.boardSensors.map((sensor, index) => ({
            key: sensor.key,
            label: sensor.label,
            color: SERIE_COLORS[index % SERIE_COLORS.length],
            targetKey: null,
        }))
    }

    get visibleSeries(): ChartSerie[] {
        return this.series.filter((serie) => !this.hidden.includes(serie.key))
    }

    get targetSeries(): ChartSerie[] {
        return this.visibleSeries.filter((serie) => serie.targetKey !== null)
    }

    get firstVisible(): ChartSerie | null {
        return this.visibleSeries[0] ?? null
    }

    get source(): PrinterTempHistoryStateSourceEntry[] {
        return this.frozen ?? this.$store.state.printer.tempHistory?.source ?? []
    }

    @Watch('source', { immediate: true })
    onSource(source: PrinterTempHistoryStateSourceEntry[]): void {
        this.entries = Object.freeze(source.map((entry) => ({ ...entry })))
    }

    /** readings of the chosen period */
    get period(): PrinterTempHistoryStateSourceEntry[] {
        const start = this.startTime
        return this.entries.filter((entry) => entry.date.getTime() >= start)
    }

    togglePause(): void {
        this.frozen = this.frozen ? null : [...(this.$store.state.printer.tempHistory?.source ?? [])]
    }

    /** Points where a heater drifted from its target after reaching it (> 8 °C for > 10 s) */
    get marks(): { key: string; left: string; top: string; text: string }[] {
        if (!this.points.length) return []
        const entries = this.period
        const first = this.points[0].date.getTime()
        const last = this.points.at(-1)?.date.getTime() ?? first
        const span = Math.max(1, last - first)

        return this.targetSeries.flatMap((serie) =>
            findMarks(entries, `${serie.key}-temperature`, serie.targetKey ?? '').map((mark) => {
                const sign = mark.deviation > 0 ? '+' : '−'
                return {
                    key: `${serie.key}-${mark.date.getTime()}`,
                    left: (((mark.date.getTime() - first) / span) * 100).toFixed(2) + '%',
                    top: this.yPct(mark.temperature),
                    text: `${serie.label} : ${sign}${Math.abs(Math.round(mark.deviation))} °C de la consigne à ${formatClock(mark.date)}`,
                }
            })
        )
    }

    get startTime(): number {
        const last = this.entries.at(-1)?.date.getTime() ?? Date.now()
        if (this.range !== 'all') return last - Number(this.range) * MINUTE

        const duration: number = this.$store.state.printer.print_stats?.total_duration ?? 0
        if (this.printerIsPrinting && duration > 0) return last - duration * 1000

        return 0
    }

    get points(): ChartPoint[] {
        const keys = this.series.flatMap((serie) => [`${serie.key}-temperature`, serie.targetKey].filter(Boolean))
        const entries = this.period
        const step = Math.max(1, Math.ceil(entries.length / MAX_POINTS))

        return entries
            .filter((_, index) => index % step === 0 || index === entries.length - 1)
            .map((entry) => ({
                date: entry.date,
                values: Object.fromEntries(
                    keys.map((key) => {
                        const value = entry[key as string]
                        return [key, typeof value === 'number' ? value : null]
                    })
                ),
            }))
    }

    get bounds(): [number, number] {
        const values = this.points.flatMap((point) =>
            this.visibleSeries.map((serie) => point.values[`${serie.key}-temperature`]).filter((v) => v !== null)
        ) as number[]

        if (this.kind === 'main') {
            const max = Math.max(250, ...values)
            return [0, Math.ceil(max / 50) * 50]
        }

        if (!values.length) return [20, 60]
        return [Math.floor((Math.min(...values) - 2) / 10) * 10, Math.ceil((Math.max(...values) + 2) / 10) * 10]
    }

    get ticks(): number[] {
        const [lo, hi] = this.bounds
        const step = this.kind === 'main' ? 50 : 10
        const ticks: number[] = []
        for (let value = lo; value <= hi; value += step) ticks.push(value)

        return ticks
    }

    get ends(): { key: string; label: string; color: string; top: string }[] {
        const last = this.points.at(-1)
        if (!last) return []

        return this.visibleSeries.flatMap((serie) => {
            const value = last.values[`${serie.key}-temperature`]
            if (value === null || value === undefined) return []

            return [
                {
                    key: serie.key,
                    label: `${serie.label} ${Math.round(value)}°`,
                    color: serie.color,
                    top: this.yPct(value),
                },
            ]
        })
    }

    get xLabels(): string[] {
        if (!this.points.length) return ['', '', 'maintenant']

        const middle = this.points[Math.floor((this.points.length - 1) / 2)]
        return [formatClock(this.points[0].date), formatClock(middle.date), 'maintenant']
    }

    get ariaLabel(): string {
        const name = this.kind === 'main' ? 'Courbes de température de la buse et du plateau' : 'Température des cartes'
        const range = this.ranges.find((option) => option.id === this.range)?.label ?? ''
        return `${name}, ${range}`
    }

    get shortNote(): string {
        const first = this.entries[0]?.date.getTime()
        if (!first || this.startTime === 0 || first <= this.startTime) return ''

        const minutes = Math.round((Date.now() - first) / MINUTE)
        return `Historique disponible : ${minutes} min (temperature_store_size de Moonraker).`
    }

    get hoverPoint() {
        if (this.hover === null || !this.points.length) return null

        const index = Math.min(this.hover, this.points.length - 1)
        const point = this.points[index]
        const ratio = this.points.length > 1 ? index / (this.points.length - 1) : 0
        const left = (ratio * 100).toFixed(2) + '%'
        const visible = this.visibleSeries.filter((serie) => point.values[`${serie.key}-temperature`] !== null)

        return {
            left,
            time: point.date.toLocaleTimeString('fr-FR'),
            tipStyle: ratio > 0.6 ? { right: `calc(100% - ${left} + 12px)` } : { left: `calc(${left} + 12px)` },
            dots: visible.map((serie) => ({
                key: serie.key,
                color: serie.color,
                top: this.yPct(point.values[`${serie.key}-temperature`] ?? 0),
            })),
            lines: visible.map((serie) => {
                const value = point.values[`${serie.key}-temperature`] ?? 0
                const target = serie.targetKey ? point.values[serie.targetKey] : null
                const targetText = serie.targetKey ? ` / ${target ? Math.round(target) : 'off'}` : ''
                return {
                    key: serie.key,
                    label: serie.label,
                    color: serie.color,
                    value: `${formatNumber(value, 1)}°${targetText}`,
                }
            }),
        }
    }

    yPct(value: number): string {
        const [lo, hi] = this.bounds
        return (100 - ((value - lo) / (hi - lo)) * 100).toFixed(2) + '%'
    }

    yView(value: number): string {
        const [lo, hi] = this.bounds
        return (100 - ((value - lo) / (hi - lo)) * 100).toFixed(2)
    }

    xView(index: number): string {
        const last = Math.max(1, this.points.length - 1)
        return ((index / last) * 1000).toFixed(1)
    }

    gridStyle(tick: number): Record<string, string> {
        return {
            top: this.yPct(tick),
            borderTopColor: tick === this.bounds[0] ? 'rgba(243, 235, 221,.16)' : 'rgba(243, 235, 221,.06)',
        }
    }

    linePath(serie: ChartSerie): string {
        const key = `${serie.key}-temperature`
        let d = ''
        let pen = 'M'

        this.points.forEach((point, index) => {
            const value = point.values[key]
            if (value === null || value === undefined) {
                pen = 'M'
                return
            }
            d += `${pen}${this.xView(index)} ${this.yView(value)} `
            pen = 'L'
        })

        return d.trim()
    }

    areaPath(serie: ChartSerie): string {
        const line = this.linePath(serie)
        return line ? `${line} L1000 100 L0 100 Z` : ''
    }

    /** Targets as steps, interrupted where the heater is off */
    targetPath(serie: ChartSerie): string {
        if (!serie.targetKey) return ''

        let d = ''
        let previous: number | null = null
        this.points.forEach((point, index) => {
            const value = point.values[serie.targetKey as string]
            if (!value) {
                previous = null
                return
            }

            if (previous === null) d += `M${this.xView(index)} ${this.yView(value)} `
            else {
                d += `L${this.xView(index)} ${this.yView(previous)} `
                if (previous !== value) d += `L${this.xView(index)} ${this.yView(value)} `
            }
            previous = value
        })

        return d.trim()
    }

    liveValue(serie: ChartSerie): string {
        const value = this.printerObject(serie.key).temperature
        return typeof value === 'number' ? `${Math.round(value)}°` : '—'
    }

    toggle(key: string): void {
        this.hidden = this.hidden.includes(key) ? this.hidden.filter((k) => k !== key) : [...this.hidden, key]
    }

    onPointerMove(event: PointerEvent): void {
        if (!this.points.length) return

        const rect = this.box.getBoundingClientRect()
        const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
        this.hover = Math.round(ratio * (this.points.length - 1))
    }
}
</script>

<style scoped>
.tetris-chart__mark {
    position: absolute;
    z-index: 2;
    width: 11px;
    height: 11px;
    margin: -5.5px 0 0 -5.5px;
    border-radius: 50%;
    background: #ff5e1a;
    box-shadow: 0 0 0 5px rgba(255, 94, 26, 0.22);
}

.tetris-chart__bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 14px;
}

.tetris-chart__legend,
.tetris-chart__ranges {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tetris-chart__legend .chip {
    height: 28px;
}

.tetris-chart__off {
    opacity: 0.4;
    text-decoration: line-through;
}

.tetris-chart__dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
}

.tetris-chart__live {
    font-size: var(--t-small);
    margin-left: 4px;
    color: #f3ebdd;
}

.tetris-chart__box {
    position: relative;
    height: 190px;
    margin: 4px 0 0;
    cursor: crosshair;
    touch-action: none;
}

.tetris-chart__grid {
    position: absolute;
    left: 0;
    right: 0;
    height: 0;
    border-top: 1px solid;
}

.tetris-chart__grid .mono {
    position: absolute;
    left: 0;
    top: -14px;
    font-size: var(--t-small);
}

.tetris-chart__svg {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
}

.tetris-chart__end {
    position: absolute;
    right: 0;
    transform: translateY(-130%);
    font:
        600 var(--t-small) 'Urbanist Variable',
        sans-serif;
    color: #f3ebdd;
    display: flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
    pointer-events: none;
}

.tetris-chart__cross {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: rgba(243, 235, 221, 0.35);
    pointer-events: none;
}

.tetris-chart__hover-dot {
    position: absolute;
    width: 10px;
    height: 10px;
    margin: -5px 0 0 -5px;
    border-radius: 50%;
    pointer-events: none;
    box-shadow: 0 0 0 2px #17110a;
}

.tetris-chart__tip {
    position: absolute;
    top: 6px;
    white-space: nowrap;
    padding: 9px 12px;
    border-radius: 12px;
    background: rgba(20, 15, 8, 0.92);
    border: 1px solid rgba(243, 235, 221, 0.14);
    pointer-events: none;
}

.tetris-chart__tip-time {
    font-size: var(--t-small);
    color: #ffb01f;
}

.tetris-chart__tip-line {
    display: flex;
    align-items: center;
    gap: 6px;
    font:
        500 var(--t-small) 'Urbanist Variable',
        sans-serif;
    margin-top: 4px;
}

.tetris-chart__tip-value {
    margin-left: auto;
    padding-left: 10px;
    font-size: var(--t-small);
}

.tetris-chart__empty {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
}

.tetris-chart__axis {
    display: flex;
    justify-content: space-between;
    margin-top: 8px;
}

.tetris-chart__axis .mono {
    font-size: var(--t-small);
}

.tetris-chart__note {
    margin: 8px 0 0;
}
</style>
