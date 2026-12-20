<template>
    <div ref="root" class="tetris">
        <tetris-background />
        <div ref="header" data-obs="1" class="tetris-page__header">
            <tetris-header :compact="largeOpen" @home="closeSheet" />
        </div>

        <main
            v-show="!largeOpen"
            class="tetris-page__main"
            :class="{ 'tetris-page__main--front': popFocus || orbitActive }">
            <tetris-orbit
                :scale="orbitScale"
                :shrunk="sheetOpen"
                @focus="popFocus = $event"
                @active="orbitActive = $event"
                @big="openLarge"
                @detach="detachFromPop" />
        </main>

        <div
            v-show="!largeOpen"
            class="tetris-page__widgets"
            :class="{ 'tetris-page__widgets--behind': popFocus || orbitActive }">
            <tetris-widget
                v-for="widget in widgets"
                :key="widget.id"
                :rubrique="widget.rubrique"
                :sub="widget.sub"
                :x="widget.x"
                :y="widget.y"
                :width="widget.width"
                :height="widget.height"
                :size-text="widget.sizeText"
                :dragging="(drag !== null && drag.id === widget.id) || (resizing !== null && resizing.id === widget.id)"
                @measure="onMeasure(widget.id, $event)"
                @drag-start="onDragStart(widget.id, $event)"
                @resize-start="onResizeStart(widget.id, $event)"
                @resize-by="resizeBy(widget.id, $event)"
                @reset-size="resetSize(widget.id)"
                @pick="pickWidgetSub(widget.id, $event)"
                @next="moveToNext(widget.id)"
                @dock="dockWidget(widget.id)"
                @hide="hideRubrique(widget.id)" />
            <span v-for="x in guidesX" :key="`gx${x}`" class="tetris-page__guide-x" :style="{ left: `${x}px` }" />
            <span v-for="y in guidesY" :key="`gy${y}`" class="tetris-page__guide-y" :style="{ top: `${y}px` }" />
        </div>

        <div v-if="largeOpen && openRubrique && openSub" class="tetris-page__large">
            <tetris-sheet
                :rubrique="openRubrique"
                :sub="openSub"
                large
                @pick="pickSub"
                @detach="detachRubrique(openRubrique.id)"
                @toggle-large="toggleLarge"
                @close="closeSheet" />
        </div>

        <div ref="bottom" class="tetris-page__bottom">
            <tetris-sheet
                v-if="sheetOpen && !largeOpen && openRubrique && openSub"
                :rubrique="openRubrique"
                :sub="openSub"
                :max-height="sheetContentHeight"
                @pick="pickSub"
                @detach="detachRubrique(openRubrique.id)"
                @toggle-large="toggleLarge"
                @close="closeSheet" />
            <tetris-dock
                :current="sheet"
                :hidden="layout.hidden"
                :detached="detachedIds"
                :editing="editing"
                @open="openSheet"
                @hide="hideRubrique"
                @detach="detachRubrique"
                @restore="restoreRubrique"
                @reset="resetLayout"
                @toggle-edit="editing = !editing" />
        </div>

        <tetris-palette />
        <tetris-night :enabled="!sheetOpen && !popFocus && drag === null && resizing === null" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import TetrisBackground from '@/components/tetris/TetrisBackground.vue'
import TetrisHeader from '@/components/tetris/TetrisHeader.vue'
import TetrisOrbit from '@/components/tetris/TetrisOrbit.vue'
import TetrisSheet from '@/components/tetris/TetrisSheet.vue'
import TetrisDock from '@/components/tetris/TetrisDock.vue'
import TetrisWidget from '@/components/tetris/TetrisWidget.vue'
import TetrisPalette from '@/components/tetris/TetrisPalette.vue'
import TetrisNight from '@/components/tetris/TetrisNight.vue'
import { RUBRIQUES, TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import {
    defaultLayout,
    loadLayout,
    TetrisLayout,
    tetrisLayout,
    TetrisWidgetLayout,
    updateLayout,
    WIDGET_DEFAULT_WIDTH,
    WIDGET_MAX_HEIGHT,
    WIDGET_MAX_WIDTH,
    WIDGET_MIN_HEIGHT,
    WIDGET_MIN_WIDTH,
} from '@/components/tetris/layout'
import { findFreeSpot, nextFreeSpot, placeAll, Rect, snapRect } from '@/components/tetris/placement'
import '@fontsource-variable/doto/full'
import '@fontsource/big-shoulders-display/700'
import '@fontsource/big-shoulders-display/800'
import '@fontsource-variable/urbanist'
import '@fontsource-variable/jetbrains-mono'
import '@/components/tetris/tetris.css'
import '@/components/tetris/tetris-skin.css'

/** Heights used to fit the stage and the open panel in the window (px) */
const HEADER_SPACE = 122
const STAGE_HEIGHT = 640
const DOCK_SPACE = 108
const SHEET_MIN = 440
const SHEET_HEAD = 74
const EDGE = 12
const DEFAULT_WIDGET_HEIGHT = 260
const OBSTACLE_DELAY = 700

interface WidgetView {
    id: string
    rubrique: TetrisRubrique
    sub: TetrisSub
    x: number
    y: number
    width: number
    height: number
    sizeText: string
}

interface ResizeState {
    id: string
    /** where the section sits: it grows towards the bottom right, never out of the window */
    x: number
    y: number
    startX: number
    startY: number
    w0: number
    h0: number
    w: number
    h: number
}

interface DragState {
    id: string
    offsetX: number
    offsetY: number
    x: number
    y: number
}

/** Tetris home page: orbit, dock, panels and the sections detached in the background */
@Component({
    components: {
        TetrisBackground,
        TetrisHeader,
        TetrisOrbit,
        TetrisSheet,
        TetrisDock,
        TetrisWidget,
        TetrisPalette,
        TetrisNight,
    },
})
export default class TetrisPage extends Mixins(BaseMixin) {
    @Ref('root') readonly root!: HTMLElement
    @Ref('header') readonly headerEl!: HTMLElement
    @Ref('bottom') readonly bottomEl!: HTMLElement

    sheet: string | null = null
    largeOverride: Record<string, boolean> = {}
    editing = false
    viewportWidth = window.innerWidth
    viewportHeight = window.innerHeight
    heights: Record<string, number> = {}
    obstacles: Rect[] = []
    placed: Record<string, Rect> = {}
    drag: DragState | null = null
    resizing: ResizeState | null = null
    guidesX: number[] = []
    guidesY: number[] = []
    /** a sub-menu of the home page is open: the page comes in front of the detached sections */
    popFocus = false
    /** petals or a sub-menu of the home page are out: the detached sections step back (règle d'espace) */
    orbitActive = false
    solveTimer: ReturnType<typeof setTimeout> | null = null

    get layout(): TetrisLayout {
        return tetrisLayout.layout
    }

    get detachedIds(): string[] {
        return this.layout.detached.map((widget) => widget.id)
    }

    get openRubrique(): TetrisRubrique | null {
        return RUBRIQUES.find((rubrique) => rubrique.id === this.sheet) ?? null
    }

    get openSub(): TetrisSub | null {
        const rubrique = this.openRubrique
        if (!rubrique) return null

        return rubrique.subs.find((sub) => sub.id === this.layout.subs[rubrique.id]) ?? rubrique.subs[0]
    }

    get sheetOpen(): boolean {
        return this.openRubrique !== null
    }

    get largeOpen(): boolean {
        const rubrique = this.openRubrique
        const sub = this.openSub
        if (!rubrique || !sub) return false

        return this.largeOverride[`${rubrique.id}/${sub.id}`] ?? sub.large ?? false
    }

    get closedScale(): number {
        return Math.max(0.55, Math.min(1, (this.viewportHeight - HEADER_SPACE - DOCK_SPACE) / (STAGE_HEIGHT + 60)))
    }

    get openScale(): number {
        return Math.max(
            0.36,
            Math.min(0.7, (this.viewportHeight - HEADER_SPACE - DOCK_SPACE - SHEET_MIN) / STAGE_HEIGHT)
        )
    }

    get orbitScale(): number {
        return this.sheetOpen ? this.openScale : this.closedScale
    }

    get sheetContentHeight(): string {
        const free = this.viewportHeight - HEADER_SPACE - STAGE_HEIGHT * this.openScale - DOCK_SPACE - SHEET_HEAD

        return `${Math.max(240, Math.round(free))}px`
    }

    get bounds(): Rect {
        return { x: EDGE, y: EDGE, w: this.viewportWidth - 2 * EDGE, h: this.viewportHeight - 2 * EDGE }
    }

    get widgets(): WidgetView[] {
        const out: WidgetView[] = []

        this.layout.detached.forEach((widget) => {
            const rubrique = RUBRIQUES.find((item) => item.id === widget.id)
            if (!rubrique || this.layout.hidden.includes(widget.id)) return

            const sub = rubrique.subs.find((item) => item.id === widget.sub) ?? rubrique.subs[0]
            const placed = this.placed[widget.id]
            const dragging = this.drag?.id === widget.id ? this.drag : null
            const resizing = this.resizing?.id === widget.id ? this.resizing : null

            out.push({
                id: widget.id,
                rubrique,
                sub,
                x: dragging ? dragging.x : (placed?.x ?? widget.x * this.viewportWidth),
                y: dragging ? dragging.y : (placed?.y ?? widget.y * this.viewportHeight),
                width: resizing ? resizing.w : this.widgetWidth(widget.w),
                height: resizing ? resizing.h : widget.h,
                sizeText: resizing ? `${resizing.w} × ${resizing.h}` : '',
            })
        })

        return out
    }

    @Watch('layout', { deep: true })
    onLayoutChanged(): void {
        this.scheduleSolve()
    }

    @Watch('sheetOpen')
    onSheetOpenChanged(open: boolean): void {
        // the obstacles (sphere, cards, dock) are measured with the panel closed
        if (!open) this.scheduleMeasure()
    }

    /** Measures once the sphere has finished growing back, then once more to catch late layout changes */
    scheduleMeasure(): void {
        setTimeout(() => this.measureObstacles(), OBSTACLE_DELAY)
        setTimeout(() => this.measureObstacles(), OBSTACLE_DELAY * 2.5)
    }

    async mounted(): Promise<void> {
        window.addEventListener('resize', this.onResize)
        window.addEventListener('keydown', this.onKeydown)
        this.$root.$on('tetris-open', this.onOpenRequest)
        await loadLayout(RUBRIQUES.map((rubrique) => rubrique.id))
        this.scheduleMeasure()
    }

    beforeDestroy(): void {
        window.removeEventListener('resize', this.onResize)
        window.removeEventListener('keydown', this.onKeydown)
        this.$root.$off('tetris-open', this.onOpenRequest)
        this.stopDrag()
        this.onResizeEnd()
        if (this.solveTimer) clearTimeout(this.solveTimer)
    }

    /** Another view asks to open a section, e.g. Fichiers › Visionneuse from the file details */
    onOpenRequest(payload: { rubrique: string; sub: string }): void {
        const rubrique = RUBRIQUES.find((item) => item.id === payload.rubrique)
        if (!rubrique) return

        updateLayout((layout) => {
            layout.subs = { ...layout.subs, [payload.rubrique]: payload.sub }
            layout.hidden = layout.hidden.filter((item) => item !== payload.rubrique)
        })
        this.sheet = payload.rubrique
    }

    /** chosen width, never wider than most of the window */
    widgetWidth(width: number): number {
        return Math.min(width, Math.round(this.viewportWidth * 0.9))
    }

    onResize(): void {
        this.viewportWidth = window.innerWidth
        this.viewportHeight = window.innerHeight
        if (!this.sheetOpen) this.scheduleMeasure()
        else this.scheduleSolve()
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || this.sheet === null) return
        // Escape first closes the Mainsail dialogs (editor, start print…)
        if (document.querySelector('.v-dialog--active, .tetris [role="dialog"]')) return

        this.closeSheet()
    }

    /** Header, sphere, cards and dock: the detached sections never cover them */
    measureObstacles(): void {
        if (!this.root || this.sheetOpen) return

        const elements = [
            this.headerEl,
            this.bottomEl?.querySelector<HTMLElement>('.tetris-dock') ?? null,
            ...Array.from(this.root.querySelectorAll<HTMLElement>('.tetris-page__main [data-obs]')),
        ]
        this.obstacles = elements
            .filter((element): element is HTMLElement => element !== null && element.offsetParent !== null)
            .map((element) => {
                const rect = element.getBoundingClientRect()
                return { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
            })
        this.solve()
    }

    scheduleSolve(): void {
        if (this.solveTimer) clearTimeout(this.solveTimer)
        this.solveTimer = setTimeout(() => this.solve(), 60)
    }

    rectOf(widget: TetrisWidgetLayout): Rect {
        return {
            x: widget.x * this.viewportWidth,
            y: widget.y * this.viewportHeight,
            w: this.widgetWidth(widget.w),
            h: widget.h || (this.heights[widget.id] ?? DEFAULT_WIDGET_HEIGHT),
        }
    }

    /** Places every detached section: wanted position if free, else the nearest free spot */
    solve(): void {
        const visible = this.layout.detached.filter((widget) => !this.layout.hidden.includes(widget.id))
        const rects = placeAll(
            visible.map((widget) => this.rectOf(widget)),
            this.obstacles,
            this.bounds
        )
        const placed: Record<string, Rect> = {}
        visible.forEach((widget, index) => (placed[widget.id] = rects[index]))
        this.placed = placed
    }

    onMeasure(id: string, height: number): void {
        // a hidden layer (large panel open) reports 0: keep the last real height
        if (height <= 0 || this.heights[id] === height) return

        this.heights = { ...this.heights, [id]: height }
        this.scheduleSolve()
    }

    onDragStart(id: string, event: PointerEvent): void {
        const widget = this.widgets.find((item) => item.id === id)
        if (!widget) return

        this.drag = {
            id,
            offsetX: event.clientX - widget.x,
            offsetY: event.clientY - widget.y,
            x: widget.x,
            y: widget.y,
        }
        window.addEventListener('pointermove', this.onDragMove)
        window.addEventListener('pointerup', this.onDragEnd)
    }

    /** Dragging: the section sticks to the window edges and to the other sections (magnet) */
    onDragMove(event: PointerEvent): void {
        if (!this.drag) return

        const widget = this.layout.detached.find((item) => item.id === this.drag?.id)
        const raw = { x: event.clientX - this.drag.offsetX, y: event.clientY - this.drag.offsetY }
        if (!widget) return

        const snapped = snapRect({ ...this.rectOf(widget), ...raw }, this.otherRects(this.drag.id), this.bounds)
        this.drag = { ...this.drag, x: snapped.x, y: snapped.y }
        this.guidesX = snapped.guidesX
        this.guidesY = snapped.guidesY
    }

    onDragEnd(): void {
        const drag = this.drag
        this.stopDrag()
        if (!drag) return

        const widget = this.layout.detached.find((item) => item.id === drag.id)
        if (!widget) return

        const wanted = { ...this.rectOf(widget), x: drag.x, y: drag.y }
        const spot = findFreeSpot(wanted, [...this.obstacles, ...this.otherRects(drag.id)], this.bounds) ?? wanted
        this.saveWidget(drag.id, { x: spot.x / this.viewportWidth, y: spot.y / this.viewportHeight })
    }

    stopDrag(): void {
        window.removeEventListener('pointermove', this.onDragMove)
        window.removeEventListener('pointerup', this.onDragEnd)
        this.drag = null
        this.guidesX = []
        this.guidesY = []
    }

    /** Free size: drag the corner, the size is shown while resizing */
    onResizeStart(id: string, event: PointerEvent): void {
        const widget = this.layout.detached.find((item) => item.id === id)
        if (!widget) return

        // from where the section is shown (it may have been moved aside to stay free)
        const rect = {
            ...this.rectOf(widget),
            ...(this.placed[id] ? { x: this.placed[id].x, y: this.placed[id].y } : {}),
        }
        this.resizing = {
            id,
            x: rect.x,
            y: rect.y,
            startX: event.clientX,
            startY: event.clientY,
            w0: rect.w,
            h0: rect.h,
            w: Math.round(rect.w),
            h: Math.round(rect.h),
        }
        window.addEventListener('pointermove', this.onResizeMove)
        window.addEventListener('pointerup', this.onResizeEnd)
    }

    onResizeMove(event: PointerEvent): void {
        const r = this.resizing
        if (!r) return

        const maxW = Math.max(WIDGET_MIN_WIDTH, Math.min(WIDGET_MAX_WIDTH, this.viewportWidth - EDGE - r.x))
        const maxH = Math.max(WIDGET_MIN_HEIGHT, Math.min(WIDGET_MAX_HEIGHT, this.viewportHeight - EDGE - r.y))
        this.resizing = {
            ...r,
            w: Math.round(Math.min(maxW, Math.max(WIDGET_MIN_WIDTH, r.w0 + event.clientX - r.startX))),
            h: Math.round(Math.min(maxH, Math.max(WIDGET_MIN_HEIGHT, r.h0 + event.clientY - r.startY))),
        }
    }

    onResizeEnd(): void {
        const r = this.resizing
        window.removeEventListener('pointermove', this.onResizeMove)
        window.removeEventListener('pointerup', this.onResizeEnd)
        this.resizing = null
        if (r) {
            this.saveWidget(r.id, {
                x: r.x / this.viewportWidth,
                y: r.y / this.viewportHeight,
                w: r.w,
                h: r.h,
            })
        }
    }

    resizeBy(id: string, change: { dw: number; dh: number; h: number }): void {
        const widget = this.layout.detached.find((item) => item.id === id)
        if (!widget) return

        const h = widget.h || change.h
        this.saveWidget(id, {
            w: Math.min(WIDGET_MAX_WIDTH, Math.max(WIDGET_MIN_WIDTH, widget.w + change.dw)),
            h: Math.min(WIDGET_MAX_HEIGHT, Math.max(WIDGET_MIN_HEIGHT, h + change.dh)),
        })
    }

    resetSize(id: string): void {
        this.saveWidget(id, { w: WIDGET_DEFAULT_WIDTH, h: 0 })
    }

    otherRects(id: string): Rect[] {
        return Object.entries(this.placed)
            .filter(([other]) => other !== id)
            .map(([, rect]) => rect)
    }

    saveWidget(id: string, change: Partial<TetrisWidgetLayout>): void {
        updateLayout((layout) => {
            const widget = layout.detached.find((item) => item.id === id)
            if (widget) Object.assign(widget, change)
        })
    }

    moveToNext(id: string): void {
        const current = this.placed[id]
        if (!current) return

        const spot = nextFreeSpot(current, [...this.obstacles, ...this.otherRects(id)], this.bounds)
        if (spot) this.saveWidget(id, { x: spot.x / this.viewportWidth, y: spot.y / this.viewportHeight })
    }

    pickWidgetSub(id: string, sub: string): void {
        this.saveWidget(id, { sub })
    }

    dockWidget(id: string): void {
        updateLayout((layout) => {
            layout.detached = layout.detached.filter((item) => item.id !== id)
        })
    }

    /**
     * Detaches a section in the background, near where it was (the sub-menu it came from), else on the right.
     * A section already detached shows the new sub-menu at its place.
     */
    detachRubrique(id: string, subId?: string, near?: { x: number; y: number }): void {
        const rubrique = RUBRIQUES.find((item) => item.id === id)
        if (!rubrique) return

        const sub = subId ?? this.layout.subs[id] ?? rubrique.subs[0].id
        if (this.detachedIds.includes(id)) {
            this.saveWidget(id, { sub })
            return
        }

        const wanted: Rect = {
            x: near?.x ?? this.viewportWidth * 0.72,
            y: near?.y ?? HEADER_SPACE + 20,
            w: this.widgetWidth(WIDGET_DEFAULT_WIDTH),
            h: DEFAULT_WIDGET_HEIGHT,
        }
        const spot = findFreeSpot(wanted, [...this.obstacles, ...Object.values(this.placed)], this.bounds) ?? wanted

        updateLayout((layout) => {
            layout.hidden = layout.hidden.filter((item) => item !== id)
            layout.detached.push({
                id,
                sub,
                x: spot.x / this.viewportWidth,
                y: spot.y / this.viewportHeight,
                w: WIDGET_DEFAULT_WIDTH,
                h: 0,
            })
        })
        if (this.sheet === id) this.sheet = null
    }

    /** ↗ in a sub-menu of the home page */
    detachFromPop(payload: { rubrique: string; sub: string; rect: DOMRect }): void {
        this.detachRubrique(payload.rubrique, payload.sub, { x: payload.rect.left, y: payload.rect.top })
    }

    /** ⤢ in a sub-menu of the home page: the same sub-menu as a large panel */
    openLarge(payload: { rubrique: string; sub: string }): void {
        const key = `${payload.rubrique}/${payload.sub}`
        this.largeOverride = { ...this.largeOverride, [key]: true }
        updateLayout((layout) => {
            layout.subs = { ...layout.subs, [payload.rubrique]: payload.sub }
        })
        this.sheet = payload.rubrique
    }

    openSheet(id: string | null): void {
        this.sheet = id === null || id === this.sheet ? null : id
    }

    closeSheet(): void {
        this.sheet = null
    }

    pickSub(id: string): void {
        if (!this.sheet) return

        const rubrique = this.sheet
        updateLayout((layout) => {
            layout.subs = { ...layout.subs, [rubrique]: id }
        })
    }

    toggleLarge(): void {
        if (!this.openRubrique || !this.openSub) return

        const key = `${this.openRubrique.id}/${this.openSub.id}`
        this.largeOverride = { ...this.largeOverride, [key]: !this.largeOpen }
    }

    hideRubrique(id: string): void {
        updateLayout((layout) => {
            layout.hidden = [...layout.hidden.filter((item) => item !== id), id]
            layout.detached = layout.detached.filter((item) => item.id !== id)
        })
        if (this.sheet === id) this.sheet = null
    }

    restoreRubrique(id: string): void {
        updateLayout((layout) => {
            layout.hidden = layout.hidden.filter((item) => item !== id)
        })
    }

    resetLayout(): void {
        const fresh = defaultLayout()
        updateLayout((layout) => {
            layout.hidden = fresh.hidden
            layout.detached = fresh.detached
        })
    }
}
</script>

<style scoped>
.tetris-page__header {
    position: relative;
    z-index: 3;
}

.tetris-page__main {
    position: relative;
    z-index: 1;
}

.tetris-page__main--front {
    z-index: 6;
}

.tetris-page__guide-x,
.tetris-page__guide-y {
    position: fixed;
    pointer-events: none !important;
    background: rgba(255, 176, 31, 0.7);
    box-shadow: 0 0 8px rgba(255, 176, 31, 0.8);
}

.tetris-page__guide-x {
    top: 0;
    bottom: 0;
    width: 1px;
}

.tetris-page__guide-y {
    left: 0;
    right: 0;
    height: 1px;
}

.tetris-page__widgets--behind {
    opacity: 0.25;
}

.tetris-page__widgets {
    position: fixed;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    transition: opacity 0.2s;
}

.tetris-page__widgets > * {
    pointer-events: auto;
}

.tetris-page__large {
    position: fixed;
    z-index: 4;
    left: 36px;
    right: 36px;
    top: 112px;
    bottom: 104px;
}

.tetris-page__bottom {
    position: fixed;
    z-index: 5;
    left: 50%;
    bottom: 26px;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    width: min(960px, 92vw);
}
</style>
