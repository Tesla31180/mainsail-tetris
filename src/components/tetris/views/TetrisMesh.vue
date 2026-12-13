<template>
    <div class="tetris-mesh">
        <div v-if="matrix.length" class="tetris-mesh__grid" role="img" :aria-label="gridLabel" :style="gridStyle">
            <span
                v-for="cell in cells"
                :key="cell.key"
                class="tetris-mesh__cell"
                :style="{ background: cell.color }"
                :title="cell.title" />
        </div>
        <div v-else class="tetris-mesh__none">
            <span class="mono">Aucun maillage chargé</span>
        </div>
        <div class="tetris-mesh__side">
            <div>
                <div class="mono">Écart max · profil {{ profileName }}</div>
                <div class="dot tetris-mesh__value">
                    {{ rangeText }}
                    <span>mm</span>
                </div>
                <div class="note">{{ extremesText }}</div>
            </div>
            <div v-if="profileNames.length" class="tetris-mesh__profiles">
                <button
                    v-for="profile in profileNames"
                    :key="profile"
                    :class="{ chip: true, 'chip--on': profile === activeProfile }"
                    :disabled="printerIsPrinting"
                    :title="`BED_MESH_PROFILE LOAD=${profile}`"
                    @click="loadProfile(profile)">
                    {{ profile }}
                </button>
            </div>
            <div class="tetris-mesh__actions">
                <button
                    class="act"
                    :disabled="isGuarded('BED_MESH_CALIBRATE')"
                    @click="sendGcode('BED_MESH_CALIBRATE')">
                    Nouveau maillage
                    <span class="mono">{{ printerIsPrinting ? 'après le print' : 'BED_MESH' }}</span>
                </button>
                <button class="act" @click="openHeightmap">
                    Vue 3D
                    <span class="mono">Mainsail</span>
                </button>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { formatNumber, heat } from '@/components/tetris/helpers'

interface MeshCell {
    key: string
    color: string
    title: string
}

/** Plateau › Maillage: the probed points of the loaded mesh, coloured with the temperature gradient */
@Component
export default class TetrisMesh extends Mixins(TetrisMixin) {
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

    get gridStyle(): Record<string, string> {
        return { gridTemplateColumns: `repeat(${this.matrix[0]?.length ?? 1}, minmax(0, 1fr))` }
    }

    /** Back of the bed (highest Y) at the top, like seen from the front of the printer */
    get cells(): MeshCell[] {
        const range = this.max - this.min || 1
        const out: MeshCell[] = []

        for (let row = this.matrix.length - 1; row >= 0; row--) {
            this.matrix[row].forEach((value, column) => {
                out.push({
                    key: `${row}-${column}`,
                    color: heat((value - this.min) / range),
                    title: `${value >= 0 ? '+' : ''}${value.toFixed(3)} mm`,
                })
            })
        }

        return out
    }

    get gridLabel(): string {
        const columns = this.matrix[0]?.length ?? 0
        return `Maillage du plateau, ${columns} × ${this.matrix.length} points, écart ${this.rangeText} mm`
    }

    get activeProfile(): string {
        return this.bedMesh.profile_name ?? ''
    }

    get profileName(): string {
        return this.activeProfile || '—'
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
        return `point le plus bas ${sign(this.min)} (ardoise) · le plus haut ${sign(this.max)} (orange)`
    }

    loadProfile(profile: string): void {
        this.sendGcode(`BED_MESH_PROFILE LOAD="${profile}"`)
    }

    openHeightmap(): void {
        this.$router.push('/heightmap')
    }
}
</script>

<style scoped>
.tetris-mesh {
    display: flex;
    gap: 20px;
    align-items: center;
    flex-wrap: wrap;
}

.tetris-mesh__grid {
    display: grid;
    gap: 3px;
    width: 240px;
}

.tetris-mesh__cell {
    aspect-ratio: 1;
    border-radius: 4px;
}

.tetris-mesh__none {
    width: 240px;
    height: 240px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 16px;
    border: 1px dashed rgba(240, 238, 227, 0.16);
}

.tetris-mesh__side {
    flex: 1 1 220px;
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.tetris-mesh__value {
    font-size: 44px;
    margin-top: 6px;
}

.tetris-mesh__value span {
    font-size: 20px;
}

.tetris-mesh__profiles {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tetris-mesh__actions {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 8px;
}
</style>
