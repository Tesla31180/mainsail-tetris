<template>
    <div>
        <div v-if="visibleActions.length" class="grid-actions">
            <button
                v-for="(action, index) in visibleActions"
                :key="action.gcode"
                :class="buttonClass(action, index)"
                :disabled="isGuarded(action.gcode)"
                :title="buttonTitle(action)"
                @click="run(action)">
                {{ armed === action.gcode ? 'Confirmer ?' : action.label }}
                <span class="mono">{{ armed === action.gcode ? 'cliquer encore' : action.hint }}</span>
            </button>
        </div>
        <div v-else class="empty">Aucune de ces commandes n'existe dans la config Klipper.</div>
        <p v-if="hiddenCount" class="note tetris-actions__note">
            {{ hiddenCount }} commande(s) absente(s) de la config, masquée(s) : {{ hiddenNames }}
        </p>
        <p v-if="guardedCount" class="note tetris-actions__note">Grisé : refusé pendant l'impression.</p>
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import TetrisMixin from '@/components/mixins/tetris'
import { TetrisAction } from '@/components/tetris/rubriques'
import { commandName } from '@/components/tetris/helpers'

const CONFIRM_TIMEOUT = 4000

/** Grid of command buttons: hidden when the command does not exist, greyed out during a print */
@Component
export default class TetrisActions extends Mixins(TetrisMixin) {
    @Prop({ type: Array, required: true }) readonly actions!: TetrisAction[]
    @Prop({ type: Boolean, default: true }) readonly firstPrimary!: boolean

    armed: string | null = null
    armTimer: ReturnType<typeof setTimeout> | null = null

    get visibleActions(): TetrisAction[] {
        return this.actions.filter((action) => this.hasCommand(action.gcode))
    }

    get hiddenNames(): string {
        return this.actions
            .filter((action) => !this.hasCommand(action.gcode))
            .map((action) => commandName(action.gcode))
            .join(', ')
    }

    get hiddenCount(): number {
        return this.actions.length - this.visibleActions.length
    }

    get guardedCount(): number {
        return this.visibleActions.filter((action) => this.isGuarded(action.gcode)).length
    }

    beforeDestroy(): void {
        if (this.armTimer) clearTimeout(this.armTimer)
    }

    buttonClass(action: TetrisAction, index: number): Record<string, boolean> {
        return {
            act: true,
            'act--primary': this.firstPrimary && index === 0 && this.armed !== action.gcode,
            'act--confirm': this.armed === action.gcode,
        }
    }

    buttonTitle(action: TetrisAction): string {
        if (this.isGuarded(action.gcode)) return `${action.gcode} — refusé pendant l'impression`

        return action.gcode
    }

    run(action: TetrisAction): void {
        if (action.confirm && this.armed !== action.gcode) {
            this.armed = action.gcode
            if (this.armTimer) clearTimeout(this.armTimer)
            this.armTimer = setTimeout(() => (this.armed = null), CONFIRM_TIMEOUT)
            return
        }

        this.armed = null
        this.sendGcode(action.gcode)
    }
}
</script>

<style scoped>
.tetris-actions__note {
    margin: 12px 0 0;
}
</style>
