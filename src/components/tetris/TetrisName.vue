<template>
    <input
        v-model="draft"
        class="t-name"
        :size="Math.max(3, draft.length)"
        maxlength="24"
        spellcheck="false"
        aria-label="Nom de la machine (clic pour renommer)"
        title="Clic pour renommer, le même nom que dans Mainsail"
        @focus="editing = true"
        @keydown.enter.prevent="$event.target.blur()"
        @keydown.esc.prevent.stop="cancel"
        @blur="save" />
</template>

<script lang="ts">
import { Component, Mixins, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'

/** Name of the machine: the printer name of Mainsail, else its host name, else TETRIS */
@Component
export default class TetrisName extends Mixins(BaseMixin) {
    draft = ''
    editing = false

    get name(): string {
        const name: string = this.$store.state.gui.general.printername ?? ''
        return (name || this.$store.state.printer.hostname || 'TETRIS').toUpperCase()
    }

    @Watch('name', { immediate: true })
    onName(name: string): void {
        if (!this.editing) this.draft = name
    }

    save(): void {
        this.editing = false
        const name = this.draft.trim()
        if (!name) {
            this.draft = this.name
            return
        }
        if (name.toUpperCase() !== this.name)
            this.$store.dispatch('gui/saveSetting', { name: 'general.printername', value: name })
    }

    cancel(event: KeyboardEvent): void {
        this.draft = this.name
        ;(event.target as HTMLInputElement).blur()
    }
}
</script>
