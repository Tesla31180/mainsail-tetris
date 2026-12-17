<template>
    <div v-if="open" class="tetris-palette" role="dialog" aria-modal="true" aria-label="Chercher" @click.self="close">
        <div class="tetris-palette__box">
            <div class="tetris-palette__field">
                <span class="tetris-palette__slash" aria-hidden="true">/</span>
                <input
                    ref="input"
                    v-model="query"
                    class="tetris-palette__input"
                    placeholder="maillage, T0, PID, une macro, un fichier…"
                    aria-label="Chercher une rubrique, une commande ou un fichier"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls="tetris-palette-list"
                    :aria-activedescendant="results.length ? `tetris-palette-${index}` : undefined"
                    @keydown.down.prevent="moveBy(1)"
                    @keydown.up.prevent="moveBy(-1)"
                    @keydown.enter.prevent="run(results[index])"
                    @keydown.esc.prevent="close" />
                <span class="mono tetris-palette__keys">↑ ↓ · Entrée · Échap</span>
            </div>
            <ul id="tetris-palette-list" class="tetris-palette__list" role="listbox">
                <li
                    v-for="(item, i) in results"
                    :id="`tetris-palette-${i}`"
                    :key="item.key"
                    role="option"
                    :aria-selected="String(i === index)"
                    class="tetris-palette__item"
                    :class="{ 'tetris-palette__item--on': i === index }"
                    @mouseenter="index = i"
                    @click="run(item)">
                    <span class="tetris-palette__label">{{ item.label }}</span>
                    <span class="mono tetris-palette__hint">{{ item.hint }}</span>
                </li>
                <li v-if="!results.length" class="tetris-palette__empty">Rien ne correspond.</li>
            </ul>
        </div>
    </div>
    <tetris-start-dialog v-else-if="showStart" v-model="showStart" :file="startFile" />
</template>

<script lang="ts">
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import TetrisStartDialog from '@/components/tetris/views/TetrisStartDialog.vue'
import { RUBRIQUES } from '@/components/tetris/rubriques'
import { tetrisBus } from '@/components/tetris/layout'
import { FileStateGcodefile } from '@/store/files/types'

const MAX_RESULTS = 9

interface PaletteItem {
    key: string
    label: string
    hint: string
    words: string
    kind: 'section' | 'command' | 'file' | 'action'
    run: () => void
}

/** Lower case, without accents, for the search */
function plain(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
}

/**
 * Command palette: « / » (or Ctrl + K) anywhere on the page, a few letters, Entrée.
 * Opens a section, prepares a command in the console, or opens the start dialog of a G-code file.
 */
@Component({
    components: { TetrisStartDialog },
})
export default class TetrisPalette extends Mixins(TetrisMixin) {
    @Ref('input') readonly input!: HTMLInputElement

    open = false
    query = ''
    index = 0
    showStart = false
    startFile: FileStateGcodefile | null = null

    get sections(): PaletteItem[] {
        return RUBRIQUES.flatMap((rubrique) =>
            rubrique.subs.map((sub) => ({
                key: `section:${rubrique.id}/${sub.id}`,
                label: `${rubrique.label} › ${sub.label}`,
                hint: sub.desc,
                words: plain(`${rubrique.label} ${sub.label} ${sub.desc}`),
                kind: 'section' as const,
                run: () => this.$root.$emit('tetris-open', { rubrique: rubrique.id, sub: sub.id }),
            }))
        )
    }

    get actions(): PaletteItem[] {
        if (!this.printerIsPrinting) return []

        const label = this.isPaused ? 'Reprendre l’impression' : 'Mettre en pause'
        return [
            {
                key: 'action:pause',
                label,
                hint: this.isPaused ? 'RESUME' : 'PAUSE',
                words: plain(`${label} pause reprendre resume`),
                kind: 'action',
                run: () => this.sendGcode(this.isPaused ? 'RESUME' : 'PAUSE'),
            },
        ]
    }

    get commands(): PaletteItem[] {
        return Object.entries(this.gcodeCommands)
            .filter(([name]) => !name.startsWith('_'))
            .map(([name, value]) => {
                const help = String((value as { help?: string } | null)?.help ?? '')
                return {
                    key: `command:${name}`,
                    label: name,
                    hint: help && help !== 'G-Code macro' ? `console · ${help}` : 'préparer dans la console',
                    words: plain(`${name} ${help}`),
                    kind: 'command' as const,
                    run: () => {
                        tetrisBus.consoleDraft = `${name} `
                        this.$root.$emit('tetris-open', { rubrique: 'console', sub: 'journal' })
                    },
                }
            })
    }

    get files(): PaletteItem[] {
        const files: FileStateGcodefile[] = this.$store.getters['files/allGcodeFiles'] ?? []

        return files.map((file) => ({
            key: `file:${file.full_filename}`,
            label: file.filename.replace(/\.gcode$/i, ''),
            hint: 'fichier · lancer',
            words: plain(file.full_filename),
            kind: 'file' as const,
            run: () => {
                this.startFile = file
                this.showStart = true
            },
        }))
    }

    get results(): PaletteItem[] {
        const query = plain(this.query.trim())
        const all = [...this.actions, ...this.sections, ...this.files, ...this.commands]
        if (!query) return all.filter((item) => item.kind !== 'command').slice(0, MAX_RESULTS)

        const terms = query.split(/\s+/)
        return all
            .filter((item) => terms.every((term) => item.words.includes(term)))
            .map((item) => ({ item, score: plain(item.label).startsWith(terms[0]) ? 0 : 1 }))
            .sort((a, b) => a.score - b.score)
            .map((entry) => entry.item)
            .slice(0, MAX_RESULTS)
    }

    @Watch('query')
    onQuery(): void {
        this.index = 0
    }

    mounted(): void {
        window.addEventListener('keydown', this.onKeydown)
    }

    beforeDestroy(): void {
        window.removeEventListener('keydown', this.onKeydown)
    }

    onKeydown(event: KeyboardEvent): void {
        if (this.open) return

        const target = event.target as HTMLElement | null
        const typing =
            target !== null && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
        const shortcut = (event.key === 'k' || event.key === 'K') && (event.ctrlKey || event.metaKey)
        if ((event.key === '/' && !typing) || shortcut) {
            if (document.querySelector('.v-dialog--active')) return
            event.preventDefault()
            this.show()
        }
    }

    show(): void {
        this.query = ''
        this.index = 0
        this.open = true
        this.$nextTick(() => this.input?.focus())
    }

    close(): void {
        this.open = false
    }

    moveBy(step: number): void {
        if (!this.results.length) return
        this.index = (this.index + step + this.results.length) % this.results.length
    }

    run(item: PaletteItem | undefined): void {
        if (!item) return

        this.close()
        item.run()
    }
}
</script>

<style scoped>
.tetris-palette {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 14vh;
    background: rgba(8, 6, 3, 0.55);
    backdrop-filter: blur(6px);
    animation: tetris-palette-in 0.25s ease both;
}

.tetris-palette__box {
    width: min(620px, 92vw);
    border-radius: 20px;
    background: rgba(22, 16, 8, 0.96);
    border: 1px solid rgba(255, 176, 31, 0.3);
    box-shadow:
        0 40px 100px rgba(0, 0, 0, 0.6),
        0 0 60px rgba(255, 176, 31, 0.12);
    overflow: hidden;
}

.tetris-palette__field {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 16px;
    border-bottom: 1px solid rgba(243, 235, 221, 0.08);
}

.tetris-palette__slash {
    font:
        600 16px 'JetBrains Mono Variable',
        monospace;
    color: #ffb01f;
}

.tetris-palette__input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: #f3ebdd;
    font:
        500 16px 'Urbanist Variable',
        sans-serif;
}

.tetris-palette__input:focus-visible {
    /* the whole palette is the focus: no second frame around the field */
    outline: none !important;
}

.tetris-palette__keys {
    font-size: 9.5px !important;
}

.tetris-palette__list {
    list-style: none;
    margin: 0;
    padding: 6px;
    max-height: 52vh;
    overflow-y: auto;
}

.tetris-palette__item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 14px;
    padding: 10px 12px;
    border-radius: 12px;
    cursor: pointer;
    color: #d8cdb9;
}

.tetris-palette__item--on {
    background: rgba(255, 176, 31, 0.1);
    color: #f3ebdd;
}

.tetris-palette__label {
    font:
        500 14px 'Urbanist Variable',
        sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.tetris-palette__hint {
    font-size: 9.5px !important;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 50%;
}

.tetris-palette__empty {
    padding: 14px;
    color: #a89b85;
    font-size: 13px;
}

@keyframes tetris-palette-in {
    from {
        opacity: 0;
    }
}

@media (prefers-reduced-motion: reduce) {
    .tetris-palette {
        animation: none;
    }
}
</style>
