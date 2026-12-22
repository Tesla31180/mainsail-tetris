<template>
    <div class="tetris-tune">
        <div
            v-if="kind === 'extruder' && materialNames.length"
            class="tetris-tune__mats"
            role="group"
            aria-label="Matière (_MATERIAUX)">
            <button
                v-for="name in materialNames"
                :key="name"
                :class="{ chip: true, 'chip--on': name === material }"
                :aria-pressed="name === material ? 'true' : 'false'"
                @click="chooseMaterial(name)">
                {{ name }}
            </button>
        </div>

        <div class="tetris-tune__table" role="table" :aria-label="title">
            <div class="tetris-tune__head" role="row">
                <span class="mono" role="columnheader">Réglage</span>
                <span class="mono tetris-tune__num" role="columnheader">{{ configLabel }}</span>
                <span class="mono tetris-tune__num" role="columnheader">en cours</span>
                <span class="mono tetris-tune__num" role="columnheader">nouveau</span>
            </div>
            <div v-for="row in rows" :key="row.key" class="tetris-tune__row" role="row">
                <span role="cell">
                    {{ row.label }}
                    <span class="mono tetris-tune__sub">{{ row.sub }}</span>
                </span>
                <span class="val tetris-tune__num tetris-tune__dim" role="cell">{{ show(row.config, row) }}</span>
                <span class="val tetris-tune__num" role="cell">{{ show(row.current, row) }}</span>
                <span class="tetris-tune__num" role="cell">
                    <input
                        v-model.number="values[row.key]"
                        class="field tetris-tune__input"
                        :class="{ 'tetris-tune__input--changed': changed(row) }"
                        type="number"
                        inputmode="decimal"
                        :step="row.step"
                        :disabled="row.idleOnly && printing"
                        :title="row.idleOnly && printing ? 'Bloqué pendant l’impression' : ''"
                        :aria-label="row.label" />
                </span>
            </div>
        </div>

        <div class="mono">Commande envoyée</div>
        <code class="tetris-tune__code">{{ commands.length ? commands.join('\n') : '— rien de changé —' }}</code>

        <div class="grid-actions">
            <button class="act act--primary" :disabled="!commands.length" @click="apply">
                Appliquer
                <span class="mono">{{ applyHint }}</span>
            </button>
            <button class="act" @click="fromConfig">
                Revenir à la config
                <span class="mono">{{ configLabel }}</span>
            </button>
        </div>

        <template v-if="keepLines.length">
            <p class="note tetris-tune__note">{{ keepNote }}</p>
            <code class="tetris-tune__code">{{ keepLines.join('\n') }}</code>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import {
    extruderRows,
    Material,
    materialLine,
    motionConfigLines,
    motionRows,
    readMaterials,
    round,
    tuneCommands,
    TuneRow,
    undoCommands,
} from '@/components/tetris/tune'

/** Machine › Mouvement and Tête › Réglages extrudeur: config / en cours / nouveau, applied live */
@Component
export default class TetrisTune extends Mixins(TetrisMixin) {
    /** 'motion' or 'extruder' */
    @Prop({ type: String, default: 'motion' }) declare readonly kind: string

    values: Record<string, number> = {}
    material = ''

    get title(): string {
        return this.kind === 'motion' ? 'Mouvement' : 'Réglages extrudeur'
    }

    get settings(): Record<string, Record<string, unknown>> {
        return this.$store.state.printer.configfile?.settings ?? {}
    }

    get materials(): Record<string, Material> {
        return readMaterials(this.printerObject('gcode_macro _MATERIAUX').table)
    }

    get materialNames(): string[] {
        return Object.keys(this.materials)
    }

    get rows(): TuneRow[] {
        const status = this.$store.state.printer
        if (this.kind === 'motion') return motionRows(this.settings, status)
        return extruderRows(this.settings, status, this.materials[this.material] ?? null)
    }

    get configLabel(): string {
        return this.kind === 'extruder' && this.material ? this.material : 'config'
    }

    get printing(): boolean {
        return ['printing', 'paused'].includes(this.$store.state.printer.print_stats?.state ?? '')
    }

    get commands(): string[] {
        const rows = this.printing ? this.rows.filter((row) => !row.idleOnly) : this.rows
        return tuneCommands(rows, this.values)
    }

    get applyHint(): string {
        return this.kind === 'motion' ? 'jusqu’au redémarrage' : 'jusqu’au prochain START_PRINT'
    }

    get keepLines(): string[] {
        if (this.kind === 'motion') return motionConfigLines(this.rows, this.values)

        const material = this.materials[this.material]
        const out: string[] = []
        const matChanged = ['pa', 'ret', 'rspd', 'uspd'].some((key) => this.changedFromConfig(key))
        if (material && matChanged) out.push(materialLine(this.material, this.values, material))
        if (this.changedFromConfig('rot')) out.push(`rotation_distance: ${this.values.rot}`)
        return out
    }

    get keepNote(): string {
        if (this.kind === 'motion')
            return 'Pour garder ces valeurs : printer.cfg, sections [printer] et [input_shaper].'
        return 'Pour garder : macros/impression.cfg › _MATERIAUX (et [extruder] pour rotation_distance).'
    }

    changedFromConfig(key: string): boolean {
        const row = this.rows.find((r) => r.key === key)
        return !!row && this.values[key] !== undefined && this.values[key] !== row.config
    }

    changed(row: TuneRow): boolean {
        return this.values[row.key] !== row.current
    }

    show(value: number | null, row: TuneRow): string {
        return value === null ? '—' : String(round(value, row.decimals)).replace('.', ',')
    }

    @Watch('materialNames', { immediate: true })
    onMaterials(names: string[]): void {
        if (this.material || !names.length) return
        // the material whose pressure advance Klipper uses now, else PLA, else the first one
        const pa = Number(this.$store.state.printer.extruder?.pressure_advance)
        this.material =
            names.find((name) => Math.abs(this.materials[name].pa - pa) < 0.0005) ??
            (names.includes('PLA') ? 'PLA' : names[0])
    }

    @Watch('rows', { immediate: true })
    onRows(rows: TuneRow[], before?: TuneRow[]): void {
        // fill the « nouveau » column with what Klipper uses, and follow it while nothing was edited
        const values = { ...this.values }
        rows.forEach((row) => {
            const old = before?.find((r) => r.key === row.key)
            const untouched = values[row.key] === undefined || (old && values[row.key] === old.current)
            if (untouched && row.current !== null) values[row.key] = round(row.current, row.decimals)
        })
        this.values = values
    }

    chooseMaterial(name: string): void {
        this.material = name
        const material = this.materials[name]
        this.values = { ...this.values, pa: material.pa, ret: material.ret, rspd: material.rspd, uspd: material.uspd }
    }

    fromConfig(): void {
        const values = { ...this.values }
        this.rows.forEach((row) => {
            if (row.config !== null) values[row.key] = round(row.config, row.decimals)
        })
        this.values = values
    }

    apply(): void {
        const rows = this.printing ? this.rows.filter((row) => !row.idleOnly) : this.rows
        const undo = undoCommands(rows, this.values)
        this.commands.forEach((command) => this.sendGcode(command))
        if (undo.length) {
            this.$root.$emit('tetris-say', { text: `${this.title} → appliqué`, undo: undo.join('\n') })
        }
    }
}
</script>

<style scoped>
.tetris-tune__mats {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
}

.tetris-tune__head,
.tetris-tune__row {
    display: grid;
    grid-template-columns: 1fr 64px 64px 92px;
    gap: 0 10px;
    align-items: center;
}

.tetris-tune__row {
    padding: 6px 0;
    border-bottom: 1px solid rgba(243, 235, 221, 0.06);
}

.tetris-tune__sub {
    display: block;
    font-size: var(--t-small);
}

.tetris-tune__num {
    text-align: right;
    justify-self: end;
}

.tetris-tune__dim {
    color: #a89b85;
}

.tetris-tune__input {
    width: 86px;
    text-align: right;
    appearance: textfield;
    -moz-appearance: textfield;
}

.tetris-tune__input::-webkit-inner-spin-button,
.tetris-tune__input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

.tetris-tune__input--changed {
    border-color: #ffb01f;
    color: #ffd27a;
}

.tetris-tune__code {
    display: block;
    margin: 6px 0 12px;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.35);
    color: #ffd27a;
    font-size: var(--t-small);
    white-space: pre-wrap;
    word-break: break-all;
    user-select: all;
}

.tetris-tune__note {
    margin: 12px 0 0;
}
</style>
