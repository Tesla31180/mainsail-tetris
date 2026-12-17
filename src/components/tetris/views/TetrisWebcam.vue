<template>
    <div class="tetris-cam" :class="{ 'tetris-cam--compact': compact }">
        <div class="tetris-cam__stage">
            <template v-if="current">
                <webcam-wrapper :webcam="current" :show-fps="!compact" page="dashboard" class="tetris-cam__stream" />
                <div v-if="!compact" class="tetris-cam__hud-top">
                    <span class="tetris-cam__live" />
                    <span class="mono tetris-cam__hud-text">Direct · {{ current.name }}</span>
                </div>
                <div v-if="printerIsPrinting" class="tetris-cam__hud-bottom">
                    <span class="dot tetris-cam__pct">{{ percent }}%</span>
                    <span class="mono tetris-cam__hud-text">{{ layerText }}</span>
                    <span v-if="!compact" class="mono tetris-cam__hud-text">{{ tempText }}</span>
                </div>
            </template>
            <div v-else class="empty tetris-cam__none">
                Aucune caméra activée. Elles se configurent dans Mainsail classique › Réglages › Webcams.
            </div>
        </div>

        <aside v-if="!compact" class="tetris-cam__side">
            <div class="mono">Caméras</div>
            <button
                v-for="cam in webcams"
                :key="cam.name"
                class="card tetris-cam__item"
                :class="{ 'tetris-cam__item--on': current && cam.name === current.name }"
                @click="selected = cam.name">
                <span>
                    <b>{{ cam.name }}</b>
                    <span class="note">{{ cam.service }}</span>
                </span>
                <span class="mono">{{ current && cam.name === current.name ? 'affichée' : 'voir' }}</span>
            </button>
            <button class="act act--small" @click="$router.push('/settings/webcams')">
                Réglages des caméras
                <span class="mono">Mainsail</span>
            </button>
            <p class="note">Détache cette rubrique (↗) pour garder la caméra dans le fond de l’accueil.</p>
        </aside>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import WebcamWrapper from '@/components/webcams/WebcamWrapper.vue'
import { GuiWebcamStateWebcam } from '@/store/gui/webcams/types'

/** Caméra › Direct: the webcams of Mainsail, with the print progress over the picture */
@Component({
    components: { WebcamWrapper },
})
export default class TetrisWebcam extends Mixins(TetrisMixin) {
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    selected: string | null = null

    get webcams(): GuiWebcamStateWebcam[] {
        return this.$store.getters['gui/webcams/getWebcams'] ?? []
    }

    get current(): GuiWebcamStateWebcam | null {
        return this.webcams.find((cam) => cam.name === this.selected) ?? this.webcams[0] ?? null
    }

    get percent(): string {
        return String(Math.floor((this.$store.getters['printer/printPercent'] ?? 0) * 100))
    }

    get layerText(): string {
        const current: number = this.$store.getters['printer/printCurrentLayer'] ?? 0
        const total: number = this.$store.getters['printer/printMaxLayers'] ?? 0
        return total > 0 ? `couche ${current}/${total}` : ''
    }

    get tempText(): string {
        const nozzle = Math.round(this.$store.state.printer.extruder?.temperature ?? 0)
        const bed = Math.round(this.$store.state.printer.heater_bed?.temperature ?? 0)
        return `buse ${nozzle}° · plateau ${bed}°`
    }
}
</script>

<style scoped>
.tetris-cam {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: 18px;
    height: 100%;
    min-height: 0;
}

.tetris-cam--compact {
    grid-template-columns: minmax(0, 1fr);
}

.tetris-cam__stage {
    position: relative;
    border-radius: 18px;
    overflow: hidden;
    background: #0c0a07;
    border: 1px solid rgba(243, 235, 221, 0.08);
    min-height: 180px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.tetris-cam__stream {
    width: 100%;
}

.tetris-cam__none {
    padding: 40px 24px;
    text-align: center;
}

.tetris-cam__hud-top {
    position: absolute;
    left: 14px;
    top: 12px;
    display: flex;
    gap: 10px;
    align-items: center;
}

.tetris-cam__live {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #ff5a3c;
}

.tetris-cam__hud-text {
    color: #f3ebdd !important;
}

.tetris-cam__hud-bottom {
    position: absolute;
    left: 12px;
    bottom: 12px;
    display: flex;
    gap: 14px;
    align-items: center;
    padding: 6px 12px;
    border-radius: 12px;
    background: rgba(5, 4, 2, 0.65);
}

.tetris-cam__pct {
    font-size: 22px;
    color: #ffb01f;
}

.tetris-cam__side {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.tetris-cam__item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    text-align: left;
    color: #f3ebdd;
    cursor: pointer;
}

.tetris-cam__item b {
    display: block;
    font-weight: 600;
}

.tetris-cam__item--on {
    border-color: rgba(255, 176, 31, 0.35);
}

.tetris-cam__item--on .mono {
    color: #ffb01f !important;
}
</style>
