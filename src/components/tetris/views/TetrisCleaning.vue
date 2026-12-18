<template>
    <div class="tetris-clean">
        <div class="tetris-clean__axes" role="tablist" aria-label="Axe à nettoyer">
            <button
                v-for="item in axes"
                :key="item.axis"
                role="tab"
                :aria-selected="String(axis === item.axis)"
                :class="{ act: true, 'act--primary': axis === item.axis }"
                @click="axis = item.axis">
                Axe {{ item.axis.toUpperCase() }}
                <span class="mono">{{ item.hint }}</span>
            </button>
        </div>
        <tetris-macro-form
            :key="axis"
            class="tetris-clean__sheet"
            :macro="current.macro"
            config-macro="_NETTOYAGE_CONFIG"
            :axis="axis"
            :launch-label="`Lancer le nettoyage ${axis.toUpperCase()}`"
            :launch-hint="current.hint"
            confirm />
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisMacroForm from '@/components/tetris/views/TetrisMacroForm.vue'

interface CleaningAxis {
    axis: 'x' | 'y' | 'z'
    macro: string
    hint: string
}

const AXES: CleaningAxis[] = [
    { axis: 'x', macro: 'NETTOYAGE_X', hint: '≈ 45 s' },
    { axis: 'y', macro: 'NETTOYAGE_Y', hint: '≈ 40 s' },
    { axis: 'z', macro: 'NETTOYAGE_Z', hint: '≈ 4 min' },
]

/** Entretien › Nettoyage des axes: pick an axis, adjust its sheet (parameters, _NETTOYAGE_CONFIG), launch */
@Component({ components: { TetrisMacroForm } })
export default class TetrisCleaning extends Mixins(TetrisMixin) {
    axes = AXES
    axis: CleaningAxis['axis'] = 'x'

    get current(): CleaningAxis {
        return AXES.find((item) => item.axis === this.axis) ?? AXES[0]
    }
}
</script>

<style scoped>
.tetris-clean__axes {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 14px;
}

.tetris-clean__axes .act {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
    min-width: 0;
    padding: 10px 12px;
    white-space: nowrap;
}
</style>
