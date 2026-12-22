<template>
    <div class="t-two">
        <canvas v-if="matrix.length" ref="relief" class="t-relief" role="img" :aria-label="reliefLabel" />
        <p v-else class="empty">Aucun maillage chargé.</p>
        <div class="t-col">
            <span class="soft">Écart le plus grand</span>
            <span class="dot t-big">
                {{ rangeText }}
                <span class="t-unit">mm</span>
            </span>
            <p class="note">{{ extremesText }}</p>
            <button
                class="act act--primary"
                :disabled="isGuarded('BED_MESH_CALIBRATE')"
                @click="sendGcode('BED_MESH_CALIBRATE')">
                Nouveau maillage
            </button>
            <div v-if="profileNames.length" class="t-row" role="group" aria-label="Profils enregistrés">
                <button
                    v-for="profile in profileNames"
                    :key="profile"
                    class="t-tab"
                    :aria-pressed="profile === activeProfile ? 'true' : 'false'"
                    :disabled="printerIsPrinting"
                    @click="loadProfile(profile)">
                    {{ profile }}
                </button>
            </div>
            <p v-if="printerIsPrinting" class="note">Les boutons grisés attendent la fin de l’impression.</p>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Ref } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { formatNumber } from '@/components/tetris/helpers'
import { drawRelief } from '@/components/tetris/relief'

/** Plateau › Maillage: the relief of the loaded mesh, slowly turning */
@Component
export default class TetrisMesh extends Mixins(TetrisMixin) {
    @Ref('relief') readonly relief!: HTMLCanvasElement

    raf = 0

    get bedMesh() {
        return this.$store.state.printer.bed_mesh ?? {}
    }

    get matrix(): number[][] {
        const probed: number[][] = this.bedMesh.probed_matrix ?? []
        const valid = probed.length > 0 && probed[0].length > 0 && !(probed.length === 1 && probed[0].length === 1)

        return valid ? probed : []
    }

    get values(): number[] {
        return this.matrix.flat()
    }

    get min(): number {
        return this.values.length ? Math.min(...this.values) : 0
    }

    get max(): number {
        return this.values.length ? Math.max(...this.values) : 0
    }

    get reliefLabel(): string {
        return `Relief du plateau, ${this.matrix[0]?.length ?? 0} sur ${this.matrix.length} points, écart ${this.rangeText} mm`
    }

    get activeProfile(): string {
        return this.bedMesh.profile_name ?? ''
    }

    get profileNames(): string[] {
        return Object.keys(this.bedMesh.profiles ?? {}).sort()
    }

    get rangeText(): string {
        return formatNumber(this.max - this.min, 2)
    }

    get extremesText(): string {
        if (!this.values.length) return 'Charge un profil ou lance un nouveau maillage.'

        const sign = (value: number) => (value >= 0 ? '+' : '−') + formatNumber(Math.abs(value), 3)
        return `Du plus bas, ${sign(this.min)}, au plus haut, ${sign(this.max)}. Le relief est exagéré pour le voir.`
    }

    loadProfile(profile: string): void {
        this.sendGcode(`BED_MESH_PROFILE LOAD="${profile}"`)
    }

    mounted(): void {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const draw = (now: number): void => {
            if (this.relief) drawRelief(this.relief, this.matrix, reduced ? 0.65 : 0.65 + 0.28 * Math.sin(now / 6000))
            this.raf = requestAnimationFrame(draw)
        }
        this.raf = requestAnimationFrame(draw)
    }

    beforeDestroy(): void {
        cancelAnimationFrame(this.raf)
    }
}
</script>
