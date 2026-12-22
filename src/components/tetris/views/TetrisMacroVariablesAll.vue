<template>
    <div class="tetris-allvars">
        <input
            v-model="search"
            class="field tetris-allvars__search"
            placeholder="Chercher une macro ou une variable"
            aria-label="Chercher" />
        <div v-for="macro in macros" :key="macro.name" class="card tetris-allvars__card">
            <div class="mono tetris-allvars__name">{{ macro.name }}</div>
            <div v-for="field in macro.fields" :key="field.name" class="tetris-allvars__row">
                <span>{{ field.name }}</span>
                <span class="mono tetris-allvars__value">{{ field.value }}</span>
            </div>
        </div>
        <div v-if="!macros.length" class="empty">Aucune macro avec des variables.</div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { flattenFields, isPlainObject } from '@/components/tetris/buffer'
import { formatValue } from '@/components/tetris/helpers'

const PREFIX = 'gcode_macro '

/** Macros › Variables: the variables of every macro, hidden ones (_) included */
@Component
export default class TetrisMacroVariablesAll extends Mixins(TetrisMixin) {
    search = ''

    get macros(): { name: string; fields: { name: string; value: string }[] }[] {
        const printer = this.$store.state.printer as Record<string, unknown>
        const search = this.search.trim().toLowerCase()

        return Object.keys(printer)
            .filter((key) => key.toLowerCase().startsWith(PREFIX))
            .sort()
            .map((key) => {
                const value = printer[key]
                const fields = isPlainObject(value)
                    ? flattenFields(value).map(([name, v]) => ({ name, value: formatValue(v) }))
                    : []
                return { name: key.slice(PREFIX.length), fields }
            })
            .filter((macro) => macro.fields.length)
            .map((macro) => {
                if (!search || macro.name.toLowerCase().includes(search)) return macro
                return { ...macro, fields: macro.fields.filter((field) => field.name.toLowerCase().includes(search)) }
            })
            .filter((macro) => macro.fields.length)
    }
}
</script>

<style scoped>
.tetris-allvars {
    display: flex;
    flex-direction: column;
    gap: 10px;
}

.tetris-allvars__search {
    width: 100%;
    height: 40px;
    font-family: 'Urbanist Variable', sans-serif;
}

.tetris-allvars__name {
    color: #ffb01f !important;
    margin-bottom: 6px;
}

.tetris-allvars__row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 4px 0;
    font-size: var(--t-small);
    border-bottom: 1px solid rgba(243, 235, 221, 0.06);
}

.tetris-allvars__value {
    text-transform: none !important;
    letter-spacing: 0.02em !important;
    color: #f3ebdd !important;
    text-align: right;
    word-break: break-all;
}
</style>
