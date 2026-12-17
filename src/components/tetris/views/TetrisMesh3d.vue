<template>
    <div class="tetris-mesh3d" :class="{ 'tetris-mesh3d--compact': compact }">
        <div class="tetris-mesh3d__stage">
            <svg v-if="polygons.length" :viewBox="viewBox" role="img" :aria-label="label" class="tetris-mesh3d__svg">
                <path
                    v-for="(poly, index) in polygons"
                    :key="index"
                    :d="poly.d"
                    :fill="poly.color"
                    stroke="rgba(20, 15, 8,.55)"
                    stroke-width="1">
                    <title>{{ poly.title }}</title>
                </path>
            </svg>
            <div v-else class="tetris-mesh3d__none mono">Aucun maillage chargé</div>
            <div v-if="!compact" class="mono tetris-mesh3d__caption">{{ caption }}</div>
            <div class="t-row tetris-mesh3d__views">
                <button class="chip" title="Tourner" aria-label="Tourner la vue" @click="rotation = (rotation + 1) % 4">
                    ⟳ {{ rotationLabel }}
                </button>
                <button :class="{ chip: true, 'chip--on': source === 'mesh' }" @click="source = 'mesh'">
                    Interpolé
                </button>
                <button :class="{ chip: true, 'chip--on': source === 'probed' }" @click="source = 'probed'">
                    Palpé
                </button>
            </div>
            <div class="tetris-mesh3d__legend">
                <span class="mono">{{ formatSigned(min) }}</span>
                <span class="tetris-mesh3d__gradient" />
                <span class="mono">{{ formatSigned(max) }} mm</span>
            </div>
        </div>

        <aside v-if="!compact" class="tetris-mesh3d__side">
            <div class="tetris-mesh3d__stats">
                <div v-for="stat in stats" :key="stat.label" class="card">
                    <div class="mono">{{ stat.label }}</div>
                    <div class="dot tetris-mesh3d__stat">
                        {{ stat.value }}
                        <span>mm</span>
                    </div>
                </div>
            </div>
            <div class="mono">Profils</div>
            <div class="t-row">
                <button
                    v-for="profile in profiles"
                    :key="profile"
                    :class="{ chip: true, 'chip--on': profile === activeProfile }"
                    :disabled="printerIsPrinting"
                    @click="loadProfile(profile)">
                    {{ profile }}
                </button>
                <button class="chip" :disabled="!values.length" @click="promptOpen = true">+ enregistrer sous…</button>
            </div>
            <div class="mono">Relief</div>
            <div class="t-row tetris-mesh3d__relief">
                <input
                    v-model.number="relief"
                    type="range"
                    min="10"
                    max="200"
                    step="10"
                    aria-label="Exagération du relief" />
                <span class="dot">×{{ relief }}</span>
            </div>
            <div class="tetris-mesh3d__actions">
                <button
                    class="act"
                    :disabled="isGuarded('BED_MESH_CALIBRATE')"
                    @click="sendGcode('BED_MESH_CALIBRATE')">
                    Nouveau maillage
                    <span class="mono">{{ printerIsPrinting ? 'après le print' : 'BED_MESH' }}</span>
                </button>
                <button
                    class="act"
                    :disabled="printerIsPrinting || !values.length"
                    @click="sendGcode('BED_MESH_CLEAR')">
                    Effacer le maillage
                    <span class="mono">BED_MESH_CLEAR</span>
                </button>
                <button
                    class="act act--danger"
                    :class="{ 'act--confirm': removeArmed }"
                    :disabled="printerIsPrinting || !activeProfile"
                    @click="removeProfile">
                    {{ removeArmed ? 'Confirmer ?' : 'Supprimer le profil' }}
                    <span class="mono">{{ activeProfile || '—' }}</span>
                </button>
            </div>
            <p class="note">Un profil enregistré ou supprimé n’est gardé qu’après SAVE_CONFIG (bouton en haut).</p>
        </aside>

        <tetris-prompt
            v-model="promptOpen"
            title="Enregistrer le maillage sous"
            ok-label="Enregistrer"
            @confirm="saveProfile" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisPrompt from '@/components/tetris/TetrisPrompt.vue'
import { formatNumber, heat } from '@/components/tetris/helpers'

const CELL = 40
const CONFIRM_TIMEOUT = 4000
const ROTATION_LABELS = ['avant', 'droite', 'arrière', 'gauche']

interface Polygon {
    d: string
    color: string
    title: string
    depth: number
}

/** Plateau › Maillage 3D: the loaded mesh as a relief, coloured with the Tetris temperature gradient */
@Component({
    components: { TetrisPrompt },
})
export default class TetrisMesh3d extends Mixins(TetrisMixin) {
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean

    rotation = 0
    relief = 50
    source: 'mesh' | 'probed' = 'mesh'
    promptOpen = false
    removeArmed = false
    removeTimer: ReturnType<typeof setTimeout> | null = null

    get bedMesh() {
        return this.$store.state.printer.bed_mesh ?? {}
    }

    get matrix(): number[][] {
        const raw: number[][] = (this.source === 'mesh' ? this.bedMesh.mesh_matrix : this.bedMesh.probed_matrix) ?? []
        const valid = raw.length > 1 && raw[0]?.length > 1

        return valid ? raw : []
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

    get mean(): number {
        return this.values.length ? this.values.reduce((a, b) => a + b, 0) / this.values.length : 0
    }

    get rotationLabel(): string {
        return ROTATION_LABELS[this.rotation]
    }

    /** Grid rotated for the chosen side of view, rows from the front (Y min) */
    get rotated(): number[][] {
        let grid = this.matrix.map((row) => [...row])
        for (let i = 0; i < this.rotation; i++) {
            const rows = grid.length
            const cols = grid[0]?.length ?? 0
            grid = Array.from({ length: cols }, (_, c) =>
                Array.from({ length: rows }, (__, r) => grid[r][cols - 1 - c])
            )
        }

        return grid
    }

    get scale(): number {
        const n = Math.max(this.rotated.length, this.rotated[0]?.length ?? 0)
        return n > 0 ? 9 / Math.max(n - 1, 1) : 1
    }

    project(col: number, row: number, z: number): [number, number] {
        const rows = this.rotated.length
        const x = col * CELL * this.scale
        const y = (rows - 1 - row) * CELL * this.scale
        const height = (z - this.min) * this.relief * 8

        return [(x - y) * 0.87, (x + y) * 0.5 - height]
    }

    get polygons(): Polygon[] {
        const grid = this.rotated
        if (grid.length < 2) return []

        const range = this.max - this.min || 1
        const out: Polygon[] = []
        for (let r = 0; r < grid.length - 1; r++) {
            for (let c = 0; c < grid[0].length - 1; c++) {
                const corners: [number, number, number][] = [
                    [c, r, grid[r][c]],
                    [c + 1, r, grid[r][c + 1]],
                    [c + 1, r + 1, grid[r + 1][c + 1]],
                    [c, r + 1, grid[r + 1][c]],
                ]
                const points = corners.map(([x, y, z]) => this.project(x, y, z))
                const avg = corners.reduce((sum, corner) => sum + corner[2], 0) / 4
                out.push({
                    d: 'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L') + ' Z',
                    color: heat((avg - this.min) / range),
                    title: `${avg >= 0 ? '+' : ''}${avg.toFixed(3)} mm`,
                    depth: c + (grid.length - 1 - r),
                })
            }
        }

        return out.sort((a, b) => a.depth - b.depth)
    }

    get viewBox(): string {
        const points = this.polygons.flatMap((poly) => poly.d.replace(/[MLZ]/g, ' ').trim().split(/\s+/).map(Number))
        const xs = points.filter((_, i) => i % 2 === 0)
        const ys = points.filter((_, i) => i % 2 === 1)
        const pad = 20
        const minX = Math.min(...xs) - pad
        const minY = Math.min(...ys) - pad

        return `${minX.toFixed(0)} ${minY.toFixed(0)} ${(Math.max(...xs) - minX + pad).toFixed(0)} ${(Math.max(...ys) - minY + pad).toFixed(0)}`
    }

    get activeProfile(): string {
        return this.bedMesh.profile_name ?? ''
    }

    get profiles(): string[] {
        return Object.keys(this.bedMesh.profiles ?? {}).sort()
    }

    get caption(): string {
        const cols = this.matrix[0]?.length ?? 0
        return `Profil ${this.activeProfile || '—'} · ${cols} × ${this.matrix.length} points · relief × ${this.relief}`
    }

    get label(): string {
        return `Maillage 3D du plateau, écart ${formatNumber(this.max - this.min, 2)} mm`
    }

    get stats(): { label: string; value: string }[] {
        return [
            { label: 'Écart max', value: formatNumber(this.max - this.min, 2) },
            { label: 'Plus bas', value: this.formatSigned(this.min) },
            { label: 'Plus haut', value: this.formatSigned(this.max) },
            { label: 'Moyenne', value: this.formatSigned(this.mean) },
        ]
    }

    beforeDestroy(): void {
        if (this.removeTimer) clearTimeout(this.removeTimer)
    }

    formatSigned(value: number): string {
        return (value >= 0 ? '+' : '−') + formatNumber(Math.abs(value), 3)
    }

    loadProfile(profile: string): void {
        this.sendGcode(`BED_MESH_PROFILE LOAD="${profile}"`)
    }

    saveProfile(name: string): void {
        this.sendGcode(`BED_MESH_PROFILE SAVE="${name}"`)
    }

    removeProfile(): void {
        if (!this.removeArmed) {
            this.removeArmed = true
            this.removeTimer = setTimeout(() => (this.removeArmed = false), CONFIRM_TIMEOUT)
            return
        }

        this.removeArmed = false
        this.sendGcode(`BED_MESH_PROFILE REMOVE="${this.activeProfile}"`)
    }
}
</script>

<style scoped>
.tetris-mesh3d {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 18px;
    height: 100%;
    min-height: 0;
}

.tetris-mesh3d--compact {
    grid-template-columns: minmax(0, 1fr);
}

.tetris-mesh3d__stage {
    position: relative;
    min-height: 260px;
    border-radius: 18px;
    background: radial-gradient(circle at 50% 50%, rgba(243, 235, 221, 0.06), rgba(5, 4, 2, 0.55));
    border: 1px solid rgba(243, 235, 221, 0.07);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 46px 16px 44px;
}

.tetris-mesh3d__svg {
    width: 100%;
    height: 100%;
    max-height: 100%;
}

.tetris-mesh3d__none {
    padding: 60px 0;
}

.tetris-mesh3d__caption {
    position: absolute;
    left: 16px;
    top: 14px;
}

.tetris-mesh3d__views {
    position: absolute;
    right: 12px;
    top: 10px;
}

.tetris-mesh3d__legend {
    position: absolute;
    left: 16px;
    bottom: 14px;
    display: flex;
    align-items: center;
    gap: 10px;
}

.tetris-mesh3d__gradient {
    width: 140px;
    height: 6px;
    border-radius: 6px;
    background: linear-gradient(90deg, #5b6b8c 0%, #9a8f78 45%, #ffb01f 75%, #ff5e1a 100%);
}

.tetris-mesh3d__side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-y: auto;
}

.tetris-mesh3d__stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}

.tetris-mesh3d__stats .mono {
    font-size: 9.5px;
}

.tetris-mesh3d__stat {
    font-size: 28px;
    margin-top: 6px;
}

.tetris-mesh3d__stat span {
    font-size: 13px;
}

.tetris-mesh3d__relief input {
    flex: 1;
    accent-color: #ffb01f;
}

.tetris-mesh3d__relief .dot {
    font-size: 20px;
}

.tetris-mesh3d__actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: auto;
}
</style>
