<template>
    <div class="tetris-sheet" :class="{ 'tetris-sheet--large': large }">
        <div class="tetris-sheet__head">
            <div class="tetris-sheet__titles">
                <span class="big tetris-sheet__title">{{ rubrique.label }}</span>
                <span class="mono">› {{ sub.label }}</span>
            </div>
            <div class="tetris-sheet__tools">
                <span v-if="rubrique.tag" class="mono tetris-sheet__tag">{{ rubrique.tag }}</span>
                <button
                    class="tetris-sheet__close"
                    aria-label="Détacher dans le fond"
                    title="Détacher dans le fond"
                    @click="$emit('detach')">
                    ↗
                </button>
                <button
                    class="tetris-sheet__close"
                    :aria-label="large ? 'Réduire en panneau' : 'Agrandir'"
                    :title="large ? 'Réduire en panneau' : 'Agrandir'"
                    @click="$emit('toggle-large')">
                    {{ large ? '⤡' : '⤢' }}
                </button>
                <button class="tetris-sheet__close" aria-label="Fermer le panneau" @click="$emit('close')">×</button>
            </div>
        </div>
        <div class="tetris-sheet__body">
            <nav :aria-label="`Sous-menu ${rubrique.label}`" class="tetris-sheet__nav">
                <button
                    v-for="(item, index) in rubrique.subs"
                    :key="item.id"
                    class="tetris-sheet__sub"
                    :class="{ 'tetris-sheet__sub--on': item.id === sub.id }"
                    :aria-current="item.id === sub.id ? 'page' : 'false'"
                    @click="$emit('pick', item.id)">
                    <span class="mono tetris-sheet__num">{{ String(index + 1).padStart(2, '0') }}</span>
                    <span class="tetris-sheet__sub-texts">
                        <span class="tetris-sheet__sub-label">{{ item.label }}</span>
                        <span class="tetris-sheet__sub-desc">{{ item.desc }}</span>
                    </span>
                </button>
            </nav>
            <div
                :key="rubrique.id + '-' + sub.id"
                class="scroll tetris-sheet__content"
                :class="{ 'tetris-sheet__content--large': large }"
                :style="large ? {} : { maxHeight }">
                <tetris-view :sub="sub" />
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import TetrisView from '@/components/tetris/TetrisView.vue'

/** Panel of a dock section: sub-menu on the left, content on the right (large: whole height) */
@Component({
    components: { TetrisView },
})
export default class TetrisSheet extends Vue {
    @Prop({ type: Object, required: true }) readonly rubrique!: TetrisRubrique
    @Prop({ type: Object, required: true }) readonly sub!: TetrisSub
    @Prop({ type: String, default: '420px' }) readonly maxHeight!: string
    @Prop({ type: Boolean, default: false }) readonly large!: boolean
}
</script>

<style scoped>
.tetris-sheet {
    width: 100%;
    border-radius: 28px;
    background: rgba(22, 16, 8, 0.84);
    border: 1px solid rgba(243, 235, 221, 0.1);
    backdrop-filter: blur(24px);
    overflow: hidden;
    animation: tetris-sheet 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.tetris-sheet__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 18px 12px 22px;
    border-bottom: 1px solid rgba(243, 235, 221, 0.07);
}

.tetris-sheet__titles {
    display: flex;
    align-items: baseline;
    gap: 10px;
}

.tetris-sheet__title {
    font-size: 30px;
    letter-spacing: 0.02em;
    text-transform: uppercase;
}

.tetris-sheet__tools {
    display: flex;
    gap: 10px;
    align-items: center;
}

.tetris-sheet__tag {
    font-size: 10px;
}

.tetris-sheet__close {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 1px solid rgba(243, 235, 221, 0.18);
    background: transparent;
    color: #f3ebdd;
    cursor: pointer;
    font-size: 16px !important;
}

.tetris-sheet__close:hover {
    border-color: #ffb01f;
    color: #ffb01f !important;
}

.tetris-sheet__body {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
}

.tetris-sheet__nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px;
    border-right: 1px solid rgba(243, 235, 221, 0.07);
}

.tetris-sheet__sub {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    text-align: left;
    padding: 12px 14px;
    border-radius: 14px;
    cursor: pointer;
    color: #f3ebdd;
    border: 1px solid transparent;
    background: transparent;
    transition: all 0.25s;
}

.tetris-sheet__sub:hover {
    background: rgba(243, 235, 221, 0.05);
}

.tetris-sheet__sub--on,
.tetris-sheet__sub--on:hover {
    border-color: rgba(255, 176, 31, 0.35);
    background: rgba(255, 176, 31, 0.08);
}

.tetris-sheet__num {
    padding-top: 3px;
    color: #7d7262;
}

.tetris-sheet__sub--on .tetris-sheet__num {
    color: #ffb01f;
}

.tetris-sheet__sub-texts {
    display: flex;
    flex-direction: column;
    gap: 2px;
}

.tetris-sheet__sub-label {
    font-weight: 600;
    font-size: 15px;
}

.tetris-sheet__sub-desc {
    font-size: 12px;
    color: #a89b85;
}

.tetris-sheet__content {
    padding: 16px 18px;
    min-height: 240px;
    min-width: 0;
    animation: tetris-fade 0.35s ease both;
}

.tetris-sheet--large {
    height: 100%;
    display: flex;
    flex-direction: column;
}

.tetris-sheet--large .tetris-sheet__body {
    flex: 1;
    min-height: 0;
}

.tetris-sheet__content--large {
    height: 100%;
    overflow: auto;
}
</style>
