<template>
    <div class="tetris-sheet">
        <div class="tetris-sheet__head">
            <div class="tetris-sheet__titles">
                <span class="big tetris-sheet__title">{{ rubrique.label }}</span>
                <span class="mono">› {{ sub.label }}</span>
            </div>
            <div class="tetris-sheet__tools">
                <span v-if="rubrique.tag" class="mono tetris-sheet__tag">{{ rubrique.tag }}</span>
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
            <div :key="rubrique.id + '-' + sub.id" class="scroll tetris-sheet__content" :style="{ maxHeight }">
                <tetris-actions v-if="sub.view === 'actions'" :actions="sub.actions || []" />
                <tetris-print-controls v-else-if="sub.view === 'print-controls'" />
                <tetris-z-offset v-else-if="sub.view === 'zoffset'" />
                <tetris-pause-layer v-else-if="sub.view === 'pause-layer'" />
                <tetris-heaters v-else-if="sub.view === 'heaters'" />
                <tetris-presets v-else-if="sub.view === 'presets'" />
                <tetris-spools v-else-if="sub.view === 'spools'" />
                <tetris-buffer v-else-if="sub.view === 'buffer'" />
                <tetris-mesh v-else-if="sub.view === 'mesh'" />
                <tetris-macro-variables v-else-if="sub.view === 'macro-variables'" :macro="sub.option || ''" />
                <tetris-gcodes v-else-if="sub.view === 'gcodes'" />
                <tetris-config-files v-else-if="sub.view === 'config-files'" />
                <tetris-history v-else-if="sub.view === 'history'" />
                <tetris-boards v-else-if="sub.view === 'boards'" />
                <tetris-updates v-else-if="sub.view === 'updates'" />
                <tetris-system v-else-if="sub.view === 'system'" />
                <tetris-chart v-else-if="sub.view === 'chart'" :kind="sub.option === 'boards' ? 'boards' : 'main'" />
                <tetris-console v-else-if="sub.view === 'console'" />
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { TetrisRubrique, TetrisSub } from '@/components/tetris/rubriques'
import TetrisActions from '@/components/tetris/views/TetrisActions.vue'
import TetrisPrintControls from '@/components/tetris/views/TetrisPrintControls.vue'
import TetrisZOffset from '@/components/tetris/views/TetrisZOffset.vue'
import TetrisPauseLayer from '@/components/tetris/views/TetrisPauseLayer.vue'
import TetrisHeaters from '@/components/tetris/views/TetrisHeaters.vue'
import TetrisPresets from '@/components/tetris/views/TetrisPresets.vue'
import TetrisSpools from '@/components/tetris/views/TetrisSpools.vue'
import TetrisBuffer from '@/components/tetris/views/TetrisBuffer.vue'
import TetrisMesh from '@/components/tetris/views/TetrisMesh.vue'
import TetrisMacroVariables from '@/components/tetris/views/TetrisMacroVariables.vue'
import TetrisGcodes from '@/components/tetris/views/TetrisGcodes.vue'
import TetrisConfigFiles from '@/components/tetris/views/TetrisConfigFiles.vue'
import TetrisHistory from '@/components/tetris/views/TetrisHistory.vue'
import TetrisBoards from '@/components/tetris/views/TetrisBoards.vue'
import TetrisUpdates from '@/components/tetris/views/TetrisUpdates.vue'
import TetrisSystem from '@/components/tetris/views/TetrisSystem.vue'
import TetrisChart from '@/components/tetris/views/TetrisChart.vue'
import TetrisConsole from '@/components/tetris/views/TetrisConsole.vue'

/** Panel of a dock section: sub-menu on the left, content on the right */
@Component({
    components: {
        TetrisActions,
        TetrisPrintControls,
        TetrisZOffset,
        TetrisPauseLayer,
        TetrisHeaters,
        TetrisPresets,
        TetrisSpools,
        TetrisBuffer,
        TetrisMesh,
        TetrisMacroVariables,
        TetrisGcodes,
        TetrisConfigFiles,
        TetrisHistory,
        TetrisBoards,
        TetrisUpdates,
        TetrisSystem,
        TetrisChart,
        TetrisConsole,
    },
})
export default class TetrisSheet extends Vue {
    @Prop({ type: Object, required: true }) readonly rubrique!: TetrisRubrique
    @Prop({ type: Object, required: true }) readonly sub!: TetrisSub
    @Prop({ type: String, default: '420px' }) readonly maxHeight!: string
}
</script>

<style scoped>
.tetris-sheet {
    width: 100%;
    border-radius: 28px;
    background: rgba(16, 17, 12, 0.84);
    border: 1px solid rgba(240, 238, 227, 0.1);
    backdrop-filter: blur(24px);
    overflow: hidden;
    animation: tetris-sheet 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.tetris-sheet__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 18px 12px 22px;
    border-bottom: 1px solid rgba(240, 238, 227, 0.07);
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
    border: 1px solid rgba(240, 238, 227, 0.18);
    background: transparent;
    color: #f0eee3;
    cursor: pointer;
    font-size: 16px !important;
}

.tetris-sheet__close:hover {
    border-color: #d4ff00;
    color: #d4ff00 !important;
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
    border-right: 1px solid rgba(240, 238, 227, 0.07);
}

.tetris-sheet__sub {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    text-align: left;
    padding: 12px 14px;
    border-radius: 14px;
    cursor: pointer;
    color: #f0eee3;
    border: 1px solid transparent;
    background: transparent;
    transition: all 0.25s;
}

.tetris-sheet__sub:hover {
    background: rgba(240, 238, 227, 0.05);
}

.tetris-sheet__sub--on,
.tetris-sheet__sub--on:hover {
    border-color: rgba(212, 255, 0, 0.35);
    background: rgba(212, 255, 0, 0.08);
}

.tetris-sheet__num {
    padding-top: 3px;
    color: #6e6c5c;
}

.tetris-sheet__sub--on .tetris-sheet__num {
    color: #d4ff00;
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
    color: #9c9b8c;
}

.tetris-sheet__content {
    padding: 16px 18px;
    min-height: 240px;
    animation: tetris-fade 0.35s ease both;
}
</style>
