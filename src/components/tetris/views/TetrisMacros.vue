<template>
    <div class="tetris-macros">
        <div class="tetris-macros__list">
            <div class="t-row">
                <input
                    v-model="search"
                    class="field tetris-macros__search"
                    :placeholder="`Chercher une macro (${allMacros.length})`"
                    aria-label="Chercher une macro" />
                <button :class="{ chip: true, 'chip--on': filter === 'all' }" @click="filter = 'all'">Toutes</button>
                <button :class="{ chip: true, 'chip--on': filter === 'fav' }" @click="filter = 'fav'">★ Favoris</button>
                <button :class="{ chip: true, 'chip--on': filter === 'hidden' }" @click="filter = 'hidden'">
                    Masquées (_)
                </button>
            </div>
            <div class="scroll tetris-macros__groups">
                <div v-for="group in groups" :key="group.name">
                    <div class="mono tetris-macros__group">{{ group.name }}</div>
                    <div class="t-row">
                        <button
                            v-for="macro in group.macros"
                            :key="macro.name"
                            :class="{
                                chip: true,
                                'chip--on': macro.name === selectedName,
                                'tetris-macros__chip': true,
                            }"
                            :style="{ opacity: isGuarded(macro.name) ? 0.45 : 1 }"
                            :title="macro.description || macro.name"
                            @click="selectedName = macro.name">
                            {{ macro.name }}{{ isFavorite(macro.name) ? ' ★' : '' }}
                        </button>
                    </div>
                </div>
                <div v-if="!groups.length" class="empty">Aucune macro ne correspond.</div>
            </div>
            <p class="note">
                Atténué : refusé pendant l’impression. Les macros qui commencent par « _ » sont internes (filtre «
                Masquées »). Les groupes de Mainsail (Réglages › Macros) sont repris s’il y en a.
            </p>
        </div>

        <aside v-if="selected" class="card tetris-macros__detail">
            <div class="tetris-macros__head">
                <span class="big tetris-macros__name">{{ selected.name }}</span>
                <button
                    class="chip"
                    :class="{ 'chip--on': isFavorite(selected.name) }"
                    :aria-pressed="isFavorite(selected.name) ? 'true' : 'false'"
                    @click="toggleFavorite(selected.name)">
                    ★ favori
                </button>
            </div>
            <div class="note">{{ selected.description || 'Pas de description.' }}</div>
            <tetris-macro-form :key="selected.name" :macro="selected.name" />
        </aside>
        <aside v-else class="card tetris-macros__detail empty">Choisis une macro : ses réglages s’ouvrent ici.</aside>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { PrinterStateMacro } from '@/store/printer/types'
import { GuiMacrosStateMacrogroup } from '@/store/gui/macros/types'
import { getMacroParams } from '@/plugins/helpers'
import { tetrisLayout, updateLayout } from '@/components/tetris/layout'
import TetrisMacroForm from '@/components/tetris/views/TetrisMacroForm.vue'

interface MacroItem {
    name: string
    description: string | null
    params: PrinterStateMacro['params']
    variables: Record<string, unknown>
}

/** Automatic groups when Mainsail has none: first matching rule wins */
const AUTO_GROUPS: [string, RegExp][] = [
    ['Impression', /^(START_PRINT|END_PRINT|PAUSE|RESUME|CANCEL_PRINT|PRINT_|SET_PAUSE|M600|PURGE)/],
    ['Outils & buffer', /^(T\d|TOOL_|UNLOAD_|LOAD_|RP2040_|SPOOL|SET_SPOOL|FT_|CHECK_FILAMENT|_?BUFFER)/],
    ['Entretien', /^(CLEAN|NETTOYAGE|WIPE|SHAKE|LUBE)/],
    ['Calibration', /^(CALIB|PID|PROBE|BED_|Z_|TEST|AXIS_|SKEW|SHAPER|PA_)/],
    ['Machine', /^(MCU_|FLASH_|RESTART|REBOOT|SHUTDOWN|UPDATE)/],
]

/** Macros: every macro by group, its parameters as a form, favourites (saved on the printer) */
@Component({ components: { TetrisMacroForm } })
export default class TetrisMacros extends Mixins(TetrisMixin) {
    search = ''
    filter: 'all' | 'fav' | 'hidden' = 'all'
    selectedName: string | null = null

    get allMacros(): MacroItem[] {
        return (this.$store.getters['printer/macros'] ?? []) as MacroItem[]
    }

    get hiddenMacros(): MacroItem[] {
        const printer = this.$store.state.printer as Record<string, unknown>
        const settings = (this.$store.state.printer.configfile?.settings ?? {}) as Record<string, { gcode?: string }>

        return Object.keys(printer)
            .filter((key) => key.toLowerCase().startsWith('gcode_macro _'))
            .map((key) => {
                const name = key.slice('gcode_macro '.length)
                const config = settings[key.toLowerCase()] ?? { gcode: '' }
                return {
                    name,
                    description: null,
                    params: getMacroParams({ gcode: config.gcode ?? '' }),
                    variables: (printer[key] ?? {}) as Record<string, unknown>,
                }
            })
            .sort((a, b) => a.name.localeCompare(b.name))
    }

    get favorites(): string[] {
        return tetrisLayout.layout.favorites
    }

    get filtered(): MacroItem[] {
        const source = this.filter === 'hidden' ? this.hiddenMacros : this.allMacros
        const search = this.search.trim().toUpperCase()

        return source.filter(
            (macro) =>
                (this.filter !== 'fav' || this.isFavorite(macro.name)) &&
                (!search || macro.name.toUpperCase().includes(search))
        )
    }

    get mainsailGroups(): GuiMacrosStateMacrogroup[] {
        return this.$store.getters['gui/macros/getAllMacrogroups'] ?? []
    }

    get groups(): { name: string; macros: MacroItem[] }[] {
        const macros = this.filtered
        const used = new Set<string>()
        const groups: { name: string; macros: MacroItem[] }[] = []

        const mainsail = this.filter === 'hidden' ? [] : this.mainsailGroups
        if (mainsail.length) {
            mainsail.forEach((group) => {
                const names = (group.macros ?? []).map((macro) => macro.name.toUpperCase())
                const items = macros.filter((macro) => names.includes(macro.name.toUpperCase()))
                items.forEach((macro) => used.add(macro.name))
                if (items.length) groups.push({ name: group.name, macros: items })
            })
        } else {
            AUTO_GROUPS.forEach(([name, rule]) => {
                const items = macros.filter((macro) => !used.has(macro.name) && rule.test(macro.name.replace(/^_/, '')))
                items.forEach((macro) => used.add(macro.name))
                if (items.length) groups.push({ name, macros: items })
            })
        }

        const rest = macros.filter((macro) => !used.has(macro.name))
        if (rest.length) groups.push({ name: groups.length ? 'Autres' : 'Macros', macros: rest })

        return groups
    }

    get selected(): MacroItem | null {
        return [...this.allMacros, ...this.hiddenMacros].find((macro) => macro.name === this.selectedName) ?? null
    }

    isFavorite(name: string): boolean {
        return this.favorites.includes(name)
    }

    toggleFavorite(name: string): void {
        updateLayout((layout) => {
            layout.favorites = layout.favorites.includes(name)
                ? layout.favorites.filter((item) => item !== name)
                : [...layout.favorites, name]
        })
    }
}
</script>

<style scoped>
.tetris-macros {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 420px;
    gap: 18px;
    height: 100%;
    min-height: 0;
}

.tetris-macros__list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-height: 0;
}

.tetris-macros__search {
    flex: 1;
    min-width: 200px;
    height: 40px;
    font-family: 'Urbanist Variable', sans-serif;
}

.tetris-macros__groups {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.tetris-macros__group {
    margin-bottom: 8px;
}

.tetris .tetris-macros__chip {
    height: 34px;
    font-size: var(--t-small);
}

.tetris-macros__detail {
    display: flex;
    flex-direction: column;
    gap: 12px;
    border-color: rgba(255, 176, 31, 0.3);
    overflow-y: auto;
}

.tetris-macros__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
}

.tetris-macros__name {
    font-size: 28px;
    word-break: break-all;
}
</style>
