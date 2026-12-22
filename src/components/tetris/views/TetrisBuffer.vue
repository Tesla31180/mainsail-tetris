<template>
    <div class="tetris-buffer">
        <section v-for="group in groups" :key="group.title">
            <div class="mono tetris-buffer__title">{{ group.title }}</div>
            <div v-if="group.fields.length" class="grid-stats">
                <div v-for="field in group.fields" :key="field.name" class="card tetris-buffer__field">
                    <div class="mono">{{ field.name }}</div>
                    <div class="tetris-buffer__value" :class="{ dot: field.short }">{{ field.value }}</div>
                </div>
            </div>
            <div v-else class="empty">{{ group.empty }}</div>
        </section>

        <section>
            <div class="mono tetris-buffer__title">Commandes du buffer et du tracker</div>
            <div v-if="commands.length" class="tetris-buffer__chips">
                <button
                    v-for="command in commands"
                    :key="command.name"
                    class="chip"
                    :disabled="isGuarded(command.name)"
                    :title="command.help || command.name"
                    @click="pick(command.name)">
                    {{ command.name }}
                </button>
            </div>
            <div v-else class="empty">Aucune commande RP2040_ / SPOOL_ / SET_SPOOL publiée par Klipper.</div>
            <form v-if="commands.length" class="tetris-buffer__line" @submit.prevent="send">
                <span class="tetris-buffer__prompt">›</span>
                <input
                    ref="input"
                    v-model="line"
                    class="tetris-buffer__input"
                    aria-label="Commande du buffer"
                    placeholder="Choisis une commande, complète les paramètres, Entrée" />
                <button class="tetris-buffer__send" type="submit" aria-label="Envoyer" :disabled="!line.trim()">
                    ›
                </button>
            </form>
            <p v-if="pickedHelp" class="note tetris-buffer__help">{{ pickedHelp }}</p>
        </section>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Ref } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { flattenFields } from '@/components/tetris/buffer'
import { commandName, formatValue } from '@/components/tetris/helpers'

const BUFFER_COMMAND = /^(RP2040_|SET_SPOOL|SPOOL_|FT_|FILAMENT_TRACKER|CHECK_FILAMENT)/
const SHORT_VALUE_LENGTH = 8

interface FieldRow {
    name: string
    value: string
    short: boolean
}

/**
 * Outils & filament › Buffer: every field published by rp2040_buffer and the filament tracker is listed
 * automatically, and every buffer / tracker command becomes a button (new firmware = nothing to change here).
 */
@Component
export default class TetrisBuffer extends Mixins(TetrisMixin) {
    @Ref('input') readonly input!: HTMLInputElement

    line = ''

    get groups(): { title: string; fields: FieldRow[]; empty: string }[] {
        return [
            {
                title: 'rp2040_buffer · Klipper',
                fields: this.rows(this.bufferSources.buffer),
                empty: 'Le module ne publie encore aucun champ : ils apparaîtront ici tout seuls.',
            },
            {
                title: '_FT_STATE · filament tracker',
                fields: this.rows(this.bufferSources.tracker),
                empty: 'La macro _FT_STATE n’a pas encore de variables : elles apparaîtront ici toutes seules.',
            },
        ]
    }

    get commands(): { name: string; help: string }[] {
        return Object.entries(this.gcodeCommands)
            .filter(([name]) => BUFFER_COMMAND.test(name))
            .map(([name, value]) => ({
                name,
                help: (value as { help?: string } | null)?.help ?? '',
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
    }

    get pickedHelp(): string {
        const name = commandName(this.line)
        return this.commands.find((command) => command.name === name)?.help ?? ''
    }

    rows(source: Record<string, unknown>): FieldRow[] {
        return flattenFields(source).map(([name, value]) => {
            const text = formatValue(value)
            return { name, value: text, short: text.length <= SHORT_VALUE_LENGTH }
        })
    }

    pick(name: string): void {
        if (name.endsWith('_STATUS')) {
            this.sendGcode(name)
            return
        }

        this.line = name + ' '
        this.$nextTick(() => this.input?.focus())
    }

    send(): void {
        const script = this.line.trim()
        if (!script) return

        this.sendGcode(script)
        this.line = ''
    }
}
</script>

<style scoped>
.tetris-buffer {
    display: flex;
    flex-direction: column;
    gap: 18px;
}

.tetris-buffer__title {
    margin-bottom: 8px;
    color: #ffb01f;
}

.tetris-buffer__field {
    padding: 12px 14px;
}

.tetris-buffer__value {
    margin-top: 6px;
    font-size: 15px;
    word-break: break-word;
}

.tetris-buffer__value.dot {
    font-size: 30px;
}

.tetris-buffer__chips {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

.tetris-buffer__line {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(243, 235, 221, 0.14);
}

.tetris-buffer__prompt {
    font:
        500 var(--t-small) 'JetBrains Mono Variable',
        monospace;
    color: #ffb01f;
}

.tetris-buffer__input {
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

.tetris-buffer__send {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: none;
    background: #ffb01f;
    color: #1a1206 !important;
    cursor: pointer;
    font-weight: 700;
}

.tetris-buffer__help {
    margin: 8px 0 0;
}
</style>
