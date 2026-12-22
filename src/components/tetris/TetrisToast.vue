<template>
    <div class="t-toast" :class="{ 't-toast--error': error }">
        <span role="status" :title="text">{{ text }}</span>
        <button v-if="undo" class="act act--small" @click="revert">Annuler</button>
        <button v-else-if="error" class="act act--small" @click="openConsole">Voir la console</button>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { ServerStateEvent } from '@/store/server/types'

const LIFETIME = 4500
const LONG = 8000
const UNDO_TIME = 5000

export interface TetrisSay {
    text: string
    /** G-code that undoes the action */
    undo?: string
}

/** One line at the top of the page: what was just done (« Annuler » for 5 s), errors of Klipper, M117 messages */
@Component
export default class TetrisToast extends Mixins(TetrisMixin) {
    text = ''
    undo = ''
    error = false
    mountedAt = Date.now()
    timer: ReturnType<typeof setTimeout> | null = null

    get latestEvent(): ServerStateEvent | null {
        const events: ServerStateEvent[] = this.$store.getters['server/getConsoleEvents'](true, 1) ?? []
        return events[0] ?? null
    }

    get displayMessage(): string {
        return this.$store.state.printer.display_status?.message ?? ''
    }

    @Watch('latestEvent')
    onEvent(event: ServerStateEvent | null, previous: ServerStateEvent | null): void {
        if (!event || event === previous || event.date.getTime() < this.mountedAt) return

        const message = event.message.trim()
        if (event.type === 'error' || message.startsWith('!!')) this.show(message.replace(/^!!\s*/, ''), LONG, '', true)
    }

    @Watch('displayMessage')
    onDisplay(message: string): void {
        if (message) this.show(message, LONG)
    }

    mounted(): void {
        this.$root.$on('tetris-say', this.onSay)
    }

    beforeDestroy(): void {
        this.$root.$off('tetris-say', this.onSay)
        if (this.timer) clearTimeout(this.timer)
    }

    onSay(message: TetrisSay): void {
        this.show(message.text, message.undo ? UNDO_TIME : LIFETIME, message.undo)
    }

    show(text: string, time: number, undo = '', error = false): void {
        this.text = text.replace(/<[^>]+>/g, '').trim()
        this.undo = undo
        this.error = error
        if (this.timer) clearTimeout(this.timer)
        this.timer = setTimeout(this.clear, time)
    }

    clear(): void {
        this.text = this.undo = ''
        this.error = false
    }

    revert(): void {
        const undo = this.undo
        this.show('C’est annulé.', LIFETIME)
        this.sendGcode(undo)
    }

    openConsole(): void {
        this.clear()
        this.openPage('machine/console')
    }
}
</script>
