<template>
    <div>
        <div v-if="fields.length" class="grid-stats">
            <div v-for="field in fields" :key="field.name" class="card">
                <div class="mono">{{ field.label }}</div>
                <div
                    :class="{ dot: field.short, 'tetris-vars__value': true, 'tetris-vars__value--short': field.short }">
                    {{ field.value }}
                </div>
            </div>
        </div>
        <div v-else class="empty">La macro {{ macro }} n'existe pas ou n'a pas de variables.</div>
        <p v-if="fields.length" class="note tetris-vars__note">
            Variables de la macro {{ macro }} (lecture seule ici, à modifier dans la configuration).
        </p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { flattenFields } from '@/components/tetris/buffer'
import { formatValue, humanize } from '@/components/tetris/helpers'

const SHORT_VALUE_LENGTH = 7

/** Variables of a macro, e.g. Entretien › Réglages shows _NETTOYAGE_CONFIG */
@Component
export default class TetrisMacroVariables extends Mixins(TetrisMixin) {
    @Prop({ type: String, required: true }) readonly macro!: string

    get fields(): { name: string; label: string; value: string; short: boolean }[] {
        return flattenFields(this.printerObject(`gcode_macro ${this.macro}`)).map(([name, value]) => {
            const text = formatValue(value)
            return { name, label: humanize(name), value: text, short: text.length <= SHORT_VALUE_LENGTH }
        })
    }
}
</script>

<style scoped>
.tetris-vars__value {
    margin-top: 8px;
    font-size: 15px;
    word-break: break-word;
}

.tetris-vars__value--short {
    font-size: 34px;
}

.tetris-vars__note {
    margin: 12px 0 0;
}
</style>
