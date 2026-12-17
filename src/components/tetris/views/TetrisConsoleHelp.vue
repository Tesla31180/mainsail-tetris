<template>
    <div class="tetris-help">
        <input
            v-model="search"
            class="field tetris-help__search"
            placeholder="Chercher une commande"
            aria-label="Chercher une commande" />
        <div class="note">{{ filtered.length }} commande(s) · un clic la prépare dans la console</div>
        <div class="scroll tetris-help__list">
            <button v-for="item in filtered" :key="item.command" class="tetris-help__item" @click="pick(item.command)">
                <span class="mono tetris-help__cmd">{{ item.command }}</span>
                <span class="tetris-help__text">{{ item.help || '—' }}</span>
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { tetrisBus } from '@/components/tetris/layout'

/** Console › Aide: every command known by Klipper with its help text */
@Component
export default class TetrisConsoleHelp extends Mixins(TetrisMixin) {
    search = ''

    get commands(): { command: string; help: string }[] {
        return Object.entries(this.gcodeCommands)
            .map(([command, value]) => ({
                command,
                help: String((value as { help?: string } | null)?.help ?? ''),
            }))
            .sort((a, b) => a.command.localeCompare(b.command))
    }

    get filtered(): { command: string; help: string }[] {
        const search = this.search.trim().toLowerCase()
        if (!search) return this.commands

        return this.commands.filter(
            (item) => item.command.toLowerCase().includes(search) || item.help.toLowerCase().includes(search)
        )
    }

    pick(command: string): void {
        tetrisBus.consoleDraft = `${command} `
        this.$root.$emit('tetris-open', { rubrique: 'console', sub: 'journal' })
    }
}
</script>

<style scoped>
.tetris-help {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.tetris-help__search {
    width: 100%;
    height: 40px;
    font-family: 'Urbanist Variable', sans-serif;
}

.tetris-help__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 420px;
    overflow-y: auto;
    padding-right: 4px;
}

.tetris-help__item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-align: left;
    padding: 8px 10px;
    border-radius: 10px;
    background: transparent;
    border: none;
    color: #d8cdb9;
    cursor: pointer;
}

.tetris-help__item:hover,
.tetris-help__item:focus-visible {
    background: rgba(255, 176, 31, 0.06);
}

.tetris-help__cmd {
    color: #ffb01f !important;
    text-transform: none !important;
}

.tetris-help__text {
    font-size: 12.5px;
}
</style>
