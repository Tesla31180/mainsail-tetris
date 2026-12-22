<template>
    <div class="tetris-clean">
        <div class="tetris-clean__axes" role="tablist" aria-label="Axe à nettoyer">
            <button
                v-for="item in axes"
                :key="item"
                role="tab"
                :aria-selected="String(axis === item)"
                :class="{ act: true, 'act--primary': axis === item }"
                @click="axis = item">
                Axe {{ item.toUpperCase() }}
                <span class="mono">{{ hintOf(item) }}</span>
            </button>
        </div>

        <div v-if="!saved" class="empty">
            _NETTOYAGE_CONFIG n’a pas de réglage « {{ axis }} » : les macros de macros/entretien.cfg ne sont pas
            chargées ?
        </div>

        <template v-else>
            <label v-for="field in fields" :key="field.key" class="tetris-clean__row">
                <span class="tetris-clean__label">
                    {{ field.label }}
                    <span class="mono tetris-clean__sub">{{ field.sub }}</span>
                </span>
                <input
                    v-model.number="values[field.key]"
                    class="field tetris-clean__input"
                    type="number"
                    inputmode="decimal"
                    :step="field.step"
                    :aria-label="field.label"
                    @input="armed = false" />
            </label>

            <p v-if="clampNote" class="note tetris-clean__warn">{{ clampNote }}</p>
            <p class="note tetris-clean__summary">
                {{ real.n }} allers-retours entre {{ axisName }}{{ real.min }} et {{ axisName }}{{ real.max }} à
                {{ real.v }} mm/s, origine comprise : {{ time }}.
            </p>

            <div class="mono">Commande envoyée</div>
            <code class="tetris-clean__command">{{ command }}</code>

            <div class="grid-actions">
                <button
                    :class="{ act: true, 'act--primary': !armed, 'act--confirm': armed }"
                    :disabled="!canRun"
                    :title="runTitle"
                    @click="run">
                    {{ armed ? 'Confirmer ?' : `Lancer le nettoyage ${axisName}` }}
                    <span class="mono">{{ armed ? 'cliquer encore' : time }}</span>
                </button>
                <button class="act" :disabled="!edited || !valid" @click="keep">
                    {{ kept ? 'Gardé' : 'Garder par défaut' }}
                    <span class="mono">jusqu’au redémarrage</span>
                </button>
                <button class="act" :disabled="!edited" @click="reset">
                    Revenir aux réglages
                    <span class="mono">_NETTOYAGE_CONFIG</span>
                </button>
            </div>
            <p class="note tetris-clean__note">
                Pour garder ces valeurs pour de bon, remplace la ligne de l’axe dans macros/entretien.cfg :
                <code class="tetris-clean__line">{{ line }}</code>
            </p>
        </template>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import {
    CLEANING_KEYS,
    CLEANING_MARGIN,
    CleaningAxis,
    cleaningCommand,
    CleaningLimits,
    CleaningSettings,
    configLine,
    duration,
    effective,
    formatDuration,
    readSettings,
    saveCommand,
} from '@/components/tetris/cleaning'

const AXES: CleaningAxis[] = ['x', 'y', 'z']
const AXIS_INDEX: Record<CleaningAxis, number> = { x: 0, y: 1, z: 2 }
const CONFIRM_TIMEOUT = 4000
const KEPT_FEEDBACK = 2000

/** Entretien › Nettoyage des axes: choose an axis, adjust n / min / max / v, launch NETTOYAGE_X|Y|Z */
@Component
export default class TetrisCleaning extends Mixins(TetrisMixin) {
    axes = AXES
    axis: CleaningAxis = 'x'
    values: CleaningSettings = { n: 0, min: 0, max: 0, v: 0 }
    armed = false
    kept = false
    armTimer: ReturnType<typeof setTimeout> | null = null

    get config(): Record<string, unknown> {
        return this.printerObject('gcode_macro _NETTOYAGE_CONFIG') as Record<string, unknown>
    }

    get saved(): CleaningSettings | null {
        return readSettings(this.config[this.axis])
    }

    get axisName(): string {
        return this.axis.toUpperCase()
    }

    get macro(): string {
        return `NETTOYAGE_${this.axisName}`
    }

    limitsOf(axis: CleaningAxis): CleaningLimits {
        const toolhead = this.$store.state.printer.toolhead ?? {}
        const index = AXIS_INDEX[axis]
        const min = Number(toolhead.axis_minimum?.[index] ?? 0)
        const max = Number(toolhead.axis_maximum?.[index] ?? 400)
        const printer = this.$store.state.printer.configfile?.settings?.printer ?? {}
        const vmax = Number(axis === 'z' ? printer.max_z_velocity : printer.max_velocity) || 100

        return { start: min + CLEANING_MARGIN, end: max - CLEANING_MARGIN, vmax }
    }

    get limits(): CleaningLimits {
        return this.limitsOf(this.axis)
    }

    get fields(): { key: keyof CleaningSettings; label: string; sub: string; step: number }[] {
        const { start, end, vmax } = this.limits
        return [
            { key: 'n', label: 'Allers-retours', sub: 'N', step: 1 },
            { key: 'min', label: 'Départ', sub: `MIN · mm, dès ${start}`, step: 1 },
            { key: 'max', label: 'Arrivée', sub: `MAX · mm, jusqu’à ${end}`, step: 1 },
            { key: 'v', label: 'Vitesse', sub: `V · mm/s, max ${vmax}`, step: 5 },
        ]
    }

    get real(): CleaningSettings {
        return effective(this.values, this.limits)
    }

    get valid(): boolean {
        return (
            CLEANING_KEYS.every((key) => Number.isFinite(this.values[key])) && this.values.n >= 1 && this.values.v > 0
        )
    }

    get edited(): boolean {
        return !!this.saved && CLEANING_KEYS.some((key) => this.values[key] !== this.saved?.[key])
    }

    get clampNote(): string {
        if (!this.valid) return 'Il faut au moins 1 aller-retour et une vitesse.'
        if (this.real.max <= this.real.min) return 'L’arrivée doit être plus loin que le départ : la macro refusera.'

        const notes: string[] = []
        if (this.real.min !== this.values.min || this.real.max !== this.values.max) {
            notes.push(`positions ramenées entre ${this.limits.start} et ${this.limits.end} mm`)
        }
        if (this.real.v !== this.values.v) notes.push(`vitesse limitée à ${this.limits.vmax} mm/s`)
        return notes.length ? `La macro corrigera : ${notes.join(', ')}.` : ''
    }

    get time(): string {
        return formatDuration(duration(this.real))
    }

    get command(): string {
        return cleaningCommand(this.axis, this.values, this.saved)
    }

    get line(): string {
        return configLine(this.axis, this.values)
    }

    get canRun(): boolean {
        return this.hasCommand(this.macro) && !this.isGuarded(this.macro) && this.valid && this.real.max > this.real.min
    }

    get runTitle(): string {
        if (!this.hasCommand(this.macro)) return `${this.macro} n’existe pas dans la config`
        if (this.isGuarded(this.macro)) return 'Refusé pendant l’impression'
        return this.command
    }

    hintOf(axis: CleaningAxis): string {
        const settings = axis === this.axis ? this.values : readSettings(this.config[axis])
        return settings ? formatDuration(duration(effective(settings, this.limitsOf(axis)))) : '—'
    }

    @Watch('axis', { immediate: true })
    onAxis(): void {
        this.reset()
    }

    @Watch('saved')
    onSaved(now: CleaningSettings | null, before: CleaningSettings | null): void {
        // follow the printer when nothing was edited (first load, or « Garder par défaut »)
        const untouched = !before || CLEANING_KEYS.every((key) => this.values[key] === before[key])
        if (now && untouched) this.values = { ...now }
    }

    reset(): void {
        this.values = this.saved ? { ...this.saved } : { n: 0, min: 0, max: 0, v: 0 }
        this.armed = false
    }

    run(): void {
        if (!this.canRun) return
        if (!this.armed) {
            this.armed = true
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = false), CONFIRM_TIMEOUT)
            return
        }

        this.armed = false
        this.sendGcode(this.command)
    }

    keep(): void {
        const before = this.saved
        this.sendGcode(saveCommand(this.axis, this.values))
        if (before) {
            this.$root.$emit('tetris-say', {
                text: `Nettoyage ${this.axisName} → par défaut`,
                undo: saveCommand(this.axis, before),
            })
        }
        this.kept = true
        setTimeout(() => (this.kept = false), KEPT_FEEDBACK)
    }

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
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

.tetris-clean__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 5px 0;
    border-bottom: 1px solid rgba(243, 235, 221, 0.06);
}

.tetris-clean__label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.tetris-clean__sub {
    font-size: var(--t-small);
}

.tetris-clean__input {
    width: 100px;
    flex: none;
    text-align: right;
    appearance: textfield;
    -moz-appearance: textfield;
}

.tetris-clean__input::-webkit-inner-spin-button,
.tetris-clean__input::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

.tetris-clean__summary {
    margin: 12px 0;
    color: #d8cdb9;
}

.tetris-clean__warn {
    margin: 10px 0 0;
    color: #ff8a3d;
}

.tetris-clean__command,
.tetris-clean__line {
    display: block;
    margin: 6px 0 12px;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.35);
    color: #ffd27a;
    font-size: var(--t-small);
    word-break: break-all;
    user-select: all;
}

.tetris-clean__note {
    margin: 12px 0 0;
}
</style>
