<template>
    <section ref="root" class="tetris-pop" :aria-label="`${rubrique.label} › ${sub.label}`">
        <header class="tetris-pop__head">
            <span class="tetris-pop__titles">
                <span class="mono tetris-pop__title">{{ rubrique.label }} · {{ sub.label }}</span>
                <span class="tetris-pop__desc">{{ sub.desc }}</span>
            </span>
            <span class="tetris-pop__tools">
                <button
                    class="tetris-pop__tool"
                    title="Ouvrir en grand panneau"
                    aria-label="Ouvrir en grand panneau"
                    @click="$emit('big')">
                    ⤢
                </button>
                <button
                    class="tetris-pop__tool"
                    title="Détacher dans le fond"
                    aria-label="Détacher dans le fond"
                    @click="$emit('detach', root.getBoundingClientRect())">
                    ↗
                </button>
                <button class="tetris-pop__tool" title="Fermer" aria-label="Fermer" @click="$emit('close')">×</button>
            </span>
        </header>
        <div class="tetris-pop__body scroll">
            <tetris-view :sub="sub" compact />
        </div>
    </section>
</template>

<script lang="ts">
import { Component, Prop, Ref, Vue } from 'vue-property-decorator'
import { TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import TetrisView from '@/components/tetris/TetrisView.vue'

/** A sub-menu opened from a petal: it rises from the background through the veil, linked by its thread */
@Component({
    components: { TetrisView },
})
export default class TetrisPop extends Vue {
    @Prop({ type: Object, required: true }) readonly rubrique!: TetrisRubrique
    @Prop({ type: Object, required: true }) readonly sub!: TetrisSub

    @Ref('root') readonly root!: HTMLElement

    observer: ResizeObserver | null = null

    mounted(): void {
        this.observer = new ResizeObserver(() => this.$emit('measure'))
        this.observer.observe(this.root)
        this.$emit('measure')
    }

    beforeDestroy(): void {
        this.observer?.disconnect()
    }
}
</script>

<style scoped>
.tetris-pop {
    position: absolute;
    z-index: 9;
    width: 360px;
    max-height: min(580px, 72vh);
    display: flex;
    flex-direction: column;
    border-radius: 24px;
    background: rgba(22, 16, 8, 0.88);
    border: 1px solid rgba(255, 176, 31, 0.22);
    backdrop-filter: blur(24px);
    box-shadow:
        0 30px 80px rgba(0, 0, 0, 0.55),
        0 0 60px rgba(255, 176, 31, 0.12);
    animation: tetris-emerge 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.tetris-pop__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    padding: 14px 14px 12px 18px;
    border-bottom: 1px solid rgba(243, 235, 221, 0.07);
}

.tetris-pop__titles {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.tetris-pop__title {
    color: #ffb01f !important;
}

.tetris-pop__desc {
    font-size: 12px;
    color: #a89b85;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.tetris-pop__tools {
    display: flex;
    gap: 6px;
    flex: none;
}

.tetris-pop__tool {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid rgba(243, 235, 221, 0.18);
    background: transparent;
    color: #d8cdb9;
    cursor: pointer;
    font:
        600 13px 'Urbanist Variable',
        sans-serif;
    transition: all 0.2s;
}

.tetris-pop__tool:hover,
.tetris-pop__tool:focus-visible {
    border-color: #ffb01f;
    color: #ffb01f;
}

.tetris-pop__body {
    padding: 16px 18px;
    overflow-y: auto;
    min-height: 0;
}

@keyframes tetris-emerge {
    from {
        opacity: 0;
        filter: blur(16px) brightness(0.4);
        transform: scale(0.9) translateY(14px);
    }
}

@media (prefers-reduced-motion: reduce) {
    .tetris-pop {
        animation: none;
    }
}
</style>
