<template>
    <div class="tetris-form">
        <div v-if="params.length" class="tetris-form__block">
            <div class="mono tetris-form__title">Paramètres de {{ macro }}</div>
            <label v-for="param in params" :key="param.name" class="tetris-form__row">
                <span class="tetris-form__label">
                    {{ humanize(param.name) }}
                    <span class="mono tetris-form__key">{{ param.name }}</span>
                </span>
                <input
                    v-model="values[param.name]"
                    class="field tetris-form__input"
                    :inputmode="param.type === 'string' ? 'text' : 'decimal'"
                    :placeholder="param.default !== null ? `défaut ${param.default}` : 'vide'"
                    :aria-label="param.name"
                    @keyup.enter="launch" />
            </label>
        </div>

        <div v-if="variables.length" class="tetris-form__block">
            <div class="mono tetris-form__title">Réglages ({{ configMacro }})</div>
            <label v-for="variable in variables" :key="variable.name" class="tetris-form__row">
                <span class="tetris-form__label">
                    {{ humanize(variable.name) }}
                    <span v-if="changed.includes(variable.name)" class="mono tetris-form__changed">modifié</span>
                </span>
                <input
                    v-model="drafts[variable.name]"
                    class="field tetris-form__input"
                    :inputmode="typeof variable.value === 'number' ? 'decimal' : 'text'"
                    :aria-label="variable.name"
                    @keyup.enter="$event.target.blur()"
                    @blur="applyVariable(variable)" />
            </label>
            <p class="note tetris-form__note">
                Un réglage changé ici vaut jusqu’au prochain redémarrage de Klipper (SET_GCODE_VARIABLE). Pour le
                garder, change-le aussi dans la config.
            </p>
        </div>

        <p v-if="!params.length && !variables.length" class="note">
            {{ macro }} n’a ni paramètre ni réglage : elle part avec ses valeurs habituelles.
        </p>

        <div class="mono">Commande envoyée</div>
        <code class="tetris-form__command">{{ command }}</code>
        <div class="grid-actions">
            <button
                :class="{ act: true, 'act--primary': !armed, 'act--confirm': armed }"
                :disabled="!available || isGuarded(macro)"
                :title="available ? command : `${macro} n'existe pas dans la config`"
                @click="launch">
                {{ armed ? 'Confirmer ?' : launchLabel || `Lancer ${macro}` }}
                <span class="mono">{{ launchHint }}</span>
            </button>
            <button v-if="params.length" class="act" :disabled="!edited" @click="resetParams">
                Valeurs par défaut
                <span class="mono">paramètres</span>
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { getMacroParams } from '@/plugins/helpers'
import { humanize } from '@/components/tetris/helpers'
import { isLiteral, variableConcerns, variableLiteral } from '@/components/tetris/macroForm'

const CONFIRM_TIMEOUT = 4000

interface FormParam {
    name: string
    type: string | null
    default: string | null
}

interface FormVariable {
    name: string
    value: unknown
}

/** A sheet to adjust a macro before launching it: its parameters, and the settings of a config macro */
@Component
export default class TetrisMacroForm extends Mixins(TetrisMixin) {
    @Prop({ type: String, required: true }) declare readonly macro: string
    /** macro holding the settings, e.g. _NETTOYAGE_CONFIG */
    @Prop({ type: String, default: '' }) declare readonly configMacro: string
    /** only the settings of this axis (x, y or z) */
    @Prop({ type: String, default: '' }) declare readonly axis: string
    @Prop({ type: String, default: '' }) declare readonly launchLabel: string
    @Prop({ type: String, default: '' }) declare readonly launchHint: string
    @Prop({ type: Boolean, default: false }) declare readonly confirm: boolean

    values: Record<string, string> = {}
    drafts: Record<string, string> = {}
    changed: string[] = []
    armed = false
    armTimer: ReturnType<typeof setTimeout> | null = null

    humanize = humanize

    get available(): boolean {
        return this.hasCommand(this.macro)
    }

    get params(): FormParam[] {
        const settings = (this.$store.state.printer.configfile?.settings ?? {}) as Record<string, { gcode?: string }>
        const gcode = settings[`gcode_macro ${this.macro.toLowerCase()}`]?.gcode ?? ''
        const params = getMacroParams({ gcode }) ?? {}

        return Object.entries(params).map(([name, param]) => ({
            name,
            type: param.type,
            default: this.resolveDefault(param.default),
        }))
    }

    /**
     * A default may be an expression such as `cfg.passes` (a setting of the config macro):
     * it is shown with the setting's current value, else left empty (the macro decides).
     */
    resolveDefault(value: string | null): string | null {
        if (value === null || isLiteral(value)) return value

        const name = value.split('.').pop() ?? ''
        const source = this.configMacro
            ? (this.printerObject(`gcode_macro ${this.configMacro}`) as Record<string, unknown>)
            : {}
        return name in source ? String(source[name]) : null
    }

    get variables(): FormVariable[] {
        if (!this.configMacro) return []
        const source = this.printerObject(`gcode_macro ${this.configMacro}`) as Record<string, unknown>

        return Object.entries(source)
            .filter(([name]) => variableConcerns(name, this.axis))
            .map(([name, value]) => ({ name, value }))
    }

    get edited(): boolean {
        return this.params.some((param) => (this.values[param.name] ?? '') !== (param.default ?? ''))
    }

    get command(): string {
        const args = this.params
            .filter((param) => {
                const value = (this.values[param.name] ?? '').trim()
                return value !== '' && value !== (param.default ?? '')
            })
            .map((param) => {
                const value = this.values[param.name].trim()
                return `${param.name}=${/\s/.test(value) ? `"${value}"` : value}`
            })

        return [this.macro, ...args].join(' ')
    }

    @Watch('macro', { immediate: true })
    onMacro(): void {
        this.resetParams()
        this.changed = []
        this.armed = false
    }

    @Watch('variables', { immediate: true })
    onVariables(variables: FormVariable[]): void {
        const drafts = { ...this.drafts }
        variables.forEach((variable) => {
            if (!(variable.name in drafts) || !this.changed.includes(variable.name)) {
                drafts[variable.name] = this.display(variable.value)
            }
        })
        this.drafts = drafts
    }

    display(value: unknown): string {
        return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value)
    }

    resetParams(): void {
        const values: Record<string, string> = {}
        this.params.forEach((param) => (values[param.name] = param.default ?? ''))
        this.values = values
    }

    applyVariable(variable: FormVariable): void {
        const text = this.drafts[variable.name] ?? ''
        if (text.trim() === '' || text === this.display(variable.value)) return

        this.sendGcode(
            `SET_GCODE_VARIABLE MACRO=${this.configMacro} VARIABLE=${variable.name} VALUE=${variableLiteral(text, variable.value)}`
        )
        if (!this.changed.includes(variable.name)) this.changed = [...this.changed, variable.name]
    }

    launch(): void {
        if (!this.available || this.isGuarded(this.macro)) return
        if (this.confirm && !this.armed) {
            this.armed = true
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = false), CONFIRM_TIMEOUT)
            return
        }

        this.armed = false
        this.sendGcode(this.command)
        this.$emit('sent', this.command)
    }

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }
}
</script>

<style scoped>
.tetris-form__block {
    margin-bottom: 14px;
}

.tetris-form__title {
    margin-bottom: 8px;
}

.tetris-form__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 5px 0;
    border-bottom: 1px solid rgba(243, 235, 221, 0.06);
}

.tetris-form__label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.tetris-form__key,
.tetris-form__changed {
    font-size: var(--t-small);
}

.tetris-form__changed {
    color: #ffb01f;
}

.tetris-form__input {
    width: 110px;
    flex: none;
    text-align: right;
}

.tetris-form__note {
    margin: 8px 0 0;
}

.tetris-form__command {
    display: block;
    margin: 6px 0 12px;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.35);
    color: #ffd27a;
    font-size: var(--t-small);
    word-break: break-all;
}
</style>
