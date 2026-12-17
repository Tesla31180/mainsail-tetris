<template>
    <div>
        <div v-if="!hideTitle" class="mono">{{ title }}</div>
        <template v-if="showGrams">
            <div class="dot tetris-tool__grams">
                {{ gramsText }}
                <span>g</span>
            </div>
            <div class="tetris-tool__track">
                <div class="tetris-tool__bar" :style="barStyle" />
            </div>
        </template>
        <div v-else class="big tetris-tool__word" :style="{ color: wordColor, fontSize: wordSize }">{{ word }}</div>
        <div class="mono tetris-tool__sub" :style="{ color: subColor }">{{ sub }}</div>
    </div>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { SERVO_ANGLES, TetrisTool } from '@/components/tetris/buffer'
import { formatNumber, ORANGE, YELLOW } from '@/components/tetris/helpers'

/** State of one tool (T0 / T1): active or not, buffer mode, and the remaining grams once published */
@Component
export default class TetrisToolCard extends Vue {
    @Prop({ type: Object, required: true }) readonly tool!: TetrisTool
    @Prop({ type: Boolean, default: false }) readonly bufferFound!: boolean
    @Prop({ type: String, default: '52px' }) readonly wordSize!: string
    @Prop({ type: Boolean, default: false }) readonly hideTitle!: boolean

    get title(): string {
        return this.tool.material ? `${this.tool.tool} · ${this.tool.material}` : this.tool.tool
    }

    get showGrams(): boolean {
        return this.tool.grams !== null
    }

    get gramsText(): string {
        return formatNumber(this.tool.grams ?? 0)
    }

    get barStyle(): Record<string, string> {
        const total = this.tool.gramsTotal && this.tool.gramsTotal > 0 ? this.tool.gramsTotal : 1000
        const width = Math.max(0, Math.min(100, ((this.tool.grams ?? 0) / total) * 100))

        return {
            width: width.toFixed(1) + '%',
            background: this.tool.active ? YELLOW : 'rgba(243, 235, 221,.55)',
        }
    }

    get word(): string {
        if (!this.tool.known && !this.bufferFound) return '—'
        if (this.tool.jam) return 'BOURRAGE'
        if (this.tool.active) return 'ACTIF'
        if (this.tool.filament === false) return 'VIDE'

        return 'PRÊT'
    }

    get wordColor(): string {
        if (this.tool.jam) return ORANGE
        if (this.tool.active) return YELLOW
        if (this.tool.filament === false) return '#7D7262'

        return '#F3EBDD'
    }

    get sub(): string {
        if (!this.tool.known && !this.bufferFound) return 'outil actif inconnu'
        if (!this.bufferFound) return this.tool.active ? `servo ${SERVO_ANGLES[this.tool.tool]}°` : 'en attente'
        if (this.tool.jam) return `bourrage ${this.tool.jam.toLowerCase()}`

        const mode = this.tool.mode ? this.tool.mode.toLowerCase() : null
        if (this.tool.active)
            return [`servo ${SERVO_ANGLES[this.tool.tool]}°`, mode ? `buffer ${mode}` : null]
                .filter(Boolean)
                .join(' · ')
        if (this.tool.filament === false) return 'pas de filament'

        return ['en attente', mode === 'hold' || mode === 'retract' || mode === null ? 'rétracté' : mode].join(' · ')
    }

    get subColor(): string {
        if (this.tool.jam) return ORANGE

        return this.tool.active ? YELLOW : '#A89B85'
    }
}
</script>

<style scoped>
.tetris-tool__grams {
    font-size: 50px;
    margin-top: 8px;
}

.tetris-tool__grams span {
    font-size: 24px;
}

.tetris-tool__track {
    height: 5px;
    border-radius: 5px;
    background: rgba(243, 235, 221, 0.12);
    margin-top: 10px;
}

.tetris-tool__bar {
    height: 100%;
    border-radius: 5px;
    transition: width 0.6s;
}

.tetris-tool__word {
    margin-top: 6px;
}

.tetris-tool__sub {
    margin-top: 8px;
}
</style>
