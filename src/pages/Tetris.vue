<template>
    <div class="tetris">
        <tetris-background />
        <tetris-header />
        <main class="tetris-page__main">
            <tetris-orbit :scale="orbitScale" :shrunk="sheetOpen" />
        </main>
        <div class="tetris-page__bottom">
            <tetris-sheet
                v-if="openRubrique && openSub"
                :rubrique="openRubrique"
                :sub="openSub"
                :max-height="sheetContentHeight"
                @pick="pickSub"
                @close="closeSheet" />
            <tetris-dock
                :current="sheet"
                :hidden="hidden"
                :editing="editing"
                @open="openSheet"
                @hide="hideRubrique"
                @restore="restoreRubrique"
                @toggle-edit="editing = !editing" />
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import TetrisBackground from '@/components/tetris/TetrisBackground.vue'
import TetrisHeader from '@/components/tetris/TetrisHeader.vue'
import TetrisOrbit from '@/components/tetris/TetrisOrbit.vue'
import TetrisSheet from '@/components/tetris/TetrisSheet.vue'
import TetrisDock from '@/components/tetris/TetrisDock.vue'
import { RUBRIQUES, TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import '@fontsource-variable/doto/full'
import '@fontsource/big-shoulders-display/700'
import '@fontsource/big-shoulders-display/800'
import '@fontsource-variable/urbanist'
import '@fontsource-variable/jetbrains-mono'
import '@/components/tetris/tetris.css'

/** Heights used to fit the stage and the open panel in the window (px) */
const HEADER_SPACE = 122
const STAGE_HEIGHT = 640
const DOCK_SPACE = 108
const SHEET_MIN = 440
const SHEET_HEAD = 74

/** Tetris home page: orbit, dock and panels (replaces the Mainsail dashboard on "/") */
@Component({
    components: { TetrisBackground, TetrisHeader, TetrisOrbit, TetrisSheet, TetrisDock },
})
export default class TetrisPage extends Mixins(BaseMixin) {
    sheet: string | null = null
    subs: Record<string, string> = {}
    hidden: string[] = []
    editing = false
    viewportHeight = window.innerHeight

    get sheetOpen(): boolean {
        return this.openRubrique !== null
    }

    get openRubrique(): TetrisRubrique | null {
        return RUBRIQUES.find((rubrique) => rubrique.id === this.sheet) ?? null
    }

    get openSub(): TetrisSub | null {
        const rubrique = this.openRubrique
        if (!rubrique) return null

        return rubrique.subs.find((sub) => sub.id === this.subs[rubrique.id]) ?? rubrique.subs[0]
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

    mounted(): void {
        window.addEventListener('resize', this.onResize)
        window.addEventListener('keydown', this.onKeydown)
    }

    beforeDestroy(): void {
        window.removeEventListener('resize', this.onResize)
        window.removeEventListener('keydown', this.onKeydown)
    }

    onResize(): void {
        this.viewportHeight = window.innerHeight
    }

    onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape' && this.sheet !== null) this.closeSheet()
    }

    openSheet(id: string | null): void {
        this.sheet = id === null || id === this.sheet ? null : id
    }

    closeSheet(): void {
        this.sheet = null
    }

    pickSub(id: string): void {
        if (!this.sheet) return
        this.subs = { ...this.subs, [this.sheet]: id }
    }

    hideRubrique(id: string): void {
        this.hidden = [...this.hidden.filter((item) => item !== id), id]
        if (this.sheet === id) this.sheet = null
    }

    restoreRubrique(id: string): void {
        this.hidden = this.hidden.filter((item) => item !== id)
    }
}
</script>

<style scoped>
.tetris-page__main {
    position: relative;
    z-index: 1;
}

.tetris-page__bottom {
    position: fixed;
    z-index: 4;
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
