<template>
    <section
        ref="root"
        class="tetris-widget"
        :class="{ 'tetris-widget--dragging': dragging }"
        :style="style"
        :aria-label="`${rubrique.label} (détachée)`">
        <div class="tetris-widget__bar">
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
                <button class="tetris-widget__tool" :title="sizeTitle" :aria-label="sizeTitle" @click="$emit('size')">
                    {{ sizeLabel }}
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
    </section>
</template>

<script lang="ts">
import { Component, Prop, Ref, Vue } from 'vue-property-decorator'
import { TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import { WidgetSize } from '@/components/tetris/layout'
import TetrisView from '@/components/tetris/TetrisView.vue'

const SIZE_LABELS: Record<WidgetSize, string> = { s: 'S', m: 'M', l: 'L' }

/** A section detached in the background: no frame, a soft halo, tools shown on hover */
@Component({
    components: { TetrisView },
})
export default class TetrisWidget extends Vue {
    @Prop({ type: Object, required: true }) readonly rubrique!: TetrisRubrique
    @Prop({ type: Object, required: true }) readonly sub!: TetrisSub
    @Prop({ type: Number, required: true }) readonly x!: number
    @Prop({ type: Number, required: true }) readonly y!: number
    @Prop({ type: Number, required: true }) readonly width!: number
    @Prop({ type: String, default: 's' }) readonly size!: WidgetSize
    @Prop({ type: Boolean, default: false }) readonly dragging!: boolean

    @Ref('root') readonly root!: HTMLElement

    observer: ResizeObserver | null = null

    get style(): Record<string, string> {
        return { transform: `translate(${Math.round(this.x)}px, ${Math.round(this.y)}px)`, width: `${this.width}px` }
    }

    get sizeLabel(): string {
        return SIZE_LABELS[this.size]
    }

    get sizeTitle(): string {
        return `Taille ${SIZE_LABELS[this.size]} — cliquer pour changer`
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
    max-height: 70vh;
    display: flex;
    flex-direction: column;
    padding: 10px 14px 14px;
    border-radius: 26px;
    background: radial-gradient(
        120% 120% at 50% 40%,
        rgba(14, 15, 10, 0.62) 0%,
        rgba(14, 15, 10, 0.42) 60%,
        rgba(14, 15, 10, 0) 100%
    );
    backdrop-filter: blur(10px);
    transition:
        transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1),
        box-shadow 0.3s;
}

.tetris-widget--dragging {
    transition: none;
    z-index: 3;
    box-shadow: 0 0 0 1px rgba(212, 255, 0, 0.45);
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
    color: #9c9b8c !important;
    cursor: grab;
    touch-action: none;
}

.tetris-widget--dragging .tetris-widget__grip {
    cursor: grabbing;
}

.tetris-widget__title {
    color: #d4ff00 !important;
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
    color: #9c9b8c !important;
    font:
        500 11px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
    white-space: nowrap;
}

.tetris-widget__sub--on {
    color: #f0eee3 !important;
    background: rgba(240, 238, 227, 0.08);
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
    background: linear-gradient(90deg, rgba(14, 15, 10, 0) 0%, rgba(14, 15, 10, 0.92) 18px);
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
    border: 1px solid rgba(240, 238, 227, 0.16);
    background: rgba(14, 15, 10, 0.5);
    color: #f0eee3 !important;
    font:
        600 11px 'Urbanist Variable',
        sans-serif !important;
    cursor: pointer;
}

.tetris-widget__tool:hover {
    border-color: #d4ff00;
    color: #d4ff00 !important;
}

.tetris-widget__content {
    min-height: 0;
    overflow-y: auto;
}
</style>
