<template>
    <div>
        <div class="tetris-spools">
            <div
                v-for="tool in tools"
                :key="tool.tool"
                class="card tetris-spools__card"
                :class="{ 'tetris-spools__card--on': tool.active }">
                <div class="tetris-spools__head">
                    <span class="mono" :style="{ color: tool.active ? '#FFB01F' : '#A89B85' }">
                        {{ tool.tool }} · {{ tool.active ? 'actif' : 'en attente' }}
                    </span>
                    <span
                        v-if="swatch(tool)"
                        class="tetris-spools__swatch"
                        :style="{ background: swatch(tool) }"
                        :title="tool.color" />
                </div>
                <div class="tetris-spools__material">{{ tool.material || 'matière non déclarée' }}</div>
                <tetris-tool-card :tool="tool" :buffer-found="bufferFound" word-size="56px" hide-title />
            </div>
        </div>
        <p class="note tetris-spools__note">{{ footnote }}</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisToolCard from '@/components/tetris/TetrisToolCard.vue'
import { readTool, swatchColor, TetrisTool, TOOLS } from '@/components/tetris/buffer'

/** Outils & filament › Bobines & outils */
@Component({
    components: { TetrisToolCard },
})
export default class TetrisSpools extends Mixins(TetrisMixin) {
    /** 'T0' or 'T1': only that tool (from its card); empty = both */
    @Prop({ type: String, default: '' }) declare readonly only: string

    get bufferFound(): boolean {
        return Object.keys(this.bufferSources.buffer).length > 0
    }

    get tools(): TetrisTool[] {
        return TOOLS.filter((tool) => !this.only || tool === this.only).map((tool) =>
            readTool(this.bufferSources, tool)
        )
    }

    get footnote(): string {
        if (!this.bufferFound) {
            return 'Le buffer ne publie encore aucune donnée : l’outil actif est lu sur l’angle du servo.'
        }
        if (this.tools.some((tool) => tool.grams !== null)) return 'Poids restant publié par le buffer.'

        return 'Le poids restant s’affichera ici dès que le firmware du buffer le publiera.'
    }

    swatch(tool: TetrisTool): string | null {
        return swatchColor(tool.color)
    }
}
</script>

<style scoped>
.tetris-spools {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px;
}

.tetris-spools__card {
    padding: 18px;
    border-radius: 18px;
}

.tetris-spools__card--on {
    border-color: rgba(255, 176, 31, 0.4);
}

.tetris-spools__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.tetris-spools__swatch {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2px solid rgba(243, 235, 221, 0.3);
}

.tetris-spools__material {
    font-weight: 600;
    font-size: 16px;
    margin-top: 10px;
}

.tetris-spools__note {
    margin: 12px 0 0;
}
</style>
