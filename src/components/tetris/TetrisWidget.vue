<template>
    <section
        ref="root"
        class="tetris-widget"
        :class="{ 'tetris-widget--dragging': dragging, 'tetris-widget--fixed': height > 0 }"
        :style="style"
        :aria-label="`${rubrique.label} (détachée)`">
        <div class="tetris-widget__bar" title="Double-clic : taille d’origine" @dblclick.self="$emit('reset-size')">
            <button
                class="tetris-widget__grip"
                aria-label="Glisser pour déplacer"
                title="Glisser pour déplacer"
                @pointerdown.prevent="$emit('drag-start', $event)">
                ⠿
            </button>
            <span class="mono tetris-widget__title">{{ rubrique.label }}</span>
            <div v-if="rubrique.subs.length > 1" class="tetris-widget__subs">
                <button
                    v-for="item in rubrique.subs"
                    :key="item.id"
                    class="tetris-widget__sub"
                    :class="{ 'tetris-widget__sub--on': item.id === sub.id }"
                    @click="$emit('pick', item.id)">
                    {{ item.label }}
                </button>
            </div>
            <div class="tetris-widget__tools">
                <button
                    class="tetris-widget__tool"
                    title="Emplacement suivant"
                    aria-label="Emplacement suivant"
                    @click="$emit('next')">
                    ⤧
                </button>
                <button
                    class="tetris-widget__tool"
                    title="Remettre dans le dock"
                    aria-label="Remettre dans le dock"
                    @click="$emit('dock')">
                    ↙
                </button>
                <button class="tetris-widget__tool" title="Masquer" aria-label="Masquer" @click="$emit('hide')">
                    ×
                </button>
            </div>
        </div>
        <div class="tetris-widget__content scroll">
            <tetris-view :sub="sub" compact />
        </div>
        <span v-if="sizeText" class="mono tetris-widget__size">{{ sizeText }}</span>
        <button
            class="tetris-widget__grip-size"
            aria-label="Redimensionner (glisser le coin)"
            title="Redimensionner (glisser le coin) · double-clic : taille d’origine"
            @pointerdown.prevent.stop="$emit('resize-start', $event)"
            @dblclick="$emit('reset-size')"
            @keydown="onResizeKey">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                <path d="M13 5 L5 13 M13 9 L9 13" stroke="#FFB01F" stroke-width="1.4" stroke-linecap="round" />
            </svg>
        </button>
    </section>
</template>

<script lang="ts">
import { Component, Prop, Ref, Vue } from 'vue-property-decorator'
import { TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import TetrisView from '@/components/tetris/TetrisView.vue'

const KEY_STEP = 20

/**
 * A section detached in the background: opaque at the top, fading out towards the bottom (like the console of
 * the first versions), sized freely by dragging its corner. Tools shown on hover.
 */
@Component({
    components: { TetrisView },
})
export default class TetrisWidget extends Vue {
    @Prop({ type: Object, required: true }) readonly rubrique!: TetrisRubrique
    @Prop({ type: Object, required: true }) readonly sub!: TetrisSub
    @Prop({ type: Number, required: true }) readonly x!: number
    @Prop({ type: Number, required: true }) readonly y!: number
    @Prop({ type: Number, required: true }) readonly width!: number
    /** 0: as high as the content */
    @Prop({ type: Number, default: 0 }) readonly height!: number
    @Prop({ type: Boolean, default: false }) readonly dragging!: boolean
    /** size shown while it is being resized */
    @Prop({ type: String, default: '' }) readonly sizeText!: string

    @Ref('root') readonly root!: HTMLElement

    observer: ResizeObserver | null = null

    get style(): Record<string, string> {
        const style: Record<string, string> = {
            transform: `translate(${Math.round(this.x)}px, ${Math.round(this.y)}px)`,
            width: `${this.width}px`,
        }
        if (this.height > 0) style.height = `${this.height}px`

        return style
    }

    /** keyboard resizing on the corner: arrows change the size by 20 px */
    onResizeKey(event: KeyboardEvent): void {
        const deltas: Record<string, [number, number]> = {
            ArrowRight: [KEY_STEP, 0],
            ArrowLeft: [-KEY_STEP, 0],
            ArrowDown: [0, KEY_STEP],
            ArrowUp: [0, -KEY_STEP],
        }
        const delta = deltas[event.key]
        if (!delta) return

        event.preventDefault()
        this.$emit('resize-by', { dw: delta[0], dh: delta[1], h: this.root.offsetHeight })
    }

    mounted(): void {
        this.observer = new ResizeObserver(() => this.$emit('measure', this.root.offsetHeight))
        this.observer.observe(this.root)
        this.$emit('measure', this.root.offsetHeight)
    }

    beforeDestroy(): void {
        this.observer?.disconnect()
    }
}
</script>

<style scoped>
.tetris-widget {
    position: absolute;
    left: 0;
    top: 0;
    max-height: 80vh;
    display: flex;
    flex-direction: column;
    padding: 10px 14px 14px;
    border-radius: 22px 22px 0 0;
    /* opaque at the top, invisible at the bottom */
    background: linear-gradient(
        180deg,
        rgba(20, 15, 8, 0.9) 0%,
        rgba(20, 15, 8, 0.62) 38%,
        rgba(20, 15, 8, 0.18) 78%,
        rgba(20, 15, 8, 0) 100%
    );
    transition:
        transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
        box-shadow 0.3s;
}

.tetris-widget--dragging {
    transition: none;
    z-index: 3;
    box-shadow: 0 0 0 1px rgba(255, 176, 31, 0.45);
}

.tetris-widget__bar {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    min-height: 30px;
}

.tetris-widget__grip {
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #a89b85 !important;
    cursor: grab;
    touch-action: none;
}

.tetris-widget--dragging .tetris-widget__grip {
    cursor: grabbing;
}

.tetris-widget__title {
    color: #ffb01f !important;
    white-space: nowrap;
}

.tetris-widget__subs {
    display: flex;
    gap: 4px;
    overflow: hidden;
    flex: 1;
    min-width: 0;
}

.tetris-widget__sub {
    border: none;
    background: transparent;
    padding: 2px 6px;
    border-radius: 6px;
    color: #a89b85 !important;
    font:
        500 11px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
    white-space: nowrap;
}

.tetris-widget__sub--on {
    color: #f3ebdd !important;
    background: rgba(243, 235, 221, 0.08);
}

.tetris-widget__tools {
    /* over the end of the bar, so the sub-menu chips keep the full width */
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    gap: 2px;
    padding-left: 18px;
    background: linear-gradient(90deg, rgba(20, 15, 8, 0) 0%, rgba(20, 15, 8, 0.92) 18px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.25s;
}

.tetris-widget:hover .tetris-widget__tools,
.tetris-widget:focus-within .tetris-widget__tools,
.tetris-widget--dragging .tetris-widget__tools {
    opacity: 1;
    pointer-events: auto;
}

/* touch screens have no hover: the tools stay visible on their own line */
@media (hover: none) {
    .tetris-widget__bar {
        flex-wrap: wrap;
    }

    .tetris-widget__tools {
        position: static;
        transform: none;
        margin-left: auto;
        padding-left: 0;
        background: none;
        opacity: 1;
        pointer-events: auto;
    }
}

.tetris-widget__tool {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 1px solid rgba(243, 235, 221, 0.16);
    background: rgba(20, 15, 8, 0.5);
    color: #f3ebdd !important;
    font:
        600 11px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
}

.tetris-widget__tool:hover {
    border-color: #ffb01f;
    color: #ffb01f !important;
}

.tetris-widget__content {
    min-height: 0;
    flex: 1;
    overflow-y: auto;
    -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 60%, transparent 100%);
    mask-image: linear-gradient(180deg, #000 0%, #000 60%, transparent 100%);
}

.tetris-widget__grip-size {
    position: absolute;
    right: 4px;
    bottom: 4px;
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 6px;
    background: transparent;
    cursor: nwse-resize;
    touch-action: none;
    opacity: 0.5;
    transition: opacity 0.25s;
}

.tetris-widget:hover .tetris-widget__grip-size,
.tetris-widget__grip-size:focus-visible {
    opacity: 1;
}

.tetris-widget__grip-size:focus-visible {
    box-shadow: 0 0 0 2px #ffb01f;
    outline: none;
}

.tetris-widget__size {
    position: absolute;
    right: 32px;
    bottom: 8px;
    padding: 3px 8px;
    border-radius: 8px;
    background: rgba(255, 176, 31, 0.14);
    color: #ffb01f !important;
}
</style>
