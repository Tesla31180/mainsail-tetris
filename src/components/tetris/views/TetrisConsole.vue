<template>
    <div>
        <form class="tetris-console__line" @submit.prevent="send">
            <span class="tetris-console__prompt">›</span>
            <input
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
        <div class="tetris-console__lines" :style="{ height: height + 'px' }">
            <div
                v-for="(line, index) in lines"
                :key="line.id"
                class="tetris-console__entry"
                :style="{ opacity: Math.max(0.3, 1 - index * 0.05).toFixed(2), color: line.color }">
                <span class="tetris-console__time">{{ line.time }}</span>
                {{ line.text }}
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { ServerStateEvent } from '@/store/server/types'
import { formatClock, YELLOW } from '@/components/tetris/helpers'

const MAX_LINES = 40
const QUICK_COMMANDS = ['M114', 'MCU_VERSIONS', 'QUERY_ENDSTOPS', 'RP2040_STATUS', 'SPOOL_STATUS', 'HELP']

/** Console: G-code input with history, quick commands and the last messages (newest first) */
@Component
export default class TetrisConsole extends Mixins(TetrisMixin) {
    @Prop({ type: Number, default: 260 }) readonly height!: number

    command = ''
    historyIndex = -1

    get chips(): string[] {
        return QUICK_COMMANDS.filter((name) => this.hasCommand(name))
    }

    get history(): string[] {
        return this.$store.state.gui.gcodehistory.entries ?? []
    }

    get lines(): { id: string; time: string; text: string; color: string }[] {
        const events: ServerStateEvent[] = this.$store.getters['server/getConsoleEvents'](true, MAX_LINES)

        return events
            .filter((event) => event.id !== 'console-help')
            .map((event) => {
                const isError = event.type === 'error' || event.message.startsWith('!!')
                return {
                    id: event.id,
                    time: formatClock(event.date),
                    text: event.type === 'command' ? `› ${event.message}` : event.message.replace(/^\/\/ ?/, '// '),
                    color: event.type === 'command' ? YELLOW : isError ? '#FF8A70' : '#C9C7B8',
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
.tetris-console__line {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(240, 238, 227, 0.14);
}

.tetris-console__prompt {
    font:
        500 14px 'JetBrains Mono Variable',
        monospace;
    color: #d4ff00;
}

.tetris-console__input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    color: #f0eee3;
    font:
        13px 'JetBrains Mono Variable',
        monospace;
    outline: none;
}

.tetris-console__send {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: none;
    background: #d4ff00;
    color: #0e0f0a !important;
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
        400 12.5px/1.45 'JetBrains Mono Variable',
        monospace;
    white-space: pre-wrap;
    word-break: break-word;
}

.tetris-console__time {
    color: #6e6c5c;
    margin-right: 10px;
}
</style>
