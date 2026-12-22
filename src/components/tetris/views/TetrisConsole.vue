<template>
    <div :class="{ 'tetris-console': true, 'tetris-console--full': full }">
        <form class="tetris-console__line" @submit.prevent="send">
            <span class="tetris-console__prompt">›</span>
            <input
                ref="input"
                v-model="command"
                class="tetris-console__input"
                aria-label="Commande G-code"
                placeholder="Tape une commande…"
                autocomplete="off"
                spellcheck="false"
                @keydown.up.prevent="historyUp"
                @keydown.down.prevent="historyDown" />
            <button class="tetris-console__send" type="submit" aria-label="Envoyer" :disabled="!command.trim()">
                ›
            </button>
        </form>
        <div class="tetris-console__chips">
            <button v-for="chip in chips" :key="chip" class="chip" :disabled="isGuarded(chip)" @click="sendGcode(chip)">
                {{ chip }}
            </button>
        </div>
        <div v-if="full" class="t-row tetris-console__filters">
            <button
                v-for="option in filters"
                :key="option.id"
                :class="{ chip: true, 'chip--on': filter === option.id }"
                @click="filter = option.id">
                {{ option.label }}
            </button>
            <input
                v-model="search"
                class="field tetris-console__search"
                placeholder="Filtrer le texte"
                aria-label="Filtrer le texte" />
            <button :class="{ chip: true, 'chip--on': hideTemps }" @click="hideTemps = !hideTemps">Masquer M105</button>
            <button class="chip" @click="clear">Vider</button>
        </div>
        <div class="tetris-console__lines" :style="{ height: full ? undefined : height + 'px' }">
            <div
                v-for="(line, index) in lines"
                :key="line.id"
                class="tetris-console__entry"
                :style="{ opacity: full ? 1 : Math.max(0.3, 1 - index * 0.05).toFixed(2), color: line.color }">
                <span class="tetris-console__time">{{ line.time }}</span>
                {{ line.text }}
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop, Ref, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { ServerStateEvent } from '@/store/server/types'
import { formatClock, YELLOW } from '@/components/tetris/helpers'
import { tetrisBus } from '@/components/tetris/layout'

const MAX_LINES = 40
const MAX_LINES_FULL = 400

type ConsoleFilter = 'all' | 'command' | 'response' | 'error'
const TEMP_REPORT = /^(ok\s+)?(B|T\d?):\d/
const QUICK_COMMANDS = ['M114', 'MCU_VERSIONS', 'QUERY_ENDSTOPS', 'RP2040_STATUS', 'SPOOL_STATUS', 'HELP']

/** Console: G-code input with history, quick commands and the last messages (newest first) */
@Component
export default class TetrisConsole extends Mixins(TetrisMixin) {
    @Prop({ type: Number, default: 260 }) readonly height!: number
    @Prop({ type: Boolean, default: false }) readonly full!: boolean
    @Ref('input') readonly input!: HTMLInputElement

    command = ''
    historyIndex = -1
    filter: ConsoleFilter = 'all'
    search = ''
    hideTemps = true

    filters: { id: ConsoleFilter; label: string }[] = [
        { id: 'all', label: 'Tout' },
        { id: 'command', label: 'Commandes' },
        { id: 'response', label: 'Réponses' },
        { id: 'error', label: 'Erreurs' },
    ]

    get draft(): string {
        return tetrisBus.consoleDraft
    }

    @Watch('draft', { immediate: true })
    onDraft(value: string): void {
        if (!value) return

        this.command = value
        tetrisBus.consoleDraft = ''
        this.$nextTick(() => this.input?.focus())
    }

    async clear(): Promise<void> {
        await this.$store.dispatch('gui/console/clear')
    }

    get chips(): string[] {
        return QUICK_COMMANDS.filter((name) => this.hasCommand(name))
    }

    get history(): string[] {
        return this.$store.state.gui.gcodehistory.entries ?? []
    }

    get lines(): { id: string; time: string; text: string; color: string }[] {
        const events: ServerStateEvent[] = this.$store.getters['server/getConsoleEvents'](
            true,
            this.full ? MAX_LINES_FULL : MAX_LINES
        )
        const search = this.full ? this.search.trim().toLowerCase() : ''

        return events
            .filter((event) => event.id !== 'console-help')
            .filter((event) => {
                if (!this.full) return true
                const isError = event.type === 'error' || event.message.startsWith('!!')
                if (this.hideTemps && TEMP_REPORT.test(event.message)) return false
                if (this.filter === 'command' && event.type !== 'command') return false
                if (this.filter === 'response' && (event.type === 'command' || isError)) return false
                if (this.filter === 'error' && !isError) return false
                return !search || event.message.toLowerCase().includes(search)
            })
            .map((event) => {
                const isError = event.type === 'error' || event.message.startsWith('!!')
                return {
                    id: event.id,
                    time: formatClock(event.date),
                    text: event.type === 'command' ? `› ${event.message}` : event.message.replace(/^\/\/ ?/, '// '),
                    color: event.type === 'command' ? YELLOW : isError ? '#FF8A70' : '#D8CDB9',
                }
            })
    }

    async send(): Promise<void> {
        const script = this.command.trim()
        if (!script) return

        this.command = ''
        this.historyIndex = -1
        await this.$store.dispatch('gui/gcodehistory/addToHistory', script)
        await this.sendGcode(script)
    }

    historyUp(): void {
        if (!this.history.length) return

        this.historyIndex = Math.min(this.history.length - 1, this.historyIndex + 1)
        this.command = this.history[this.history.length - 1 - this.historyIndex] ?? ''
    }

    historyDown(): void {
        if (this.historyIndex <= 0) {
            this.historyIndex = -1
            this.command = ''
            return
        }

        this.historyIndex--
        this.command = this.history[this.history.length - 1 - this.historyIndex] ?? ''
    }
}
</script>

<style scoped>
.tetris-console--full {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
}

.tetris-console__filters {
    margin-top: 12px;
}

.tetris-console__filters .tetris-console__search {
    flex: 1;
    min-width: 140px;
    height: 32px;
}

.tetris-console--full .tetris-console__lines {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    -webkit-mask-image: none;
    mask-image: none;
    padding-right: 4px;
}

.tetris-console__line {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(243, 235, 221, 0.14);
}

.tetris-console__prompt {
    font:
        500 var(--t-small) 'JetBrains Mono Variable',
        monospace;
    color: #ffb01f;
}

.tetris-console__input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    color: #f3ebdd;
    font:
        13px 'JetBrains Mono Variable',
        monospace;
    outline: none;
}

.tetris-console__send {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
    background: #ffb01f;
    color: #1a1206 !important;
    cursor: pointer;
    font-weight: 700;
}

.tetris-console__chips {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 10px;
}

.tetris-console__lines {
    margin-top: 14px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 9px;
    -webkit-mask-image: linear-gradient(180deg, #000 35%, transparent 100%);
    mask-image: linear-gradient(180deg, #000 35%, transparent 100%);
}

.tetris-console__entry {
    font:
        400 var(--t-small)/1.45 'JetBrains Mono Variable',
        monospace;
    white-space: pre-wrap;
    word-break: break-word;
}

.tetris-console__time {
    color: #7d7262;
    margin-right: 10px;
}
</style>
