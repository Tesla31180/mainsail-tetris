<template>
    <div class="tetris-flies" aria-live="polite">
        <transition-group name="tetris-fly" tag="div" class="tetris-flies__list">
            <button
                v-for="fly in flies"
                :key="fly.id"
                class="tetris-fly"
                :class="`tetris-fly--${fly.kind}`"
                :title="fly.undo ? 'Annuler cette action' : fly.kind === 'error' ? 'Ouvrir la console' : 'Fermer'"
                @click="open(fly)">
                <i aria-hidden="true" />
                {{ fly.text }}
                <span v-if="fly.undo" class="tetris-fly__undo">Annuler</span>
                <span v-if="fly.undo" class="tetris-fly__clock" aria-hidden="true" />
            </button>
        </transition-group>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { ServerStateEvent } from '@/store/server/types'

const LIFETIME = 7000
/** an action that can be undone stays undoable this long (planche 11 · F, idée 1) */
const UNDO_TIME = 5000
const MAX_FLIES = 3
const MAX_LENGTH = 64

type FlyKind = 'info' | 'error' | 'done'

interface Fly {
    id: number
    text: string
    kind: FlyKind
    /** G-code that undoes the action */
    undo?: string
}

/** Sent on $root as 'tetris-undo': an action done at once, with the G-code that undoes it */
export interface TetrisUndo {
    text: string
    undo: string
}

const STATE_MESSAGES: Record<string, { text: string; kind: FlyKind }> = {
    paused: { text: 'Impression en pause', kind: 'info' },
    complete: { text: 'Impression terminée', kind: 'done' },
    cancelled: { text: 'Impression annulée', kind: 'info' },
    error: { text: 'Erreur d’impression', kind: 'error' },
}

/**
 * « Lucioles »: important news rise from the sphere, float a few seconds and fade out.
 * Print state changes, Klipper errors (!! in the console) and M117 messages. An error opens the console.
 */
@Component
export default class TetrisFireflies extends Mixins(TetrisMixin) {
    flies: Fly[] = []
    counter = 0
    mountedAt = Date.now()
    timers: ReturnType<typeof setTimeout>[] = []

    get latestEvent(): ServerStateEvent | null {
        const events: ServerStateEvent[] = this.$store.getters['server/getConsoleEvents'](true, 1) ?? []
        return events[0] ?? null
    }

    get displayMessage(): string {
        return this.$store.state.printer.display_status?.message ?? ''
    }

    @Watch('printer_state')
    onState(state: string, previous: string): void {
        if (!previous || state === previous) return
        if (state === 'printing' && previous !== 'paused') {
            const file: string = this.$store.state.printer.print_stats?.filename ?? ''
            this.add(
                `Impression lancée : ${
                    file
                        .replace(/\.gcode$/i, '')
                        .split('/')
                        .pop() ?? ''
                }`,
                'info'
            )
            return
        }
        if (state === 'printing' && previous === 'paused') {
            this.add('Impression reprise', 'info')
            return
        }

        const message = STATE_MESSAGES[state]
        if (message) this.add(message.text, message.kind)
    }

    @Watch('latestEvent')
    onEvent(event: ServerStateEvent | null, previous: ServerStateEvent | null): void {
        if (!event || event === previous || event.date.getTime() < this.mountedAt) return

        const message = event.message.trim()
        if (event.type === 'error' || message.startsWith('!!')) this.add(message.replace(/^!!\s*/, ''), 'error')
    }

    @Watch('displayMessage')
    onDisplay(message: string): void {
        if (message) this.add(message, 'info')
    }

    mounted(): void {
        this.$root.$on('tetris-undo', this.onUndo)
    }

    beforeDestroy(): void {
        this.$root.$off('tetris-undo', this.onUndo)
        this.timers.forEach((timer) => clearTimeout(timer))
    }

    onUndo(action: TetrisUndo): void {
        // a new action of the same kind replaces the previous offer
        this.flies = this.flies.filter((fly) => fly.text.split(' → ')[0] !== action.text.split(' → ')[0] || !fly.undo)
        this.add(action.text, 'info', action.undo)
    }

    add(text: string, kind: FlyKind, undo?: string): void {
        const clean = text.replace(/<[^>]+>/g, '').trim()
        if (!clean) return

        const fly = {
            id: ++this.counter,
            text: clean.length > MAX_LENGTH ? clean.slice(0, MAX_LENGTH - 1) + '…' : clean,
            kind,
            undo,
        }
        this.flies = [...this.flies, fly].slice(-MAX_FLIES)
        this.timers.push(setTimeout(() => this.remove(fly.id), undo ? UNDO_TIME : LIFETIME))
    }

    remove(id: number): void {
        this.flies = this.flies.filter((fly) => fly.id !== id)
    }

    open(fly: Fly): void {
        this.remove(fly.id)
        if (fly.undo) this.sendGcode(fly.undo)
        if (fly.kind === 'error') this.$root.$emit('tetris-open', { rubrique: 'console', sub: 'journal' })
    }
}
</script>

<style scoped>
.tetris-flies {
    width: 300px;
    pointer-events: none;
}

.tetris-flies__list {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
}

.tetris-fly {
    pointer-events: auto;
    max-width: 300px;
    height: 32px;
    padding: 0 14px 0 10px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font:
        600 12.5px 'Urbanist Variable',
        sans-serif;
    color: #f3ebdd;
    background: rgba(26, 19, 9, 0.85);
    border: 1px solid rgba(255, 176, 31, 0.35);
    backdrop-filter: blur(10px);
    box-shadow: 0 0 22px rgba(255, 176, 31, 0.18);
    cursor: pointer;
    position: relative;
}

@media (pointer: coarse) {
    .tetris-fly {
        height: 44px;
    }
}

.tetris-fly i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex: none;
    background: #ffb01f;
    box-shadow: 0 0 8px #ffb01f;
}

.tetris-fly--error {
    border-color: rgba(255, 94, 26, 0.6);
    color: #ffd0bd;
}

.tetris-fly--error i {
    background: #ff5e1a;
    box-shadow: 0 0 8px #ff5e1a;
}

.tetris-fly__undo {
    margin-left: 6px;
    color: #ffb01f;
    font-weight: 700;
}

.tetris-fly__clock {
    position: absolute;
    left: 14px;
    right: 14px;
    bottom: 3px;
    height: 2px;
    border-radius: 1px;
    background: #ffb01f;
    transform-origin: 0 50%;
    animation: tetris-fly-clock 5s linear both;
}

@keyframes tetris-fly-clock {
    to {
        transform: scaleX(0);
    }
}

.tetris-fly--done {
    background: rgba(255, 176, 31, 0.16);
}

.tetris-fly-enter-active {
    transition:
        opacity 0.9s ease,
        transform 1s cubic-bezier(0.2, 0.8, 0.2, 1),
        filter 0.9s ease;
}

.tetris-fly-leave-active {
    transition:
        opacity 1.2s ease,
        filter 1.2s ease;
}

.tetris-fly-enter {
    opacity: 0;
    transform: translate(-140px, 90px) scale(0.5);
    filter: blur(10px);
}

.tetris-fly-leave-to {
    opacity: 0;
    filter: blur(6px);
}

@media (prefers-reduced-motion: reduce) {
    .tetris-fly-enter-active,
    .tetris-fly-leave-active {
        transition: none;
    }
}
</style>
