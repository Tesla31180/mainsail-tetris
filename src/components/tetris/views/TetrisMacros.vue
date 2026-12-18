<template>
    <div v-if="(compact || favoritesOnly) && sheet" class="tetris-macros-compact">
        <div class="t-row tetris-macros-compact__sheet-head">
            <button class="chip" @click="sheet = null">← Toutes les macros</button>
            <span class="big tetris-macros-compact__sheet-name">{{ sheet }}</span>
            <button
                class="chip"
                :class="{ 'chip--on': isFavorite(sheet) }"
                :aria-pressed="isFavorite(sheet) ? 'true' : 'false'"
                @click="toggleFavorite(sheet)">
                ★
            </button>
        </div>
        <tetris-macro-form :macro="sheet" @sent="sheet = null" />
    </div>

    <div v-else-if="compact || favoritesOnly" class="tetris-macros-compact">
        <div class="t-row tetris-macros-compact__tools">
            <input
                v-model="search"
                class="field tetris-macros-compact__search"
                :placeholder="`Chercher parmi ${allMacros.length + (showHidden ? hiddenMacros.length : 0)} macros`"
                aria-label="Chercher une macro" />
            <button
                class="chip"
                :class="{ 'chip--on': showHidden }"
                :aria-pressed="showHidden ? 'true' : 'false'"
                title="Afficher aussi les macros internes, qui commencent par _"
                @click="showHidden = !showHidden">
                _ internes
            </button>
        </div>
        <div class="scroll tetris-macros-compact__list">
            <div v-if="quickFavorites.length" class="tetris-macros-compact__block">
                <div class="mono tetris-macros__group">★ Favoris</div>
                <div class="t-row">
                    <button
                        v-for="macro in quickFavorites"
                        :key="`fav-${macro.name}`"
                        class="chip chip--on tetris-macros__chip"
                        :disabled="isGuarded(macro.name)"
                        :title="chipTitle(macro)"
                        @click="pick(macro)">
                        {{ macro.name }}{{ hasParams(macro) ? ' …' : '' }}
                    </button>
                </div>
            </div>
            <div v-for="group in compactGroups" :key="group.name" class="tetris-macros-compact__block">
                <div class="mono tetris-macros__group">{{ group.name }}</div>
                <div class="t-row">
                    <button
                        v-for="macro in group.macros"
                        :key="macro.name"
                        class="chip tetris-macros__chip"
                        :disabled="isGuarded(macro.name)"
                        :title="chipTitle(macro)"
                        @click="pick(macro)">
                        {{ macro.name }}{{ hasParams(macro) ? ' …' : '' }}
                    </button>
                </div>
            </div>
            <div v-if="!compactGroups.length && !quickFavorites.length" class="empty">Aucune macro ne correspond.</div>
        </div>
        <p class="note tetris-macros__note">
            Un clic envoie la macro. « … » : elle a des paramètres, un clic ouvre sa fiche pour les régler avant de la
            lancer.
        </p>
    </div>

    <div v-else class="tetris-macros">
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
            <div v-if="params.length" class="tetris-macros__params">
                <label v-for="param in params" :key="param.name" class="tetris-macros__param">
                    <span class="mono tetris-macros__param-name">{{ param.name }}</span>
                    <input
                        v-model="values[param.name]"
                        class="field tetris-macros__input"
                        :placeholder="param.default !== null ? `défaut : ${param.default}` : 'vide'"
                        :inputmode="param.type === 'int' || param.type === 'double' ? 'decimal' : 'text'"
                        @keyup.enter="send" />
                </label>
            </div>
            <div v-else class="note">Cette macro n’a pas de paramètres.</div>
            <div v-if="variables.length" class="tetris-macros__vars">
                <div class="mono">Variables</div>
                <div v-for="variable in variables" :key="variable.name" class="tetris-macros__var">
                    <span>{{ variable.name }}</span>
                    <span class="mono">{{ variable.value }}</span>
                </div>
            </div>
            <div class="mono">Commande envoyée</div>
            <code class="tetris-macros__command">{{ command }}</code>
            <div class="tetris-macros__actions">
                <button class="act act--primary" :disabled="isGuarded(selected.name)" @click="send">
                    Envoyer
                    <span class="mono">{{ isGuarded(selected.name) ? 'après le print' : 'Entrée' }}</span>
                </button>
                <button class="act" @click="copy">
                    {{ copied ? 'Copié' : 'Copier' }}
                    <span class="mono">G-code</span>
                </button>
            </div>
        </aside>
        <aside v-else class="card tetris-macros__detail empty">Choisis une macro pour voir ses paramètres.</aside>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { PrinterStateMacro } from '@/store/printer/types'
import { GuiMacrosStateMacrogroup } from '@/store/gui/macros/types'
import { getMacroParams } from '@/plugins/helpers'
import { tetrisLayout, updateLayout } from '@/components/tetris/layout'
import { flattenFields } from '@/components/tetris/buffer'
import { formatValue } from '@/components/tetris/helpers'
import TetrisMacroForm from '@/components/tetris/views/TetrisMacroForm.vue'

const COPY_FEEDBACK = 1500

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
    @Prop({ type: Boolean, default: false }) readonly compact!: boolean
    @Prop({ type: Boolean, default: false }) readonly favoritesOnly!: boolean

    search = ''
    filter: 'all' | 'fav' | 'hidden' = 'all'
    selectedName: string | null = null
    /** compact view: macro whose sheet is open */
    sheet: string | null = null
    /** compact view: also the internal macros (_…) */
    showHidden = false
    values: Record<string, string> = {}
    copied = false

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

    /** favorites matching the search, shown first in the quick list */
    get quickFavorites(): MacroItem[] {
        return this.filtered.filter((macro) => this.isFavorite(macro.name))
    }

    /** the groups without the favorites, already shown at the top */
    get compactGroups(): { name: string; macros: MacroItem[] }[] {
        return this.groups
            .map((group) => ({ ...group, macros: group.macros.filter((macro) => !this.isFavorite(macro.name)) }))
            .filter((group) => group.macros.length)
    }

    hasParams(macro: MacroItem): boolean {
        return Object.keys(macro.params ?? {}).length > 0
    }

    chipTitle(macro: MacroItem): string {
        const params = Object.keys(macro.params ?? {})
        const text = macro.description || macro.name
        return params.length ? `${text} — paramètres : ${params.join(', ')}` : text
    }

    /** compact view: a macro with parameters opens its sheet, the others are sent at once */
    pick(macro: MacroItem): void {
        if (this.hasParams(macro)) {
            this.sheet = macro.name
            return
        }
        this.sendGcode(macro.name)
    }

    get filtered(): MacroItem[] {
        const compactHidden = (this.compact || this.favoritesOnly) && this.showHidden
        const source =
            this.filter === 'hidden'
                ? this.hiddenMacros
                : compactHidden
                  ? [...this.allMacros, ...this.hiddenMacros]
                  : this.allMacros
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

    get params(): { name: string; type: string | null; default: string | null }[] {
        const params = this.selected?.params ?? {}
        return Object.entries(params ?? {}).map(([name, param]) => ({ name, type: param.type, default: param.default }))
    }

    get variables(): { name: string; value: string }[] {
        return flattenFields((this.selected?.variables ?? {}) as Record<string, unknown>).map(([name, value]) => ({
            name,
            value: formatValue(value),
        }))
    }

    get command(): string {
        if (!this.selected) return ''

        const args = this.params
            .filter((param) => (this.values[param.name] ?? '').trim() !== '')
            .map((param) => {
                const value = this.values[param.name].trim()
                return `${param.name}=${/\s/.test(value) ? `"${value}"` : value}`
            })

        return [this.selected.name, ...args].join(' ')
    }

    @Watch('selectedName')
    onSelectedChanged(): void {
        this.values = {}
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

    send(): void {
        if (this.command) this.sendGcode(this.command)
    }

    async copy(): Promise<void> {
        try {
            await navigator.clipboard.writeText(this.command)
            this.copied = true
            setTimeout(() => (this.copied = false), COPY_FEEDBACK)
        } catch {
            // the clipboard is only available on https or localhost: nothing else to do
        }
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

.tetris-macros-compact__search {
    width: 100%;
    margin-bottom: 10px;
}

.tetris-macros-compact__tools {
    gap: 8px;
    flex-wrap: nowrap;
}

.tetris-macros-compact__tools .tetris-macros-compact__search {
    flex: 1;
    min-width: 0;
}

.tetris-macros-compact__sheet-head {
    gap: 8px;
    align-items: center;
    margin-bottom: 12px;
    flex-wrap: nowrap;
}

.tetris-macros-compact__sheet-name {
    flex: 1;
    min-width: 0;
    font-size: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.tetris-macros-compact__list {
    max-height: 460px;
    overflow-y: auto;
    padding-right: 4px;
}

.tetris-macros-compact__block + .tetris-macros-compact__block {
    margin-top: 10px;
}

.tetris-macros-compact__link {
    color: #ffb01f;
    text-decoration: underline dotted;
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    cursor: pointer;
}

.tetris .tetris-macros__chip {
    height: 34px;
    font-size: 11px;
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

.tetris-macros__params {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.tetris-macros__param {
    display: grid;
    grid-template-columns: 140px minmax(0, 1fr);
    gap: 10px;
    align-items: center;
}

.tetris-macros__param-name {
    color: #f3ebdd !important;
    word-break: break-all;
}

.tetris-macros__input {
    width: 100%;
    height: 40px;
}

.tetris-macros__vars {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.tetris-macros__var {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
    padding: 4px 0;
    border-bottom: 1px solid rgba(243, 235, 221, 0.06);
}

.tetris-macros__command {
    display: block;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(5, 4, 2, 0.6);
    color: #f3ebdd;
    font:
        400 12.5px/1.5 'JetBrains Mono Variable',
        monospace;
    word-break: break-all;
}

.tetris-macros__actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: auto;
}

.tetris-macros__note {
    margin: 10px 0 0;
}
</style>
