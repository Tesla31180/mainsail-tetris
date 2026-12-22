<template>
    <div class="t-col">
        <section v-for="item in list" :key="item.tool" class="t-spool" :aria-label="item.tool">
            <div class="t-spool__head">
                <span>
                    <b>
                        <i v-if="item.swatch" class="t-spool__swatch" :style="{ background: item.swatch }" />
                        {{ item.tool }}
                    </b>
                    <span class="soft">{{ item.state }}</span>
                </span>
                <span class="t-row">
                    <button
                        class="act"
                        :disabled="isGuarded(`TOOL_${item.tool}`)"
                        @click="sendGcode(hasCommand(`TOOL_${item.tool}`) ? `TOOL_${item.tool}` : item.tool)">
                        Utiliser
                    </button>
                    <button
                        v-if="hasCommand(item.unload)"
                        class="act"
                        :disabled="isGuarded(item.unload)"
                        @click="sendGcode(item.unload)">
                        Décharger
                    </button>
                </span>
            </div>
            <label class="t-spool__mat">
                <span class="soft">Matière dedans</span>
                <span v-if="item.published">{{ item.material }}</span>
                <select v-else class="field" :value="item.material || ''" @change="declare(item.tool, $event)">
                    <option value="">à indiquer</option>
                    <option v-for="name in names(item.material)" :key="name" :value="name">{{ name }}</option>
                </select>
            </label>
            <div class="t-row t-spool__more">
                <button class="t-link" :disabled="isGuarded(item.tool)" @click="sendGcode(item.tool)">
                    Tourner le servo seulement
                </button>
                <button
                    v-if="hasCommand(`UNLOAD_${item.tool}`)"
                    class="t-link"
                    :disabled="isGuarded(`UNLOAD_${item.tool}`)"
                    @click="sendGcode(`UNLOAD_${item.tool}`)">
                    Déchargement court
                </button>
            </div>
        </section>
        <p class="note">{{ footnote }}</p>
        <p v-if="printerIsPrinting" class="note">Les boutons grisés attendent la fin de l’impression.</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { readTool, swatchColor, ToolName } from '@/components/tetris/buffer'
import { formatNumber } from '@/components/tetris/helpers'
import { updateLayout } from '@/components/tetris/layout'
import { readMaterials } from '@/components/tetris/tune'

interface SpoolItem {
    tool: ToolName
    state: string
    material: string | null
    /** the material comes from the buffer: nothing to declare */
    published: boolean
    swatch: string | null
    unload: string
}

/** Matière › Bobines: the two tools, what they hold, use or unload them */
@Component
export default class TetrisSpools extends Mixins(TetrisMixin) {
    get list(): SpoolItem[] {
        return this.tools.map((tool, index) => {
            const grams = tool.grams === null ? '' : `, ${formatNumber(tool.grams)} g restants`
            const state = tool.jam
                ? `bourrage ${tool.jam.toLowerCase()}`
                : tool.active
                  ? 'outil actif'
                  : tool.filament === false
                    ? 'pas de filament'
                    : tool.known
                      ? 'en attente'
                      : 'état inconnu'
            return {
                tool: tool.tool,
                state: state + grams,
                material: tool.material,
                published: readTool(this.bufferSources, tool.tool).material !== null,
                swatch: swatchColor(tool.color),
                unload: `UNLOAD_FILAMENT${index + 1}`,
            }
        })
    }

    get footnote(): string {
        if (this.list.some((item) => item.published)) return '« Utiliser » fait le changement complet.'
        return '« Utiliser » fait le changement complet, le servo suit. Indique la matière à chaque changement de bobine : Tetris te préviendra si une pièce en demande une autre.'
    }

    names(current: string | null): string[] {
        const names = Object.keys(readMaterials(this.printerObject('gcode_macro _MATERIAUX').table))
        const list = names.length ? names : ['PLA', 'PETG', 'ABS', 'ASA', 'TPU']
        return current && !list.includes(current) ? [current, ...list] : list
    }

    declare(tool: ToolName, event: Event): void {
        const value = (event.target as HTMLSelectElement).value
        updateLayout((layout) => {
            if (value) layout.materials[tool] = value
            else delete layout.materials[tool]
        })
    }
}
</script>
