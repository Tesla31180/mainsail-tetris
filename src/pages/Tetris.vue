<template>
    <div
        ref="root"
        class="tetris"
        :class="{ 'tetris--phone': size.phone, 'tetris--offline': !online, 'tetris--open': page !== null }"
        :style="{ '--s': size.scale }"
        @pointerdown="onDown"
        @click="onClick"
        @dragenter="onDragOver"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop">
        <div ref="stage" class="tetris__stage" :style="stageStyle">
            <canvas ref="glass" aria-hidden="true" />
            <canvas ref="canvas" aria-hidden="true" />

            <tetris-name v-show="!(size.phone && page)" />
            <div class="t-top">
                <button v-if="saveConfigPending && online" class="act act--small" @click="saveConfig">
                    {{ confirming === 'save' ? 'Confirmer' : 'Enregistrer la config' }}
                </button>
                <button class="t-stop" :class="{ 't-stop--dead': !online }" @click="stop">Arrêt d’urgence</button>
            </div>
            <tetris-toast />

            <div data-mv="pct" class="t-mv t-percent" aria-live="off">
                <span v-if="word" class="t-percent__word" :class="`t-percent__word--${mode}`">{{ word }}</span>
                <span v-else class="dot">
                    {{ percentText }}
                    <span class="t-unit">%</span>
                </span>
            </div>
            <div data-mv="rest" class="t-mv t-rest" :class="{ 't-rest--slim': layout !== 'home' }">
                <div>{{ rest }}</div>
                <div v-if="layout === 'home' || (layout === 'small' && !size.phone)" class="soft">{{ note }}</div>
                <button v-if="finished && layout === 'home'" class="act act--small t-removed" @click="removed">
                    Pièce retirée
                </button>
            </div>

            <tetris-readout
                v-for="item in readouts"
                :key="item.id"
                :data-mv="item.id"
                class="t-mv"
                v-bind="item.props"
                :width="geo.readoutWidth"
                @open="toggle(item.page)"
                @change="item.set($event)" />

            <nav class="t-subs" aria-label="Pages de la rubrique">
                <button
                    v-for="(sub, index) in layout === 'editor' ? [] : subs"
                    :key="`${rubriqueId}/${sub.id}`"
                    :data-mv="size.phone ? null : `m${index}`"
                    class="t-sub"
                    :class="{ 't-mv': !size.phone }"
                    :style="{ animationDelay: `${index * 0.05}s` }"
                    :aria-current="index === activeSub ? 'page' : null"
                    @click="go(`${rubriqueId}/${sub.id}`)">
                    {{ sub.label }}
                </button>
            </nav>

            <section
                ref="panel"
                class="t-panel"
                :class="{ 't-panel--editor': editing }"
                :style="panelStyle"
                tabindex="-1"
                role="region"
                :aria-label="shownPage ? shownPage.sub.label : null">
                <template v-if="shownPage">
                    <div class="t-panel__head">
                        <h2>{{ shownPage.sub.label }}</h2>
                        <div v-if="shownPage.sub.parts.length > 1" class="t-tabs" role="group" aria-label="Vues">
                            <button
                                v-for="part in shownPage.sub.parts"
                                :key="part.id"
                                class="t-tab"
                                :aria-pressed="part.id === shownPart.id ? 'true' : 'false'"
                                @click="part_ = part.id">
                                {{ part.label }}
                            </button>
                        </div>
                        <button
                            v-if="windowId && !size.phone"
                            class="act act--small t-panel__keep"
                            @click="toggleWindow(windowId)">
                            {{ isKept(windowId) ? 'Retirer de l’accueil' : 'Garder sur l’accueil' }}
                        </button>
                        <button class="t-close" aria-label="Fermer" @click="go(null)">×</button>
                    </div>
                    <div class="t-panel__body scroll">
                        <tetris-view :key="`${shown}/${shownPart.id}`" :part="shownPart" />
                    </div>
                </template>
            </section>

            <template v-if="!size.phone">
                <tetris-window
                    v-for="item in windows"
                    v-show="!page"
                    :id="item.id"
                    :key="item.id"
                    :x="item.x"
                    :y="item.y"
                    @grab="grab(item, $event)"
                    @nudge="nudge(item, $event)"
                    @remove="toggleWindow(item.id)" />
            </template>

            <nav class="t-nav" aria-label="Rubriques">
                <button
                    v-for="rubrique in rubriques"
                    :key="rubrique.id"
                    :aria-pressed="rubrique.id === rubriqueId ? 'true' : 'false'"
                    @click="toggle(`${rubrique.id}/${rubrique.subs[0].id}`)">
                    {{ rubrique.label }}
                </button>
            </nav>
            <button
                v-show="!(size.phone && page)"
                class="t-search"
                title="Touche / ou Ctrl + K"
                @click="toggle(search)">
                Rechercher
            </button>
        </div>
        <tetris-night :enabled="page === null && !dragging && online" />
        <emergency-stop-dialog v-model="showStopDialog" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import EmergencyStopDialog from '@/components/dialogs/EmergencyStopDialog.vue'
import TetrisName from '@/components/tetris/TetrisName.vue'
import TetrisNight from '@/components/tetris/TetrisNight.vue'
import TetrisReadout from '@/components/tetris/TetrisReadout.vue'
import TetrisToast from '@/components/tetris/TetrisToast.vue'
import TetrisView from '@/components/tetris/TetrisView.vue'
import TetrisWindow from '@/components/tetris/TetrisWindow.vue'
import { VACUUM_PIN } from '@/components/tetris/bed'
import { DustMode, DustScene, DustStage } from '@/components/tetris/dust'
import { formatClock, formatDuration, formatNumber } from '@/components/tetris/helpers'
import { loadLayout, tetrisBus, tetrisLayout, updateLayout, WindowId, WINDOWS } from '@/components/tetris/layout'
import { findPage, OpenPage, RUBRIQUES, SEARCH, TetrisPart, TetrisSub } from '@/components/tetris/rubriques'
import {
    clamp,
    defaultWindow,
    Frame,
    geometry,
    pageDrop,
    pageStretch,
    ReadoutId,
    StageGeometry,
    StageLayout,
    stageSize,
    WINDOW_HEIGHT,
    WINDOW_WIDTH,
    windowFits,
} from '@/components/tetris/stage'
import { soakMinutes } from '@/components/tetris/launch'
import { BED_COLD, MachineStatus, readStatus, settledAt, StatusInput } from '@/components/tetris/status'
import { PrinterTempHistoryStateSourceEntry } from '@/store/printer/tempHistory/types'
import { getUploadLoadingName, isGcodeFile } from '@/store/files/helpers'
import type { ServerStateEvent } from '@/store/server/types'
import '@fontsource-variable/doto/full'
import '@fontsource/big-shoulders-display/700'
import '@fontsource/big-shoulders-display/800'
import '@fontsource-variable/urbanist'
import '@fontsource-variable/jetbrains-mono'
import '@/components/tetris/tetris.css'
import '@/components/tetris/tetris-skin.css'

const NOW_PAGE = 'impression/en-cours'
const RETRY = 5000
const CLOCK = 1000
const NOTES = [523.25, 783.99]

interface Readings {
    status: Omit<StatusInput, 'connected' | 'lostFor' | 'events' | 'settledAt' | 'soakGuess' | 'now'>
    fan: number
    speed: number
    velocity: number
    flow: number
    vacuum: boolean | null
}

interface ReadoutItem {
    id: ReadoutId
    page: string
    props: Record<string, unknown>
    set: (value: number) => void
}

interface WindowItem {
    id: WindowId
    x: number
    y: number
}

/** Tetris home page: the sphere of dust, four figures, five sections and their pages (planches 16 and 17) */
@Component({
    components: {
        EmergencyStopDialog,
        TetrisName,
        TetrisNight,
        TetrisReadout,
        TetrisToast,
        TetrisView,
        TetrisWindow,
    },
})
export default class TetrisPage extends Mixins(TetrisMixin) {
    @Ref('root') readonly root!: HTMLElement
    @Ref('stage') readonly stageEl!: HTMLElement
    @Ref('glass') readonly glass!: HTMLCanvasElement
    @Ref('canvas') readonly canvas!: HTMLCanvasElement
    @Ref('panel') readonly panel!: HTMLElement

    rubriques = RUBRIQUES
    search = SEARCH
    /** page asked for, and page still in the panel while it dissolves */
    page: string | null = null
    shown: string | null = null
    part_ = ''
    size = stageSize(window.innerWidth, window.innerHeight)
    contentHeight = 300
    now = Date.now()
    lostAt = 0
    frozen: Readings | null = null
    dragging = false
    moving: { id: WindowId; x: number; y: number; dx: number; dy: number } | null = null
    showStopDialog = false
    pressedOutside = false

    // not reactive: created in mounted
    dust!: DustStage
    observer!: ResizeObserver
    /** end of the heating of START_PRINT (ms), 0 before, and length of the wait read in the macro */
    settled = 0
    soakGuess = 0
    clock!: ReturnType<typeof setInterval>
    retry!: ReturnType<typeof setInterval>
    audio: AudioContext | null = null

    // ── what the machine publishes ──

    /** false while the connection is lost or being set up again: the last figures stay, greyed out */
    get online(): boolean {
        return this.socketIsConnected && this.guiIsReady
    }

    get readings(): Readings {
        const printer = this.$store.state.printer
        const stats = printer.print_stats ?? {}
        const heater = (name: string) => ({
            temperature: Number(printer[name]?.temperature ?? 0),
            target: Number(printer[name]?.target ?? 0),
        })
        const getters = this.$store.getters
        const remaining: number = getters['printer/estimatedTimeAvg'] ?? 0
        const area = Math.PI * Math.pow((printer.configfile?.settings?.extruder?.filament_diameter ?? 1.75) / 2, 2)
        const vacuum = this.printerObject(`output_pin ${VACUUM_PIN}`).value

        return {
            status: {
                klipper: this.klipperState,
                klipperMessage: printer.webhooks?.state_message ?? this.$store.state.server.klippy_message ?? '',
                state: this.printer_state,
                message: stats.message ?? '',
                name: this.fileName(stats.filename ?? ''),
                progress: clamp(getters['printer/printPercent'] ?? 0, 0, 1),
                layer: getters['printer/printCurrentLayer'] ?? 0,
                layers: getters['printer/printMaxLayers'] ?? 0,
                printDuration: stats.print_duration ?? 0,
                totalDuration: stats.total_duration ?? 0,
                remaining,
                eta: remaining > 0 ? formatClock(new Date(this.now + remaining * 1000)) : '',
                nozzle: heater('extruder'),
                bed: heater('heater_bed'),
            },
            fan: Math.round((printer.fan?.speed ?? 0) * 100),
            speed: Math.round((printer.gcode_move?.speed_factor ?? 1) * 100),
            velocity: printer.motion_report?.live_velocity ?? 0,
            flow: Math.max(0, printer.motion_report?.live_extruder_velocity ?? 0) * area,
            vacuum: vacuum === undefined ? null : Number(vacuum) > 0,
        }
    }

    get view(): Readings {
        return this.online ? this.readings : (this.frozen ?? this.readings)
    }

    get lostFor(): number {
        return Math.max(0, (this.now - this.lostAt) / 1000)
    }

    get status(): MachineStatus {
        const events: ServerStateEvent[] = this.$store.state.server.events ?? []
        return readStatus({
            ...this.view.status,
            connected: this.online,
            lostFor: this.lostFor,
            events,
            settledAt: this.settled,
            soakGuess: this.soakGuess,
            now: this.now,
        })
    }

    get mode(): DustMode {
        return this.dragging ? 'idle' : this.status.mode
    }

    get word(): string {
        return this.dragging ? 'Dépose-le ici' : this.status.word
    }

    get rest(): string {
        return this.dragging ? 'ton G-code, où tu veux dans la page' : this.status.rest
    }

    get note(): string {
        return this.dragging ? 'il rejoindra tes fichiers' : this.status.note
    }

    get percentText(): string {
        return String(Math.floor(this.view.status.progress * 100))
    }

    get activeMaterial(): string {
        const tool = this.tools.find((item) => item.active)
        return tool ? (tool.material ? `${tool.material}, ${tool.tool}` : `outil ${tool.tool}`) : ''
    }

    get readouts(): ReadoutItem[] {
        const { nozzle, bed } = this.view.status
        const settings = this.$store.state.printer.configfile?.settings ?? {}
        // during START_PRINT nothing would be done before its end
        const disabled = !this.online || !this.klipperReadyForGui || this.status.deaf
        const ago = `il y a ${this.lostFor < 90 ? `${Math.round(this.lostFor)} s` : formatDuration(this.lostFor)}`
        const trend = (heater: { temperature: number; target: number }, steady: string): string => {
            if (!this.online) return ago
            if (heater.target <= 0) return heater.temperature > BED_COLD ? 'refroidit' : 'à l’arrêt'
            if (heater.target > heater.temperature + 3) return `monte à ${Math.round(heater.target)}°`
            if (heater.target < heater.temperature - 3) return `descend à ${Math.round(heater.target)}°`
            return steady
        }
        const vacuum = this.view.vacuum === null ? 'à température' : this.view.vacuum ? 'Vide en marche' : 'Vide arrêté'
        const running = this.mode === 'print'
        const speed = running
            ? `${Math.round(this.view.velocity)} mm/s, ${formatNumber(this.view.flow, 1)} mm³/s`
            : this.mode === 'prep'
              ? 'pour la première couche'
              : 'pour la prochaine pièce'

        return [
            {
                id: 'noz',
                page: 'matiere/buse',
                props: {
                    label: 'Buse',
                    page: 'Matière',
                    unit: '°',
                    value: Math.round(nozzle.temperature),
                    setting: Math.round(nozzle.target),
                    max: settings.extruder?.max_temp ?? 280,
                    step: 5,
                    sub: trend(nozzle, this.activeMaterial || 'à température'),
                    disabled,
                },
                set: (value) => this.heat('extruder', 'Buse', value, nozzle.target),
            },
            {
                id: 'bed',
                page: 'plateau/chaleur',
                props: {
                    label: 'Plateau',
                    page: 'Plateau',
                    unit: '°',
                    value: Math.round(bed.temperature),
                    setting: Math.round(bed.target),
                    max: settings.heater_bed?.max_temp ?? 110,
                    step: 5,
                    sub: trend(bed, vacuum),
                    disabled,
                },
                set: (value) => this.heat('heater_bed', 'Plateau', value, bed.target),
            },
            {
                id: 'fan',
                page: NOW_PAGE,
                props: {
                    label: 'Ventilateur',
                    page: 'Impression',
                    unit: '%',
                    value: this.view.fan,
                    setting: this.view.fan,
                    max: 100,
                    step: 5,
                    sub: !this.online ? ago : this.view.fan > 0 ? 'souffle sur la pièce' : 'à l’arrêt',
                    disabled,
                },
                set: (value) => this.sendGcode(`M106 S${Math.round((value / 100) * 255)}`),
            },
            {
                id: 'spd',
                page: NOW_PAGE,
                props: {
                    label: 'Vitesse',
                    page: 'Impression',
                    unit: '%',
                    value: this.view.speed,
                    setting: this.view.speed,
                    min: 50,
                    max: 150,
                    step: 5,
                    sub: this.online ? speed : ago,
                    disabled,
                },
                set: (value) => this.sendGcode(`M220 S${value}`),
            },
        ]
    }

    heat(heater: string, label: string, value: number, before: number): void {
        const command = (target: number) => `SET_HEATER_TEMPERATURE HEATER=${heater} TARGET=${Math.round(target)}`
        this.sendGcode(command(value))
        this.say(value > 0 ? `${label} : ${value} °C.` : `${label} : à l’arrêt.`, command(before))
    }

    fileName(path: string): string {
        return (path.split('/').pop() ?? '').replace(/\.(gcode|gco|g|ufp|nc)$/i, '')
    }

    // ── pages ──

    get editing(): boolean {
        return tetrisBus.editing
    }

    get openPageInfo(): OpenPage | null {
        return findPage(this.page)
    }

    get shownPage(): OpenPage | null {
        return findPage(this.shown)
    }

    get shownPart(): TetrisPart {
        const parts = this.shownPage?.sub.parts ?? []
        return parts.find((part) => part.id === this.part_) ?? parts[0]
    }

    get rubriqueId(): string | null {
        return this.openPageInfo?.rubrique?.id ?? null
    }

    get subs(): TetrisSub[] {
        return (this.openPageInfo?.rubrique?.subs ?? []).filter((sub) => !sub.hidden)
    }

    get activeSub(): number {
        const sub = this.openPageInfo?.sub
        // a page reached from another one keeps its thread: « Lancer » hangs from « À imprimer »
        return sub?.hidden ? 0 : this.subs.findIndex((item) => item.id === sub?.id)
    }

    get layout(): StageLayout {
        if (!this.openPageInfo) return 'home'
        if (this.editing) return 'editor'
        return this.openPageInfo.sub.large ? 'large' : 'small'
    }

    /** really over: before that END_PRINT still runs, and Klipper would refuse to forget the file */
    get finished(): boolean {
        return this.online && this.status.mode === 'done' && !this.printerIsPrinting
    }

    removed(): void {
        this.$store.dispatch('printer/sendGcode', 'SDCARD_RESET_FILE')
    }

    /**
     * Looks once a second for the end of the heating, until it is found. Done here and not in a getter, which
     * would subscribe to every reading of the history.
     */
    @Watch('now')
    followHeating(): void {
        if (this.status.mode !== 'prep') {
            if (this.status.mode !== 'off') this.settled = this.soakGuess = 0
            return
        }
        if (this.settled > 0) return

        const { bed, nozzle, totalDuration } = this.view.status
        const source: PrinterTempHistoryStateSourceEntry[] = this.$store.state.printer.tempHistory?.source ?? []
        const readings = source.map((entry) => ({
            date: entry.date.getTime(),
            bed: Number(entry['heater_bed-temperature'] ?? 0),
            nozzle: Number(entry['extruder-temperature'] ?? 0),
        }))
        const start = this.now - totalDuration * 1000
        const macro = this.$store.state.printer.configfile?.settings?.['gcode_macro start_print']?.gcode ?? ''
        const first = readings.find((reading) => reading.date >= start)
        this.soakGuess = soakMinutes(macro, first?.bed ?? bed.temperature, bed.target) ?? 0
        this.settled = settledAt(readings, start, bed.target, nozzle.target)
    }

    get glassOpacity(): number {
        return tetrisLayout.layout.glass
    }

    get geo(): StageGeometry {
        return geometry(this.layout, this.size, this.subs.length, Object.keys(tetrisLayout.layout.windows).length > 0)
    }

    /** the panel stays where its page was shown until the page has dissolved */
    get panelGeo(): StageGeometry {
        const layout = this.editing ? 'editor' : this.shownPage?.sub.large ? 'large' : 'small'
        return geometry(layout, this.size, 0)
    }

    /** the outline and the page itself follow the sub-menu they hang from */
    get placed(): { drop: number; height: number } {
        const { rubrique, sub } = this.shownPage ?? {}
        const height = this.contentHeight
        if (!rubrique || !sub || sub.hidden || this.editing || this.size.phone) return { drop: 0, height }

        const subs = rubrique.subs.filter((item) => !item.hidden)
        const g = geometry(sub.large ? 'large' : 'small', this.size, subs.length)
        const index = subs.indexOf(sub)
        return sub.parts.length > 1
            ? { drop: 0, height: pageStretch(g, index, height) }
            : { drop: pageDrop(g, index, height), height }
    }

    get stageStyle(): Record<string, string> {
        const { width, height, scale } = this.size
        return { width: `${width}px`, height: `${height}px`, transform: scale === 1 ? 'none' : `scale(${scale})` }
    }

    get panelStyle(): Record<string, string> {
        const { x, y, width, maxHeight } = this.panelGeo.content
        return {
            left: `${x}px`,
            top: `${y + this.placed.drop}px`,
            width: `${width}px`,
            [this.editing ? 'height' : 'maxHeight']: `${maxHeight}px`,
        }
    }

    /** Opens a page, or goes home with null. An unsaved file is asked about first */
    go(key: string | null, part = '', force = false): void {
        if (key !== null && !this.online && key !== NOW_PAGE) {
            this.say('Pas de connexion : il n’y a que la page En cours pour l’instant.')
            return
        }
        if (tetrisBus.unsaved && !force && key !== this.page) {
            this.$root.$emit('tetris-leaving', () => this.go(key, part, true))
            return
        }
        const inside = this.panel.contains(document.activeElement)
        this.part_ = part
        this.page = key
        // the keyboard goes back to the menu that opened the page
        if (key === null && inside) {
            this.stageEl.querySelector<HTMLElement>('.t-nav [aria-pressed="true"]')?.focus({ preventScroll: true })
        }
    }

    toggle(key: string): void {
        const same = key === this.page || (this.rubriqueId !== null && key.startsWith(`${this.rubriqueId}/`))
        this.go(same ? null : key)
    }

    onOpenRequest(key: string, part = ''): void {
        if (key === this.page) this.part_ = part
        else this.go(key, part)
    }

    /** the old page has dissolved: the new one takes its place */
    swap(): void {
        this.shown = this.page
    }

    focusPage(): void {
        const target = this.panel.querySelector<HTMLElement>('[data-focus]') ?? this.panel
        target.focus({ preventScroll: true })
    }

    scene(): DustScene {
        const { fan, status } = this.view
        const mode = this.mode
        return {
            mode,
            percent: mode === 'done' ? 1 : ['print', 'pause', 'err', 'off'].includes(mode) ? status.progress : 0,
            fan: fan / 100,
            heat: this.status.heat,
            layout: this.layout,
            open: this.page,
            shown: this.shown,
            size: this.size,
            geometry: this.geo,
            contentHeight: this.placed.height,
            drop: this.shown === this.page ? this.placed.drop : null,
            activeSub: this.activeSub,
            windows: this.size.phone
                ? []
                : this.windows.map((w): Frame => [w.x - 28, w.y - 14, WINDOW_WIDTH + 48, WINDOW_HEIGHT + 28]),
            glass: this.glassOpacity / 100,
            drag: this.dragging,
        }
    }

    // ── windows kept on the home page ──

    get windowId(): WindowId | null {
        const id = this.shownPage?.sub.id as WindowId
        return WINDOWS.includes(id) ? id : null
    }

    get windows(): WindowItem[] {
        const kept = tetrisLayout.layout.windows
        return WINDOWS.filter((id) => kept[id]).map((id) => {
            if (this.moving?.id === id) return { id, x: this.moving.x, y: this.moving.y }
            const at = kept[id] as { x: number; y: number }
            const x = clamp(at.x * this.size.width, 12, this.size.width - WINDOW_WIDTH - 12)
            const y = clamp(at.y * this.size.height, 84, this.geo.navY - WINDOW_HEIGHT)
            // chosen on a larger screen, it could cover a figure here: back to its first place
            return windowFits(x, y, this.size, [])
                ? { id, x, y }
                : { id, ...defaultWindow(WINDOWS.indexOf(id), this.size) }
        })
    }

    isKept(id: WindowId): boolean {
        return tetrisLayout.layout.windows[id] !== undefined
    }

    fits(id: WindowId, x: number, y: number): boolean {
        return windowFits(
            x,
            y,
            this.size,
            this.windows.filter((item) => item.id !== id)
        )
    }

    toggleWindow(id: WindowId): void {
        const kept = this.isKept(id)
        const spots = [WINDOWS.indexOf(id), 0, 1, 2].map((index) => defaultWindow(index, this.size))
        const spot = spots.find((at) => this.fits(id, at.x, at.y)) ?? spots[0]
        updateLayout((layout) => {
            if (kept) delete layout.windows[id]
            else layout.windows[id] = { x: spot.x / this.size.width, y: spot.y / this.size.height }
        })
        this.say(kept ? 'Retirée de l’accueil.' : 'Elle t’attend sur l’accueil.')
    }

    saveWindow(id: WindowId, x: number, y: number): boolean {
        if (!this.fits(id, x, y)) return false
        updateLayout((layout) => (layout.windows[id] = { x: x / this.size.width, y: y / this.size.height }))
        return true
    }

    grab(item: WindowItem, event: PointerEvent): void {
        const { scale } = this.size
        this.moving = { ...item, dx: item.x - event.clientX / scale, dy: item.y - event.clientY / scale }
        window.addEventListener('pointermove', this.onMove)
        window.addEventListener('pointerup', this.onRelease)
    }

    onMove(event: PointerEvent): void {
        if (!this.moving) return
        const { scale, width } = this.size
        this.moving.x = clamp(event.clientX / scale + this.moving.dx, 12, width - WINDOW_WIDTH - 12)
        this.moving.y = clamp(event.clientY / scale + this.moving.dy, 84, this.geo.navY - WINDOW_HEIGHT)
    }

    onRelease(): void {
        const moved = this.moving
        window.removeEventListener('pointermove', this.onMove)
        window.removeEventListener('pointerup', this.onRelease)
        this.moving = null
        if (moved && !this.saveWindow(moved.id, moved.x, moved.y)) this.say('Pas la place ici, elle reprend sa place.')
    }

    nudge(item: WindowItem, move: [number, number]): void {
        if (!this.saveWindow(item.id, item.x + move[0], item.y + move[1])) this.say('Pas la place de ce côté.')
    }

    // ── gestures ──

    /** Outside the open page, its outline and everything that can be touched */
    outside(event: MouseEvent): boolean {
        if (!this.page) return false
        const target = event.target as HTMLElement
        if (!this.stageEl.contains(target)) return false
        if (target.closest('button, a, input, label, select, textarea, .t-mv, .t-panel, .t-top')) return false

        const x = event.clientX / this.size.scale
        const y = event.clientY / this.size.scale
        const [left, top, width, height] = this.geo.frame(this.placed.height)
        const down = y - this.placed.drop
        return x < left || x > left + width || down < top || down > top + height
    }

    onDown(event: PointerEvent): void {
        this.pressedOutside = this.outside(event)
        // browsers only allow a sound after a gesture
        if (!this.audio && window.AudioContext) this.audio = new AudioContext()
    }

    /** a slider released next to the page must not close it: the press must start outside too */
    onClick(event: MouseEvent): void {
        if (this.pressedOutside && this.outside(event)) this.go(null)
        this.pressedOutside = false
    }

    onKeydown(event: KeyboardEvent): void {
        if (
            event.defaultPrevented ||
            document.querySelector('.v-dialog--active, .tetris [role="dialog"], [role="alertdialog"]')
        )
            return

        const target = event.target as HTMLElement
        const typing = target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
        if (event.key === 'Escape' && this.page !== null) this.go(null)
        else if (
            (event.key === '/' && !typing) ||
            (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey))
        ) {
            event.preventDefault()
            if (this.page !== SEARCH) this.go(SEARCH)
        }
    }

    onDragOver(event: DragEvent): void {
        if (!event.dataTransfer?.types.includes('Files')) return
        event.preventDefault()
        if (this.dragging || !this.online || tetrisBus.unsaved) return
        this.page = null
        this.dragging = true
    }

    onDragLeave(event: DragEvent): void {
        if (!this.root.contains(event.relatedTarget as Node | null)) this.dragging = false
    }

    async onDrop(event: DragEvent): Promise<void> {
        if (!event.dataTransfer?.types.includes('Files')) return
        event.preventDefault()
        if (!this.dragging) return

        this.dragging = false
        const files = [...event.dataTransfer.files].filter((file) => isGcodeFile(file.name))
        if (!files.length) {
            this.say('Ce n’est pas un G-code. Tranche la pièce dans OrcaSlicer d’abord.')
            return
        }
        this.go('fichiers/a-imprimer')
        await this.$store.dispatch('files/uploadFiles', {
            files: files.map((file) => ({ file, path: '', root: 'gcodes' })),
            loading: getUploadLoadingName('gcodes'),
        })
    }

    // ── safety ──

    get saveConfigPending(): boolean {
        return (this.$store.state.printer.configfile?.save_config_pending ?? false) && !this.printerIsPrinting
    }

    saveConfig(): void {
        if (this.confirmed('save', 'Klipper va redémarrer. Touche encore pour confirmer.'))
            this.sendGcode('SAVE_CONFIG')
    }

    stop(): void {
        if (!this.online) {
            this.say('Sans connexion, cet arrêt ne marche pas. Coupe le courant de la machine.')
            return
        }
        if (this.$store.state.gui.uiSettings.confirmOnEmergencyStop) this.showStopDialog = true
        else {
            this.$socket
                .request('printer.emergency_stop', undefined, { loading: 'topbarEmergencyStop' })
                .catch((e) => window.console.error('[Tetris] Failed to send the emergency stop', e))
        }
    }

    // ── life of the page ──

    @Watch('status', { immediate: true })
    onStatus(status: MachineStatus): void {
        tetrisBus.status = status
        tetrisBus.title = status.title
    }

    @Watch('status.mode')
    onMode(mode: DustMode, before: DustMode): void {
        this.dust?.shake()
        // a connection that comes back is not an event of the print
        if (before === 'off' || mode === 'off') return
        if (mode === 'done') this.dust?.celebrate()
        if (mode === 'done' || mode === 'err') this.chime()
        if (mode === 'print' && before === 'prep') this.say('Première couche.')
    }

    @Watch('status.cooling')
    onCooling(cooling: boolean, before: boolean): void {
        if (cooling || !before || this.status.mode !== 'done') return
        this.dust?.celebrate()
        this.say('Le plateau est froid : tu peux retirer la pièce.')
    }

    @Watch('online')
    onOnline(online: boolean): void {
        if (online) {
            this.frozen = null
            this.say(this.printerIsPrinting ? 'Reconnectée. L’impression a continué.' : 'Reconnectée.')
            return
        }
        this.now = this.lostAt = Date.now()
        this.dragging = false
        // the store still holds the last figures at this point
        this.frozen = this.readings
        if (this.page && !tetrisBus.unsaved) this.page = NOW_PAGE
    }

    @Watch('page')
    @Watch('layout')
    @Watch('size')
    @Watch('word')
    @Watch('windows')
    @Watch('glassOpacity')
    onStageChanged(): void {
        this.$nextTick(() => {
            this.dust?.refresh()
            if (this.size.phone) {
                const current = this.stageEl.querySelector('.t-sub[aria-current]')
                current?.scrollIntoView({ inline: 'center', block: 'nearest' })
            }
        })
    }

    async mounted(): Promise<void> {
        this.dust = new DustStage(
            this.canvas,
            this.glass,
            this.stageEl,
            this.panel,
            this.scene,
            this.swap,
            this.focusPage
        )
        this.observer = new ResizeObserver(() => {
            if (this.panel.offsetHeight > 80) this.contentHeight = this.panel.offsetHeight
        })
        this.observer.observe(this.panel)
        window.addEventListener('resize', this.onResize)
        window.addEventListener('keydown', this.onKeydown)
        this.$root.$on('tetris-open', this.onOpenRequest)
        this.$root.$on('tetris-chime', this.chime)
        this.clock = setInterval(() => (this.now = Date.now()), CLOCK)
        this.retry = setInterval(this.reconnect, RETRY)
        // the real fonts change the width of the names the filaments hang from
        document.fonts?.ready.then(() => this.dust.refresh())
        await loadLayout()
    }

    beforeDestroy(): void {
        this.dust.destroy()
        this.observer.disconnect()
        clearInterval(this.clock)
        clearInterval(this.retry)
        window.removeEventListener('resize', this.onResize)
        window.removeEventListener('keydown', this.onKeydown)
        this.onRelease()
        this.$root.$off('tetris-open', this.onOpenRequest)
        this.$root.$off('tetris-chime', this.chime)
        tetrisBus.title = ''
        tetrisBus.status = null
        this.audio?.close()
    }

    onResize(): void {
        this.size = stageSize(window.innerWidth, window.innerHeight)
    }

    /** the socket gives up after a few tries: the page never does */
    reconnect(): void {
        const { isConnected, connectingFailed, initializationError } = this.$store.state.socket
        if ((!isConnected && connectingFailed) || initializationError) this.$socket.reconnect()
    }

    chime(): void {
        const audio = this.audio
        if (!audio || !tetrisLayout.layout.sound) return
        audio.resume().then(() =>
            NOTES.forEach((frequency, i) => {
                const oscillator = audio.createOscillator()
                const volume = audio.createGain()
                const at = audio.currentTime + i * 0.22
                oscillator.frequency.value = frequency
                volume.gain.setValueAtTime(0, at)
                volume.gain.linearRampToValueAtTime(0.12, at + 0.03)
                volume.gain.exponentialRampToValueAtTime(0.0001, at + 1.1)
                oscillator.connect(volume).connect(audio.destination)
                oscillator.start(at)
                oscillator.stop(at + 1.2)
            })
        )
    }
}
</script>
